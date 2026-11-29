// ============================================================================
// SCRIMZONE SUPABASE CONFIG — ISOLATED ADMIN & USER AUTH SESSIONS
// ============================================================================
const SUPABASE_URL = 'https://ksxykgrgmbirxnokyekb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5';

const _isAdminApp = /\/admin(\.html)?(\/|$)/i.test(window.location.pathname || '');

window.SUPABASE_URL = SUPABASE_URL;
window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storageKey: _isAdminApp ? 'sz-admin-auth-token' : 'sz-user-auth-token',
    persistSession: true,
    autoRefreshToken: true,
  },
});
