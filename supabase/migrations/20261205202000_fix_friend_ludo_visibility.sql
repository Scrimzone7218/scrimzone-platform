CREATE OR REPLACE FUNCTION public.create_friend_ludo_room(
  p_match_type text DEFAULT 'free',
  p_entry_fee integer DEFAULT 0,
  p_max_players integer DEFAULT 2,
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
  v_existing_room uuid;
  v_room public.ludo_rooms%ROWTYPE;
  v_name text;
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

  SELECT lr.id INTO v_existing_room
  FROM public.ludo_players lp
  JOIN public.ludo_rooms lr ON lr.id = lp.room_id
  WHERE lp.user_id = v_uid
    AND lp.round_no >= 1
    AND COALESCE(lp.is_eliminated, false) = false
    AND lr.status IN ('waiting', 'playing')
  ORDER BY lr.created_at DESC LIMIT 1;

  IF v_existing_room IS NOT NULL THEN
    RETURN jsonb_build_object('room_id', v_existing_room, 'resumed', true);
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_prof.in_game_name), ''), NULLIF(btrim(v_prof.full_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));

  INSERT INTO public.ludo_rooms (
    room_code, title, visibility, match_type, entry_fee, max_players, host_user_id, expires_at, win_tokens, duration_sec
  ) VALUES (
    public._sz_gen_ludo_code(),
    'Friends ' || v_max || 'P Ludo',
    'friends', v_mtype, v_fee, v_max, v_uid, now() + interval '5 minutes', 4, v_dur
  ) RETURNING * INTO v_room;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Ludo Friends Entry (' || v_room.room_code || ')', 'LUDO-IN-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid, free_rerolls_left)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee, v_rerolls);

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', false);
END;
$function$;
