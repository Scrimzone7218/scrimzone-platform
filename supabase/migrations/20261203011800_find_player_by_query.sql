-- Allow finding friends by exact Player ID, 10-digit Mobile Number, or Email (without exposing raw email/phone)

CREATE INDEX IF NOT EXISTS idx_profiles_lower_email
  ON public.profiles (lower(btrim(email)))
  WHERE email IS NOT NULL AND email <> '';

CREATE OR REPLACE FUNCTION public.find_player_by_query(p_query text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_raw text := btrim(COALESCE(p_query, ''));
  v_digits text;
  v_phone10 text;
  v_target public.profiles%ROWTYPE;
  v_fr public.friendships%ROWTYPE;
  v_br_matches bigint := 0;
  v_br_wins bigint := 0;
  v_ludo_matches bigint := 0;
  v_ludo_wins bigint := 0;
  v_rel_status text := 'none';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF v_raw = '' THEN RAISE EXCEPTION 'Enter a Player ID, Mobile Number, or Email.'; END IF;

  IF position('@' IN v_raw) > 1 THEN
    SELECT * INTO v_target
    FROM public.profiles
    WHERE lower(btrim(COALESCE(email, ''))) = lower(v_raw)
    LIMIT 1;
  ELSE
    v_digits := regexp_replace(v_raw, '\D', '', 'g');
    IF v_digits = '' THEN
      RAISE EXCEPTION 'Enter a valid Player ID, 10-digit Mobile Number, or Email.';
    END IF;
    IF length(v_digits) >= 10 THEN
      v_phone10 := right(v_digits, 10);
      SELECT * INTO v_target
      FROM public.profiles
      WHERE length(regexp_replace(COALESCE(phone, ''), '\D', '', 'g')) >= 10
        AND right(regexp_replace(COALESCE(phone, ''), '\D', '', 'g'), 10) = v_phone10
      ORDER BY created_at ASC
      LIMIT 1;
    ELSE
      SELECT * INTO v_target
      FROM public.profiles
      WHERE display_id = v_digits::bigint
      LIMIT 1;
    END IF;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  IF v_target.id = v_uid THEN
    RETURN jsonb_build_object(
      'found', true,
      'is_self', true,
      'id', v_target.id,
      'display_id', v_target.display_id,
      'full_name', COALESCE(NULLIF(btrim(v_target.full_name), ''), 'Player'),
      'in_game_name', COALESCE(v_target.in_game_name, ''),
      'avatar_url', COALESCE(v_target.avatar_url, '')
    );
  END IF;

  SELECT * INTO v_fr
  FROM public.friendships
  WHERE LEAST(requester_id, addressee_id) = LEAST(v_uid, v_target.id)
    AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, v_target.id)
  LIMIT 1;

  IF FOUND THEN
    IF v_fr.status = 'accepted' THEN v_rel_status := 'accepted';
    ELSIF v_fr.status = 'pending' THEN
      v_rel_status := CASE WHEN v_fr.requester_id = v_uid THEN 'pending_sent' ELSE 'pending_received' END;
    ELSE v_rel_status := v_fr.status;
    END IF;
  END IF;

  SELECT COUNT(DISTINCT te.tournament_id), COUNT(*) FILTER (WHERE COALESCE(te.rank_pos, 0) = 1)
  INTO v_br_matches, v_br_wins
  FROM public.tournament_entries te
  JOIN public.tournaments t ON t.id = te.tournament_id
  WHERE te.user_id = v_target.id AND t.status = 'Completed';

  SELECT COUNT(DISTINCT lp.room_id), COUNT(DISTINCT lr.id) FILTER (WHERE lr.winner_user_id = v_target.id)
  INTO v_ludo_matches, v_ludo_wins
  FROM public.ludo_players lp
  JOIN public.ludo_rooms lr ON lr.id = lp.room_id
  WHERE lp.user_id = v_target.id AND lr.status = 'completed';

  RETURN jsonb_build_object(
    'found', true,
    'is_self', false,
    'id', v_target.id,
    'display_id', v_target.display_id,
    'full_name', COALESCE(NULLIF(btrim(v_target.full_name), ''), 'Player'),
    'in_game_name', COALESCE(v_target.in_game_name, ''),
    'avatar_url', COALESCE(v_target.avatar_url, ''),
    'total_winnings', COALESCE(v_target.total_winnings, 0),
    'matches_played', v_br_matches + v_ludo_matches,
    'wins_count', v_br_wins + v_ludo_wins,
    'ludo_wins', v_ludo_wins,
    'is_banned', COALESCE(v_target.is_banned, false),
    'friendship_id', v_fr.id,
    'friendship_status', v_rel_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.find_player_by_query(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_player_by_query(text) TO authenticated;
