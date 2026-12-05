-- ============================================================================
-- FIX SOCIAL CHAT SCHEMA MISMATCHES, NOTIFICATIONS CHECK, AND SOLO/DUO/SQUAD
-- SLOT BOOKING & SEAT LOCKS (MAX 2 HOLDS PER PLAYER PER MATCH)
-- ============================================================================

-- 1. Ensure notifications_type_check accepts 'social' and 'ludo'
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('info', 'match', 'wallet', 'promo', 'social', 'ludo'));

-- 2. Ensure friend_messages has optional invite_id alongside existing message & tour_id columns
ALTER TABLE public.friend_messages
  ADD COLUMN IF NOT EXISTS invite_id uuid REFERENCES public.game_invites(id) ON DELETE SET NULL;

-- 3. Make find_players_for_friends consistent across all search modes
CREATE OR REPLACE FUNCTION public.find_players_for_friends(p_query text)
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
  v_rows jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF char_length(v_raw) < 1 THEN
    RETURN jsonb_build_object('results', '[]'::jsonb);
  END IF;

  IF position('@' IN v_raw) > 1 THEN
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb) INTO v_rows
    FROM (
      SELECT
        p.id,
        p.display_id,
        COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS full_name,
        COALESCE(p.in_game_name, '') AS in_game_name,
        COALESCE(p.avatar_url, '') AS avatar_url,
        (p.last_seen_at IS NOT NULL AND p.last_seen_at > now() - interval '3 minutes') AS is_online,
        CASE
          WHEN f.id IS NULL THEN 'none'
          WHEN f.status = 'accepted' THEN 'accepted'
          WHEN f.status = 'pending' AND f.requester_id = v_uid THEN 'pending_sent'
          WHEN f.status = 'pending' AND f.addressee_id = v_uid THEN 'pending_received'
          WHEN f.status = 'rejected' THEN 'none'
          ELSE f.status
        END AS friendship_status,
        f.id AS friendship_id
      FROM public.profiles p
      LEFT JOIN public.friendships f
        ON LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, p.id)
       AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, p.id)
      WHERE p.id <> v_uid
        AND COALESCE(p.is_banned, false) = false
        AND lower(btrim(COALESCE(p.email, ''))) = lower(v_raw)
      LIMIT 1
    ) q;
    RETURN jsonb_build_object('results', v_rows);
  END IF;

  v_digits := regexp_replace(v_raw, '\D', '', 'g');
  IF v_raw ~ '^[#\s0-9+-]+$' AND v_digits <> '' THEN
    IF length(v_digits) >= 10 THEN
      v_phone10 := right(v_digits, 10);
      SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb) INTO v_rows
      FROM (
        SELECT
          p.id,
          p.display_id,
          COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS full_name,
          COALESCE(p.in_game_name, '') AS in_game_name,
          COALESCE(p.avatar_url, '') AS avatar_url,
          (p.last_seen_at IS NOT NULL AND p.last_seen_at > now() - interval '3 minutes') AS is_online,
          CASE
            WHEN f.id IS NULL THEN 'none'
            WHEN f.status = 'accepted' THEN 'accepted'
            WHEN f.status = 'pending' AND f.requester_id = v_uid THEN 'pending_sent'
            WHEN f.status = 'pending' AND f.addressee_id = v_uid THEN 'pending_received'
            WHEN f.status = 'rejected' THEN 'none'
            ELSE f.status
          END AS friendship_status,
          f.id AS friendship_id
        FROM public.profiles p
        LEFT JOIN public.friendships f
          ON LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, p.id)
         AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, p.id)
        WHERE p.id <> v_uid
          AND COALESCE(p.is_banned, false) = false
          AND length(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g')) >= 10
          AND right(regexp_replace(COALESCE(p.phone, ''), '\D', '', 'g'), 10) = v_phone10
        LIMIT 1
      ) q;
    ELSE
      SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb) INTO v_rows
      FROM (
        SELECT
          p.id,
          p.display_id,
          COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS full_name,
          COALESCE(p.in_game_name, '') AS in_game_name,
          COALESCE(p.avatar_url, '') AS avatar_url,
          (p.last_seen_at IS NOT NULL AND p.last_seen_at > now() - interval '3 minutes') AS is_online,
          CASE
            WHEN f.id IS NULL THEN 'none'
            WHEN f.status = 'accepted' THEN 'accepted'
            WHEN f.status = 'pending' AND f.requester_id = v_uid THEN 'pending_sent'
            WHEN f.status = 'pending' AND f.addressee_id = v_uid THEN 'pending_received'
            WHEN f.status = 'rejected' THEN 'none'
            ELSE f.status
          END AS friendship_status,
          f.id AS friendship_id
        FROM public.profiles p
        LEFT JOIN public.friendships f
          ON LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, p.id)
         AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, p.id)
        WHERE p.id <> v_uid
          AND COALESCE(p.is_banned, false) = false
          AND p.display_id = v_digits::bigint
        LIMIT 1
      ) q;
    END IF;
    RETURN jsonb_build_object('results', v_rows);
  END IF;

  IF char_length(v_raw) < 2 THEN
    RETURN jsonb_build_object('results', '[]'::jsonb);
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT
      p.id,
      p.display_id,
      COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS full_name,
      COALESCE(p.in_game_name, '') AS in_game_name,
      COALESCE(p.avatar_url, '') AS avatar_url,
      (p.last_seen_at IS NOT NULL AND p.last_seen_at > now() - interval '3 minutes') AS is_online,
      CASE
        WHEN f.id IS NULL THEN 'none'
        WHEN f.status = 'accepted' THEN 'accepted'
        WHEN f.status = 'pending' AND f.requester_id = v_uid THEN 'pending_sent'
        WHEN f.status = 'pending' AND f.addressee_id = v_uid THEN 'pending_received'
        WHEN f.status = 'rejected' THEN 'none'
        ELSE f.status
      END AS friendship_status,
      f.id AS friendship_id
    FROM public.profiles p
    LEFT JOIN public.friendships f
      ON LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, p.id)
     AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, p.id)
    WHERE p.id <> v_uid
      AND COALESCE(p.is_banned, false) = false
      AND COALESCE(p.role, 'player') NOT IN ('super_admin', 'staff')
      AND (
        COALESCE(p.full_name, '') ILIKE '%' || v_raw || '%'
        OR COALESCE(p.in_game_name, '') ILIKE '%' || v_raw || '%'
      )
    ORDER BY (p.last_seen_at IS NOT NULL AND p.last_seen_at > now() - interval '3 minutes') DESC, p.created_at DESC
    LIMIT 10
  ) q;

  RETURN jsonb_build_object('results', v_rows);
END;
$function$;

-- 4. Fix send_friend_request (handles previously rejected rows & valid notification type)
CREATE OR REPLACE FUNCTION public.send_friend_request(p_target_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_existing public.friendships%ROWTYPE;
  v_me_name text;
  v_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF p_target_id IS NULL OR p_target_id = v_uid THEN RAISE EXCEPTION 'Invalid player.'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_target_id AND COALESCE(is_banned, false) = false) THEN
    RAISE EXCEPTION 'Player not found.';
  END IF;

  SELECT * INTO v_existing
  FROM public.friendships
  WHERE LEAST(requester_id, addressee_id) = LEAST(v_uid, p_target_id)
    AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, p_target_id)
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.status = 'accepted' THEN
      RETURN jsonb_build_object('success', true, 'status', 'accepted', 'friendship_id', v_existing.id);
    ELSIF v_existing.status = 'pending' AND v_existing.addressee_id = v_uid THEN
      UPDATE public.friendships SET status = 'accepted', updated_at = now() WHERE id = v_existing.id;
      RETURN jsonb_build_object('success', true, 'status', 'accepted', 'friendship_id', v_existing.id);
    ELSIF v_existing.status = 'pending' THEN
      RETURN jsonb_build_object('success', true, 'status', 'pending_sent', 'friendship_id', v_existing.id);
    ELSIF v_existing.status = 'rejected' THEN
      UPDATE public.friendships
      SET requester_id = v_uid, addressee_id = p_target_id, status = 'pending', updated_at = now()
      WHERE id = v_existing.id;
      v_id := v_existing.id;
    ELSE
      RAISE EXCEPTION 'Cannot send friend request to this user.';
    END IF;
  ELSE
    INSERT INTO public.friendships (requester_id, addressee_id, status)
    VALUES (v_uid, p_target_id, 'pending')
    RETURNING id INTO v_id;
  END IF;

  SELECT COALESCE(NULLIF(btrim(full_name), ''), 'A player') INTO v_me_name FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.notifications (user_id, title, message, type, created_by)
  VALUES (p_target_id, 'New Friend Request', v_me_name || ' wants to connect with you on ScrimZone!', 'social', v_uid);

  RETURN jsonb_build_object('success', true, 'status', 'pending_sent', 'friendship_id', v_id);
END;
$function$;

-- 5. Fix get_social_hub_state (use friend_messages.message instead of fm.body)
CREATE OR REPLACE FUNCTION public.get_social_hub_state()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_friends jsonb := '[]'::jsonb;
  v_requests jsonb := '[]'::jsonb;
  v_invites jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;

  UPDATE public.game_invites
  SET status = 'expired'
  WHERE status = 'pending' AND hold_expires_at <= now();

  SELECT COALESCE(jsonb_agg(row_to_json(f_row)), '[]'::jsonb) INTO v_friends
  FROM (
    SELECT
      fr.id AS friendship_id,
      p.id AS friend_id,
      p.display_id,
      COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS full_name,
      COALESCE(p.in_game_name, '') AS in_game_name,
      COALESCE(p.avatar_url, '') AS avatar_url,
      (p.last_seen_at IS NOT NULL AND p.last_seen_at > now() - interval '3 minutes') AS is_online,
      p.last_seen_at,
      (
        SELECT COUNT(*) FROM public.friend_messages fm
        WHERE fm.sender_id = p.id AND fm.receiver_id = v_uid AND fm.is_read = false
      ) AS unread_count,
      (
        SELECT fm.message FROM public.friend_messages fm
        WHERE (fm.sender_id = v_uid AND fm.receiver_id = p.id)
           OR (fm.sender_id = p.id AND fm.receiver_id = v_uid)
        ORDER BY fm.created_at DESC LIMIT 1
      ) AS last_message,
      (
        SELECT fm.created_at FROM public.friend_messages fm
        WHERE (fm.sender_id = v_uid AND fm.receiver_id = p.id)
           OR (fm.sender_id = p.id AND fm.receiver_id = v_uid)
        ORDER BY fm.created_at DESC LIMIT 1
      ) AS last_message_at
    FROM public.friendships fr
    JOIN public.profiles p
      ON p.id = CASE WHEN fr.requester_id = v_uid THEN fr.addressee_id ELSE fr.requester_id END
    WHERE fr.status = 'accepted'
      AND (fr.requester_id = v_uid OR fr.addressee_id = v_uid)
    ORDER BY last_message_at DESC NULLS LAST, is_online DESC, p.full_name ASC
  ) f_row;

  SELECT COALESCE(jsonb_agg(row_to_json(r_row)), '[]'::jsonb) INTO v_requests
  FROM (
    SELECT
      fr.id AS friendship_id,
      CASE WHEN fr.requester_id = v_uid THEN 'outgoing' ELSE 'incoming' END AS direction,
      p.id AS user_id,
      p.display_id,
      COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS full_name,
      COALESCE(p.in_game_name, '') AS in_game_name,
      COALESCE(p.avatar_url, '') AS avatar_url,
      fr.created_at
    FROM public.friendships fr
    JOIN public.profiles p
      ON p.id = CASE WHEN fr.requester_id = v_uid THEN fr.addressee_id ELSE fr.requester_id END
    WHERE fr.status = 'pending'
      AND (fr.requester_id = v_uid OR fr.addressee_id = v_uid)
    ORDER BY fr.created_at DESC
  ) r_row;

  SELECT COALESCE(jsonb_agg(row_to_json(i_row)), '[]'::jsonb) INTO v_invites
  FROM (
    SELECT
      gi.id,
      gi.game_engine,
      gi.target_id,
      gi.seat_id,
      gi.entry_fee,
      gi.hold_expires_at,
      gi.status,
      gi.created_at,
      CASE WHEN gi.requester_id = v_uid THEN 'outgoing' ELSE 'incoming' END AS direction,
      p.id AS peer_id,
      COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS peer_name,
      COALESCE(p.avatar_url, '') AS peer_avatar,
      CASE
        WHEN gi.game_engine = 'ludo' THEN (SELECT lr.title FROM public.ludo_rooms lr WHERE lr.id = gi.target_id)
        ELSE (SELECT t.title FROM public.tournaments t WHERE t.id = gi.target_id)
      END AS target_title,
      CASE
        WHEN gi.game_engine = 'ludo' THEN (SELECT lr.room_code FROM public.ludo_rooms lr WHERE lr.id = gi.target_id)
        ELSE ''
      END AS ludo_room_code,
      CASE
        WHEN gi.game_engine = 'ludo' THEN (SELECT lr.status FROM public.ludo_rooms lr WHERE lr.id = gi.target_id)
        ELSE (SELECT t.status FROM public.tournaments t WHERE t.id = gi.target_id)
      END AS target_status
    FROM public.game_invites gi
    JOIN public.profiles p
      ON p.id = CASE WHEN gi.requester_id = v_uid THEN gi.invited_user_id ELSE gi.requester_id END
    WHERE gi.status = 'pending'
      AND gi.hold_expires_at > now()
      AND (gi.requester_id = v_uid OR gi.invited_user_id = v_uid)
    ORDER BY gi.created_at DESC
  ) i_row;

  RETURN jsonb_build_object(
    'friends', v_friends,
    'requests', v_requests,
    'invites', v_invites
  );
END;
$function$;

-- 6. Fix send_friend_message (use message column)
CREATE OR REPLACE FUNCTION public.send_friend_message(p_friend_id uuid, p_body text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_msg text := btrim(COALESCE(p_body, ''));
  v_row public.friend_messages%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF p_friend_id IS NULL OR p_friend_id = v_uid THEN RAISE EXCEPTION 'Invalid friend.'; END IF;
  IF char_length(v_msg) < 1 OR char_length(v_msg) > 600 THEN
    RAISE EXCEPTION 'Message must be 1 to 600 characters.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND LEAST(requester_id, addressee_id) = LEAST(v_uid, p_friend_id)
      AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, p_friend_id)
  ) THEN
    RAISE EXCEPTION 'You can only message accepted friends.';
  END IF;

  INSERT INTO public.friend_messages (sender_id, receiver_id, message)
  VALUES (v_uid, p_friend_id, v_msg)
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('success', true, 'id', v_row.id, 'created_at', v_row.created_at);
END;
$function$;

-- 7. Fix invite_friend_to_ludo_room (use friend_messages.message + invite_room_code)
CREATE OR REPLACE FUNCTION public.invite_friend_to_ludo_room(p_room_id uuid, p_friend_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.ludo_rooms%ROWTYPE;
  v_id uuid;
  v_me_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF p_friend_id IS NULL OR p_friend_id = v_uid THEN RAISE EXCEPTION 'Select a valid friend.'; END IF;

  SELECT * INTO v_room FROM public.ludo_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND OR v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'Ludo waiting room is no longer open.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.ludo_players WHERE room_id = p_room_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Only room participants can invite friends.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND LEAST(requester_id, addressee_id) = LEAST(v_uid, p_friend_id)
      AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, p_friend_id)
  ) THEN
    RAISE EXCEPTION 'You can only invite accepted friends.';
  END IF;

  INSERT INTO public.game_invites (
    game_engine, target_id, seat_id, requester_id, invited_user_id, entry_fee, hold_expires_at, status
  ) VALUES (
    'ludo',
    p_room_id,
    '',
    v_uid,
    p_friend_id,
    COALESCE(v_room.entry_fee, 0),
    COALESCE(v_room.expires_at, now() + interval '5 minutes'),
    'pending'
  ) RETURNING id INTO v_id;

  SELECT COALESCE(NULLIF(btrim(full_name), ''), 'A friend') INTO v_me_name FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.friend_messages (sender_id, receiver_id, message, invite_room_code, invite_id)
  VALUES (
    v_uid,
    p_friend_id,
    '🎲 Join my ' || v_room.title || ' (' || CASE WHEN COALESCE(v_room.entry_fee, 0) > 0 THEN v_room.entry_fee || ' C' ELSE 'FREE' END || ')! Room Code: ' || v_room.room_code,
    v_room.room_code,
    v_id
  );

  INSERT INTO public.notifications (user_id, title, message, type, created_by)
  VALUES (
    p_friend_id,
    'Ludo Friend Invite',
    v_me_name || ' invited you to ' || v_room.title || ' (' || CASE WHEN COALESCE(v_room.entry_fee, 0) > 0 THEN v_room.entry_fee || ' C' ELSE 'FREE' END || '). Open Chat -> Invites to join!',
    'ludo',
    v_uid
  );

  RETURN jsonb_build_object('success', true, 'invite_id', v_id, 'room_code', v_room.room_code);
END;
$function$;

-- 8. Fix hold_tournament_slot_for_friend:
--    - Supports SOLO, DUO & SQUAD custom slot grids (total_slots > 0)
--    - Strictly enforces MAX 2 HOLDS per user per match
--    - Validates seat_id format & total_slots bounds
--    - Computes start time from starts_at OR (match_date + match_time in IST) for 15-min lock
--    - Inserts into friend_messages using message + tour_id + invite_id
CREATE OR REPLACE FUNCTION public.hold_tournament_slot_for_friend(
  p_tournament_id uuid,
  p_seat_id text,
  p_friend_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_tour public.tournaments%ROWTYPE;
  v_mode text;
  v_team_size integer := 1;
  v_seat text := upper(btrim(COALESCE(p_seat_id, '')));
  v_seat_num integer := 0;
  v_team_num integer := 0;
  v_letter text;
  v_letter_idx integer := 0;
  v_team_prefix text;
  v_start_at timestamptz;
  v_active_holds integer := 0;
  v_user_holds integer := 0;
  v_last_exp timestamptz;
  v_exp timestamptz := now() + interval '3 minutes';
  v_id uuid;
  v_me_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF p_friend_id IS NULL OR p_friend_id = v_uid THEN RAISE EXCEPTION 'Select a valid friend.'; END IF;
  IF v_seat = '' THEN RAISE EXCEPTION 'Select a valid seat.'; END IF;

  UPDATE public.game_invites
  SET status = 'expired'
  WHERE target_id = p_tournament_id
    AND game_engine <> 'ludo'
    AND status = 'pending'
    AND hold_expires_at <= now();

  SELECT * INTO v_tour FROM public.tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND OR v_tour.status <> 'Upcoming' THEN
    RAISE EXCEPTION 'Match is not open for slot holds.';
  END IF;
  IF COALESCE(v_tour.total_slots, 0) <= 0 THEN
    RAISE EXCEPTION 'Slot hold is only available on fixed-slot custom rooms.';
  END IF;

  v_mode := upper(COALESCE(v_tour.mode, 'SOLO'));
  v_team_size := CASE WHEN v_mode = 'SQUAD' THEN 4 WHEN v_mode = 'DUO' THEN 2 ELSE 1 END;

  -- Validate seat format & bounds against tournament mode & total_slots
  IF v_mode = 'SOLO' THEN
    IF v_seat !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Invalid Solo seat ID.';
    END IF;
    v_seat_num := v_seat::integer;
    IF v_seat_num < 1 OR v_seat_num > v_tour.total_slots THEN
      RAISE EXCEPTION 'Seat % is outside this match slot range.', v_seat;
    END IF;
  ELSE
    IF v_seat !~ '^T[0-9]+-[A-D]$' THEN
      RAISE EXCEPTION 'Invalid team seat ID.';
    END IF;
    v_team_num := substring(v_seat FROM '^T([0-9]+)-')::integer;
    v_letter := substring(v_seat FROM '-([A-D])$');
    v_letter_idx := CASE v_letter WHEN 'A' THEN 1 WHEN 'B' THEN 2 WHEN 'C' THEN 3 WHEN 'D' THEN 4 ELSE 99 END;
    IF v_letter_idx > v_team_size OR ((v_team_num - 1) * v_team_size + v_letter_idx) > v_tour.total_slots OR v_team_num < 1 THEN
      RAISE EXCEPTION 'Seat % is outside this % match slot range.', v_seat, v_mode;
    END IF;
  END IF;

  -- Disallow holds within final 15 mins of scheduled start (supports both starts_at & IST match_date+match_time)
  v_start_at := v_tour.starts_at;
  IF v_start_at IS NULL AND v_tour.match_date IS NOT NULL AND btrim(COALESCE(v_tour.match_time, '')) ~ '^[0-9]{1,2}:[0-9]{2}' THEN
    BEGIN
      v_start_at := ((v_tour.match_date::text || ' ' || left(btrim(v_tour.match_time), 5))::timestamp AT TIME ZONE 'Asia/Kolkata');
    EXCEPTION WHEN OTHERS THEN
      v_start_at := NULL;
    END;
  END IF;
  IF v_start_at IS NOT NULL AND v_start_at <= now() + interval '15 minutes' THEN
    RAISE EXCEPTION 'Less than 15 mins left — slot holds are locked for fair last-minute joins.';
  END IF;

  -- Check accepted friendship
  IF NOT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND LEAST(requester_id, addressee_id) = LEAST(v_uid, p_friend_id)
      AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, p_friend_id)
  ) THEN
    RAISE EXCEPTION 'You can only hold slots for accepted friends.';
  END IF;

  -- Caller must already own at least 1 seat in this match (same team for DUO/SQUAD, or any seat for SOLO)
  IF v_mode = 'SOLO' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.tournament_entries
      WHERE tournament_id = p_tournament_id AND user_id = v_uid
    ) THEN
      RAISE EXCEPTION 'Book your own Solo slot first before holding a slot for a friend.';
    END IF;
  ELSE
    v_team_prefix := regexp_replace(v_seat, '-[A-D]$', '-');
    IF NOT EXISTS (
      SELECT 1 FROM public.tournament_entries
      WHERE tournament_id = p_tournament_id
        AND user_id = v_uid
        AND seat_id LIKE v_team_prefix || '%'
    ) THEN
      RAISE EXCEPTION 'Book at least 1 seat in this team first before holding a teammate seat.';
    END IF;
  END IF;

  -- Seat must not already be booked or actively held
  IF EXISTS (
    SELECT 1 FROM public.tournament_entries
    WHERE tournament_id = p_tournament_id AND seat_id = v_seat
  ) THEN
    RAISE EXCEPTION 'Slot % is already booked.', v_seat;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.game_invites
    WHERE target_id = p_tournament_id
      AND game_engine <> 'ludo'
      AND seat_id = v_seat
      AND status = 'pending'
      AND hold_expires_at > now()
  ) THEN
    RAISE EXCEPTION 'Slot % is already temporarily held.', v_seat;
  END IF;

  -- Ensure holding does not exceed remaining match capacity
  SELECT COUNT(*) INTO v_active_holds
  FROM public.game_invites gi
  WHERE gi.target_id = p_tournament_id
    AND gi.game_engine <> 'ludo'
    AND gi.status = 'pending'
    AND gi.hold_expires_at > now()
    AND NOT EXISTS (
      SELECT 1 FROM public.tournament_entries te
      WHERE te.tournament_id = p_tournament_id AND te.seat_id = gi.seat_id
    );
  IF (COALESCE(v_tour.filled_slots, 0) + v_active_holds + 1) > v_tour.total_slots THEN
    RAISE EXCEPTION 'No open unheld slots left in this match.';
  END IF;

  -- Strict limit: a player can hold seats only MAX 2 TIMES per match
  SELECT COUNT(*) INTO v_user_holds
  FROM public.game_invites
  WHERE target_id = p_tournament_id
    AND game_engine <> 'ludo'
    AND requester_id = v_uid;
  IF v_user_holds >= 2 THEN
    RAISE EXCEPTION 'Max 2 slot holds allowed per player in a match.';
  END IF;

  -- 30s cooldown before re-holding an expired seat
  SELECT MAX(hold_expires_at) INTO v_last_exp
  FROM public.game_invites
  WHERE target_id = p_tournament_id
    AND game_engine <> 'ludo'
    AND requester_id = v_uid
    AND seat_id = v_seat
    AND status = 'expired';
  IF v_last_exp IS NOT NULL AND v_last_exp + interval '30 seconds' > now() THEN
    RAISE EXCEPTION 'Please wait %s before re-holding slot %.', CEIL(EXTRACT(EPOCH FROM (v_last_exp + interval '30 seconds' - now())))::int, v_seat;
  END IF;

  INSERT INTO public.game_invites (
    game_engine, target_id, seat_id, requester_id, invited_user_id, entry_fee, hold_expires_at, status
  ) VALUES (
    lower(COALESCE(v_tour.game_type, 'bgmi')),
    p_tournament_id,
    v_seat,
    v_uid,
    p_friend_id,
    COALESCE(v_tour.entry_fee, 0),
    v_exp,
    'pending'
  ) RETURNING id INTO v_id;

  SELECT COALESCE(NULLIF(btrim(full_name), ''), 'A friend') INTO v_me_name FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.friend_messages (sender_id, receiver_id, message, tour_id, invite_id)
  VALUES (
    v_uid,
    p_friend_id,
    '🎮 Held ' || v_tour.title || ' (Slot ' || v_seat || ') for you for 3 mins! Open Chat -> Invites to join.',
    p_tournament_id,
    v_id
  );

  INSERT INTO public.notifications (user_id, title, message, type, tournament_id, created_by)
  VALUES (
    p_friend_id,
    'Slot Held For You (3m)',
    v_me_name || ' held slot ' || v_seat || ' in ' || v_tour.title || ' (' || COALESCE(v_tour.entry_fee, 0) || ' C). Open Chat -> Invites to join before timer ends!',
    'match',
    p_tournament_id,
    v_uid
  );

  RETURN jsonb_build_object('success', true, 'invite_id', v_id, 'seat_id', v_seat, 'hold_expires_at', v_exp);
END;
$function$;

-- 9. Harden join_tournament_slots with strict SOLO/DUO/SQUAD seat bounds & hold validation
CREATE OR REPLACE FUNCTION public.join_tournament_slots(p_tournament_id uuid, p_slots jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_tour public.tournaments%ROWTYPE;
  v_slot_count integer;
  v_total_fee integer;
  v_total_bal integer;
  v_rem integer;
  v_dep_used integer := 0;
  v_bonus_used integer := 0;
  v_win_used integer := 0;
  v_bucket text;
  v_item jsonb;
  v_seat_id text;
  v_slot_label text;
  v_ign text;
  v_first_ign text := '';
  v_slot_labels text[] := ARRAY[]::text[];
  v_ref text;
  v_tx_id uuid;
  v_title text;
  v_mode text;
  v_team_size integer := 1;
  v_auto_team_num integer := 0;
  v_auto_member_idx integer := 0;
  v_next_solo integer := 0;
  v_letters text[] := ARRAY['A','B','C','D'];
  v_hold public.game_invites%ROWTYPE;
  v_seat_num integer;
  v_team_num integer;
  v_letter text;
  v_letter_idx integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  PERFORM set_config('app.sz_trusted_rpc', '1', true);

  UPDATE public.game_invites
  SET status = 'expired'
  WHERE target_id = p_tournament_id
    AND game_engine <> 'ludo'
    AND status = 'pending'
    AND hold_expires_at <= now();

  IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' OR jsonb_array_length(p_slots) = 0 THEN
    RAISE EXCEPTION 'Please select at least 1 slot.';
  END IF;

  v_slot_count := jsonb_array_length(p_slots);

  SELECT * INTO v_tour FROM public.tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found.';
  END IF;

  IF v_tour.status <> 'Upcoming' THEN
    RAISE EXCEPTION 'Registration is closed for this tournament.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_profile.is_banned THEN
    RAISE EXCEPTION 'Account is restricted or not found.';
  END IF;

  IF COALESCE(v_tour.total_slots, 0) > 0 AND (v_tour.filled_slots + v_slot_count) > v_tour.total_slots THEN
    RAISE EXCEPTION 'Not enough open slots remaining.';
  END IF;

  v_mode := upper(COALESCE(v_tour.mode, 'SOLO'));
  v_team_size := CASE WHEN v_mode = 'SQUAD' THEN 4 WHEN v_mode = 'DUO' THEN 2 ELSE 1 END;

  IF v_mode = 'SOLO' THEN
    SELECT COALESCE(MAX(CASE WHEN seat_id ~ '^[0-9]+$' THEN seat_id::integer ELSE 0 END), 0)
    INTO v_next_solo
    FROM public.tournament_entries
    WHERE tournament_id = p_tournament_id;
  ELSE
    SELECT COALESCE(MAX(CASE WHEN seat_id ~ '^T[0-9]+-[A-D]$' THEN substring(seat_id FROM '^T([0-9]+)-')::integer ELSE 0 END), 0)
    INTO v_auto_team_num
    FROM public.tournament_entries
    WHERE tournament_id = p_tournament_id;
  END IF;

  v_total_fee := v_tour.entry_fee * v_slot_count;
  v_total_bal := v_profile.deposited_coins + v_profile.bonus_coins + v_profile.winning_coins;

  IF v_total_bal < v_total_fee THEN
    RAISE EXCEPTION 'Insufficient PlayCoins. Required: %, Available: %.', v_total_fee, v_total_bal;
  END IF;

  v_rem := v_total_fee;
  IF v_rem > 0 AND v_profile.deposited_coins > 0 THEN
    v_dep_used := LEAST(v_profile.deposited_coins, v_rem);
    v_profile.deposited_coins := v_profile.deposited_coins - v_dep_used;
    v_rem := v_rem - v_dep_used;
  END IF;
  IF v_rem > 0 AND v_profile.bonus_coins > 0 THEN
    v_bonus_used := LEAST(v_profile.bonus_coins, v_rem);
    v_profile.bonus_coins := v_profile.bonus_coins - v_bonus_used;
    v_rem := v_rem - v_bonus_used;
  END IF;
  IF v_rem > 0 AND v_profile.winning_coins > 0 THEN
    v_win_used := LEAST(v_profile.winning_coins, v_rem);
    v_profile.winning_coins := v_profile.winning_coins - v_win_used;
    v_rem := v_rem - v_win_used;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_slots) LOOP
    v_seat_id := upper(btrim(COALESCE(v_item->>'seat_id', '')));
    v_slot_label := btrim(COALESCE(v_item->>'slot_label', v_seat_id));
    v_ign := btrim(COALESCE(v_item->>'in_game_name', ''));

    IF v_ign = '' THEN
      RAISE EXCEPTION 'Valid In-Game Name is required for every player.';
    END IF;
    IF v_ign ~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Enter exact In-Game Name (IGN), not numeric UID.';
    END IF;

    IF v_seat_id LIKE 'AUTO%' THEN
      IF COALESCE(v_tour.total_slots, 0) > 0 THEN
        RAISE EXCEPTION 'Please pick an open slot from the slot grid.';
      END IF;

      IF v_mode = 'SOLO' THEN
        v_next_solo := v_next_solo + 1;
        v_seat_id := v_next_solo::text;
        v_slot_label := 'Slot ' || v_next_solo::text;
      ELSE
        IF v_auto_member_idx = 0 OR v_auto_member_idx >= v_team_size THEN
          v_auto_team_num := v_auto_team_num + 1;
          v_auto_member_idx := 1;
        ELSE
          v_auto_member_idx := v_auto_member_idx + 1;
        END IF;
        v_seat_id := 'T' || v_auto_team_num::text || '-' || v_letters[v_auto_member_idx];
        v_slot_label := 'Slot ' || v_auto_team_num::text || ' ' || v_letters[v_auto_member_idx];
      END IF;
    ELSE
      IF COALESCE(v_tour.total_slots, 0) > 0 THEN
        IF v_mode = 'SOLO' THEN
          IF v_seat_id !~ '^[0-9]+$' THEN
            RAISE EXCEPTION 'Invalid Solo seat %.', v_slot_label;
          END IF;
          v_seat_num := v_seat_id::integer;
          IF v_seat_num < 1 OR v_seat_num > v_tour.total_slots THEN
            RAISE EXCEPTION 'Seat % is outside match slot limits.', v_slot_label;
          END IF;
        ELSE
          IF v_seat_id !~ '^T[0-9]+-[A-D]$' THEN
            RAISE EXCEPTION 'Invalid % seat %.', v_mode, v_slot_label;
          END IF;
          v_team_num := substring(v_seat_id FROM '^T([0-9]+)-')::integer;
          v_letter := substring(v_seat_id FROM '-([A-D])$');
          v_letter_idx := CASE v_letter WHEN 'A' THEN 1 WHEN 'B' THEN 2 WHEN 'C' THEN 3 WHEN 'D' THEN 4 ELSE 99 END;
          IF v_letter_idx > v_team_size OR ((v_team_num - 1) * v_team_size + v_letter_idx) > v_tour.total_slots OR v_team_num < 1 THEN
            RAISE EXCEPTION 'Seat % is outside match slot limits.', v_slot_label;
          END IF;
        END IF;
      END IF;

      SELECT * INTO v_hold
      FROM public.game_invites
      WHERE target_id = p_tournament_id
        AND game_engine <> 'ludo'
        AND seat_id = v_seat_id
        AND status = 'pending'
        AND hold_expires_at > now()
      LIMIT 1;
      IF FOUND THEN
        IF v_uid NOT IN (v_hold.invited_user_id, v_hold.requester_id) THEN
          RAISE EXCEPTION 'Slot % is temporarily held for a friend invite. Try again shortly or pick another open slot.', v_slot_label;
        END IF;
        UPDATE public.game_invites SET status = 'accepted' WHERE id = v_hold.id;
      END IF;
    END IF;

    IF v_seat_id = '' THEN
      RAISE EXCEPTION 'Valid slot is required for every seat.';
    END IF;

    IF v_first_ign = '' THEN
      v_first_ign := v_ign;
    END IF;
    v_slot_labels := array_append(v_slot_labels, v_slot_label);

    BEGIN
      INSERT INTO public.tournament_entries (
        tournament_id, user_id, seat_id, slot_label, in_game_name, entry_fee_paid
      ) VALUES (
        p_tournament_id, v_uid, v_seat_id, v_slot_label, v_ign, v_tour.entry_fee
      );
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'Slot % was just booked by another player. Please pick another open slot.', v_slot_label;
    END;
  END LOOP;

  UPDATE public.profiles
  SET
    deposited_coins = v_profile.deposited_coins,
    bonus_coins = v_profile.bonus_coins,
    winning_coins = v_profile.winning_coins,
    in_game_name = CASE WHEN btrim(in_game_name) = '' THEN v_first_ign ELSE in_game_name END,
    updated_at = now()
  WHERE id = v_uid;

  IF v_total_fee > 0 THEN
    IF v_dep_used = v_total_fee THEN v_bucket := 'deposited';
    ELSIF v_bonus_used = v_total_fee THEN v_bucket := 'bonus';
    ELSIF v_win_used = v_total_fee THEN v_bucket := 'winning';
    ELSE v_bucket := 'mixed';
    END IF;

    v_tx_id := gen_random_uuid();
    v_ref := 'JN' || upper(substring(replace(v_tx_id::text, '-', ''), 1, 8));
    v_title := 'Match Entry — ' || v_tour.title || ' (' || array_to_string(v_slot_labels, ', ') || ')';

    INSERT INTO public.transactions (
      id, user_id, ref_code, title, amount, direction, wallet_bucket, category, status, meta
    ) VALUES (
      v_tx_id, v_uid, v_ref, v_title, v_total_fee, 'debit', v_bucket, 'entry', 'completed',
      jsonb_build_object('tournament_id', p_tournament_id, 'slots', v_slot_labels)
    );

    BEGIN
      INSERT INTO public.wallet_transactions (
        id, user_id, type, amount, status, description, reference_id, direction
      ) VALUES (
        v_tx_id, v_uid, 'tournament_entry', -v_total_fee, 'success', v_title, v_ref, 'debit'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'booked_count', v_slot_count,
    'assigned_slots', v_slot_labels,
    'total_fee', v_total_fee,
    'deposited_coins', v_profile.deposited_coins,
    'bonus_coins', v_profile.bonus_coins,
    'winning_coins', v_profile.winning_coins
  );
END;
$function$;
