import { useEffect, useRef, useState } from 'react';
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
import {
  clearResumeState,
  clearSessionStarted,
  getRemainingSessionMs,
  getSessionStartedAt,
  isSessionExpired,
  loadResumeState,
  markSessionStarted,
  saveResumeState,
  type SavedConfirmation,
} from './lib/session';
import type { BookingDraft, StudioPayload } from './types/database';

const TRACKED_SECTIONS = ['studio', 'artists', 'portfolio', 'book', 'faq'];

function nextOpenDateIso(timezone = 'America/New_York'): string {
  const { dateIso } = getLocalNowInTimezone(timezone);
  let candidate = addDaysToIso(dateIso, 2);
  const [y, m, d] = candidate.split('-').map(Number);
  if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1) {
    candidate = addDaysToIso(candidate, 1);
  }
  return candidate;
}

function emptyDraft(timezone = 'America/New_York'): BookingDraft {
  return {
    artistId: null,
    appointmentType: 'tattoo_session',
    isVirtual: false,
    date: nextOpenDateIso(timezone),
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
  };
}

export default function App() {
  const initialResume = useRef(loadResumeState()).current;

  const [data, setData] = useState<StudioPayload | null>(null);
  const [selectedArtistSlug, setSelectedArtistSlug] = useState<string>(
    initialResume?.selectedArtistSlug || 'all'
  );
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3>(initialResume?.step ?? 1);
  const [confirmation, setConfirmation] = useState<SavedConfirmation | null>(
    initialResume?.confirmation ?? null
  );
  const [activeSection, setActiveSection] = useState<string>(
    initialResume?.activeSection || 'top'
  );
  const [draft, setDraft] = useState<BookingDraft>(() =>
    initialResume?.draft ? { ...emptyDraft(), ...initialResume.draft } : emptyDraft()
  );

  const [currentUser, setCurrentUser] = useState<AuthProfile | null>(null);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'register' | null>(null);
  const [authInitialEmail, setAuthInitialEmail] = useState<string>(
    initialResume?.lastEmail || ''
  );
  const [authReasonMessage, setAuthReasonMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const latestStateRef = useRef({
    bookingStep,
    draft,
    selectedArtistSlug,
    activeSection,
    confirmation,
    lastEmail: authInitialEmail,
  });
  latestStateRef.current = {
    bookingStep,
    draft,
    selectedArtistSlug,
    activeSection,
    confirmation,
    lastEmail: currentUser?.email || authInitialEmail,
  };

  // Persist workspace state continuously so reload or 6-hour re-login resumes cleanly
  useEffect(() => {
    saveResumeState({
      step: bookingStep,
      draft,
      selectedArtistSlug,
      activeSection,
      confirmation,
      lastEmail: currentUser?.email || authInitialEmail,
      savedAt: Date.now(),
    });
  }, [bookingStep, draft, selectedArtistSlug, activeSection, confirmation, currentUser, authInitialEmail]);

  // Track which section the user was last viewing
  useEffect(() => {
    if (!data) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-35% 0px -50% 0px' }
    );
    for (const id of TRACKED_SECTIONS) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [data]);

  // Restore scroll position once after data loads if user had an active workspace section
  const restoredScrollRef = useRef(false);
  useEffect(() => {
    if (!data || restoredScrollRef.current) return;
    restoredScrollRef.current = true;
    const target = initialResume?.activeSection;
    if (target && target !== 'top' && TRACKED_SECTIONS.includes(target)) {
      window.setTimeout(() => {
        document.getElementById(target)?.scrollIntoView({ behavior: 'auto' });
      }, 80);
    }
  }, [data, initialResume]);

  // Enforce 6-hour session expiry & Supabase auth lifecycle
  useEffect(() => {
    let mounted = true;
    let expiryTimer: number | null = null;

    const clearTimer = () => {
      if (expiryTimer !== null) {
        window.clearTimeout(expiryTimer);
        expiryTimer = null;
      }
    };

    const forceExpireSession = async (emailToPrefill?: string) => {
      clearTimer();
      // Preserve current workspace before clearing auth
      const snapshot = latestStateRef.current;
      saveResumeState({
        step: snapshot.bookingStep,
        draft: snapshot.draft,
        selectedArtistSlug: snapshot.selectedArtistSlug,
        activeSection: snapshot.activeSection,
        confirmation: snapshot.confirmation,
        lastEmail: emailToPrefill || snapshot.lastEmail,
        savedAt: Date.now(),
      });
      await supabase.auth.signOut().catch(() => {});
      clearSessionStarted();
      if (!mounted) return;
      setCurrentUser(null);
      if (emailToPrefill) setAuthInitialEmail(emailToPrefill);
      setAuthReasonMessage(
        'For your security, your session expired after 6 hours. Sign back in to pick up right where you left off.'
      );
      setAuthModalMode('signin');
    };

    const scheduleExpiry = (email?: string) => {
      clearTimer();
      const remaining = getRemainingSessionMs();
      if (remaining <= 0) {
        void forceExpireSession(email);
        return;
      }
      expiryTimer = window.setTimeout(() => {
        void forceExpireSession(email);
      }, remaining);
    };

    const syncUserToDraft = (profile: AuthProfile) => {
      setCurrentUser(profile);
      setAuthInitialEmail(profile.email);
      setDraft((prev) => ({
        ...prev,
        customerName: prev.customerName || profile.fullName,
        customerEmail: prev.customerEmail || profile.email,
        customerPhone: prev.customerPhone || profile.phone,
        dateOfBirth: prev.dateOfBirth || profile.dateOfBirth,
      }));
    };

    fetchStudioData()
      .then((payload) => {
        if (!mounted) return;
        setData(payload);
        const preferredArtist =
          payload.artists.find((a) => a.is_accepting_bookings) ?? payload.artists[0];
        setDraft((prev) => ({
          ...prev,
          artistId: prev.artistId ?? preferredArtist?.id ?? null,
          date: prev.date || nextOpenDateIso(payload.studio.timezone),
        }));
      })
      .catch(() => {
        // Silent graceful fallback
      });

    const rawHash = window.location.hash || '';
    const returnedFromVerification =
      rawHash.includes('type=signup') ||
      rawHash.includes('access_token=') ||
      window.location.search.includes('code=');
    const hasLinkError =
      rawHash.includes('error_code=') || window.location.search.includes('error_code=');

    if (hasLinkError) {
      setToastMessage(
        'That verification link has expired or was already used. Please sign in or request a new one.'
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      const user = sessionData.session?.user;
      if (!user) return;

      if (isSessionExpired()) {
        void forceExpireSession(user.email);
        return;
      }

      if (!getSessionStartedAt()) {
        markSessionStarted();
      }

      syncUserToDraft(extractAuthProfile(user));
      scheduleExpiry(user.email);

      if (returnedFromVerification) {
        setToastMessage('Your email is verified — welcome to Black Iris.');
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_IN' && session?.user) {
        if (!getSessionStartedAt() || isSessionExpired()) {
          markSessionStarted();
        }
        syncUserToDraft(extractAuthProfile(session.user));
        scheduleExpiry(session.user.email);
        if (returnedFromVerification) {
          setToastMessage('Your email is verified — welcome to Black Iris.');
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } else if (event === 'SIGNED_OUT') {
        clearTimer();
        setCurrentUser(null);
      }
    });

    // Re-check expiry whenever the user returns to the tab or wakes their device
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && getSessionStartedAt() && isSessionExpired()) {
        void forceExpireSession(latestStateRef.current.lastEmail);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      mounted = false;
      clearTimer();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      sub.subscription.unsubscribe();
    };
  }, []);

  function updateDraft(patch: Partial<BookingDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleAuthenticated(profile: AuthProfile) {
    markSessionStarted();
    setCurrentUser(profile);
    setAuthInitialEmail(profile.email);
    setAuthReasonMessage(null);
    setDraft((prev) => ({
      ...prev,
      customerName: prev.customerName || profile.fullName,
      customerEmail: prev.customerEmail || profile.email,
      customerPhone: prev.customerPhone || profile.phone,
      dateOfBirth: prev.dateOfBirth || profile.dateOfBirth,
    }));

    // Automatically bring the user right back to the section where they left off
    const resumeTarget = activeSection;
    if (resumeTarget && resumeTarget !== 'top' && TRACKED_SECTIONS.includes(resumeTarget)) {
      window.setTimeout(() => {
        document.getElementById(resumeTarget)?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
    if (confirmation || draft.tattooDescription || draft.startTime) {
      setToastMessage('Welcome back — we resumed your session right where you left off.');
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    clearSessionStarted();
    clearResumeState(true);
    setCurrentUser(null);
    setConfirmation(null);
    setBookingStep(1);
    setDraft((prev) => ({
      ...emptyDraft(data?.studio.timezone),
      artistId: prev.artistId,
    }));
  }

  function handleBookArtist(artistId: number) {
    setConfirmation(null);
    setBookingStep(1);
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
        onOpenAuth={(mode) => {
          setAuthReasonMessage(null);
          setAuthModalMode(mode);
        }}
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
          step={bookingStep}
          confirmation={confirmation}
          currentUser={currentUser}
          onStepChange={setBookingStep}
          onConfirmationChange={setConfirmation}
          onOpenAuth={(mode) => {
            setAuthReasonMessage(null);
            setAuthModalMode(mode);
          }}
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
          initialEmail={authInitialEmail}
          reasonMessage={authReasonMessage}
          onSwitchMode={setAuthModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthenticated={handleAuthenticated}
        />
      ) : null}
    </div>
  );
}
