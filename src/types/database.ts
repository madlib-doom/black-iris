export interface Studio {
  id: number;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state_region: string | null;
  postal_code: string | null;
  country: string | null;
  timezone: string;
  currency: string;
  deposit_percent: number;
  booking_window_days: number;
  pending_hold_hours: number;
  min_client_age: number;
  is_active: boolean;
}

export interface StudioHour {
  id: number;
  studio_id: number;
  day_of_week: number;
  open_time: string | null;
  close_time: string | null;
  is_closed: boolean;
}

export interface TattooCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  cover_image_path: string | null;
  display_order: number;
  is_active: boolean;
}

export interface ArtistProfile {
  id: number;
  user_id: number;
  studio_id: number;
  display_name: string;
  slug: string;
  biography: string | null;
  profile_image_path: string | null;
  years_experience: number;
  hourly_rate: number | null;
  min_session_price: number;
  is_accepting_bookings: boolean;
  is_guest_artist: boolean;
  display_order: number;
  specialties: Pick<TattooCategory, 'id' | 'name' | 'slug'>[];
  availability: ArtistAvailability[];
  avg_rating: number | null;
  review_count: number;
}

export interface ArtistAvailability {
  id: number;
  artist_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_available: boolean;
}

export interface TattooDesign {
  id: number;
  artist_id: number;
  category_id: number;
  title: string;
  description: string | null;
  image_path: string;
  is_featured: boolean;
  is_active: boolean;
  uploaded_at: string;
  artist_name?: string;
  artist_slug?: string;
  category_name?: string;
  category_slug?: string;
}

export interface Review {
  id: number;
  appointment_id: number;
  artist_id: number;
  rating: number;
  comment: string | null;
  is_visible: boolean;
  created_at: string;
  artist_name?: string;
}

export interface FaqCategory {
  id: number;
  name: string;
  slug: string;
  display_order: number;
  faqs: FaqItem[];
}

export interface FaqItem {
  id: number;
  category_id: number;
  question: string;
  answer: string;
  display_order: number;
  is_published: boolean;
}

export interface StudioPayload {
  studio: Studio;
  hours: StudioHour[];
  categories: TattooCategory[];
  artists: ArtistProfile[];
  designs: TattooDesign[];
  reviews: Review[];
  faqCategories: FaqCategory[];
  source: 'supabase' | 'fallback';
}

export interface BookingDraft {
  artistId: number | null;
  appointmentType: 'tattoo_session' | 'consultation';
  isVirtual: boolean;
  date: string;
  startTime: string;
  durationMinutes: number;
  estimatedSize: 'tiny' | 'small' | 'medium' | 'large' | 'extra_large';
  bodyPlacement: string;
  tattooDescription: string;
  customerNotes: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  dateOfBirth: string;
  referenceFiles: string[];
}
