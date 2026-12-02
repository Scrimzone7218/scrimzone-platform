-- Phase 1: Fix game_cards game_type/icon_key and harden Supabase function/RLS security

-- 1. Fix game_cards game_type values so LUDO and FREE FIRE are distinct from BGMI
UPDATE public.game_cards
SET game_type = 'LUDO',
    icon_key = 'dice'
WHERE slug = 'ludo-king' AND game_type <> 'LUDO';

UPDATE public.game_cards
SET game_type = 'FREE FIRE'
WHERE slug = 'free-fire' AND game_type <> 'FREE FIRE';

-- 2. Lock search_path on functions flagged by Supabase Security Advisor (0011)
ALTER FUNCTION public.protect_profile_sensitive_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.protect_tournament_updates() SET search_path = public, pg_temp;
ALTER FUNCTION public.prevent_locked_tournament_edit() SET search_path = public, pg_temp;
ALTER FUNCTION public.sz_normalize_indian_phone(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.sz_sync_community_post_body() SET search_path = public, pg_temp;

-- 3. Explicit deny policy for security_rate_limits (accessed via service_role in Cloudflare Functions only)
CREATE POLICY security_rate_limits_deny_all
  ON public.security_rate_limits
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- 4. Tighten sz_auth_read_own_or_global_notifications so tournament-scoped notices are not broadly readable

-- 5. Revoke anon/PUBLIC EXECUTE from non-public SECURITY DEFINER RPCs and trigger/internal functions
DO $$
DECLARE
  r record;
  v_public_allowlist text[] := ARRAY[
    'get_booked_seats',
    'get_leaderboard',
    'get_leaderboard_v2',
    'get_match_messages',
    'get_match_scoreboard',
    'validate_referral_code',
    'is_super_admin',
    'is_active_staff',
    'is_not_banned',
    'has_staff_permission',
    'has_game_mode_access'
  ];
  v_internal_only text[] := ARRAY[
    'handle_new_user',
    'sync_tournament_filled_slots',
    'sz_auto_tag_match_id_tx',
    'sz_auto_tag_match_id_wt',
    'sz_credit_referral_on_first_paid_match',
    'sz_protect_profile_sensitive_columns',
    'rls_auto_enable',
    'sz_check_community_moderation',
    'sz_resolve_match_display_id'
  ];
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  LOOP
    IF r.proname = ANY(v_internal_only) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated;', r.sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role;', r.sig);
    ELSIF NOT (r.proname = ANY(v_public_allowlist)) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon;', r.sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role;', r.sig);
    END IF;
  END LOOP;
END $$;
