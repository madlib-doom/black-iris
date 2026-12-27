import { Star, ArrowUpRight, Calendar } from 'lucide-react';
import type { ArtistProfile } from '../types/database';
import { resolveMediaUrl } from '../lib/supabase';
import { DAY_SHORT } from '../lib/dataService';

interface ArtistsSectionProps {
  artists: ArtistProfile[];
  onBookArtist: (artistId: number) => void;
  onFilterByArtist: (slug: string) => void;
}

function summarizeDays(artist: ArtistProfile): string {
  const days = [...new Set(artist.availability.filter((a) => a.is_available).map((a) => a.day_of_week))].sort(
    (a, b) => a - b
  );
  if (days.length === 0) return 'By inquiry';
  if (days.length >= 2) {
    const contiguous = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
    if (contiguous) return `${DAY_SHORT[days[0]]}–${DAY_SHORT[days[days.length - 1]]}`;
  }
  return days.map((d) => DAY_SHORT[d]).join(', ');
}

export function ArtistsSection({ artists, onBookArtist, onFilterByArtist }: ArtistsSectionProps) {
  return (
    <section id="artists" className="section-obsidian" style={{ paddingTop: '6.5rem', paddingBottom: '6.5rem' }}>
      <div className="container-xl">
        <div className="row align-items-end g-4 mb-5">
          <div className="col-lg-7">
            <span className="eyebrow-dark mb-3">Resident Artists</span>
            <h2 className="display-section-title">
              Distinct Hands,
              <br />
              One <em>Standard</em>.
            </h2>
          </div>
          <div className="col-lg-5">
            <p className="mb-0" style={{ color: 'var(--bi-muted-dark)', lineHeight: 1.75 }}>
              Each artist maintains an independent recurring schedule, hourly rate, and curated
              discipline. Select a resident artist to view their portfolio or request their next
              open session.
            </p>
          </div>
        </div>

        <div className="row g-4">
          {artists.map((artist, idx) => (
            <div key={artist.id} className="col-md-6">
              <article className="bi-artist-card">
                <div className="bi-artist-portrait">
                  <img
                    src={resolveMediaUrl(artist.profile_image_path, idx === 0 ? '/images/artist-amara.jpg' : '/images/artist-liam.jpg')}
                    alt={`${artist.display_name}, resident tattoo artist at Black Iris`}
                    loading="lazy"
                  />
                  <div
                    className="position-absolute top-0 start-0 end-0 p-3 d-flex justify-content-between align-items-center"
                    style={{ background: 'linear-gradient(180deg, rgba(8,8,8,0.65) 0%, transparent 100%)' }}
                  >
                    <span className="font-mono-label" style={{ color: 'var(--bi-bone)' }}>
                      0{idx + 1} / {artist.is_guest_artist ? 'Guest Artist' : 'Resident'}
                    </span>
                    <span
                      className="font-mono-label"
                      style={{
                        color: artist.is_accepting_bookings ? 'var(--bi-accent)' : 'rgba(242,238,230,0.5)',
                        fontSize: '0.62rem',
                      }}
                    >
                      {artist.is_accepting_bookings ? '● Books Open' : 'Waitlist'}
                    </span>
                  </div>
                </div>

                <div className="p-4 p-xl-5 d-flex flex-column flex-grow-1">
                  <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                    <div>
                      <h3 className="font-display mb-1" style={{ fontSize: '2.35rem', lineHeight: 1 }}>
                        {artist.display_name}
                      </h3>
                      <div className="font-mono-label" style={{ color: 'var(--bi-muted-dark)', fontSize: '0.64rem' }}>
                        {artist.years_experience} yrs exp · {summarizeDays(artist)}
                      </div>
                    </div>
                    {artist.avg_rating !== null ? (
                      <div className="text-end">
                        <div className="d-inline-flex align-items-center gap-1" style={{ color: 'var(--bi-accent)' }}>
                          <Star size={13} fill="currentColor" />
                          <span className="font-mono-label" style={{ color: 'var(--bi-bone)', letterSpacing: '0.06em' }}>
                            {artist.avg_rating.toFixed(1)}
                          </span>
                        </div>
                        <div className="font-mono-label mt-1" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)' }}>
                          {artist.review_count} {artist.review_count === 1 ? 'review' : 'reviews'}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <p className="mb-4" style={{ color: 'rgba(242,238,230,0.72)', lineHeight: 1.7, fontSize: '0.95rem' }}>
                    {artist.biography}
                  </p>

                  <div className="d-flex flex-wrap gap-2 mb-4">
                    {artist.specialties.map((spec) => (
                      <span key={spec.id} className="bi-tag-dark">
                        {spec.name}
                      </span>
                    ))}
                  </div>

                  <div
                    className="mt-auto pt-4 d-flex flex-wrap align-items-center justify-content-between gap-3"
                    style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}
                  >
                    <div className="d-flex gap-4">
                      {artist.hourly_rate != null ? (
                        <div>
                          <div className="font-mono-label" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)' }}>
                            Hourly
                          </div>
                          <div className="font-display" style={{ fontSize: '1.35rem' }}>
                            ${artist.hourly_rate}
                          </div>
                        </div>
                      ) : null}
                      <div>
                        <div className="font-mono-label" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)' }}>
                          Minimum
                        </div>
                        <div className="font-display" style={{ fontSize: '1.35rem' }}>
                          ${artist.min_session_price}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn-bi-ghost"
                        style={{ padding: '0.68rem 1.1rem' }}
                        onClick={() => onFilterByArtist(artist.slug)}
                      >
                        Work
                      </button>
                      <button
                        type="button"
                        className="btn-bi-primary"
                        style={{ padding: '0.68rem 1.25rem' }}
                        disabled={!artist.is_accepting_bookings}
                        onClick={() => onBookArtist(artist.id)}
                      >
                        <Calendar size={13} />
                        Book
                        <ArrowUpRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
