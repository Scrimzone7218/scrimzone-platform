-- Fix Mega Contest total_slots = 0 constraint, _sz_sync_wallet_ledger_from_tx anon execute,
-- wallet_ledger_read initplan, duplicate indexes on friendships, and 7 unindexed foreign keys.

-- 1. Allow total_slots = 0 (Unlimited Mega Contests) in tournaments
ALTER TABLE public.tournaments
  DROP CONSTRAINT IF EXISTS tournaments_total_slots_check;
ALTER TABLE public.tournaments
  ADD CONSTRAINT tournaments_total_slots_check CHECK (total_slots >= 0);

-- 2. Revoke direct API execution from internal trigger helper
REVOKE ALL ON FUNCTION public._sz_sync_wallet_ledger_from_tx() FROM PUBLIC, anon, authenticated;

-- 3. Optimize wallet_ledger_read RLS initplan (evaluate auth.uid() once per statement)
DROP POLICY IF EXISTS wallet_ledger_read ON public.wallet_ledger;
CREATE POLICY wallet_ledger_read ON public.wallet_ledger
FOR SELECT TO authenticated
USING (
  (user_id = (SELECT auth.uid()))
  OR public.is_super_admin()
  OR public.has_staff_permission('dashboard_view'::text)
  OR public.has_staff_permission('deposits_manage'::text)
  OR public.has_staff_permission('withdrawals_manage'::text)
);

-- 4. Drop duplicate indexes on friendships (keep idx_friendships_unique_pair, idx_friendships_req_status, idx_friendships_add_status)
DROP INDEX IF EXISTS public.idx_friendships_pair;
DROP INDEX IF EXISTS public.idx_friendships_requester;
DROP INDEX IF EXISTS public.idx_friendships_addressee;

-- 5. Add covering indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_friend_messages_invite_id ON public.friend_messages (invite_id);
CREATE INDEX IF NOT EXISTS idx_friend_messages_sender_id ON public.friend_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_ludo_messages_table_id ON public.ludo_messages (table_id);
CREATE INDEX IF NOT EXISTS idx_ludo_messages_user_id ON public.ludo_messages (user_id);
CREATE INDEX IF NOT EXISTS idx_ludo_rooms_winner_user_id ON public.ludo_rooms (winner_user_id);
CREATE INDEX IF NOT EXISTS idx_ludo_tables_winner_user_id ON public.ludo_tables (winner_user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user_id ON public.wallet_ledger (user_id);
