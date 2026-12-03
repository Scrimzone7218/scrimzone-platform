-- Exact Play Store Zupee Ludo Rules & Orientation Upgrade
-- 1. Support 150s (02:30) match timer default
-- 2. Exact Play Store 2P/4P corner colors: Seat 0 = Yellow (BL, 3), Seat 1 = Red (TR, 1)
-- 3. Free Re-Roll Power-up (`reroll_ludo_dice`) for Super Quick matches
-- 4. Turn Miss skips turn (no auto-move on human timeout); 3rd miss eliminates player cleanly

ALTER TABLE public.ludo_rooms
  ALTER COLUMN duration_sec SET DEFAULT 150;

ALTER TABLE public.ludo_players
  ADD COLUMN IF NOT EXISTS free_rerolls_left integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public._sz_ludo_start_room_internal(p_room_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_room public.ludo_rooms%ROWTYPE;
  v_players public.ludo_players[];
  v_n integer;
  v_num_tables integer;
  v_comm numeric := 10;
  v_tax_on boolean := true;
  v_total_pool integer := 0;
  v_platform_fee integer := 0;
  v_prize integer := 0;
  v_idx integer := 1;
  v_t integer;
  v_base integer;
  v_rem integer;
  v_cnt integer;
  v_tbl_id uuid;
  v_s integer;
  v_color integer;
  v_p public.ludo_players;
  v_dur integer;
BEGIN
  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND OR v_room.status <> 'waiting' THEN RETURN; END IF;

  SELECT array_agg(lp ORDER BY lp.joined_at ASC, lp.id ASC)
  INTO v_players
  FROM public.ludo_players lp
  WHERE lp.room_id = p_room_id AND lp.round_no = 1;

  v_n := COALESCE(array_length(v_players, 1), 0);
  IF v_n < 2 THEN
    RAISE EXCEPTION 'Need at least 2 players to start Ludo match.';
  END IF;

  SELECT COALESCE(tax_commission_enabled, true), COALESCE(platform_commission_pct, 10)
  INTO v_tax_on, v_comm
  FROM public.app_settings WHERE id = 1;

  IF v_room.match_type = 'paid' AND v_room.entry_fee > 0 THEN
    IF NOT COALESCE(v_tax_on, true) THEN v_comm := 0; END IF;
    v_comm := LEAST(GREATEST(v_comm, 0), 30);
    v_total_pool := v_room.entry_fee * v_n;
    v_platform_fee := FLOOR(v_total_pool * v_comm / 100.0)::integer;
    v_prize := GREATEST(0, v_total_pool - v_platform_fee);
  ELSE
    v_platform_fee := 0;
    v_prize := 0;
  END IF;

  v_dur := CASE WHEN COALESCE(v_room.duration_sec, 150) IN (150, 180, 300, 480) THEN COALESCE(v_room.duration_sec, 150) ELSE 150 END;
  v_num_tables := GREATEST(1, CEIL(v_n / 4.0)::integer);
  v_base := v_n / v_num_tables;
  v_rem := v_n % v_num_tables;

  v_idx := 1;
  FOR v_t IN 1..v_num_tables LOOP
    v_cnt := v_base + CASE WHEN v_t <= v_rem THEN 1 ELSE 0 END;

    INSERT INTO public.ludo_tables (
      room_id, round_no, table_no, status, current_seat, turn_phase, consecutive_sixes, turn_deadline_at, last_event
    ) VALUES (
      p_room_id, 1, v_t, 'playing', 0, 'roll', 0, now() + interval '15 seconds',
      'Match live! All pawns open.'
    ) RETURNING id INTO v_tbl_id;

    FOR v_s IN 0..(v_cnt - 1) LOOP
      v_p := v_players[v_idx];
      -- Visual map: 0=Blue(TL), 1=Red(TR), 2=Green(BR), 3=Yellow(BL)
      -- 2P diagonal matches Play Store Zupee: Seat 0 = Yellow(BL, 3), Seat 1 = Red(TR, 1)
      v_color := CASE
        WHEN v_cnt = 2 THEN (CASE WHEN v_s = 0 THEN 3 ELSE 1 END)
        ELSE (CASE v_s WHEN 0 THEN 3 WHEN 1 THEN 0 WHEN 2 THEN 1 ELSE 2 END)
      END;

      UPDATE public.ludo_players
      SET table_id = v_tbl_id,
          seat_index = v_s,
          color_index = v_color,
          tokens = '[0,0,0,0]'::jsonb,
          token_scores = '[0,0,0,0]'::jsonb,
          score = 0,
          missed_turns = 0,
          is_eliminated = false
      WHERE id = v_p.id;

      v_idx := v_idx + 1;
    END LOOP;
  END LOOP;

  UPDATE public.ludo_rooms
  SET status = 'playing',
      is_multi_table = (v_num_tables > 1),
      current_round = 1,
      max_players = v_n,
      duration_sec = v_dur,
      prize_pool = v_prize,
      platform_fee = v_platform_fee,
      started_at = now(),
      match_ends_at = now() + (v_dur * interval '1 second'),
      expires_at = now() + ((v_dur + 120) * interval '1 second')
  WHERE id = p_room_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reroll_ludo_dice(p_table_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_tbl public.ludo_tables%ROWTYPE;
  v_room public.ludo_rooms%ROWTYPE;
  v_player public.ludo_players%ROWTYPE;
  v_dice integer;
  v_sixes integer;
  v_tokens integer[];
  v_has_move boolean := false;
  v_i integer;
  v_next_seat integer;
  v_rerolls integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_tbl FROM public.ludo_tables WHERE id = p_table_id FOR UPDATE;
  IF NOT FOUND OR v_tbl.status <> 'playing' THEN RAISE EXCEPTION 'Table not playing.'; END IF;

  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = v_tbl.room_id;
  IF v_room.match_ends_at IS NOT NULL AND now() >= v_room.match_ends_at THEN
    PERFORM public._sz_ludo_finalize_room_internal(v_room.id, 'time_up');
    RETURN jsonb_build_object('time_up', true, 'has_move', false);
  END IF;

  IF v_tbl.turn_phase <> 'move' THEN RAISE EXCEPTION 'Roll dice first.'; END IF;

  SELECT * INTO v_player FROM public.ludo_players
  WHERE table_id = p_table_id AND seat_index = v_tbl.current_seat AND COALESCE(is_eliminated, false) = false
  FOR UPDATE;

  IF NOT FOUND OR v_player.user_id <> v_uid THEN RAISE EXCEPTION 'Not your turn.'; END IF;
  IF COALESCE(v_player.free_rerolls_left, 0) <= 0 THEN RAISE EXCEPTION 'No free re-rolls left.'; END IF;

  v_rerolls := v_player.free_rerolls_left - 1;
  UPDATE public.ludo_players SET free_rerolls_left = v_rerolls WHERE id = v_player.id;

  v_dice := 1 + floor(random() * 6)::integer;
  v_sixes := CASE
    WHEN v_dice = 6 THEN GREATEST(1, CASE WHEN v_tbl.dice_value = 6 THEN v_tbl.consecutive_sixes ELSE v_tbl.consecutive_sixes + 1 END)
    ELSE 0
  END;

  IF v_sixes >= 3 THEN
    v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
    UPDATE public.ludo_tables
    SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
        turn_deadline_at = now() + interval '15 seconds',
        last_event = v_player.display_name || ' rolled three 6s! Skipped.', updated_at = now()
    WHERE id = p_table_id;
    RETURN jsonb_build_object('dice', v_dice, 'has_move', false, 'triple_six', true, 'free_rerolls_left', v_rerolls);
  END IF;

  SELECT array_agg((x::text)::int) INTO v_tokens FROM jsonb_array_elements(v_player.tokens) x;
  FOR v_i IN 1..4 LOOP
    IF (v_tokens[v_i] = -1 AND v_dice = 6) OR (v_tokens[v_i] >= 0 AND v_tokens[v_i] + v_dice <= 56) THEN
      v_has_move := true;
    END IF;
  END LOOP;

  IF NOT v_has_move THEN
    v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
    UPDATE public.ludo_tables
    SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
        turn_deadline_at = now() + interval '15 seconds',
        last_event = v_player.display_name || ' re-rolled ' || v_dice || ' — no move.', updated_at = now()
    WHERE id = p_table_id;
    RETURN jsonb_build_object('dice', v_dice, 'has_move', false, 'free_rerolls_left', v_rerolls);
  END IF;

  UPDATE public.ludo_tables
  SET dice_value = v_dice, turn_phase = 'move', consecutive_sixes = v_sixes,
      turn_deadline_at = now() + interval '15 seconds',
      last_event = v_player.display_name || ' used Free Re-roll: ' || v_dice || '!', updated_at = now()
  WHERE id = p_table_id;

  RETURN jsonb_build_object('dice', v_dice, 'has_move', true, 'free_rerolls_left', v_rerolls);
END;
$function$;

REVOKE ALL ON FUNCTION public.reroll_ludo_dice(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reroll_ludo_dice(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.play_ludo_bot_or_timeout(p_table_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_tbl public.ludo_tables%ROWTYPE;
  v_room public.ludo_rooms%ROWTYPE;
  v_player public.ludo_players%ROWTYPE;
  v_tokens integer[];
  v_dice integer;
  v_i integer;
  v_best_idx integer := -1;
  v_best_score integer := -999999;
  v_score integer;
  v_new_pos integer;
  v_offsets integer[] := ARRAY[0, 13, 26, 39];
  v_safe integer[] := ARRAY[0, 8, 13, 21, 26, 34, 39, 47];
  v_global integer;
  v_active_cnt integer := 0;
  v_survivor uuid;
  v_next_seat integer;
  v_misses integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_tbl FROM public.ludo_tables WHERE id = p_table_id FOR UPDATE;
  IF NOT FOUND OR v_tbl.status <> 'playing' THEN RETURN jsonb_build_object('acted', false); END IF;
  IF NOT public.is_ludo_room_member(v_tbl.room_id) THEN RAISE EXCEPTION 'Permission denied.'; END IF;

  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = v_tbl.room_id;
  IF v_room.match_ends_at IS NOT NULL AND now() >= v_room.match_ends_at THEN
    PERFORM public._sz_ludo_finalize_room_internal(v_room.id, 'time_up');
    RETURN jsonb_build_object('acted', true, 'finished', true, 'time_up', true);
  END IF;

  SELECT * INTO v_player FROM public.ludo_players
  WHERE table_id = p_table_id AND seat_index = v_tbl.current_seat AND COALESCE(is_eliminated, false) = false
  FOR UPDATE;

  IF NOT FOUND THEN RETURN jsonb_build_object('acted', false); END IF;
  IF NOT v_player.is_bot AND now() < COALESCE(v_tbl.turn_deadline_at, now() + interval '10 seconds') THEN
    RETURN jsonb_build_object('acted', false);
  END IF;

  IF NOT v_player.is_bot THEN
    v_misses := COALESCE(v_player.missed_turns, 0) + 1;
    UPDATE public.ludo_players SET missed_turns = v_misses WHERE id = v_player.id;

    IF v_misses >= 3 THEN
      UPDATE public.ludo_players SET is_eliminated = true WHERE id = v_player.id;
      SELECT COUNT(*) INTO v_active_cnt FROM public.ludo_players WHERE table_id = p_table_id AND COALESCE(is_eliminated, false) = false;
      IF v_active_cnt <= 1 THEN
        SELECT id INTO v_survivor FROM public.ludo_players WHERE table_id = p_table_id AND COALESCE(is_eliminated, false) = false LIMIT 1;
        IF v_survivor IS NOT NULL THEN
          PERFORM public._sz_ludo_finish_table_internal(p_table_id, v_survivor);
          RETURN jsonb_build_object('acted', true, 'eliminated', true, 'finished', true, 'missed_seat', v_player.seat_index, 'misses', v_misses);
        END IF;
      END IF;
    END IF;

    v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
    UPDATE public.ludo_tables
    SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
        turn_deadline_at = now() + interval '15 seconds',
        last_event = 'MISS|' || v_player.seat_index || '|' || v_misses || '|' || v_player.display_name,
        updated_at = now()
    WHERE id = p_table_id;

    RETURN jsonb_build_object('acted', true, 'missed', true, 'missed_seat', v_player.seat_index, 'misses', v_misses);
  END IF;

  IF v_tbl.turn_phase = 'roll' THEN
    v_dice := 1 + floor(random() * 6)::integer;
    IF v_dice = 6 AND v_tbl.consecutive_sixes >= 2 THEN
      v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
      UPDATE public.ludo_tables
      SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
          turn_deadline_at = now() + interval '15 seconds',
          last_event = v_player.display_name || ' rolled three 6s! Skipped.', updated_at = now()
      WHERE id = p_table_id;
      RETURN jsonb_build_object('acted', true, 'dice', v_dice);
    END IF;
    v_tbl.dice_value := v_dice;
    v_tbl.turn_phase := 'move';
    v_tbl.consecutive_sixes := CASE WHEN v_dice = 6 THEN v_tbl.consecutive_sixes + 1 ELSE 0 END;
  ELSE
    v_dice := COALESCE(v_tbl.dice_value, 1);
  END IF;

  SELECT array_agg((x::text)::int) INTO v_tokens FROM jsonb_array_elements(v_player.tokens) x;

  FOR v_i IN 1..4 LOOP
    IF (v_tokens[v_i] = -1 AND v_dice = 6) OR (v_tokens[v_i] >= 0 AND v_tokens[v_i] + v_dice <= 56) THEN
      v_new_pos := CASE WHEN v_tokens[v_i] = -1 THEN 0 ELSE v_tokens[v_i] + v_dice END;
      v_score := v_new_pos;
      IF v_new_pos = 56 THEN v_score := v_score + 600;
      ELSIF v_new_pos > 50 THEN v_score := v_score + 260;
      END IF;
      IF v_new_pos >= 0 AND v_new_pos <= 50 THEN
        v_global := (v_offsets[v_player.color_index + 1] + v_new_pos) % 52;
        IF v_global = ANY(v_safe) THEN
          v_score := v_score + 90;
        ELSIF EXISTS (
          SELECT 1 FROM public.ludo_players op, jsonb_array_elements(op.tokens) ot
          WHERE op.table_id = p_table_id AND op.id <> v_player.id AND COALESCE(op.is_eliminated, false) = false
            AND (ot::text)::int BETWEEN 0 AND 50
            AND ((v_offsets[op.color_index + 1] + (ot::text)::int) % 52) = v_global
        ) THEN
          v_score := v_score + 480;
        END IF;
      END IF;
      IF v_score > v_best_score THEN
        v_best_score := v_score;
        v_best_idx := v_i - 1;
      END IF;
    END IF;
  END LOOP;

  IF v_best_idx < 0 THEN
    v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
    UPDATE public.ludo_tables
    SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
        turn_deadline_at = now() + interval '15 seconds',
        last_event = v_player.display_name || ' rolled ' || v_dice || ' — no move.', updated_at = now()
    WHERE id = p_table_id;
    RETURN jsonb_build_object('acted', true, 'dice', v_dice, 'moved', false);
  END IF;

  RETURN public._sz_ludo_apply_move_internal(v_tbl, v_player, v_best_idx);
END;
$function$;

CREATE OR REPLACE FUNCTION public.join_or_create_zupee_ludo(
  p_match_type text DEFAULT 'free'::text,
  p_entry_fee integer DEFAULT 0,
  p_max_players integer DEFAULT 2,
  p_with_bot boolean DEFAULT false,
  p_duration_sec integer DEFAULT 150
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles%ROWTYPE;
  v_mtype text := lower(COALESCE(p_match_type, 'free'));
  v_fee integer := GREATEST(0, COALESCE(p_entry_fee, 0));
  v_max integer := CASE WHEN COALESCE(p_max_players, 2) IN (2, 4) THEN COALESCE(p_max_players, 2) ELSE 2 END;
  v_dur integer := CASE WHEN COALESCE(p_duration_sec, 150) IN (150, 180, 300, 480) THEN COALESCE(p_duration_sec, 150) ELSE 150 END;
  v_rerolls integer := CASE WHEN v_dur <= 150 THEN 3 ELSE 0 END;
  v_room public.ludo_rooms%ROWTYPE;
  v_existing_room uuid;
  v_cur_cnt integer;
  v_name text;
  v_bot_names text[] := ARRAY['Win1764', 'Ace9577', 'Bhai7658'];
  v_i integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF v_mtype NOT IN ('free', 'paid') THEN RAISE EXCEPTION 'Invalid match type.'; END IF;

  PERFORM public._sz_ludo_cleanup_stale_rooms();

  IF v_mtype = 'free' THEN
    v_fee := 0;
  ELSIF v_fee NOT IN (10, 25, 50, 100) THEN
    RAISE EXCEPTION 'Allowed paid entry fees: 10, 25, 50, or 100 PlayCoins.';
  END IF;

  IF p_with_bot AND v_mtype = 'paid' THEN
    RAISE EXCEPTION 'Paid matches are real player vs player only.';
  END IF;

  SELECT lr.id INTO v_existing_room
  FROM public.ludo_players lp
  JOIN public.ludo_rooms lr ON lr.id = lp.room_id
  WHERE lp.user_id = v_uid AND lr.status IN ('waiting', 'playing')
  ORDER BY lr.created_at DESC LIMIT 1;

  IF v_existing_room IS NOT NULL THEN
    RETURN jsonb_build_object('room_id', v_existing_room, 'resumed', true);
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_prof.in_game_name), ''), NULLIF(btrim(v_prof.full_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));

  IF NOT p_with_bot THEN
    SELECT lr.* INTO v_room
    FROM public.ludo_rooms lr
    WHERE lr.visibility = 'public'
      AND lr.status = 'waiting'
      AND lr.match_type = v_mtype
      AND lr.entry_fee = v_fee
      AND lr.max_players = v_max
      AND COALESCE(lr.duration_sec, 150) = v_dur
      AND (lr.expires_at IS NULL OR lr.expires_at > now())
    ORDER BY lr.created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED;
  END IF;

  IF v_room.id IS NULL THEN
    INSERT INTO public.ludo_rooms (
      room_code, title, visibility, match_type, entry_fee, max_players, host_user_id, expires_at, win_tokens, duration_sec
    ) VALUES (
      public._sz_gen_ludo_code(),
      CASE WHEN v_rerolls > 0 THEN 'Super Quick ' ELSE 'Quick ' END || v_max || 'P',
      'public', v_mtype, v_fee, v_max, v_uid, now() + interval '3 minutes', 4, v_dur
    ) RETURNING * INTO v_room;
  END IF;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Ludo Entry (' || v_room.room_code || ')', 'LUDO-IN-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid, free_rerolls_left)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee, v_rerolls);

  IF p_with_bot THEN
    FOR v_i IN 1..(v_max - 1) LOOP
      INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, entry_paid, free_rerolls_left)
      VALUES (v_room.id, 1, NULL, true, v_bot_names[v_i], '', 0, 0);
    END LOOP;
    PERFORM public._sz_ludo_start_room_internal(v_room.id);
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', true);
  END IF;

  SELECT COUNT(*) INTO v_cur_cnt FROM public.ludo_players WHERE room_id = v_room.id AND round_no = 1;
  IF v_cur_cnt >= v_room.max_players THEN
    PERFORM public._sz_ludo_start_room_internal(v_room.id);
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', true);
  END IF;

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', false, 'players', v_cur_cnt, 'max_players', v_room.max_players);
END;
$function$;

REVOKE ALL ON FUNCTION public.join_or_create_zupee_ludo(text, integer, integer, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_or_create_zupee_ludo(text, integer, integer, boolean, integer) TO authenticated;
