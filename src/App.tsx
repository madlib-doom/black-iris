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
import type { BookingDraft, StudioPayload } from './types/database';

function nextOpenDateIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  if (d.getDay() === 1) d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export default function App() {
  const [data, setData] = useState<StudioPayload | null>(null);
  const [selectedArtistSlug, setSelectedArtistSlug] = useState<string>('all');
  const [currentUser, setCurrentUser] = useState<AuthProfile | null>(null);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'register' | null>(null);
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
        if (payload.artists.length > 0) {
          setDraft((prev) => ({
            ...prev,
            artistId: prev.artistId ?? payload.artists[0].id,
          }));
        }
      })
      .catch(() => {
        // Silent graceful fallback
      });

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted || !sessionData.session?.user) return;
      const profile = extractAuthProfile(sessionData.session.user);
      setCurrentUser(profile);
      setDraft((prev) => ({
        ...prev,
        customerName: prev.customerName || profile.fullName,
        customerEmail: prev.customerEmail || profile.email,
        customerPhone: prev.customerPhone || profile.phone,
        dateOfBirth: prev.dateOfBirth || profile.dateOfBirth,
      }));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        const profile = extractAuthProfile(session.user);
        setCurrentUser(profile);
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
          artists={data.artists}
          draft={draft}
          currentUser={currentUser}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onChangeDraft={updateDraft}
        />
        <FaqSection faqCategories={data.faqCategories} />
      </main>
      <Footer studio={data.studio} hours={data.hours} />

      {authModalMode ? (
        <AuthModal
          mode={authModalMode}
          categories={data.categories}
          onSwitchMode={setAuthModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthenticated={handleAuthenticated}
        />
      ) : null}
    </div>
  );
}
