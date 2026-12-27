import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Star, X } from 'lucide-react';
import type { ArtistProfile, Review, TattooCategory, TattooDesign } from '../types/database';
import { resolveMediaUrl } from '../lib/supabase';

interface PortfolioSectionProps {
  designs: TattooDesign[];
  categories: TattooCategory[];
  artists: ArtistProfile[];
  reviews: Review[];
  selectedArtistSlug: string;
  onSelectArtistSlug: (slug: string) => void;
  onBookArtist: (artistId: number) => void;
}

export function PortfolioSection({
  designs,
  categories,
  artists,
  reviews,
  selectedArtistSlug,
  onSelectArtistSlug,
  onBookArtist,
}: PortfolioSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeDesign, setActiveDesign] = useState<TattooDesign | null>(null);

  useEffect(() => {
    if (!activeDesign) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDesign(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDesign]);

  const usedCategories = useMemo(() => {
    const usedIds = new Set(designs.map((d) => d.category_id));
    return categories.filter((c) => usedIds.has(c.id));
  }, [categories, designs]);

  const filteredDesigns = useMemo(() => {
    return designs.filter((d) => {
      if (selectedArtistSlug !== 'all' && d.artist_slug !== selectedArtistSlug) return false;
      if (selectedCategory !== 'all' && d.category_slug !== selectedCategory) return false;
      return true;
    });
  }, [designs, selectedArtistSlug, selectedCategory]);

  return (
    <section id="portfolio" className="section-bone" style={{ paddingTop: '6.5rem', paddingBottom: '6.5rem' }}>
      <div className="container-xl">
        <div className="row align-items-end g-4 mb-5">
          <div className="col-lg-6">
            <span className="eyebrow-light mb-3">Selected Works</span>
            <h2 className="display-section-title">
              Curated <em>Archive</em>.
            </h2>
          </div>
          <div className="col-lg-6 d-flex flex-column align-items-lg-end gap-3">
            <div className="d-flex flex-wrap gap-2 justify-content-lg-end">
              <button
                type="button"
                className={`bi-filter-btn${selectedArtistSlug === 'all' ? ' active' : ''}`}
                onClick={() => onSelectArtistSlug('all')}
              >
                All Artists
              </button>
              {artists.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`bi-filter-btn${selectedArtistSlug === a.slug ? ' active' : ''}`}
                  onClick={() => onSelectArtistSlug(a.slug)}
                >
                  {a.display_name.split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="d-flex flex-wrap gap-2 justify-content-lg-end">
              <button
                type="button"
                className={`bi-filter-btn${selectedCategory === 'all' ? ' active' : ''}`}
                onClick={() => setSelectedCategory('all')}
              >
                All Styles
              </button>
              {usedCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`bi-filter-btn${selectedCategory === c.slug ? ' active' : ''}`}
                  onClick={() => setSelectedCategory(c.slug)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredDesigns.length === 0 ? (
          <div className="py-5 text-center" style={{ borderTop: '1px solid var(--bi-hairline-light)', borderBottom: '1px solid var(--bi-hairline-light)' }}>
            <p className="font-display mb-2" style={{ fontSize: '1.8rem' }}>
              No works match this filter.
            </p>
            <button
              type="button"
              className="btn-bi-dark mt-2"
              onClick={() => {
                setSelectedCategory('all');
                onSelectArtistSlug('all');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="row g-4">
            {filteredDesigns.map((design) => (
              <div key={design.id} className="col-sm-6 col-lg-4">
                <button
                  type="button"
                  className="bi-work-card"
                  onClick={() => setActiveDesign(design)}
                  aria-label={`Inspect ${design.title}`}
                >
                  <div className="bi-work-image">
                    <img
                      src={resolveMediaUrl(design.image_path, '/images/design-peony.jpg')}
                      alt={design.title}
                      loading="lazy"
                    />
                    <div className="bi-work-overlay">
                      <span className="font-mono-label" style={{ color: 'var(--bi-bone)' }}>
                        Inspect Piece
                      </span>
                      <ArrowUpRight size={16} />
                    </div>
                  </div>
                  <div className="pt-3 d-flex justify-content-between align-items-baseline gap-3">
                    <div>
                      <div className="font-display" style={{ fontSize: '1.45rem', color: 'var(--bi-ink)', lineHeight: 1.15 }}>
                        {design.title}
                      </div>
                      <div className="font-mono-label mt-1" style={{ fontSize: '0.62rem', color: 'var(--bi-muted-light)' }}>
                        {design.artist_name} · {design.category_name}
                      </div>
                    </div>
                    {design.is_featured ? (
                      <span className="font-mono-label" style={{ fontSize: '0.58rem', color: '#6b5a42' }}>
                        Featured
                      </span>
                    ) : null}
                  </div>
                </button>
              </div>
            ))}
          </div>
        )}

        {reviews.length > 0 ? (
          <div className="mt-5 pt-5" style={{ borderTop: '1px solid var(--bi-hairline-light)' }}>
            <div className="row g-4 align-items-center">
              <div className="col-lg-4">
                <span className="eyebrow-light mb-2">Verified Client Notes</span>
                <div className="font-display" style={{ fontSize: '2.1rem', lineHeight: 1.1 }}>
                  Words After Healing.
                </div>
              </div>
              <div className="col-lg-8">
                {reviews.slice(0, 2).map((review, idx) => (
                  <blockquote key={review.id} className={idx === 0 && reviews.length > 1 ? 'mb-4' : 'mb-0'}>
                    <div className="d-flex gap-1 mb-2" style={{ color: '#6b5a42' }}>
                      {Array.from({ length: review.rating }).map((_, i) => (
                        <Star key={i} size={13} fill="currentColor" />
                      ))}
                    </div>
                    <p
                      className="font-display mb-2"
                      style={{ fontSize: 'clamp(1.35rem, 2.4vw, 1.85rem)', fontStyle: 'italic', lineHeight: 1.35 }}
                    >
                      &ldquo;{review.comment}&rdquo;
                    </p>
                    <footer className="font-mono-label" style={{ color: 'var(--bi-muted-light)', fontSize: '0.62rem' }}>
                      Completed Session · Artist: {review.artist_name || 'Resident Artist'}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {activeDesign ? (
        <div
          className="bi-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeDesign.title}
          onClick={() => setActiveDesign(null)}
        >
          <div className="bi-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn border-0 position-absolute top-0 end-0 m-3 p-2"
              style={{ color: 'var(--bi-bone)', zIndex: 5, backgroundColor: 'rgba(8,8,8,0.6)' }}
              aria-label="Close modal"
              onClick={() => setActiveDesign(null)}
            >
              <X size={20} />
            </button>
            <div className="row g-0">
              <div className="col-md-7">
                <div style={{ aspectRatio: '3 / 4', backgroundColor: '#0e0e0d', maxHeight: '85vh', width: '100%' }}>
                  <img
                    src={resolveMediaUrl(activeDesign.image_path, '/images/design-peony.jpg')}
                    alt={activeDesign.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              </div>
              <div className="col-md-5 p-4 p-lg-5 d-flex flex-column justify-content-between" style={{ color: 'var(--bi-bone)' }}>
                <div>
                  <span className="eyebrow-dark mb-3">{activeDesign.category_name}</span>
                  <h3 className="font-display mb-3" style={{ fontSize: '2.5rem', lineHeight: 1.02 }}>
                    {activeDesign.title}
                  </h3>
                  <p className="mb-4" style={{ color: 'rgba(242,238,230,0.74)', lineHeight: 1.75 }}>
                    {activeDesign.description}
                  </p>
                  <div className="pt-3" style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}>
                    <div className="font-mono-label" style={{ color: 'var(--bi-muted-dark)', fontSize: '0.6rem' }}>
                      Artist
                    </div>
                    <div className="font-display mt-1" style={{ fontSize: '1.45rem' }}>
                      {activeDesign.artist_name}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-bi-primary w-100 mt-4"
                  onClick={() => {
                    const aid = activeDesign.artist_id;
                    setActiveDesign(null);
                    onBookArtist(aid);
                  }}
                >
                  Request Similar with {activeDesign.artist_name?.split(' ')[0]}
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
