-- Phase 2: Friends System (Player ID-only), Friend DM Chat, Automated Ludo Engine, Ludo Chat & Leaderboard Integration

-- ============================================================================
-- 1. FRIENDSHIPS & FRIEND DIRECT MESSAGES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT friendships_no_self CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_pair
  ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON public.friendships (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON public.friendships (addressee_id, status);

CREATE TABLE IF NOT EXISTS public.friend_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL DEFAULT '',
  invite_room_code text NOT NULL DEFAULT '',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_friend_messages_pair_time
  ON public.friend_messages (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friend_messages_unread
  ON public.friend_messages (receiver_id, is_read) WHERE is_read = false;

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY friendships_select_own ON public.friendships
  FOR SELECT TO authenticated
  USING (requester_id = (select auth.uid()) OR addressee_id = (select auth.uid()));

CREATE POLICY friend_messages_select_own ON public.friend_messages
  FOR SELECT TO authenticated
  USING (sender_id = (select auth.uid()) OR receiver_id = (select auth.uid()));

CREATE POLICY friend_messages_update_read ON public.friend_messages
  FOR UPDATE TO authenticated
  USING (receiver_id = (select auth.uid()))
  WITH CHECK (receiver_id = (select auth.uid()));

-- ============================================================================
-- 2. AUTOMATED LUDO TABLES (ROOMS, BOARDS, PLAYERS, MESSAGES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ludo_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL UNIQUE,
  title text NOT NULL DEFAULT 'Ludo Match',
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'friends')),
  match_type text NOT NULL DEFAULT 'free' CHECK (match_type IN ('free', 'paid')),
  entry_fee integer NOT NULL DEFAULT 0 CHECK (entry_fee >= 0),
  prize_pool integer NOT NULL DEFAULT 0 CHECK (prize_pool >= 0),
  max_players integer NOT NULL DEFAULT 2 CHECK (max_players IN (2, 3, 4, 8, 10, 12)),
  is_multi_table boolean NOT NULL DEFAULT false,
  current_round integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'completed', 'cancelled')),
  host_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  winner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  prize_credited boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ludo_rooms_status_vis ON public.ludo_rooms (status, visibility, match_type, max_players, entry_fee);
CREATE INDEX IF NOT EXISTS idx_ludo_rooms_host ON public.ludo_rooms (host_user_id);

CREATE TABLE IF NOT EXISTS public.ludo_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.ludo_rooms(id) ON DELETE CASCADE,
  round_no integer NOT NULL DEFAULT 1,
  table_no integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'completed', 'cancelled')),
  current_seat integer NOT NULL DEFAULT 0,
  dice_value integer,
  turn_phase text NOT NULL DEFAULT 'roll' CHECK (turn_phase IN ('roll', 'move')),
  consecutive_sixes integer NOT NULL DEFAULT 0,
  turn_deadline_at timestamptz,
  winner_seat integer,
  winner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_event text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ludo_tables_room_round ON public.ludo_tables (room_id, round_no, table_no);

CREATE TABLE IF NOT EXISTS public.ludo_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.ludo_rooms(id) ON DELETE CASCADE,
  table_id uuid REFERENCES public.ludo_tables(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_bot boolean NOT NULL DEFAULT false,
  display_name text NOT NULL DEFAULT 'Player',
  avatar_url text NOT NULL DEFAULT '',
  display_id integer,
  seat_index integer NOT NULL DEFAULT 0,
  color_index integer NOT NULL DEFAULT 0 CHECK (color_index BETWEEN 0 AND 3),
  tokens jsonb NOT NULL DEFAULT '[-1,-1,-1,-1]'::jsonb,
  entry_paid integer NOT NULL DEFAULT 0,
  missed_turns integer NOT NULL DEFAULT 0,
  is_eliminated boolean NOT NULL DEFAULT false,
  rank_pos integer,
  prize_won integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ludo_players_room ON public.ludo_players (room_id, seat_index);
CREATE INDEX IF NOT EXISTS idx_ludo_players_table ON public.ludo_players (table_id, seat_index);
CREATE INDEX IF NOT EXISTS idx_ludo_players_user ON public.ludo_players (user_id, joined_at DESC);

CREATE TABLE IF NOT EXISTS public.ludo_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.ludo_rooms(id) ON DELETE CASCADE,
  table_id uuid REFERENCES public.ludo_tables(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_name text NOT NULL DEFAULT 'Player',
  message text NOT NULL DEFAULT '',
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ludo_messages_room_time ON public.ludo_messages (room_id, created_at DESC);

ALTER TABLE public.ludo_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ludo_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY ludo_rooms_select_auth ON public.ludo_rooms
  FOR SELECT TO authenticated
  USING (
    visibility = 'public'
    OR host_user_id = (select auth.uid())
    OR EXISTS (SELECT 1 FROM public.ludo_players lp WHERE lp.room_id = ludo_rooms.id AND lp.user_id = (select auth.uid()))
  );

CREATE POLICY ludo_tables_select_auth ON public.ludo_tables
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ludo_rooms lr
      WHERE lr.id = ludo_tables.room_id
        AND (lr.visibility = 'public' OR lr.host_user_id = (select auth.uid())
          OR EXISTS (SELECT 1 FROM public.ludo_players lp WHERE lp.room_id = lr.id AND lp.user_id = (select auth.uid())))
    )
  );

CREATE POLICY ludo_players_select_auth ON public.ludo_players
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ludo_rooms lr
      WHERE lr.id = ludo_players.room_id
        AND (lr.visibility = 'public' OR lr.host_user_id = (select auth.uid())
          OR EXISTS (SELECT 1 FROM public.ludo_players lp2 WHERE lp2.room_id = lr.id AND lp2.user_id = (select auth.uid())))
    )
  );

CREATE POLICY ludo_messages_select_auth ON public.ludo_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.ludo_players lp WHERE lp.room_id = ludo_messages.room_id AND lp.user_id = (select auth.uid()))
  );

-- Enable Realtime on all new tables
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['friendships','friend_messages','ludo_rooms','ludo_tables','ludo_players','ludo_messages']
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;
