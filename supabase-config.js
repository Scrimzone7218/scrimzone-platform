// ============================================================================
// SCRIMZONE SHARED SUPABASE CONFIGURATION
// Used by both User App (index.html) and Admin/Staff Panel (admin.html)
// ============================================================================

window.SCRIMZONE_CONFIG = {
  BRAND_NAME: 'ScrimZone',
  SUPABASE_URL: 'https://ksxykgrgmbirxnokyekb.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5',
};

if (window.supabase && typeof window.supabase.createClient === 'function') {
  window.sb = window.supabase.createClient(
    window.SCRIMZONE_CONFIG.SUPABASE_URL,
    window.SCRIMZONE_CONFIG.SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }
  );
}
