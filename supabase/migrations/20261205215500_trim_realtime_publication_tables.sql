-- Trim sensitive, audit-log, ledger, static-config, and unused group tables
-- from supabase_realtime publication while keeping all 24 live-synced app tables active.

DO $$
DECLARE
  v_tbl text;
  v_drop_tables text[] := ARRAY[
    'app_secrets',
    'tournament_rooms',
    'staff_accounts',
    'staff_activity_logs',
    'security_rate_limits',
    'wallet_ledger',
    'transactions',
    'bonus_tasks',
    'bonus_task_claims',
    'referral_rewards',
    'reward_banners',
    'match_card_templates',
    'support_canned_replies',
    'friend_groups',
    'friend_group_members',
    'friend_group_messages'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_drop_tables LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', v_tbl);
    END IF;
  END LOOP;
END $$;
