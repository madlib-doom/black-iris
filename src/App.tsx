import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { StudioIntro } from './components/StudioIntro';
import { ArtistsSection } from './components/ArtistsSection';
import { PortfolioSection } from './components/PortfolioSection';
import { BookingSection } from './components/BookingSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { AuthModal, extractAuthProfile, type AuthProfile } from './components/AuthModal';
import { fetchStudioData } from './lib/dataService';
import { supabase } from './lib/supabase';
import { addDaysToIso, getLocalNowInTimezone } from './lib/validation';
import type { BookingDraft, StudioPayload } from './types/database';

function nextOpenDateIso(timezone = 'America/New_York'): string {
  const { dateIso } = getLocalNowInTimezone(timezone);
  let candidate = addDaysToIso(dateIso, 2);
  const [y, m, d] = candidate.split('-').map(Number);
  // Skip Monday (studio closed)
  if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1) {
    candidate = addDaysToIso(candidate, 1);
  }
  return candidate;
}

export default function App() {
  const [data, setData] = useState<StudioPayload | null>(null);
  const [selectedArtistSlug, setSelectedArtistSlug] = useState<string>('all');
  const [currentUser, setCurrentUser] = useState<AuthProfile | null>(null);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'register' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<BookingDraft>({
    artistId: null,
    appointmentType: 'tattoo_session',
    isVirtual: false,
    date: nextOpenDateIso(),
    startTime: '',
    durationMinutes: 180,
    estimatedSize: 'medium',
    bodyPlacement: '',
    tattooDescription: '',
    customerNotes: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    dateOfBirth: '',
    referenceFiles: [],
  });

  useEffect(() => {
    let mounted = true;
    fetchStudioData()
      .then((payload) => {
        if (!mounted) return;
        setData(payload);
        const preferredArtist =
          payload.artists.find((a) => a.is_accepting_bookings) ?? payload.artists[0];
        setDraft((prev) => ({
          ...prev,
          artistId: prev.artistId ?? preferredArtist?.id ?? null,
          date: nextOpenDateIso(payload.studio.timezone),
        }));
      })
      .catch(() => {
        // Silent graceful fallback
      });

    const syncUserToDraft = (profile: AuthProfile) => {
      setCurrentUser(profile);
      setDraft((prev) => ({
        ...prev,
        customerName: profile.fullName || prev.customerName,
        customerEmail: profile.email || prev.customerEmail,
        customerPhone: profile.phone || prev.customerPhone,
        dateOfBirth: profile.dateOfBirth || prev.dateOfBirth,
      }));
    };

    // Detect return from email verification link before Supabase strips the URL hash
    const rawHash = window.location.hash || '';
    const returnedFromVerification =
      rawHash.includes('type=signup') ||
      rawHash.includes('access_token=') ||
      window.location.search.includes('code=');
    const hasLinkError =
      rawHash.includes('error_code=') || window.location.search.includes('error_code=');

    if (hasLinkError) {
      setToastMessage('That verification link has expired or was already used. Please sign in or request a new one.');
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      if (sessionData.session?.user) {
        syncUserToDraft(extractAuthProfile(sessionData.session.user));
        if (returnedFromVerification) {
          setToastMessage('Your email is verified — welcome to Black Iris.');
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (session?.user) {
        syncUserToDraft(extractAuthProfile(session.user));
        if (event === 'SIGNED_IN' && returnedFromVerification) {
          setToastMessage('Your email is verified — welcome to Black Iris.');
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } else {
        setCurrentUser(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  function updateDraft(patch: Partial<BookingDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleAuthenticated(profile: AuthProfile) {
    setCurrentUser(profile);
    setDraft((prev) => ({
      ...prev,
      customerName: profile.fullName || prev.customerName,
      customerEmail: profile.email || prev.customerEmail,
      customerPhone: profile.phone || prev.customerPhone,
      dateOfBirth: profile.dateOfBirth || prev.dateOfBirth,
    }));
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setDraft((prev) => ({
      ...prev,
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      dateOfBirth: '',
    }));
  }

  function handleBookArtist(artistId: number) {
    setDraft((prev) => ({ ...prev, artistId, startTime: '' }));
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' });
  }

  function handleFilterByArtist(slug: string) {
    setSelectedArtistSlug(slug);
    document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' });
  }

  if (!data) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center min-vh-100"
        style={{ backgroundColor: 'var(--bi-obsidian)', color: 'var(--bi-bone)' }}
      >
        <div
          className="font-display mb-2"
          style={{ fontSize: '2.4rem', letterSpacing: '0.18em', textTransform: 'uppercase' }}
        >
          Black Iris
        </div>
        <div className="font-mono-label" style={{ color: 'var(--bi-accent)' }}>
          Preparing Atelier…
        </div>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: 'var(--bi-obsidian)', color: 'var(--bi-bone)' }}>
      <Navbar
        studioName={data.studio.name}
        city={data.studio.city}
        stateRegion={data.studio.state_region}
        currentUser={currentUser}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onSignOut={handleSignOut}
      />
      <main>
        <Hero studio={data.studio} artistCount={data.artists.length} />
        <StudioIntro studio={data.studio} categories={data.categories} />
        <ArtistsSection
          artists={data.artists}
          onBookArtist={handleBookArtist}
          onFilterByArtist={handleFilterByArtist}
        />
        <PortfolioSection
          designs={data.designs}
          categories={data.categories}
          artists={data.artists}
          reviews={data.reviews}
          selectedArtistSlug={selectedArtistSlug}
          onSelectArtistSlug={setSelectedArtistSlug}
          onBookArtist={handleBookArtist}
        />
        <BookingSection
          studio={data.studio}
          hours={data.hours}
          artists={data.artists}
          draft={draft}
          currentUser={currentUser}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onChangeDraft={updateDraft}
        />
        <FaqSection faqCategories={data.faqCategories} />
      </main>
      <Footer studio={data.studio} hours={data.hours} />

      {toastMessage ? (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1080,
            maxWidth: 'min(520px, 92vw)',
            padding: '0.9rem 1.35rem',
            backgroundColor: '#141412',
            border: '1px solid rgba(200, 169, 126, 0.55)',
            color: 'var(--bi-bone)',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
          }}
        >
          <span className="small">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss message"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--bi-accent)',
              cursor: 'pointer',
              fontSize: '0.72rem',
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
            }}
          >
            Close
          </button>
        </div>
      ) : null}

      {authModalMode ? (
        <AuthModal
          mode={authModalMode}
          categories={data.categories}
          minClientAge={data.studio.min_client_age}
          studioTimezone={data.studio.timezone}
          onSwitchMode={setAuthModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthenticated={handleAuthenticated}
        />
      ) : null}
    </div>
  );
}
