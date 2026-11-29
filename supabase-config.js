const SUPABASE_URL = 'https://ksxykgrgmbirxnokyekb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5';

window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storageKey: 'sz-admin-auth-token',
    persistSession: true,
    autoRefreshToken: true,
  },
});
