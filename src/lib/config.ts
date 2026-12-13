// Highkey's Supabase project (the one called "snag"). The "publishable" key is designed to be
// public: the database security rules decide what each person can see.
// NEVER put the secret / service_role key in the app or in any file in this repo.
export const SUPABASE_URL = 'https://ejndexshjtebvuqfjwjv.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_3Qzb1AphL8_Dv_W80sa1fg_bWXyEhkv';

export const APP_NAME = 'Highkey';

// Public pages (GitHub Pages, from the /docs folder of this repo)
export const SITE_URL = 'https://lavanya0493.github.io/highkey';
export const TERMS_URL = `${SITE_URL}/terms.html`;
export const PRIVACY_URL = `${SITE_URL}/privacy.html`;
export const SUPPORT_URL = `${SITE_URL}/support.html`;

// Gmail delivers "+" addresses to the same inbox, so this reaches the same place as the main address.
export const SUPPORT_EMAIL = 'tamilvibe.support+highkey@gmail.com';

// Apple App Review login. This email never receives a code: on the sign-in screen it goes
// straight to the code box, and the "code" is this account's Supabase password
// (set in Supabase → Authentication → Users). The password is not stored in the app.
export const REVIEW_EMAIL = 'tamilvibe.support+highkeyreview@gmail.com';

export const MEDIA_BASE = `${SUPABASE_URL}/storage/v1/object/public/media/`;

// Premium (Apple subscription "highkey_premium_monthly", managed by RevenueCat project "Highkey").
// Paste the Apple API key from RevenueCat → Highkey → API keys (it starts with "appl_").
// This key is designed to be public, like the Supabase publishable key.
export const REVENUECAT_IOS_KEY = 'appl_WdgBZezoXiMShNTlmXOCUGRiDzs';
export const PREMIUM_ENTITLEMENT = 'premium';
