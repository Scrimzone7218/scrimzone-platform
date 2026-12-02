-- Fix notifications_type_check violation when sending/accepting friend requests
-- notifications.type CHECK constraint allows: ('info', 'match', 'wallet', 'promo')

CREATE OR REPLACE FUNCTION public.send_friend_request_by_id(p_display_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_me public.profiles%ROWTYPE;
  v_target public.profiles%ROWTYPE;
  v_fr public.friendships%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;

  SELECT * INTO v_me FROM public.profiles WHERE id = v_uid;
  SELECT * INTO v_target FROM public.profiles WHERE display_id = p_display_id LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'No player found with Player ID #%.', p_display_id; END IF;
  IF v_target.id = v_uid THEN RAISE EXCEPTION 'You cannot add yourself as a friend.'; END IF;
  IF COALESCE(v_target.is_banned, false) THEN RAISE EXCEPTION 'This player account is suspended.'; END IF;

  SELECT * INTO v_fr
  FROM public.friendships
  WHERE LEAST(requester_id, addressee_id) = LEAST(v_uid, v_target.id)
    AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, v_target.id)
  FOR UPDATE;

  IF FOUND THEN
    IF v_fr.status = 'accepted' THEN
      RETURN jsonb_build_object('success', true, 'status', 'accepted', 'message', 'Already friends!');
    ELSIF v_fr.status = 'pending' THEN
      IF v_fr.addressee_id = v_uid THEN
        UPDATE public.friendships SET status = 'accepted', updated_at = now() WHERE id = v_fr.id;
        INSERT INTO public.notifications (user_id, title, message, type)
        VALUES (v_target.id, 'Friend Request Accepted', COALESCE(NULLIF(v_me.full_name,''), 'Player #' || COALESCE(v_me.display_id::text,'')) || ' accepted your friend request!', 'info');
        RETURN jsonb_build_object('success', true, 'status', 'accepted', 'message', 'Friend request accepted!');
      ELSE
        RETURN jsonb_build_object('success', true, 'status', 'pending', 'message', 'Friend request already sent.');
      END IF;
    ELSE
      UPDATE public.friendships
      SET requester_id = v_uid, addressee_id = v_target.id, status = 'pending', updated_at = now()
      WHERE id = v_fr.id;
    END IF;
  ELSE
    INSERT INTO public.friendships (requester_id, addressee_id, status)
    VALUES (v_uid, v_target.id, 'pending')
    RETURNING * INTO v_fr;
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    v_target.id,
    'New Friend Request',
    COALESCE(NULLIF(v_me.full_name,''), 'Player') || ' (ID #' || COALESCE(v_me.display_id::text, '') || ') sent you a friend request.',
    'info'
  );

  RETURN jsonb_build_object('success', true, 'status', 'pending', 'message', 'Friend request sent to ID #' || p_display_id || '!');
END;
$function$;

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
  v_me public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_fr FROM public.friendships WHERE id = p_friendship_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Friend request not found.'; END IF;
  IF v_fr.requester_id <> v_uid AND v_fr.addressee_id <> v_uid THEN
    RAISE EXCEPTION 'Permission denied.';
  END IF;

  SELECT * INTO v_me FROM public.profiles WHERE id = v_uid;

  IF v_act = 'accept' THEN
    IF v_fr.addressee_id <> v_uid THEN RAISE EXCEPTION 'Only the recipient can accept.'; END IF;
    UPDATE public.friendships SET status = 'accepted', updated_at = now() WHERE id = v_fr.id;
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v_fr.requester_id, 'Friend Added!', COALESCE(NULLIF(v_me.full_name,''), 'Player #' || COALESCE(v_me.display_id::text,'')) || ' accepted your friend request.', 'info');
    RETURN jsonb_build_object('success', true, 'status', 'accepted');
  ELSIF v_act IN ('reject', 'remove', 'cancel') THEN
    DELETE FROM public.friendships WHERE id = v_fr.id;
    RETURN jsonb_build_object('success', true, 'status', 'removed');
  ELSE
    RAISE EXCEPTION 'Invalid action.';
  END IF;
END;
$function$;
