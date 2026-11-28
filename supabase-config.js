window.SCRIMZONE_CONFIG = {
  BRAND_NAME: 'ScrimZone',
  SUPABASE_URL: 'https://ksxykgrgmbirxnokyekb.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_FcE2Dyv9aKaWZfemeAcEtg_Ua4iRKS5',
};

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
