-- Clean Slate Option B:
-- 1. Remove ludo_messages dependencies from active Play Store Ludo finalizers
-- 2. Drop all Friends tables, ludo_messages table, and old/Friends RPCs
-- 3. Truncate stale Ludo testing data and rename LUDO KING game card -> Ludo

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
          'You scored ' || COALESCE(v_r.score, 0) || ' pts (#' || v_r.rank_pos || ') in ' || v_room.title || ' (' || v_room.room_code || ')! ' || v_share || ' PlayCoins credited.'
        );
        UPDATE public.ludo_players SET prize_won = v_share WHERE id = v_r.id;
      END IF;
    END LOOP;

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
    END IF;

    UPDATE public.ludo_rooms SET prize_credited = true WHERE id = p_room_id;
  ELSIF v_winner_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
      v_winner_id,
      '🏆 Ludo Victory!',
      'You finished #1 in ' || v_room.title || ' (' || v_room.room_code || ')!',
      'match'
    );
  END IF;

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

  IF v_open_r1 > 0 THEN RETURN; END IF;

  PERFORM public._sz_ludo_finalize_room_internal(v_tbl.room_id, 'board_complete');
END;
$function$;

-- Drop Friends RPCs
DROP FUNCTION IF EXISTS public.add_friend_group_member(uuid, uuid);
DROP FUNCTION IF EXISTS public.create_friend_group(text, uuid[]);
DROP FUNCTION IF EXISTS public.find_player_by_display_id(integer);
DROP FUNCTION IF EXISTS public.find_player_by_query(text);
DROP FUNCTION IF EXISTS public.get_friend_profile_details(uuid);
DROP FUNCTION IF EXISTS public.get_my_friend_groups();
DROP FUNCTION IF EXISTS public.get_my_friends_bundle();
DROP FUNCTION IF EXISTS public.is_friend_group_member(uuid);
DROP FUNCTION IF EXISTS public.leave_friend_group(uuid);
DROP FUNCTION IF EXISTS public.mark_friend_dms_read(uuid);
DROP FUNCTION IF EXISTS public.respond_friend_request(uuid, text);
DROP FUNCTION IF EXISTS public.send_friend_dm(uuid, text, text);
DROP FUNCTION IF EXISTS public.send_friend_dm_v2(uuid, text, text, uuid);
DROP FUNCTION IF EXISTS public.send_friend_request_by_id(integer);
DROP FUNCTION IF EXISTS public.send_group_message(uuid, text, text, uuid);

-- Drop Old Ludo & Lobby RPCs
DROP FUNCTION IF EXISTS public.create_friend_ludo_room(integer, text, integer, text);
DROP FUNCTION IF EXISTS public.create_friend_ludo_room_v2(integer, text, integer, text, integer);
DROP FUNCTION IF EXISTS public.create_friend_zupee_room(integer, text, integer, text, integer);
DROP FUNCTION IF EXISTS public.join_friend_ludo_room(text);
DROP FUNCTION IF EXISTS public.join_or_create_public_ludo(text, integer, integer, boolean);
DROP FUNCTION IF EXISTS public.join_or_create_public_ludo_v2(text, integer, integer, boolean, integer);
DROP FUNCTION IF EXISTS public.leave_waiting_ludo_room(uuid);
DROP FUNCTION IF EXISTS public.send_ludo_message(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.start_friend_ludo_room(uuid);
DROP FUNCTION IF EXISTS public.sync_ludo_lobby();

-- Drop Friends & ludo_messages Tables
DROP TABLE IF EXISTS public.friend_group_messages CASCADE;
DROP TABLE IF EXISTS public.friend_group_members CASCADE;
DROP TABLE IF EXISTS public.friend_groups CASCADE;
DROP TABLE IF EXISTS public.friend_messages CASCADE;
DROP TABLE IF EXISTS public.friendships CASCADE;
DROP TABLE IF EXISTS public.ludo_messages CASCADE;

-- Clean stale Ludo test matches and update game_card metadata
TRUNCATE public.ludo_tables, public.ludo_players, public.ludo_rooms CASCADE;
UPDATE public.game_cards SET name = 'Ludo', tag = 'PLAY STORE' WHERE upper(game_type) = 'LUDO';
