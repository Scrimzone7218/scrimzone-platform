-- Phase 1: Optimize RLS initplan (wrap auth.uid() in scalar subselect) and add missing FK indexes

-- A. Covering indexes for unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_bonus_task_claims_task_id ON public.bonus_task_claims (task_id);
CREATE INDEX IF NOT EXISTS idx_community_bans_banned_by ON public.community_bans (banned_by);
CREATE INDEX IF NOT EXISTS idx_community_posts_author_id ON public.community_posts (author_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_reply_to_id ON public.community_posts (reply_to_id);
CREATE INDEX IF NOT EXISTS idx_deposit_requests_reviewed_by ON public.deposit_requests (reviewed_by);
CREATE INDEX IF NOT EXISTS idx_deposit_requests_user_id ON public.deposit_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_game_modes_game_card_id ON public.game_modes (game_card_id);
CREATE INDEX IF NOT EXISTS idx_match_card_templates_game_card_id ON public.match_card_templates (game_card_id);
CREATE INDEX IF NOT EXISTS idx_match_card_templates_game_mode_id ON public.match_card_templates (game_mode_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_by ON public.notifications (created_by);
CREATE INDEX IF NOT EXISTS idx_notifications_tournament_id ON public.notifications (tournament_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_referred_by ON public.profiles (referred_by);
CREATE INDEX IF NOT EXISTS idx_referral_rewards_referrer_id ON public.referral_rewards (referrer_id);
CREATE INDEX IF NOT EXISTS idx_staff_accounts_created_by ON public.staff_accounts (created_by);
CREATE INDEX IF NOT EXISTS idx_staff_activity_logs_staff_id ON public.staff_activity_logs (staff_id);
CREATE INDEX IF NOT EXISTS idx_support_messages_sender_id ON public.support_messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to ON public.support_tickets (assigned_to);
CREATE INDEX IF NOT EXISTS idx_support_tickets_handled_by ON public.support_tickets (handled_by);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON public.support_tickets (user_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_created_by ON public.tournaments (created_by);
CREATE INDEX IF NOT EXISTS idx_tournaments_game_card_id ON public.tournaments (game_card_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_game_mode_id ON public.tournaments (game_mode_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON public.wallet_transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_reviewed_by ON public.withdrawal_requests (reviewed_by);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_user_id ON public.withdrawal_requests (user_id);

-- B. Fix auth_rls_initplan by wrapping auth.uid() in (select auth.uid())
ALTER POLICY sz_app_secrets_super_admin_only ON public.app_secrets
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = 'super_admin' AND COALESCE(p.is_banned, false) = false))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = 'super_admin' AND COALESCE(p.is_banned, false) = false));

ALTER POLICY bonus_claims_read ON public.bonus_task_claims
  USING ((user_id = (select auth.uid())) OR is_active_staff());

ALTER POLICY community_bans_self_or_staff_read ON public.community_bans
  USING (((select auth.uid()) = user_id) OR is_active_staff());

ALTER POLICY sz_community_bans_own_or_staff_read ON public.community_bans
  USING ((user_id = (select auth.uid())) OR (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = ANY (ARRAY['super_admin','staff']) AND COALESCE(p.is_banned, false) = false)));

ALTER POLICY sz_community_posts_staff_write ON public.community_posts
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = ANY (ARRAY['super_admin','staff']) AND COALESCE(p.is_banned, false) = false))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = ANY (ARRAY['super_admin','staff']) AND COALESCE(p.is_banned, false) = false));

ALTER POLICY deposits_player_insert ON public.deposit_requests
  WITH CHECK ((user_id = (select auth.uid())) AND (status = 'pending') AND is_not_banned());

ALTER POLICY deposits_read ON public.deposit_requests
  USING ((user_id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('deposits_manage') OR has_staff_permission('dashboard_view'));

ALTER POLICY notifications_read ON public.notifications
  USING (((user_id IS NULL) AND (tournament_id IS NULL)) OR (user_id = (select auth.uid())) OR ((tournament_id IS NOT NULL) AND (EXISTS (SELECT 1 FROM public.tournament_entries te WHERE te.tournament_id = notifications.tournament_id AND te.user_id = (select auth.uid())))) OR is_active_staff());

ALTER POLICY notifications_update ON public.notifications
  USING ((user_id = (select auth.uid())) OR is_super_admin())
  WITH CHECK ((user_id = (select auth.uid())) OR is_super_admin());

ALTER POLICY sz_auth_read_own_or_global_notifications ON public.notifications
  USING (((user_id IS NULL) AND (tournament_id IS NULL)) OR (user_id = (select auth.uid())));

ALTER POLICY profiles_read ON public.profiles
  USING ((id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('users_view') OR has_staff_permission('dashboard_view'));

ALTER POLICY profiles_update ON public.profiles
  USING (((id = (select auth.uid())) AND is_not_banned()) OR is_super_admin() OR has_staff_permission('users_edit_profile') OR has_staff_permission('users_ban') OR has_staff_permission('users_adjust_wallet'))
  WITH CHECK (((id = (select auth.uid())) AND is_not_banned()) OR is_super_admin() OR has_staff_permission('users_edit_profile') OR has_staff_permission('users_ban') OR has_staff_permission('users_adjust_wallet'));

ALTER POLICY sz_referral_rewards_select_own_or_admin ON public.referral_rewards
  USING ((referrer_id = (select auth.uid())) OR (referred_user_id = (select auth.uid())) OR (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = ANY (ARRAY['super_admin','staff']))));

ALTER POLICY staff_accounts_read ON public.staff_accounts
  USING ((user_id = (select auth.uid())) OR is_super_admin());

ALTER POLICY staff_logs_staff_insert ON public.staff_activity_logs
  WITH CHECK (is_super_admin() OR (is_active_staff() AND (staff_id = (select auth.uid()))));

ALTER POLICY support_messages_player_read ON public.support_messages
  USING ((is_internal_note = false) AND (EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = support_messages.ticket_id AND t.user_id = (select auth.uid()))));

ALTER POLICY sz_support_messages_player_select_public ON public.support_messages
  USING (((COALESCE(is_internal_note, false) = false) AND (EXISTS (SELECT 1 FROM public.support_tickets st WHERE st.id = support_messages.ticket_id AND st.user_id = (select auth.uid())))) OR (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = ANY (ARRAY['super_admin','staff']) AND COALESCE(p.is_banned, false) = false)));

ALTER POLICY sz_support_messages_staff_insert ON public.support_messages
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (select auth.uid()) AND p.role = ANY (ARRAY['super_admin','staff']) AND COALESCE(p.is_banned, false) = false));

ALTER POLICY support_player_insert ON public.support_tickets
  WITH CHECK ((user_id = (select auth.uid())) AND is_not_banned());

ALTER POLICY support_read ON public.support_tickets
  USING ((user_id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('support_manage'));

ALTER POLICY entries_read ON public.tournament_entries
  USING ((user_id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('tournament_mgmt') OR has_staff_permission('tournaments_view') OR has_staff_permission('dashboard_view'));

ALTER POLICY transactions_read ON public.transactions
  USING ((user_id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('users_view') OR has_staff_permission('deposits_manage') OR has_staff_permission('withdrawals_manage'));

ALTER POLICY wallet_transactions_read ON public.wallet_transactions
  USING ((user_id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('dashboard_view') OR has_staff_permission('users_view') OR has_staff_permission('deposits_manage') OR has_staff_permission('withdrawals_manage'));

ALTER POLICY withdrawals_read ON public.withdrawal_requests
  USING ((user_id = (select auth.uid())) OR is_super_admin() OR has_staff_permission('withdrawals_manage') OR has_staff_permission('bank_transfers_manage') OR has_staff_permission('dashboard_view'));
