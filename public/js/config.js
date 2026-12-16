// Public client settings only. The Supabase publishable (anon) key is designed to be public;
// never put a service role key, password or other secret in this file.
// Leave url empty to keep sign-in and the handbook reader switched off.
const defaults = {
  supabaseUrl: 'https://hzgezvavyjxkoxdoellr.supabase.co',
  supabaseKey: 'sb_publishable_5kpTcVxiA-bpnmlh_onwZg_1XMy36o_',
  // Donations go straight to One Nation (the same donation form as as-safinah.org).
  donateUrl: 'https://donate.onenationuk.org/donate?formId=1300&start=project&givingType=donation&option=2916&campaign=2917&intention=&location=&theme=',
  // Course fees and other payments: add the payment link here. While empty, the Support page says it is coming soon.
  feesPaymentUrl: '',
};

// Tests may set window.SAFINAH_CONFIG before the app loads.
export const config = { ...defaults, ...(globalThis.SAFINAH_CONFIG || {}) };
export const readerEnabled = Boolean(config.supabaseUrl && config.supabaseKey);
