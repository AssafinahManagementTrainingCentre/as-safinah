export const isSupabaseUrl = value => /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(value);
export const isPublishableKey = value => /^sb_publishable_[A-Za-z0-9_-]+$/.test(value);
export const isTurnstileSiteKey = value => /^[0-9]x[A-Za-z0-9_-]{15,98}$/.test(value);
export const isContactEmail = value => /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value);

const readMeta = name => document.querySelector(`meta[name="${name}"]`)?.content.trim() ?? '';

export function readSiteConfig() {
  const projectUrl = readMeta('safinah-supabase-url');
  const publishableKey = readMeta('safinah-supabase-publishable-key');
  const turnstileSiteKey = readMeta('safinah-turnstile-site-key');
  const applicationContact = readMeta('safinah-application-contact');
  return {
    projectUrl: isSupabaseUrl(projectUrl) ? projectUrl : '',
    publishableKey: isPublishableKey(publishableKey) ? publishableKey : '',
    turnstileSiteKey: isTurnstileSiteKey(turnstileSiteKey) ? turnstileSiteKey : '',
    applicationContact: isContactEmail(applicationContact) ? applicationContact : '',
  };
}
