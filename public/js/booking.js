import { translate as t } from './i18n.js';
import { config } from './config.js';
import { isSupabaseUrl } from './site-config.js';

async function bookingStatus(courseId) {
  const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/course_booking_status`, {
    method: 'POST',
    headers: { apikey: config.supabaseKey, Authorization: `Bearer ${config.supabaseKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_course_id: courseId }),
    signal: AbortSignal.timeout(8000),
  });
  const status = response.ok ? await response.json() : null;
  if (!status || !Number.isInteger(status.seatLimit) || !Number.isInteger(status.seatsLeft)) throw new Error('unavailable');
  return status;
}

// Show seats left for each one-day group (from the public course_booking_status function) on the
// booking card and beside the group choice in the form. Only seat counts come back; no personal data.
export async function mountBookingStatus(card, lang) {
  const ids = card.dataset.bookingGroups.split(' ');
  const page = card.closest('main') || document;
  const hide = id => { card.querySelector(`[data-booking-field="${id}"]`)?.closest('div')?.setAttribute('hidden', ''); };
  if (!isSupabaseUrl(config.supabaseUrl) || !config.supabaseKey) { ids.forEach(hide); return; }
  await Promise.all(ids.map(async id => {
    try {
      const status = await bookingStatus(id);
      if (!card.isConnected) return;
      const text = status.seatsLeft > 0
        ? t(lang, 'introGroupSeats').replace('{left}', status.seatsLeft).replace('{limit}', status.seatLimit)
        : t(lang, 'introGroupFull');
      card.querySelector(`[data-booking-seats="${id}"]`).textContent = text;
      if (id === ids[0] && status.startsAt) {
        const date = new Date(status.startsAt);
        const dateNode = card.querySelector('[data-intro-date]');
        if (dateNode && !Number.isNaN(date.getTime())) {
          dateNode.textContent = new Intl.DateTimeFormat(lang, {
            weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Damascus',
          }).format(date);
        }
      }
      const note = page.querySelector(`[data-booking-group-note="${id}"]`);
      if (note) note.textContent = `(${text})`;
    } catch {
      if (card.isConnected) hide(id);
    }
  }));
}
