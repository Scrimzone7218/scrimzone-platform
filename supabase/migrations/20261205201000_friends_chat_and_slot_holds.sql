-- ============================================================================
-- PHASE 4: UNIVERSAL FRIENDS, DIRECT CHAT, TIMED SLOT HOLDS & LUDO INVITES
-- ============================================================================

-- 1. Online presence timestamp on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_profiles_lower_email
  ON public.profiles (lower(btrim(email)))
  WHERE email IS NOT NULL AND email <> '';

CREATE INDEX IF NOT EXISTS idx_profiles_display_id
  ON public.profiles (display_id);

-- 2. Friendships table
CREATE TABLE IF NOT EXISTS public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_unique_pair
  ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

CREATE INDEX IF NOT EXISTS idx_friendships_req_status ON public.friendships (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_add_status ON public.friendships (addressee_id, status);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS friendships_select_own ON public.friendships;
CREATE POLICY friendships_select_own ON public.friendships
FOR SELECT TO authenticated
USING ((SELECT auth.uid()) IN (requester_id, addressee_id));

-- 3. Universal Game Invites & Timed Slot Holds table
CREATE TABLE IF NOT EXISTS public.game_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_engine text NOT NULL,
  target_id uuid NOT NULL,
  seat_id text NOT NULL DEFAULT '',
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entry_fee integer NOT NULL DEFAULT 0,
  hold_expires_at timestamptz NOT NULL,
  cooldown_until timestamptz,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_invites_invited_pending
  ON public.game_invites (invited_user_id, status, hold_expires_at);
CREATE INDEX IF NOT EXISTS idx_game_invites_target_seat
  ON public.game_invites (target_id, seat_id, status, hold_expires_at);
CREATE INDEX IF NOT EXISTS idx_game_invites_req_target
  ON public.game_invites (requester_id, target_id, created_at);

ALTER TABLE public.game_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS game_invites_select_own ON public.game_invites;
CREATE POLICY game_invites_select_own ON public.game_invites
FOR SELECT TO authenticated
USING ((SELECT auth.uid()) IN (requester_id, invited_user_id));

-- 4. 1-on-1 Direct Friend Messages table
CREATE TABLE IF NOT EXISTS public.friend_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 600),
  invite_id uuid REFERENCES public.game_invites(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (sender_id <> receiver_id)
);

CREATE INDEX IF NOT EXISTS idx_friend_messages_pair_time
  ON public.friend_messages (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friend_messages_unread
  ON public.friend_messages (receiver_id, is_read) WHERE is_read = false;

ALTER TABLE public.friend_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS friend_messages_select_own ON public.friend_messages;
CREATE POLICY friend_messages_select_own ON public.friend_messages
FOR SELECT TO authenticated
USING ((SELECT auth.uid()) IN (sender_id, receiver_id));

-- Enable Realtime on new social tables cleanly
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.friendships;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.game_invites;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.friend_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5. Touch online presence helper
CREATE OR REPLACE FUNCTION public.touch_player_presence()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  UPDATE public.profiles
  SET last_seen_at = now()
  WHERE id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.touch_player_presence() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.touch_player_presence() TO authenticated;

-- 6. Privacy-safe multi-mode player search (Name / #ID / 10-digit Mobile / Email)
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
  -- Pure numeric query (#ID or 10-digit Mobile)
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

  -- Name / IGN partial search (min 2 chars, zero phone/email exposure)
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
        ELSE f.status
      END AS friendship_status,
      f.id AS friendship_id
    FROM public.profiles p
    LEFT JOIN public.friendships f
      ON LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, p.id)
     AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, p.id)
    WHERE p.id <> v_uid
      AND COALESCE(p.is_banned, false) = false
      AND COALESCE(p.role, 'player') = 'player'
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
REVOKE ALL ON FUNCTION public.find_players_for_friends(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_players_for_friends(text) TO authenticated;

-- 7. Friend Request Send / Respond / Remove RPCs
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
    ELSE
      RAISE EXCEPTION 'Cannot send friend request to this user.';
    END IF;
  END IF;

  INSERT INTO public.friendships (requester_id, addressee_id, status)
  VALUES (v_uid, p_target_id, 'pending')
  RETURNING id INTO v_id;

  SELECT COALESCE(NULLIF(btrim(full_name), ''), 'A player') INTO v_me_name FROM public.profiles WHERE id = v_uid;
  INSERT INTO public.notifications (user_id, title, message, type, created_by)
  VALUES (p_target_id, 'New Friend Request', v_me_name || ' wants to connect with you on ScrimZone!', 'social', v_uid);

  RETURN jsonb_build_object('success', true, 'status', 'pending_sent', 'friendship_id', v_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.send_friend_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_friend_request(uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.respond_friend_request(uuid, text);
CREATE OR REPLACE FUNCTION public.respond_friend_request(p_friendship_id uuid, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_fr public.friendships%ROWTYPE;
  v_act text := lower(btrim(COALESCE(p_action, '')));
  v_me_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_fr FROM public.friendships WHERE id = p_friendship_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Friend request not found.'; END IF;
  IF v_uid NOT IN (v_fr.requester_id, v_fr.addressee_id) THEN
    RAISE EXCEPTION 'Not authorized.';
  END IF;

  IF v_act = 'accept' THEN
    IF v_fr.addressee_id <> v_uid THEN RAISE EXCEPTION 'Only the recipient can accept.'; END IF;
    UPDATE public.friendships SET status = 'accepted', updated_at = now() WHERE id = v_fr.id;
    SELECT COALESCE(NULLIF(btrim(full_name), ''), 'Your friend') INTO v_me_name FROM public.profiles WHERE id = v_uid;
    INSERT INTO public.notifications (user_id, title, message, type, created_by)
    VALUES (v_fr.requester_id, 'Friend Request Accepted', v_me_name || ' accepted your friend request!', 'social', v_uid);
    RETURN jsonb_build_object('success', true, 'status', 'accepted');
  ELSIF v_act IN ('decline', 'cancel', 'remove') THEN
    DELETE FROM public.friendships WHERE id = v_fr.id;
    RETURN jsonb_build_object('success', true, 'status', 'removed');
  END IF;
  RAISE EXCEPTION 'Invalid action.';
END;
$function$;
REVOKE ALL ON FUNCTION public.respond_friend_request(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(uuid, text) TO authenticated;

-- 8. Get Friends & Social Summary RPC (Friends + Pending + Active Invites + Unread Counts)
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

  -- Clean expired holds silently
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
        SELECT fm.body FROM public.friend_messages fm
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
REVOKE ALL ON FUNCTION public.get_social_hub_state() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_social_hub_state() TO authenticated;

-- 9. Direct Friend Message RPC + Mark Read
CREATE OR REPLACE FUNCTION public.send_friend_message(p_friend_id uuid, p_body text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_msg text := btrim(COALESCE(p_body, ''));
  v_id uuid;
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

  INSERT INTO public.friend_messages (sender_id, receiver_id, body)
  VALUES (v_uid, p_friend_id, v_msg)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('success', true, 'id', v_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.send_friend_message(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_friend_message(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_friend_messages_read(p_friend_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  UPDATE public.friend_messages
  SET is_read = true
  WHERE sender_id = p_friend_id
    AND receiver_id = auth.uid()
    AND is_read = false;
$$;
REVOKE ALL ON FUNCTION public.mark_friend_messages_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_friend_messages_read(uuid) TO authenticated;

-- 10. Tournament Slot State with Live Timed Holds + Hold Create / Respond / Re-Hold RPCs
CREATE OR REPLACE FUNCTION public.get_tournament_slot_state(p_tournament_id uuid)
RETURNS TABLE(
  seat_id text,
  slot_status text,
  holder_name text,
  expires_at timestamptz,
  invite_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  UPDATE public.game_invites
  SET status = 'expired'
  WHERE target_id = p_tournament_id
    AND game_engine <> 'ludo'
    AND status = 'pending'
    AND hold_expires_at <= now();

  RETURN QUERY
  SELECT
    te.seat_id,
    CASE WHEN v_uid IS NOT NULL AND te.user_id = v_uid THEN 'mine' ELSE 'booked' END AS slot_status,
    ''::text AS holder_name,
    NULL::timestamptz AS expires_at,
    NULL::uuid AS invite_id
  FROM public.tournament_entries te
  WHERE te.tournament_id = p_tournament_id
  UNION ALL
  SELECT
    gi.seat_id,
    CASE
      WHEN v_uid IS NOT NULL AND gi.invited_user_id = v_uid THEN 'held_for_me'
      WHEN v_uid IS NOT NULL AND gi.requester_id = v_uid THEN 'held_by_me'
      ELSE 'held'
    END AS slot_status,
    COALESCE(NULLIF(btrim(p.full_name), ''), 'Player') AS holder_name,
    gi.hold_expires_at AS expires_at,
    gi.id AS invite_id
  FROM public.game_invites gi
  JOIN public.profiles p ON p.id = gi.invited_user_id
  WHERE gi.target_id = p_tournament_id
    AND gi.game_engine <> 'ludo'
    AND gi.status = 'pending'
    AND gi.hold_expires_at > now()
    AND NOT EXISTS (
      SELECT 1 FROM public.tournament_entries te2
      WHERE te2.tournament_id = p_tournament_id AND te2.seat_id = gi.seat_id
    );
END;
$function$;
REVOKE ALL ON FUNCTION public.get_tournament_slot_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_tournament_slot_state(uuid) TO authenticated;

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
  v_seat text := btrim(COALESCE(p_seat_id, ''));
  v_team_prefix text;
  v_recent_holds integer := 0;
  v_last_exp timestamptz;
  v_exp timestamptz := now() + interval '3 minutes';
  v_id uuid;
  v_me_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF p_friend_id IS NULL OR p_friend_id = v_uid THEN RAISE EXCEPTION 'Select a valid friend.'; END IF;
  IF v_seat = '' THEN RAISE EXCEPTION 'Select a valid teammate seat.'; END IF;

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
  IF COALESCE(v_tour.total_slots, 0) = 0 OR upper(COALESCE(v_tour.mode, 'SOLO')) = 'SOLO' THEN
    RAISE EXCEPTION 'Slot hold is only available in Duo & Squad custom room grids.';
  END IF;

  -- Disallow holds within final 15 mins of scheduled start
  IF v_tour.starts_at IS NOT NULL AND v_tour.starts_at <= now() + interval '15 minutes' THEN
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

  -- Require caller to have booked at least 1 seat in the same team prefix (e.g. T4- for T4-B)
  v_team_prefix := regexp_replace(v_seat, '-[A-D]$', '-');
  IF NOT EXISTS (
    SELECT 1 FROM public.tournament_entries
    WHERE tournament_id = p_tournament_id
      AND user_id = v_uid
      AND seat_id LIKE v_team_prefix || '%'
  ) THEN
    RAISE EXCEPTION 'Book at least 1 seat in this team first before holding a teammate seat.';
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

  -- Anti-troll cap: max 2 holds per user per match, plus 30s cooldown on re-holding the same seat
  SELECT COUNT(*) INTO v_recent_holds
  FROM public.game_invites
  WHERE target_id = p_tournament_id
    AND game_engine <> 'ludo'
    AND requester_id = v_uid
    AND status IN ('pending', 'expired', 'declined');
  IF v_recent_holds >= 2 THEN
    RAISE EXCEPTION 'Max 2 slot holds per match reached to prevent slot locking abuse.';
  END IF;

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

  INSERT INTO public.friend_messages (sender_id, receiver_id, body, invite_id)
  VALUES (
    v_uid,
    p_friend_id,
    '🎮 Held ' || v_tour.title || ' (' || v_seat || ') for you for 3 mins! Tap Invites to join.',
    v_id
  );

  INSERT INTO public.notifications (user_id, title, message, type, tournament_id, created_by)
  VALUES (
    p_friend_id,
    'Squad Slot Held For You (3m)',
    v_me_name || ' held slot ' || v_seat || ' in ' || v_tour.title || ' (' || COALESCE(v_tour.entry_fee, 0) || ' C). Open Social -> Invites to join before timer ends!',
    'match',
    p_tournament_id,
    v_uid
  );

  RETURN jsonb_build_object('success', true, 'invite_id', v_id, 'seat_id', v_seat, 'hold_expires_at', v_exp);
END;
$function$;
REVOKE ALL ON FUNCTION public.hold_tournament_slot_for_friend(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hold_tournament_slot_for_friend(uuid, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.decline_or_cancel_game_invite(p_invite_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_inv public.game_invites%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_inv FROM public.game_invites WHERE id = p_invite_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invite not found.'; END IF;
  IF v_uid NOT IN (v_inv.requester_id, v_inv.invited_user_id) THEN
    RAISE EXCEPTION 'Not authorized.';
  END IF;

  IF v_inv.status = 'pending' THEN
    UPDATE public.game_invites
    SET status = CASE WHEN v_uid = v_inv.requester_id THEN 'cancelled' ELSE 'declined' END
    WHERE id = v_inv.id;
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$function$;
REVOKE ALL ON FUNCTION public.decline_or_cancel_game_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decline_or_cancel_game_invite(uuid) TO authenticated;

-- 11. Upgrade join_tournament_slots cleanly to respect active holds & mark matching invite accepted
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
    v_seat_id := btrim(COALESCE(v_item->>'seat_id', ''));
    v_slot_label := btrim(COALESCE(v_item->>'slot_label', v_seat_id));
    v_ign := btrim(COALESCE(v_item->>'in_game_name', ''));

    IF v_ign = '' THEN
      RAISE EXCEPTION 'Valid In-Game Name is required for every player.';
    END IF;
    IF v_ign ~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Enter exact In-Game Name (IGN), not numeric UID.';
    END IF;

    IF upper(v_seat_id) LIKE 'AUTO%' THEN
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
      -- Check if seat is actively held by someone else's squad invite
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
          RAISE EXCEPTION 'Slot % is temporarily held for a squad invite. Try again shortly or pick another open slot.', v_slot_label;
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

-- 12. Private Play-With-Friends Ludo Room Create, Invite & Join RPCs
DROP FUNCTION IF EXISTS public.create_friend_ludo_room(integer, text, integer, text);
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
    'private', v_mtype, v_fee, v_max, v_uid, now() + interval '5 minutes', 4, v_dur
  ) RETURNING * INTO v_room;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Ludo Friends Entry (' || v_room.room_code || ')', 'LUDO-IN-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid, free_rerolls_left)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee, v_rerolls);

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', false);
END;
$function$;
REVOKE ALL ON FUNCTION public.create_friend_ludo_room(text, integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_friend_ludo_room(text, integer, integer, integer) TO authenticated;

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

  INSERT INTO public.friend_messages (sender_id, receiver_id, body, invite_id)
  VALUES (
    v_uid,
    p_friend_id,
    '🎲 Join my ' || v_room.title || ' (' || CASE WHEN COALESCE(v_room.entry_fee, 0) > 0 THEN v_room.entry_fee || ' C' ELSE 'FREE' END || ')! Room Code: ' || v_room.room_code,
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
REVOKE ALL ON FUNCTION public.invite_friend_to_ludo_room(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_friend_to_ludo_room(uuid, uuid) TO authenticated;

DROP FUNCTION IF EXISTS public.join_friend_ludo_room(text);
CREATE OR REPLACE FUNCTION public.join_friend_ludo_room(p_room_code_or_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_raw text := upper(btrim(COALESCE(p_room_code_or_id, '')));
  v_prof public.profiles%ROWTYPE;
  v_room public.ludo_rooms%ROWTYPE;
  v_cur_cnt integer;
  v_rerolls integer;
  v_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF v_raw = '' THEN RAISE EXCEPTION 'Enter a Ludo Room Code.'; END IF;

  PERFORM public._sz_ludo_cleanup_stale_rooms();

  SELECT * INTO v_room
  FROM public.ludo_rooms
  WHERE (id::text = lower(v_raw) OR upper(room_code) = v_raw)
    AND status = 'waiting'
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Friend Ludo room not found or already started.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.ludo_players WHERE room_id = v_room.id AND user_id = v_uid) THEN
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', false, 'resumed', true);
  END IF;

  SELECT COUNT(*) INTO v_cur_cnt FROM public.ludo_players WHERE room_id = v_room.id AND round_no = 1;
  IF v_cur_cnt >= v_room.max_players THEN
    RAISE EXCEPTION 'This Ludo room is already full.';
  END IF;

  IF COALESCE(v_room.entry_fee, 0) > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_room.entry_fee, 'Ludo Friends Entry (' || v_room.room_code || ')', 'LUDO-IN-' || v_room.room_code);
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_prof.in_game_name), ''), NULLIF(btrim(v_prof.full_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));
  v_rerolls := CASE WHEN COALESCE(v_room.duration_sec, 150) <= 150 THEN 3 ELSE 0 END;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid, free_rerolls_left)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, COALESCE(v_room.entry_fee, 0), v_rerolls);

  UPDATE public.game_invites
  SET status = 'accepted'
  WHERE target_id = v_room.id AND game_engine = 'ludo' AND invited_user_id = v_uid AND status = 'pending';

  SELECT COUNT(*) INTO v_cur_cnt FROM public.ludo_players WHERE room_id = v_room.id AND round_no = 1;
  IF v_cur_cnt >= v_room.max_players THEN
    PERFORM public._sz_ludo_start_room_internal(v_room.id);
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', true);
  END IF;

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'started', false, 'players', v_cur_cnt);
END;
$function$;
REVOKE ALL ON FUNCTION public.join_friend_ludo_room(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_friend_ludo_room(text) TO authenticated;
