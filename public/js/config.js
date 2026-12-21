// Public client settings only. The Supabase publishable key is designed to be public.
// The same environment-specific project serves applications, sign-in and the reader.
import { readSiteConfig } from './site-config.js';

const site = readSiteConfig();
const defaults = {
  applicationSupabaseUrl: site.projectUrl,
  applicationTurnstileSiteKey: site.turnstileSiteKey,
  supabaseUrl: site.projectUrl,
  supabaseKey: site.publishableKey,
  // Public destinations for optional support links. Payments stay outside this client.
  donateUrl: 'https://donate.onenationuk.org/donate?formId=1300&start=project&givingType=donation&option=2916&campaign=2917&intention=&location=&theme=',
  feesPaymentUrl: '',
  // Picture of the centre's Sham Cash receive QR code, shown with the payment details. Empty hides it.
  shamCashQrUrl: 'assets/sham-cash-qr.png',
};

// Tests may set window.SAFINAH_CONFIG before the app loads.
export const config = { ...defaults, ...(globalThis.SAFINAH_CONFIG || {}) };
export const readerEnabled = Boolean(config.supabaseUrl && config.supabaseKey);
