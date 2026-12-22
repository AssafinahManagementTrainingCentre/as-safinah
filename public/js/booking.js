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

// Show seats left in each one-day group (from the public course_booking_status function) beside the
// group choice. Only seat counts come back; no personal data. Without an answer the line stays hidden.
export async function mountBookingStatus(page, lang) {
  if (!isSupabaseUrl(config.supabaseUrl) || !config.supabaseKey) return;
  await Promise.all(page.dataset.bookingGroups.split(' ').map(async id => {
    try {
      const status = await bookingStatus(id);
      const note = page.querySelector(`[data-booking-seats="${id}"]`);
      note.textContent = status.seatsLeft > 0
        ? t(lang, 'introGroupSeats').replace('{left}', status.seatsLeft).replace('{limit}', status.seatLimit)
        : t(lang, 'introGroupFull');
      note.hidden = false;
    } catch {
      /* Seat counts are optional: the booking itself still checks for a free seat. */
    }
  }));
}
