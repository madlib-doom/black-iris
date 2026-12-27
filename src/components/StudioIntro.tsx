import type { Studio, TattooCategory } from '../types/database';

interface StudioIntroProps {
  studio: Studio;
  categories: TattooCategory[];
}

export function StudioIntro({ studio, categories }: StudioIntroProps) {
  const marqueeNames = categories.length
    ? categories.map((c) => c.name)
    : ['Fine Line', 'Realism', 'Black & Grey', 'Blackwork', 'Geometric', 'Traditional'];

  return (
    <>
      <div className="bi-marquee-wrap" aria-hidden="true">
        <div className="bi-marquee-track">
          {[...marqueeNames, ...marqueeNames].map((name, idx) => (
            <span key={`${name}-${idx}`} className="bi-marquee-item">
              {name}
            </span>
          ))}
        </div>
      </div>

      <section id="studio" className="section-bone py-5 py-lg-6" style={{ paddingTop: '6.5rem', paddingBottom: '6.5rem' }}>
        <div className="container-xl">
          <div className="row g-5 align-items-center">
            <div className="col-lg-6">
              <span className="eyebrow-light mb-3">The Atelier</span>
              <h2 className="display-section-title mb-4">
                Quiet Precision,
                <br />
                <em>Enduring</em> Craft.
              </h2>
              <p
                className="mb-4"
                style={{
                  color: 'var(--bi-muted-light)',
                  fontSize: '1.02rem',
                  lineHeight: 1.78,
                  maxWidth: '520px',
                }}
              >
                Located on Mercer Street in SoHo, {studio.name} pairs calm museum-like
                architecture with bespoke tattoo artistry. Every appointment begins with a
                dedicated consultation — in person or by video — before a single line meets skin.
              </p>

              <div className="row g-4 mt-2 pt-2">
                <div className="col-6">
                  <div className="bi-stat-cell">
                    <div className="bi-stat-value">{studio.deposit_percent}%</div>
                    <div className="font-mono-label mt-2" style={{ color: 'var(--bi-muted-light)' }}>
                      Deposit to Lock Session
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="bi-stat-cell">
                    <div className="bi-stat-value">{studio.booking_window_days}d</div>
                    <div className="font-mono-label mt-2" style={{ color: 'var(--bi-muted-light)' }}>
                      Advance Booking Window
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="bi-stat-cell">
                    <div className="bi-stat-value">{studio.pending_hold_hours}h</div>
                    <div className="font-mono-label mt-2" style={{ color: 'var(--bi-muted-light)' }}>
                      Pending Slot Hold
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="bi-stat-cell">
                    <div className="bi-stat-value">{studio.min_client_age}+</div>
                    <div className="font-mono-label mt-2" style={{ color: 'var(--bi-muted-light)' }}>
                      Valid Government ID
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="bi-editorial-frame" style={{ aspectRatio: '16 / 11' }}>
                <img
                  src="/images/studio-interior.jpg"
                  alt="Interior of Black Iris Tattoo Studio on Mercer Street"
                  loading="lazy"
                />
              </div>
              <div className="d-flex justify-content-between align-items-center mt-3">
                <span className="font-mono-label" style={{ color: 'var(--bi-muted-light)' }}>
                  {studio.address_line1}, {studio.city}
                </span>
                <span className="font-mono-label" style={{ color: 'var(--bi-muted-light)' }}>
                  Private Suites · Appointment Preferred
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
