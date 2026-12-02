-- Quick 2-Token Ludo Mode + WhatsApp-Style Friend Group Chats & Match Sharing

-- 1. Quick (2-Token) vs Classic (4-Token) Ludo support
ALTER TABLE public.ludo_rooms
  ADD COLUMN IF NOT EXISTS win_tokens integer NOT NULL DEFAULT 4;

ALTER TABLE public.ludo_rooms
  DROP CONSTRAINT IF EXISTS ludo_rooms_win_tokens_check,
  ADD CONSTRAINT ludo_rooms_win_tokens_check CHECK (win_tokens IN (2, 4));

-- 2. Friend Group Chats
CREATE TABLE IF NOT EXISTS public.friend_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  avatar_color text NOT NULL DEFAULT '#6d28d9',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.friend_group_members (
  group_id uuid NOT NULL REFERENCES public.friend_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  is_active boolean NOT NULL DEFAULT true,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.friend_group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.friend_groups(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_name text NOT NULL DEFAULT 'Player',
  message text NOT NULL DEFAULT '',
  invite_room_code text NOT NULL DEFAULT '',
  tour_id uuid REFERENCES public.tournaments(id) ON DELETE SET NULL,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fg_created_by ON public.friend_groups (created_by);
CREATE INDEX IF NOT EXISTS idx_fgm_user_active ON public.friend_group_members (user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_fgmsg_group_time ON public.friend_group_messages (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fgmsg_sender ON public.friend_group_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_fgmsg_tour ON public.friend_group_messages (tour_id);

CREATE OR REPLACE FUNCTION public.is_friend_group_member(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friend_group_members
    WHERE group_id = p_group_id AND user_id = auth.uid() AND is_active = true
  );
$$;

ALTER TABLE public.friend_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_group_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY friend_groups_select_member ON public.friend_groups
  FOR SELECT TO authenticated
  USING (created_by = (select auth.uid()) OR public.is_friend_group_member(id));

CREATE POLICY friend_group_members_select_member ON public.friend_group_members
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.is_friend_group_member(group_id));

CREATE POLICY friend_group_messages_select_member ON public.friend_group_messages
  FOR SELECT TO authenticated
  USING (public.is_friend_group_member(group_id));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['friend_groups','friend_group_members','friend_group_messages']
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END LOOP;
END $$;

-- 3. RPC Definitions (synced from Supabase pg_proc)
CREATE OR REPLACE FUNCTION public._sz_ludo_apply_move_internal(p_table ludo_tables, p_player ludo_players, p_token_idx integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tokens integer[];
  v_pos integer;
  v_new_pos integer;
  v_dice integer := p_table.dice_value;
  v_offsets integer[] := ARRAY[0, 13, 26, 39];
  v_safe integer[] := ARRAY[0, 8, 13, 21, 26, 34, 39, 47];
  v_global integer;
  v_captured boolean := false;
  v_hit_other boolean := false;
  v_cap_names text := '';
  v_other record;
  v_otok integer[];
  v_k integer;
  v_other_global integer;
  v_won boolean := false;
  v_bonus boolean := false;
  v_next_seat integer;
  v_event text;
  v_pts integer := 0;
  v_win_tokens integer := 4;
  v_home_cnt integer := 0;
BEGIN
  IF p_token_idx < 0 OR p_token_idx > 3 THEN RAISE EXCEPTION 'Invalid token index.'; END IF;

  SELECT COALESCE(win_tokens, 4) INTO v_win_tokens FROM public.ludo_rooms WHERE id = p_table.room_id;

  SELECT array_agg((x::text)::int) INTO v_tokens FROM jsonb_array_elements(p_player.tokens) x;
  v_pos := v_tokens[p_token_idx + 1];

  IF v_pos = -1 THEN
    IF v_dice <> 6 THEN RAISE EXCEPTION 'Need a 6 to move a token out of home.'; END IF;
    v_new_pos := 0;
    v_pts := 10;
  ELSE
    v_new_pos := v_pos + v_dice;
    IF v_new_pos > 56 THEN RAISE EXCEPTION 'Move exceeds home finish.'; END IF;
    v_pts := v_dice;
  END IF;

  v_tokens[p_token_idx + 1] := v_new_pos;

  IF v_new_pos >= 0 AND v_new_pos <= 50 THEN
    v_global := (v_offsets[p_player.color_index + 1] + v_new_pos) % 52;
    IF NOT (v_global = ANY(v_safe)) THEN
      FOR v_other IN
        SELECT * FROM public.ludo_players
        WHERE table_id = p_table.id AND id <> p_player.id AND COALESCE(is_eliminated, false) = false
        FOR UPDATE
      LOOP
        v_hit_other := false;
        SELECT array_agg((x::text)::int) INTO v_otok FROM jsonb_array_elements(v_other.tokens) x;
        FOR v_k IN 1..4 LOOP
          IF v_otok[v_k] >= 0 AND v_otok[v_k] <= 50 THEN
            v_other_global := (v_offsets[v_other.color_index + 1] + v_otok[v_k]) % 52;
            IF v_other_global = v_global THEN
              v_otok[v_k] := -1;
              v_hit_other := true;
              v_captured := true;
              v_cap_names := v_other.display_name;
            END IF;
          END IF;
        END LOOP;
        IF v_hit_other THEN
          UPDATE public.ludo_players SET tokens = to_jsonb(v_otok) WHERE id = v_other.id;
        END IF;
      END LOOP;
    END IF;
  END IF;

  IF v_captured THEN v_pts := v_pts + 40; END IF;
  IF v_new_pos = 56 THEN v_pts := v_pts + 100; END IF;

  UPDATE public.ludo_players
  SET tokens = to_jsonb(v_tokens),
      score = COALESCE(score, 0) + v_pts
  WHERE id = p_player.id;

  UPDATE public.ludo_rooms
  SET expires_at = now() + interval '20 minutes'
  WHERE id = p_table.room_id AND status = 'playing';

  SELECT COUNT(*) INTO v_home_cnt FROM unnest(v_tokens) t WHERE t = 56;
  v_won := (v_home_cnt >= COALESCE(v_win_tokens, 4));
  IF v_won THEN
    PERFORM public._sz_ludo_finish_table_internal(p_table.id, p_player.id);
    RETURN jsonb_build_object('success', true, 'won', true, 'new_pos', v_new_pos, 'captured', v_captured);
  END IF;

  v_bonus := (v_dice = 6) OR v_captured OR (v_new_pos = 56);
  IF v_bonus THEN
    v_next_seat := p_player.seat_index;
  ELSE
    v_next_seat := public._sz_ludo_next_seat(p_table.id, p_player.seat_index);
  END IF;

  v_event := p_player.display_name || ' moved token' ||
    CASE WHEN v_captured THEN ' & captured ' || v_cap_names || '! (+Roll)'
         WHEN v_new_pos = 56 THEN ' HOME! (+Roll)'
         WHEN v_dice = 6 THEN ' (Rolled 6 â€¢ +Roll)'
         ELSE ' (' || v_dice || ')' END;

  UPDATE public.ludo_tables
  SET current_seat = v_next_seat,
      turn_phase = 'roll',
      dice_value = NULL,
      consecutive_sixes = CASE WHEN v_bonus AND v_dice = 6 THEN p_table.consecutive_sixes ELSE 0 END,
      turn_deadline_at = now() + interval '22 seconds',
      last_event = v_event,
      updated_at = now()
  WHERE id = p_table.id;

  RETURN jsonb_build_object('success', true, 'won', false, 'new_pos', v_new_pos, 'captured', v_captured, 'bonus_turn', v_bonus);
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_friend_group_member(p_group_id uuid, p_friend_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_target public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_friend_group_member(p_group_id) THEN RAISE EXCEPTION 'Not a member of this group.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, p_friend_user_id)
      AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, p_friend_user_id)
  ) THEN
    RAISE EXCEPTION 'Only accepted friends can be added.';
  END IF;

  SELECT * INTO v_target FROM public.profiles WHERE id = p_friend_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found.'; END IF;

  INSERT INTO public.friend_group_members (group_id, user_id, role, is_active)
  VALUES (p_group_id, p_friend_user_id, 'member', true)
  ON CONFLICT (group_id, user_id) DO UPDATE SET is_active = true;

  INSERT INTO public.friend_group_messages (group_id, sender_id, sender_name, message, is_system)
  VALUES (p_group_id, v_uid, 'System', COALESCE(NULLIF(v_target.full_name,''), 'Player') || ' joined the group.', true);

  RETURN jsonb_build_object('success', true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_friend_group(p_name text, p_member_ids uuid[] DEFAULT ARRAY[]::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(COALESCE(p_name, ''));
  v_me public.profiles%ROWTYPE;
  v_gid uuid;
  v_mid uuid;
  v_cols text[] := ARRAY['#6d28d9', '#059669', '#d97706', '#2563eb', '#db2777'];
  v_col text := v_cols[1 + floor(random() * 5)::int];
  v_added integer := 1;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF char_length(v_name) < 2 OR char_length(v_name) > 40 THEN
    RAISE EXCEPTION 'Group name must be 2 to 40 characters.';
  END IF;

  SELECT * INTO v_me FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.friend_groups (name, created_by, avatar_color)
  VALUES (v_name, v_uid, v_col)
  RETURNING id INTO v_gid;

  INSERT INTO public.friend_group_members (group_id, user_id, role, is_active)
  VALUES (v_gid, v_uid, 'admin', true);

  IF p_member_ids IS NOT NULL THEN
    FOREACH v_mid IN ARRAY p_member_ids LOOP
      IF v_mid IS NOT NULL AND v_mid <> v_uid AND EXISTS (
        SELECT 1 FROM public.friendships f
        WHERE f.status = 'accepted'
          AND LEAST(f.requester_id, f.addressee_id) = LEAST(v_uid, v_mid)
          AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(v_uid, v_mid)
      ) THEN
        INSERT INTO public.friend_group_members (group_id, user_id, role, is_active)
        VALUES (v_gid, v_mid, 'member', true)
        ON CONFLICT (group_id, user_id) DO UPDATE SET is_active = true;
        v_added := v_added + 1;
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.friend_group_messages (group_id, sender_id, sender_name, message, is_system)
  VALUES (v_gid, v_uid, 'System', COALESCE(NULLIF(v_me.full_name,''), 'Host') || ' created group "' || v_name || '" (' || v_added || ' members).', true);

  RETURN jsonb_build_object('id', v_gid, 'name', v_name, 'members', v_added);
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_friend_ludo_room_v2(p_max_players integer DEFAULT 12, p_match_type text DEFAULT 'free'::text, p_entry_fee integer DEFAULT 0, p_title text DEFAULT 'Friends Ludo'::text, p_win_tokens integer DEFAULT 4)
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
  v_wt integer := CASE WHEN COALESCE(p_win_tokens, 4) = 2 THEN 2 ELSE 4 END;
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

  IF EXISTS (
    SELECT 1 FROM public.ludo_rooms lr
    JOIN public.ludo_players lp ON lp.room_id = lr.id AND lp.user_id = v_uid AND lp.round_no >= 1
    WHERE lr.status IN ('waiting', 'playing')
  ) THEN
    RAISE EXCEPTION 'Finish or leave your current active Ludo room first.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_prof.full_name), ''), NULLIF(btrim(v_prof.in_game_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));

  INSERT INTO public.ludo_rooms (
    room_code, title, visibility, match_type, entry_fee, max_players, win_tokens, is_multi_table, host_user_id, expires_at
  ) VALUES (
    public._sz_gen_ludo_code(),
    COALESCE(NULLIF(btrim(p_title), ''), 'Friends Ludo'),
    'friends', v_mtype, v_fee, v_max, v_wt, (v_max > 4), v_uid, now() + interval '10 minutes'
  ) RETURNING * INTO v_room;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Friends Ludo (' || v_room.room_code || ')', 'LUDO-FR-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee);

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_friend_groups()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_groups jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN RETURN '[]'::jsonb; END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(g) ORDER BY COALESCE(g.last_at, g.created_at) DESC), '[]'::jsonb)
  INTO v_groups
  FROM (
    SELECT
      fg.id,
      fg.name,
      fg.avatar_color,
      fg.created_by,
      fg.created_at,
      (SELECT COUNT(*) FROM public.friend_group_members m WHERE m.group_id = fg.id AND m.is_active = true) AS member_count,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('user_id', p.id, 'display_id', p.display_id, 'full_name', COALESCE(NULLIF(p.full_name,''),'Player'), 'avatar_url', COALESCE(p.avatar_url,''), 'role', m.role)), '[]'::jsonb)
       FROM public.friend_group_members m JOIN public.profiles p ON p.id = m.user_id
       WHERE m.group_id = fg.id AND m.is_active = true) AS members,
      (SELECT lm.message FROM public.friend_group_messages lm WHERE lm.group_id = fg.id ORDER BY lm.created_at DESC LIMIT 1) AS last_message,
      (SELECT lm.created_at FROM public.friend_group_messages lm WHERE lm.group_id = fg.id ORDER BY lm.created_at DESC LIMIT 1) AS last_at
    FROM public.friend_groups fg
    JOIN public.friend_group_members mym ON mym.group_id = fg.id AND mym.user_id = v_uid AND mym.is_active = true
  ) g;

  RETURN v_groups;
END;
$function$;

CREATE OR REPLACE FUNCTION public.join_or_create_public_ludo_v2(p_match_type text DEFAULT 'free'::text, p_entry_fee integer DEFAULT 0, p_max_players integer DEFAULT 2, p_with_bot boolean DEFAULT false, p_win_tokens integer DEFAULT 4)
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
  v_max integer := COALESCE(p_max_players, 2);
  v_wt integer := CASE WHEN COALESCE(p_win_tokens, 4) = 2 THEN 2 ELSE 4 END;
  v_room public.ludo_rooms%ROWTYPE;
  v_cnt integer := 0;
  v_bot_names text[] := ARRAY['Bot Alpha', 'Bot Nova', 'Bot Rex'];
  v_i integer;
  v_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Your account is restricted.'; END IF;
  IF v_mtype NOT IN ('free', 'paid') THEN RAISE EXCEPTION 'Invalid match type.'; END IF;
  IF v_max NOT IN (2, 4) THEN RAISE EXCEPTION 'Public tables support 2 or 4 players.'; END IF;

  PERFORM public._sz_ludo_cleanup_stale_rooms();

  IF v_mtype = 'free' THEN
    v_fee := 0;
  ELSE
    IF v_fee NOT IN (10, 25, 50, 100) THEN
      RAISE EXCEPTION 'Allowed paid table entry fees: 10, 25, 50, or 100 PlayCoins.';
    END IF;
    IF COALESCE(p_with_bot, false) THEN
      RAISE EXCEPTION 'Paid matches are real players only.';
    END IF;
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found.'; END IF;
  v_name := COALESCE(NULLIF(btrim(v_prof.full_name), ''), NULLIF(btrim(v_prof.in_game_name), ''), 'Player #' || COALESCE(v_prof.display_id::text, ''));

  SELECT lr.* INTO v_room
  FROM public.ludo_rooms lr
  JOIN public.ludo_players lp ON lp.room_id = lr.id AND lp.user_id = v_uid AND lp.round_no >= 1
  WHERE lr.status IN ('waiting', 'playing')
  ORDER BY lr.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'resumed', true);
  END IF;

  IF NOT COALESCE(p_with_bot, false) THEN
    SELECT lr.* INTO v_room
    FROM public.ludo_rooms lr
    WHERE lr.visibility = 'public'
      AND lr.status = 'waiting'
      AND lr.match_type = v_mtype
      AND lr.entry_fee = v_fee
      AND lr.max_players = v_max
      AND lr.win_tokens = v_wt
      AND (SELECT COUNT(*) FROM public.ludo_players lp WHERE lp.room_id = lr.id AND lp.round_no = 1) < lr.max_players
    ORDER BY lr.created_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED;
  END IF;

  IF NOT FOUND THEN
    INSERT INTO public.ludo_rooms (
      room_code, title, visibility, match_type, entry_fee, max_players, win_tokens, is_multi_table, host_user_id, expires_at
    ) VALUES (
      public._sz_gen_ludo_code(),
      CASE WHEN v_mtype = 'free' THEN (CASE WHEN v_wt = 2 THEN 'Quick Free ' ELSE 'Free Ludo ' END) || v_max || 'P'
           ELSE (CASE WHEN v_wt = 2 THEN 'Quick Ludo ' ELSE 'Ludo ' END) || v_max || 'P â€¢ ' || v_fee || ' C' END,
      'public', v_mtype, v_fee, v_max, v_wt, false, v_uid, now() + interval '3 minutes'
    ) RETURNING * INTO v_room;
  END IF;

  IF v_fee > 0 THEN
    PERFORM public._sz_ludo_wallet_debit(v_uid, v_fee, 'Ludo Entry (' || v_room.room_code || ')', 'LUDO-ENT-' || v_room.room_code);
  END IF;

  INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, display_id, entry_paid)
  VALUES (v_room.id, 1, v_uid, false, v_name, COALESCE(v_prof.avatar_url, ''), v_prof.display_id, v_fee);

  IF COALESCE(p_with_bot, false) AND v_mtype = 'free' THEN
    FOR v_i IN 1..(v_max - 1) LOOP
      INSERT INTO public.ludo_players (room_id, round_no, user_id, is_bot, display_name, avatar_url, entry_paid)
      VALUES (v_room.id, 1, NULL, true, v_bot_names[1 + ((v_i - 1) % 3)], '', 0);
    END LOOP;
  END IF;

  SELECT COUNT(*) INTO v_cnt FROM public.ludo_players WHERE room_id = v_room.id AND round_no = 1;
  IF v_cnt >= v_room.max_players THEN
    PERFORM public._sz_ludo_start_room_internal(v_room.id);
  END IF;

  RETURN jsonb_build_object('room_id', v_room.id, 'room_code', v_room.room_code, 'resumed', false);
END;
$function$;

CREATE OR REPLACE FUNCTION public.leave_friend_group(p_group_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_me public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_me FROM public.profiles WHERE id = v_uid;

  UPDATE public.friend_group_members
  SET is_active = false
  WHERE group_id = p_group_id AND user_id = v_uid;

  INSERT INTO public.friend_group_messages (group_id, sender_id, sender_name, message, is_system)
  VALUES (p_group_id, v_uid, 'System', COALESCE(NULLIF(v_me.full_name,''), 'Player') || ' left the group.', true);

  RETURN jsonb_build_object('success', true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.send_friend_dm_v2(p_friend_user_id uuid, p_message text, p_invite_room_code text DEFAULT ''::text, p_tour_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_msg text := btrim(COALESCE(p_message, ''));
  v_code text := upper(btrim(COALESCE(p_invite_room_code, '')));
  v_me public.profiles%ROWTYPE;
  v_row public.friend_messages%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF v_msg = '' AND v_code = '' AND p_tour_id IS NULL THEN RAISE EXCEPTION 'Message cannot be empty.'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND LEAST(requester_id, addressee_id) = LEAST(v_uid, p_friend_user_id)
      AND GREATEST(requester_id, addressee_id) = GREATEST(v_uid, p_friend_user_id)
  ) THEN
    RAISE EXCEPTION 'You can only chat with accepted friends.';
  END IF;

  SELECT * INTO v_me FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.friend_messages (sender_id, receiver_id, message, invite_room_code, tour_id)
  VALUES (v_uid, p_friend_user_id, left(v_msg, 500), left(v_code, 16), p_tour_id)
  RETURNING * INTO v_row;

  IF v_code <> '' THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
      p_friend_user_id,
      'Ludo Lobby Invite from ' || COALESCE(NULLIF(v_me.full_name,''), 'Friend'),
      'Join Ludo Room ' || v_code || ' with your friend!',
      'match'
    );
  ELSIF p_tour_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, tournament_id, title, message, type)
    VALUES (
      p_friend_user_id,
      p_tour_id,
      'Squad Match Invite from ' || COALESCE(NULLIF(v_me.full_name,''), 'Friend'),
      COALESCE(NULLIF(v_msg,''), 'Your friend invited you to join a BGMI/Free Fire match!'),
      'match'
    );
  END IF;

  RETURN jsonb_build_object('success', true, 'id', v_row.id, 'created_at', v_row.created_at);
END;
$function$;

CREATE OR REPLACE FUNCTION public.send_group_message(p_group_id uuid, p_message text DEFAULT ''::text, p_invite_room_code text DEFAULT ''::text, p_tour_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_msg text := btrim(COALESCE(p_message, ''));
  v_code text := upper(btrim(COALESCE(p_invite_room_code, '')));
  v_me public.profiles%ROWTYPE;
  v_name text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF NOT public.is_not_banned() THEN RAISE EXCEPTION 'Account restricted.'; END IF;
  IF NOT public.is_friend_group_member(p_group_id) THEN RAISE EXCEPTION 'Join the group to chat.'; END IF;
  IF v_msg = '' AND v_code = '' AND p_tour_id IS NULL THEN RAISE EXCEPTION 'Empty message.'; END IF;

  SELECT * INTO v_me FROM public.profiles WHERE id = v_uid;
  v_name := COALESCE(NULLIF(btrim(v_me.full_name), ''), NULLIF(btrim(v_me.in_game_name), ''), 'Player #' || COALESCE(v_me.display_id::text, ''));

  INSERT INTO public.friend_group_messages (group_id, sender_id, sender_name, message, invite_room_code, tour_id, is_system)
  VALUES (p_group_id, v_uid, v_name, left(v_msg, 500), left(v_code, 16), p_tour_id, false);

  RETURN jsonb_build_object('success', true);
END;
$function$;
