// Public client settings only. The Supabase publishable key is designed to be public.
// The same environment-specific project serves applications, sign-in and the reader.
import { readSiteConfig } from './site-config.js';

const site = readSiteConfig();
const defaults = {
  applicationSupabaseUrl: site.projectUrl,
  applicationTurnstileSiteKey: site.turnstileSiteKey,
  supabaseUrl: site.projectUrl,
  supabaseKey: site.publishableKey,
};

// Tests may set window.SAFINAH_CONFIG before the app loads.
export const config = { ...defaults, ...(globalThis.SAFINAH_CONFIG || {}) };
export const readerEnabled = Boolean(config.supabaseUrl && config.supabaseKey);
