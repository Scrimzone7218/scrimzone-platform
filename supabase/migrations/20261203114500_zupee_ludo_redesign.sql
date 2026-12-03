-- Exact Zupee Ludo (Ludo Supreme) Engine Upgrade
-- 1. Open Start: All 4 pawns start open at position 0 (no 6 required to leave base)
-- 2. Timed Match Countdown (default 300s / 5m; supports 180s Blitz, 300s Standard, 480s Marathon)
-- 3. Per-step scoring (+1 pt per box), +56 Home Bonus (+ Extra Turn)
-- 4. Capture (Cut) wipes out the captured pawn's accumulated points from opponent score & resets pawn to 0 (+ Extra Turn)
-- 5. 15s Turn Timer, 3 consecutive sixes skip, 3 missed turns elimination
-- 6. Unified single-match ranking (2..12 players) + zero-monitoring 90% prize pool / 10% platform commission

ALTER TABLE public.ludo_rooms
  ADD COLUMN IF NOT EXISTS duration_sec integer NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS match_ends_at timestamptz;

ALTER TABLE public.ludo_players
  ADD COLUMN IF NOT EXISTS token_scores jsonb NOT NULL DEFAULT '[0,0,0,0]'::jsonb;

-- Start room in Zupee Open-Start Timed mode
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

  v_dur := CASE WHEN COALESCE(v_room.duration_sec, 300) IN (180, 300, 480) THEN COALESCE(v_room.duration_sec, 300) ELSE 300 END;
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
      CASE WHEN v_num_tables > 1 THEN 'Board ' || v_t || ' live! All pawns open — score max points!' ELSE 'Open Start! All 4 pawns active — roll to score!' END
    ) RETURNING id INTO v_tbl_id;

    FOR v_s IN 0..(v_cnt - 1) LOOP
      v_p := v_players[v_idx];
      v_color := CASE WHEN v_cnt = 2 THEN (CASE WHEN v_s = 0 THEN 0 ELSE 2 END) ELSE v_s END;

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

  INSERT INTO public.ludo_messages (room_id, sender_name, message, is_system)
  VALUES (
    p_room_id,
    'ScrimZone Ludo',
    'Zupee Mode Live (' || ROUND(v_dur / 60.0)::integer || 'm)! All 4 pawns open • +1/step • +56 Home • Capturing wipes opponent pawn pts!',
    true
  );
END;
$function$;

-- Finalize room across all tables (highest score wins, adaptive 90% payout)
CREATE OR REPLACE FUNCTION public._sz_ludo_finalize_room_internal(p_room_id uuid, p_reason text DEFAULT 'time_up'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_room public.ludo_rooms%ROWTYPE;
  v_total_n integer := 0;
  v_rk integer := 1;
  v_r record;
  v_pcts integer[];
  v_share integer;
  v_paid_sum integer := 0;
  v_winner_id uuid;
  v_winner_name text := 'Champion';
  v_payout_lines text := '';
BEGIN
  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false); END IF;
  IF v_room.status = 'completed' THEN
    RETURN jsonb_build_object('success', true, 'already_completed', true, 'winner_user_id', v_room.winner_user_id);
  END IF;

  UPDATE public.ludo_tables
  SET status = 'completed',
      last_event = CASE WHEN p_reason = 'time_up' THEN '⏱️ Time Up! Final scores locked.' ELSE '🏆 Match Completed!' END,
      updated_at = now()
  WHERE room_id = p_room_id AND status <> 'completed';

  SELECT COUNT(*) INTO v_total_n FROM public.ludo_players WHERE room_id = p_room_id AND round_no = 1;

  v_rk := 1;
  FOR v_r IN
    SELECT lp.*
    FROM public.ludo_players lp
    WHERE lp.room_id = p_room_id AND lp.round_no = 1
    ORDER BY lp.is_eliminated ASC,
      COALESCE(lp.score, 0) DESC,
      (SELECT COUNT(*) FROM jsonb_array_elements(lp.tokens) t WHERE (t::text)::int = 56) DESC,
      lp.joined_at ASC
  LOOP
    UPDATE public.ludo_players SET rank_pos = v_rk WHERE id = v_r.id;
    IF v_rk = 1 THEN
      v_winner_id := v_r.user_id;
      v_winner_name := v_r.display_name;
    END IF;
    v_rk := v_rk + 1;
  END LOOP;

  UPDATE public.ludo_rooms
  SET status = 'completed',
      winner_user_id = v_winner_id,
      completed_at = now()
  WHERE id = p_room_id;

  IF v_room.match_type = 'paid' AND v_room.prize_pool > 0 AND NOT COALESCE(v_room.prize_credited, false) THEN
    IF v_total_n <= 2 THEN v_pcts := ARRAY[100];
    ELSIF v_total_n <= 4 THEN v_pcts := ARRAY[72, 28];
    ELSIF v_total_n <= 7 THEN v_pcts := ARRAY[55, 30, 15];
    ELSE v_pcts := ARRAY[50, 28, 13, 9];
    END IF;

    v_paid_sum := 0;
    FOR v_r IN
      SELECT lp.*
      FROM public.ludo_players lp
      WHERE lp.room_id = p_room_id AND lp.round_no = 1 AND lp.rank_pos <= array_length(v_pcts, 1)
        AND lp.rank_pos > 1
      ORDER BY lp.rank_pos ASC
    LOOP
      v_share := FLOOR(v_room.prize_pool * v_pcts[v_r.rank_pos] / 100.0)::integer;
      v_paid_sum := v_paid_sum + v_share;
      IF v_share > 0 AND v_r.user_id IS NOT NULL THEN
        PERFORM public._sz_ludo_wallet_credit(
          v_r.user_id, v_share,
          'Ludo Rank #' || v_r.rank_pos || ' Prize (' || v_room.room_code || ')',
          'LUDO-R' || v_r.rank_pos || '-' || v_room.room_code,
          'winnings', 'winning',
          '🏅 Ludo Rank #' || v_r.rank_pos || '! +' || v_share || ' C',
          'You scored ' || COALESCE(v_r.score, 0) || ' pts (# ' || v_r.rank_pos || ') in ' || v_room.title || ' (' || v_room.room_code || ')! ' || v_share || ' PlayCoins credited.'
        );
        UPDATE public.ludo_players SET prize_won = v_share WHERE id = v_r.id;
        v_payout_lines := v_payout_lines || ' #' || v_r.rank_pos || ' ' || v_r.display_name || ' (+' || v_share || ' C)';
      END IF;
    END LOOP;

    -- Rank #1 gets exact remainder of 90% prize pool
    SELECT * INTO v_r FROM public.ludo_players WHERE room_id = p_room_id AND round_no = 1 AND rank_pos = 1 LIMIT 1;
    v_share := GREATEST(0, v_room.prize_pool - v_paid_sum);
    IF v_share > 0 AND v_r.user_id IS NOT NULL THEN
      PERFORM public._sz_ludo_wallet_credit(
        v_r.user_id, v_share,
        'Ludo Winner #1 Prize (' || v_room.room_code || ')',
        'LUDO-R1-' || v_room.room_code,
        'winnings', 'winning',
        '🏆 Ludo Champion #1! +' || v_share || ' C',
        'You finished #1 with ' || COALESCE(v_r.score, 0) || ' pts in ' || v_room.title || ' (' || v_room.room_code || ')! +' || v_share || ' PlayCoins credited.'
      );
      UPDATE public.ludo_players SET prize_won = v_share WHERE id = v_r.id;
      v_payout_lines := '#1 ' || v_r.display_name || ' (+' || v_share || ' C)' || v_payout_lines;
    END IF;

    UPDATE public.ludo_rooms SET prize_credited = true WHERE id = p_room_id;
  ELSIF v_winner_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
      v_winner_id,
      '🏆 Ludo Victory!',
      'You finished #1 in ' || v_room.title || ' (' || v_room.room_code || ')! Your win is live on the Ludo Leaderboard.',
      'match'
    );
  END IF;

  INSERT INTO public.ludo_messages (room_id, sender_name, message, is_system)
  VALUES (
    p_room_id,
    'ScrimZone Ludo',
    CASE WHEN v_payout_lines <> ''
      THEN '🏁 Match Ended! Winner: ' || v_winner_name || ' • Payouts: ' || v_payout_lines
      ELSE '🏁 Match Ended! #1 Winner: ' || v_winner_name || '!'
    END,
    true
  );

  RETURN jsonb_build_object('success', true, 'winner_user_id', v_winner_id, 'winner_name', v_winner_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public._sz_ludo_finish_table_internal(p_table_id uuid, p_winner_player_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tbl public.ludo_tables%ROWTYPE;
  v_win_p public.ludo_players%ROWTYPE;
  v_open_r1 integer := 0;
BEGIN
  SELECT * INTO v_tbl FROM public.ludo_tables WHERE id = p_table_id FOR UPDATE;
  IF NOT FOUND OR v_tbl.status = 'completed' THEN RETURN; END IF;
  SELECT * INTO v_win_p FROM public.ludo_players WHERE id = p_winner_player_id;
  IF NOT FOUND THEN RETURN; END IF;

  UPDATE public.ludo_tables
  SET status = 'completed',
      winner_seat = v_win_p.seat_index,
      winner_user_id = v_win_p.user_id,
      last_event = '🏆 ' || v_win_p.display_name || ' finished #1 on this board!',
      updated_at = now()
  WHERE id = p_table_id;

  SELECT COUNT(*) FILTER (WHERE status <> 'completed')
  INTO v_open_r1
  FROM public.ludo_tables
  WHERE room_id = v_tbl.room_id AND round_no = 1;

  IF v_open_r1 > 0 THEN
    INSERT INTO public.ludo_messages (room_id, table_id, sender_name, message, is_system)
    VALUES (v_tbl.room_id, p_table_id, 'ScrimZone Ludo', '🏁 Board ' || v_tbl.table_no || ' finished! Top scorer: ' || v_win_p.display_name || '. Waiting on other boards...', true);
    RETURN;
  END IF;

  PERFORM public._sz_ludo_finalize_room_internal(v_tbl.room_id, 'board_complete');
END;
$function$;

-- RPC called by ticker when match timer hits 00:00
CREATE OR REPLACE FUNCTION public.finish_zupee_ludo_on_timeout(p_room_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.ludo_rooms%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = p_room_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found.'; END IF;
  IF NOT public.is_ludo_room_member(p_room_id) THEN RAISE EXCEPTION 'Permission denied.'; END IF;
  IF v_room.status = 'completed' THEN
    RETURN jsonb_build_object('success', true, 'already_completed', true);
  END IF;
  IF v_room.status <> 'playing' THEN
    RETURN jsonb_build_object('success', false, 'status', v_room.status);
  END IF;
  IF v_room.match_ends_at IS NOT NULL AND now() < v_room.match_ends_at - interval '1 second' THEN
    RETURN jsonb_build_object('success', false, 'remaining_sec', GREATEST(0, CEIL(EXTRACT(EPOCH FROM (v_room.match_ends_at - now())))));
  END IF;
  RETURN public._sz_ludo_finalize_room_internal(p_room_id, 'time_up');
END;
$function$;

REVOKE ALL ON FUNCTION public.finish_zupee_ludo_on_timeout(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_zupee_ludo_on_timeout(uuid) TO authenticated;

-- Exact Zupee Move & Scoring Logic: +1/step, +56 Home, Capture Wipes Opponent Pawn Score
CREATE OR REPLACE FUNCTION public._sz_ludo_apply_move_internal(p_table ludo_tables, p_player ludo_players, p_token_idx integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_room public.ludo_rooms%ROWTYPE;
  v_tokens integer[];
  v_tscores integer[];
  v_pos integer;
  v_new_pos integer;
  v_dice integer := p_table.dice_value;
  v_offsets integer[] := ARRAY[0, 13, 26, 39];
  v_safe integer[] := ARRAY[0, 8, 13, 21, 26, 34, 39, 47];
  v_global integer;
  v_captured boolean := false;
  v_hit_other boolean := false;
  v_cap_names text := '';
  v_cap_lost integer := 0;
  v_other record;
  v_otok integer[];
  v_otsc integer[];
  v_k integer;
  v_other_global integer;
  v_won boolean := false;
  v_bonus boolean := false;
  v_next_seat integer;
  v_event text;
  v_pts integer := 0;
  v_home_cnt integer := 0;
BEGIN
  IF p_token_idx < 0 OR p_token_idx > 3 THEN RAISE EXCEPTION 'Invalid token index.'; END IF;

  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = p_table.room_id;

  -- Check if match timer already expired
  IF v_room.match_ends_at IS NOT NULL AND now() >= v_room.match_ends_at THEN
    PERFORM public._sz_ludo_finalize_room_internal(v_room.id, 'time_up');
    RETURN jsonb_build_object('success', true, 'won', true, 'time_up', true);
  END IF;

  SELECT array_agg((x::text)::int) INTO v_tokens FROM jsonb_array_elements(p_player.tokens) x;
  SELECT array_agg((x::text)::int) INTO v_tscores FROM jsonb_array_elements(COALESCE(p_player.token_scores, '[0,0,0,0]'::jsonb)) x;
  IF array_length(v_tscores, 1) IS DISTINCT FROM 4 THEN
    v_tscores := ARRAY[0,0,0,0];
  END IF;

  v_pos := v_tokens[p_token_idx + 1];
  IF v_pos < 0 THEN
    -- Legacy safety fallback if an old pre-Zupee room had -1
    IF v_dice <> 6 THEN RAISE EXCEPTION 'Need a 6 to move token from base.'; END IF;
    v_new_pos := 0;
    v_pts := 1;
  ELSE
    v_new_pos := v_pos + v_dice;
    IF v_new_pos > 56 THEN RAISE EXCEPTION 'Move exceeds Home finish.'; END IF;
    v_pts := v_dice;
  END IF;

  v_tokens[p_token_idx + 1] := v_new_pos;
  v_tscores[p_token_idx + 1] := COALESCE(v_tscores[p_token_idx + 1], 0) + v_pts;

  -- Capture check on non-safe track cells
  IF v_new_pos >= 0 AND v_new_pos <= 50 THEN
    v_global := (v_offsets[p_player.color_index + 1] + v_new_pos) % 52;
    IF NOT (v_global = ANY(v_safe)) THEN
      FOR v_other IN
        SELECT * FROM public.ludo_players
        WHERE table_id = p_table.id AND id <> p_player.id AND COALESCE(is_eliminated, false) = false
        FOR UPDATE
      LOOP
        v_hit_other := false;
        v_cap_lost := 0;
        SELECT array_agg((x::text)::int) INTO v_otok FROM jsonb_array_elements(v_other.tokens) x;
        SELECT array_agg((x::text)::int) INTO v_otsc FROM jsonb_array_elements(COALESCE(v_other.token_scores, '[0,0,0,0]'::jsonb)) x;
        IF array_length(v_otsc, 1) IS DISTINCT FROM 4 THEN
          v_otsc := ARRAY[0,0,0,0];
        END IF;

        FOR v_k IN 1..4 LOOP
          IF v_otok[v_k] >= 0 AND v_otok[v_k] <= 50 THEN
            v_other_global := (v_offsets[v_other.color_index + 1] + v_otok[v_k]) % 52;
            IF v_other_global = v_global THEN
              v_otok[v_k] := 0; -- Zupee Open Start reset to 0
              v_cap_lost := v_cap_lost + GREATEST(0, COALESCE(v_otsc[v_k], 0));
              v_otsc[v_k] := 0; -- Wipe accumulated pawn points!
              v_hit_other := true;
              v_captured := true;
              v_cap_names := v_other.display_name;
            END IF;
          END IF;
        END LOOP;

        IF v_hit_other THEN
          UPDATE public.ludo_players
          SET tokens = to_jsonb(v_otok),
              token_scores = to_jsonb(v_otsc),
              score = GREATEST(0, COALESCE(score, 0) - v_cap_lost)
          WHERE id = v_other.id;
        END IF;
      END LOOP;
    END IF;
  END IF;

  -- Zupee Home Bonus: +56 points when a pawn reaches Home (56)
  IF v_new_pos = 56 THEN
    v_pts := v_pts + 56;
    v_tscores[p_token_idx + 1] := COALESCE(v_tscores[p_token_idx + 1], 0) + 56;
  END IF;

  UPDATE public.ludo_players
  SET tokens = to_jsonb(v_tokens),
      token_scores = to_jsonb(v_tscores),
      score = COALESCE(score, 0) + v_pts
  WHERE id = p_player.id;

  SELECT COUNT(*) INTO v_home_cnt FROM unnest(v_tokens) t WHERE t = 56;
  v_won := (v_home_cnt >= 4);
  IF v_won THEN
    PERFORM public._sz_ludo_finish_table_internal(p_table.id, p_player.id);
    RETURN jsonb_build_object('success', true, 'won', true, 'new_pos', v_new_pos, 'captured', v_captured, 'pts', v_pts);
  END IF;

  v_bonus := (v_dice = 6) OR v_captured OR (v_new_pos = 56);
  IF v_bonus THEN
    v_next_seat := p_player.seat_index;
  ELSE
    v_next_seat := public._sz_ludo_next_seat(p_table.id, p_player.seat_index);
  END IF;

  v_event := p_player.display_name ||
    CASE WHEN v_captured THEN ' CUT ' || v_cap_names || '! (+Roll)'
         WHEN v_new_pos = 56 THEN ' HOME +56! (+Roll)'
         WHEN v_dice = 6 THEN ' +' || v_pts || ' pts (Rolled 6 • +Roll)'
         ELSE ' +' || v_pts || ' pts' END;

  UPDATE public.ludo_tables
  SET current_seat = v_next_seat,
      turn_phase = 'roll',
      dice_value = NULL,
      consecutive_sixes = CASE WHEN v_bonus AND v_dice = 6 THEN p_table.consecutive_sixes ELSE 0 END,
      turn_deadline_at = now() + interval '15 seconds',
      last_event = v_event,
      updated_at = now()
  WHERE id = p_table.id;

  RETURN jsonb_build_object('success', true, 'won', false, 'new_pos', v_new_pos, 'captured', v_captured, 'bonus_turn', v_bonus, 'pts', v_pts);
END;
$function$;

-- Update roll_ludo_dice for 15s turn timer & time-up check
CREATE OR REPLACE FUNCTION public.roll_ludo_dice(p_table_id uuid)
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
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_tbl FROM public.ludo_tables WHERE id = p_table_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ludo table not found.'; END IF;
  IF v_tbl.status <> 'playing' THEN RAISE EXCEPTION 'Table is not currently playing.'; END IF;

  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = v_tbl.room_id;
  IF v_room.match_ends_at IS NOT NULL AND now() >= v_room.match_ends_at THEN
    PERFORM public._sz_ludo_finalize_room_internal(v_room.id, 'time_up');
    RETURN jsonb_build_object('time_up', true, 'has_move', false);
  END IF;

  IF v_tbl.turn_phase <> 'roll' THEN RAISE EXCEPTION 'Move your token first.'; END IF;

  SELECT * INTO v_player FROM public.ludo_players
  WHERE table_id = p_table_id AND seat_index = v_tbl.current_seat AND COALESCE(is_eliminated, false) = false
  FOR UPDATE;

  IF NOT FOUND OR v_player.user_id <> v_uid THEN RAISE EXCEPTION 'Not your turn.'; END IF;

  v_dice := 1 + floor(random() * 6)::integer;
  v_sixes := CASE WHEN v_dice = 6 THEN v_tbl.consecutive_sixes + 1 ELSE 0 END;

  IF v_sixes >= 3 THEN
    v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
    UPDATE public.ludo_tables
    SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
        turn_deadline_at = now() + interval '15 seconds',
        last_event = v_player.display_name || ' rolled three 6s! Skipped.', updated_at = now()
    WHERE id = p_table_id;
    RETURN jsonb_build_object('dice', v_dice, 'has_move', false, 'triple_six', true);
  END IF;

  SELECT array_agg((x::text)::int) INTO v_tokens FROM jsonb_array_elements(v_player.tokens) x;
  FOR v_i IN 1..4 LOOP
    IF (v_tokens[v_i] = -1 AND v_dice = 6) OR (v_tokens[v_i] >= 0 AND v_tokens[v_i] + v_dice <= 56) THEN
      v_has_move := true;
    END IF;
  END LOOP;

  UPDATE public.ludo_players SET missed_turns = 0 WHERE id = v_player.id;

  IF NOT v_has_move THEN
    v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
    UPDATE public.ludo_tables
    SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
        turn_deadline_at = now() + interval '15 seconds',
        last_event = v_player.display_name || ' rolled ' || v_dice || ' — no move.', updated_at = now()
    WHERE id = p_table_id;
    RETURN jsonb_build_object('dice', v_dice, 'has_move', false, 'triple_six', false);
  END IF;

  UPDATE public.ludo_tables
  SET dice_value = v_dice, turn_phase = 'move', consecutive_sixes = v_sixes,
      turn_deadline_at = now() + interval '15 seconds',
      last_event = v_player.display_name || ' rolled ' || v_dice || '! Pick a pawn.', updated_at = now()
  WHERE id = p_table_id;

  RETURN jsonb_build_object('dice', v_dice, 'has_move', true, 'triple_six', false);
END;
$function$;

-- Upgrade Bot & Timeout AI for Zupee Open-Start + Capture High-Score Pawn Priority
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
    UPDATE public.ludo_players SET missed_turns = missed_turns + 1 WHERE id = v_player.id;
    IF v_player.missed_turns + 1 >= 3 THEN
      UPDATE public.ludo_players SET is_eliminated = true WHERE id = v_player.id;
      SELECT COUNT(*) INTO v_active_cnt FROM public.ludo_players WHERE table_id = p_table_id AND COALESCE(is_eliminated, false) = false;
      IF v_active_cnt <= 1 THEN
        SELECT id INTO v_survivor FROM public.ludo_players WHERE table_id = p_table_id AND COALESCE(is_eliminated, false) = false LIMIT 1;
        IF v_survivor IS NOT NULL THEN
          PERFORM public._sz_ludo_finish_table_internal(p_table_id, v_survivor);
          RETURN jsonb_build_object('acted', true, 'eliminated', true, 'finished', true);
        END IF;
      END IF;
      v_next_seat := public._sz_ludo_next_seat(p_table_id, v_tbl.current_seat);
      UPDATE public.ludo_tables
      SET current_seat = v_next_seat, turn_phase = 'roll', dice_value = NULL, consecutive_sixes = 0,
          turn_deadline_at = now() + interval '15 seconds',
          last_event = v_player.display_name || ' skipped 3x & eliminated.', updated_at = now()
      WHERE id = p_table_id;
      RETURN jsonb_build_object('acted', true, 'eliminated', true);
    END IF;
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

-- Cleanup stale rooms respects match_ends_at for timed Zupee rooms too
CREATE OR REPLACE FUNCTION public._sz_ludo_cleanup_stale_rooms()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_room record;
  v_lp record;
  v_total_score integer := 0;
  v_cleaned integer := 0;
BEGIN
  -- 1. Auto-expire & Auto-Refund waiting rooms past expires_at
  FOR v_room IN
    SELECT * FROM public.ludo_rooms
    WHERE status = 'waiting' AND expires_at IS NOT NULL AND now() >= expires_at
    FOR UPDATE SKIP LOCKED
  LOOP
    FOR v_lp IN
      SELECT * FROM public.ludo_players
      WHERE room_id = v_room.id AND round_no >= 1 AND COALESCE(is_bot, false) = false AND entry_paid > 0 AND user_id IS NOT NULL
    LOOP
      PERFORM public._sz_ludo_wallet_credit(
        v_lp.user_id, v_lp.entry_paid,
        'Auto-Refund: Ludo Lobby Expired (' || v_room.room_code || ')',
        'LUDO-EXP-' || v_room.room_code, 'refund', 'deposited',
        'Ludo Entry Auto-Refunded',
        v_lp.entry_paid || ' PlayCoins refunded automatically because room ' || v_room.room_code || ' did not start in time.'
      );
    END LOOP;

    UPDATE public.ludo_rooms SET status = 'cancelled', completed_at = now() WHERE id = v_room.id;
    v_cleaned := v_cleaned + 1;
  END LOOP;

  -- 2. Auto-resolve playing rooms whose match_ends_at or expires_at passed
  FOR v_room IN
    SELECT * FROM public.ludo_rooms
    WHERE status = 'playing'
      AND (
        (match_ends_at IS NOT NULL AND now() >= match_ends_at)
        OR (expires_at IS NOT NULL AND now() >= expires_at)
      )
    FOR UPDATE SKIP LOCKED
  LOOP
    SELECT COALESCE(SUM(COALESCE(score, 0)), 0) INTO v_total_score
    FROM public.ludo_players WHERE room_id = v_room.id AND round_no = 1;

    IF v_total_score = 0 AND v_room.match_type = 'paid' AND NOT COALESCE(v_room.prize_credited, false)
       AND (v_room.match_ends_at IS NULL OR now() >= COALESCE(v_room.expires_at, v_room.match_ends_at + interval '2 minutes')) THEN
      FOR v_lp IN
        SELECT * FROM public.ludo_players
        WHERE room_id = v_room.id AND round_no = 1 AND COALESCE(is_bot, false) = false AND entry_paid > 0 AND user_id IS NOT NULL
      LOOP
        PERFORM public._sz_ludo_wallet_credit(
          v_lp.user_id, v_lp.entry_paid,
          'Auto-Refund: Inactive Match (' || v_room.room_code || ')',
          'LUDO-IDLE-' || v_room.room_code, 'refund', 'deposited',
          'Ludo Entry Auto-Refunded',
          v_lp.entry_paid || ' PlayCoins refunded because no moves were played in room ' || v_room.room_code || '.'
        );
      END LOOP;
      UPDATE public.ludo_tables SET status = 'cancelled', updated_at = now() WHERE room_id = v_room.id AND status = 'playing';
      UPDATE public.ludo_rooms SET status = 'cancelled', completed_at = now() WHERE id = v_room.id;
    ELSE
      PERFORM public._sz_ludo_finalize_room_internal(v_room.id, 'time_up');
    END IF;
    v_cleaned := v_cleaned + 1;
  END LOOP;

  RETURN v_cleaned;
END;
$function$;

-- Zupee Public Matchmaker (supports 3m / 5m / 8m)
CREATE OR REPLACE FUNCTION public.join_or_create_zupee_ludo(
  p_match_type text DEFAULT 'free'::text,
  p_entry_fee integer DEFAULT 0,
  p_max_players integer DEFAULT 2,
  p_with_bot boolean DEFAULT false,
  p_duration_sec integer DEFAULT 300
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles%ROWTYPE;
  v_mtype text := lower(btrim(COALESCE(p_match_type, 'free')));
  v_fee integer := COALESCE(p_entry_fee, 0);
  v_max integer := CASE WHEN COALESCE(p_max_players, 2) = 4 THEN 4 ELSE 2 END;
  v_dur integer := CASE WHEN COALESCE(p_duration_sec, 300) IN (180, 300, 480) THEN COALESCE(p_duration_sec, 300) ELSE 300 END;
  v_room public.ludo_rooms%ROWTYPE;
  v_existing_room uuid;
  v_cur_cnt integer;
  v_name text;
  v_bot_names text[] := ARRAY['Bot Alpha', 'Bot Blaze', 'Bot Titan'];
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
  WHERE lp.user_id = v_uid AND lp.round_no >= 1 AND lr.status IN ('waiting', 'playing')
  ORDER BY lr.created_at DESC LIMIT 1;

  IF v_existing_room IS NOT NULL THEN
    RETURN jsonb_build_object('room_id', v_existing_room, 'resumed', true);
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_prof.full_name), ''), NULLIF(btrim(v_prof.in_game_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));

  IF NOT p_with_bot THEN
    SELECT lr.* INTO v_room
    FROM public.ludo_rooms lr
    WHERE lr.visibility = 'public'
      AND lr.status = 'waiting'
      AND lr.match_type = v_mtype
      AND lr.entry_fee = v_fee
      AND lr.max_players = v_max
      AND COALESCE(lr.duration_sec, 300) = v_dur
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
      'Supreme ' || ROUND(v_dur / 60.0)::integer || 'm • ' || CASE WHEN v_mtype = 'paid' THEN v_fee || ' C ' ELSE 'Free ' END || v_max || 'P',
      'public', v_mtype, v_fee, v_max, v_uid, now() + interval '3 minutes', 4, v_dur
    ) RETURNING * INTO v_room;
  END IF;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Ludo Supreme Entry (' || v_room.room_code || ')', 'LUDO-IN-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee);

  IF p_with_bot THEN
    FOR v_i IN 1..(v_max - 1) LOOP
      INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, entry_paid)
      VALUES (v_room.id, 1, NULL, true, v_bot_names[v_i], '', 0);
    END LOOP;
    PERFORM public._sz_ludo_start_room_internal(v_room.id);
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', true);
  END IF;

  SELECT COUNT(*) INTO v_cur_cnt FROM public.ludo_players WHERE room_id = v_room.id AND round_no = 1;
  IF v_cur_cnt >= v_room.max_players THEN
    PERFORM public._sz_ludo_start_room_internal(v_room.id);
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', true);
  END IF;

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', false, 'players', v_cur_cnt);
END;
$function$;

REVOKE ALL ON FUNCTION public.join_or_create_zupee_ludo(text, integer, integer, boolean, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_or_create_zupee_ludo(text, integer, integer, boolean, integer) TO authenticated;

-- Zupee Friends Room (2..12 players, single simultaneous timed match)
CREATE OR REPLACE FUNCTION public.create_friend_zupee_room(
  p_max_players integer DEFAULT 12,
  p_match_type text DEFAULT 'free'::text,
  p_entry_fee integer DEFAULT 0,
  p_title text DEFAULT 'Friends Ludo Supreme'::text,
  p_duration_sec integer DEFAULT 300
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles%ROWTYPE;
  v_mtype text := lower(btrim(COALESCE(p_match_type, 'free')));
  v_fee integer := COALESCE(p_entry_fee, 0);
  v_max integer := COALESCE(p_max_players, 12);
  v_dur integer := CASE WHEN COALESCE(p_duration_sec, 300) IN (180, 300, 480) THEN COALESCE(p_duration_sec, 300) ELSE 300 END;
  v_room public.ludo_rooms%ROWTYPE;
  v_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF v_max < 2 OR v_max > 12 THEN RAISE EXCEPTION 'Friends Ludo supports 2 to 12 players.'; END IF;
  IF v_mtype NOT IN ('free', 'paid') THEN RAISE EXCEPTION 'Invalid match type.'; END IF;

  PERFORM public._sz_ludo_cleanup_stale_rooms();

  IF v_mtype = 'free' THEN
    v_fee := 0;
  ELSIF v_fee NOT IN (10, 25, 50, 100) THEN
    RAISE EXCEPTION 'Allowed paid friend room entry fees: 10, 25, 50, or 100 PlayCoins.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_prof.full_name), ''), NULLIF(btrim(v_prof.in_game_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));

  INSERT INTO public.ludo_rooms (
    room_code, title, visibility, match_type, entry_fee, max_players, host_user_id, expires_at, win_tokens, duration_sec
  ) VALUES (
    public._sz_gen_ludo_code(),
    left(COALESCE(NULLIF(btrim(p_title), ''), 'Friends Ludo Supreme'), 50),
    'friends', v_mtype, v_fee, v_max, v_uid, now() + interval '10 minutes', 4, v_dur
  ) RETURNING * INTO v_room;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Friends Ludo Entry (' || v_room.room_code || ')', 'LUDO-IN-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee);

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'duration_sec', v_dur);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_friend_zupee_room(integer, text, integer, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_friend_zupee_room(integer, text, integer, text, integer) TO authenticated;
