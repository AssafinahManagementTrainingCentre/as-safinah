import { isSupabaseUrl, isPublishableKey, isTurnstileSiteKey, isContactEmail } from '../public/js/site-config.js';

const fields = [
  ['SAFINAH_PUBLIC_SUPABASE_URL', 'safinah-supabase-url', isSupabaseUrl, true],
  ['SAFINAH_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'safinah-supabase-publishable-key', isPublishableKey, true],
  ['SAFINAH_PUBLIC_TURNSTILE_SITE_KEY', 'safinah-turnstile-site-key', isTurnstileSiteKey, true],
  ['SAFINAH_PUBLIC_APPLICATION_CONTACT', 'safinah-application-contact', isContactEmail],
];

export function publicSettings(env, { onlineRequired = false } = {}) {
  const settings = new Map(fields.map(([variable, meta, validate, requiredForRelease]) => {
    const value = env[variable]?.trim() ?? '';
    if ((value && !validate(value)) || (!value && onlineRequired && requiredForRelease)) {
      throw new Error(`Set ${variable} to a valid public value.`);
    }
    return [meta, value];
  }));
  if (!settings.get('safinah-supabase-url') &&
      (settings.get('safinah-supabase-publishable-key') || settings.get('safinah-turnstile-site-key'))) {
    throw new Error('Set SAFINAH_PUBLIC_SUPABASE_URL for the configured online features.');
  }
  return settings;
}

export function injectPublicSettings(html, settings) {
  let output = html;
  for (const [name, value] of settings) {
    const marker = `<meta name="${name}" content="">`;
    if (!output.includes(marker)) throw new Error(`Missing empty public configuration marker: ${name}.`);
    output = output.replace(marker, `<meta name="${name}" content="${value}">`);
  }
  return output;
}
