import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://bvfbaflohtwhgfqrftmc.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_h3nzsg5qjPf95tyb26fqQg__eezJgRC';

// Uses only the publishable (anon-scoped) key — all queries are strictly governed by Supabase RLS.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export const SUPABASE_FUNCTIONS_URL = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1`;
export const FLASK_API_URL = (import.meta.env.VITE_FLASK_API_URL || '').replace(/\/$/, '');

// Maps seeded DB relative image paths to bundled editorial photography in /public/images
const IMAGE_OVERRIDES: Record<string, string> = {
  'uploads/public/artists/amara/profile.jpg': '/images/artist-amara.jpg',
  'uploads/public/artists/liam/profile.jpg': '/images/artist-liam.jpg',
  'uploads/public/portfolios/amara/peony-forearm.jpg': '/images/design-peony.jpg',
  'uploads/public/portfolios/amara/nocturne-owl.jpg': '/images/design-owl.jpg',
  'uploads/public/portfolios/liam/obsidian-compass.jpg': '/images/design-compass.jpg',
};

export function resolveMediaUrl(
  path: string | null | undefined,
  fallback = '/images/studio-interior.jpg'
): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/images/')) {
    return path;
  }
  return IMAGE_OVERRIDES[path] ?? fallback;
}
