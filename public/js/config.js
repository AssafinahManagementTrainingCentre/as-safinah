// Public client settings only. The Supabase publishable (anon) key is designed to be public;
// never put a service role key, password or other secret in this file.
// Leave url empty to keep sign-in and the handbook reader switched off.
const defaults = {
  applicationSupabaseUrl: document.querySelector('meta[name=safinah-application-supabase-url]')?.content.trim() || '',
  applicationTurnstileSiteKey: document.querySelector('meta[name=safinah-turnstile-site-key]')?.content.trim() || '',
  supabaseUrl: 'https://hzgezvavyjxkoxdoellr.supabase.co',
  supabaseKey: 'sb_publishable_5kpTcVxiA-bpnmlh_onwZg_1XMy36o_',
};

// Tests may set window.SAFINAH_CONFIG before the app loads.
export const config = { ...defaults, ...(globalThis.SAFINAH_CONFIG || {}) };
export const readerEnabled = Boolean(config.supabaseUrl && config.supabaseKey);
