import { supabase } from './supabase';
import { getLocalNowInTimezone, isRealCalendarDate } from './validation';
import type {
  ArtistAvailability,
  ArtistProfile,
  FaqCategory,
  FaqItem,
  Review,
  Studio,
  StudioHour,
  StudioPayload,
  TattooCategory,
  TattooDesign,
} from '../types/database';

const FALLBACK_STUDIO: Studio = {
  id: 1,
  name: 'Black Iris Tattoo Studio',
  slug: 'black-iris-studio',
  email: 'hello@blackiristattoo.example',
  phone: '+1-555-0100',
  address_line1: '214 Mercer Street',
  address_line2: null,
  city: 'New York',
  state_region: 'NY',
  postal_code: '10012',
  country: 'United States',
  timezone: 'America/New_York',
  currency: 'USD',
  deposit_percent: 25,
  booking_window_days: 90,
  pending_hold_hours: 48,
  min_client_age: 18,
  is_active: true,
};

const FALLBACK_HOURS: StudioHour[] = [
  { id: 1, studio_id: 1, day_of_week: 1, open_time: null, close_time: null, is_closed: true },
  { id: 2, studio_id: 1, day_of_week: 2, open_time: '11:00:00', close_time: '20:00:00', is_closed: false },
  { id: 3, studio_id: 1, day_of_week: 3, open_time: '11:00:00', close_time: '20:00:00', is_closed: false },
  { id: 4, studio_id: 1, day_of_week: 4, open_time: '11:00:00', close_time: '20:00:00', is_closed: false },
  { id: 5, studio_id: 1, day_of_week: 5, open_time: '11:00:00', close_time: '20:00:00', is_closed: false },
  { id: 6, studio_id: 1, day_of_week: 6, open_time: '11:00:00', close_time: '20:00:00', is_closed: false },
  { id: 7, studio_id: 1, day_of_week: 7, open_time: '11:00:00', close_time: '20:00:00', is_closed: false },
];

export const DAY_NAMES: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

export const DAY_SHORT: Record<number, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};

export function formatTime12(raw: string | null | undefined): string {
  if (!raw) return '';
  const [hStr, mStr] = raw.split(':');
  const h = Number(hStr);
  const m = Number(mStr || '0');
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export async function fetchStudioData(): Promise<StudioPayload> {
  // Eliminates request waterfalls by firing all RLS-approved anon catalog reads in parallel.
  const [
    studiosRes,
    hoursRes,
    categoriesRes,
    artistsRes,
    specialtiesRes,
    availabilityRes,
    designsRes,
    reviewsRes,
    faqCatsRes,
    faqsRes,
  ] = await Promise.all([
    supabase.from('studios').select('*').eq('is_active', true).order('id').limit(1),
    supabase.from('studio_hours').select('*').order('day_of_week'),
    supabase.from('tattoo_categories').select('*').eq('is_active', true).order('display_order'),
    supabase.from('artist_profiles').select('*').order('display_order'),
    supabase.from('artist_specialties').select('artist_id, category_id'),
    supabase.from('artist_availability').select('*').eq('is_available', true).order('day_of_week'),
    supabase
      .from('tattoo_designs')
      .select('*')
      .eq('is_active', true)
      .order('is_featured', { ascending: false })
      .order('uploaded_at', { ascending: false }),
    supabase
      .from('reviews')
      .select('id, appointment_id, artist_id, rating, comment, is_visible, created_at')
      .eq('is_visible', true)
      .order('created_at', { ascending: false }),
    supabase.from('faq_categories').select('*').eq('is_active', true).order('display_order'),
    supabase.from('faqs').select('id, category_id, question, answer, display_order, is_published').eq('is_published', true).order('display_order'),
  ]);

  const firstStudio = studiosRes.data?.[0];
  const studio: Studio = firstStudio
    ? {
        ...(firstStudio as Studio),
        deposit_percent: Number(firstStudio.deposit_percent),
      }
    : FALLBACK_STUDIO;

  const hasLiveData = Boolean(studiosRes.data?.length && artistsRes.data?.length);

  const hours = (hoursRes.data?.length ? hoursRes.data : FALLBACK_HOURS) as StudioHour[];
  const categories = (categoriesRes.data ?? []) as TattooCategory[];
  const categoryMap = new Map<number, TattooCategory>(categories.map((c) => [c.id, c]));

  const availabilityRows = (availabilityRes.data ?? []) as ArtistAvailability[];
  const reviewsRows = (reviewsRes.data ?? []) as Review[];

  const artistNameMap = new Map<number, { name: string; slug: string }>();
  for (const a of artistsRes.data ?? []) {
    artistNameMap.set(a.id, { name: a.display_name, slug: a.slug });
  }

  const specialtiesByArtist = new Map<number, Pick<TattooCategory, 'id' | 'name' | 'slug'>[]>();
  for (const sp of specialtiesRes.data ?? []) {
    const cat = categoryMap.get(sp.category_id);
    if (!cat) continue;
    const list = specialtiesByArtist.get(sp.artist_id) ?? [];
    list.push({ id: cat.id, name: cat.name, slug: cat.slug });
    specialtiesByArtist.set(sp.artist_id, list);
  }

  const availByArtist = new Map<number, ArtistAvailability[]>();
  for (const av of availabilityRows) {
    const list = availByArtist.get(av.artist_id) ?? [];
    list.push(av);
    availByArtist.set(av.artist_id, list);
  }

  const ratingsByArtist = new Map<number, { sum: number; count: number }>();
  for (const r of reviewsRows) {
    const agg = ratingsByArtist.get(r.artist_id) ?? { sum: 0, count: 0 };
    agg.sum += Number(r.rating);
    agg.count += 1;
    ratingsByArtist.set(r.artist_id, agg);
  }

  const artists: ArtistProfile[] = (artistsRes.data ?? []).map((raw) => {
    const agg = ratingsByArtist.get(raw.id);
    return {
      ...raw,
      hourly_rate: raw.hourly_rate != null ? Number(raw.hourly_rate) : null,
      min_session_price: Number(raw.min_session_price ?? 0),
      specialties: specialtiesByArtist.get(raw.id) ?? [],
      availability: availByArtist.get(raw.id) ?? [],
      avg_rating: agg ? Math.round((agg.sum / agg.count) * 100) / 100 : null,
      review_count: agg ? agg.count : 0,
    };
  });

  const designs: TattooDesign[] = (designsRes.data ?? []).map((d) => {
    const artistMeta = artistNameMap.get(d.artist_id);
    const catMeta = categoryMap.get(d.category_id);
    return {
      ...d,
      artist_name: artistMeta?.name,
      artist_slug: artistMeta?.slug,
      category_name: catMeta?.name,
      category_slug: catMeta?.slug,
    };
  });

  const reviews: Review[] = reviewsRows.map((r) => ({
    ...r,
    artist_name: artistNameMap.get(r.artist_id)?.name,
  }));

  const faqsByCat = new Map<number, FaqItem[]>();
  for (const f of (faqsRes.data ?? []) as FaqItem[]) {
    const list = faqsByCat.get(f.category_id) ?? [];
    list.push(f);
    faqsByCat.set(f.category_id, list);
  }

  const faqCategories: FaqCategory[] = (faqCatsRes.data ?? []).map((fc) => ({
    id: fc.id,
    name: fc.name,
    slug: fc.slug,
    display_order: fc.display_order,
    faqs: faqsByCat.get(fc.id) ?? [],
  }));

  return {
    studio,
    hours,
    categories,
    artists,
    designs,
    reviews,
    faqCategories,
    source: hasLiveData ? 'supabase' : 'fallback',
  };
}

/**
 * Generates valid candidate time slots from an artist's recurring schedule,
 * respecting studio timezone, studio closed days, accepting-bookings status,
 * and filtering out times that have already passed today.
 */
export function computeCandidateSlots(
  artist: ArtistProfile | null,
  dateStr: string,
  durationMinutes: number,
  studioTimezone = 'UTC',
  studioHours: StudioHour[] = [],
  stepMinutes = 30
): string[] {
  if (!artist || !artist.is_accepting_bookings || !isRealCalendarDate(dateStr)) return [];
  if (durationMinutes < 15 || durationMinutes > 720) return [];

  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const isoDay = utcDay === 0 ? 7 : utcDay; // ISO Monday=1..Sunday=7

  const studioDay = studioHours.find((h) => h.day_of_week === isoDay);
  if (studioDay?.is_closed) return [];

  const windows = artist.availability.filter((w) => w.is_available && w.day_of_week === isoDay);
  if (windows.length === 0) return [];

  const nowLocal = getLocalNowInTimezone(studioTimezone);
  if (dateStr < nowLocal.dateIso) return [];
  const isToday = dateStr === nowLocal.dateIso;

  const studioOpenMin = studioDay?.open_time
    ? Number(studioDay.open_time.split(':')[0]) * 60 + Number(studioDay.open_time.split(':')[1] || 0)
    : 0;
  const studioCloseMin = studioDay?.close_time
    ? Number(studioDay.close_time.split(':')[0]) * 60 + Number(studioDay.close_time.split(':')[1] || 0)
    : 24 * 60;

  const slots: string[] = [];
  for (const win of windows) {
    const [sh, sm] = win.start_time.split(':').map(Number);
    const [eh, em] = win.end_time.split(':').map(Number);
    let cursor = Math.max(sh * 60 + (sm || 0), studioOpenMin);
    const end = Math.min(eh * 60 + (em || 0), studioCloseMin);
    while (cursor + durationMinutes <= end) {
      if (!isToday || cursor > nowLocal.minutes) {
        const hh = String(Math.floor(cursor / 60)).padStart(2, '0');
        const mm = String(cursor % 60).padStart(2, '0');
        slots.push(`${hh}:${mm}`);
      }
      cursor += stepMinutes;
    }
  }
  return slots;
}
