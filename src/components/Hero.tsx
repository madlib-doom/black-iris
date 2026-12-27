import { ArrowDown, ArrowUpRight } from 'lucide-react';
import type { Studio } from '../types/database';

interface HeroProps {
  studio: Studio;
  artistCount: number;
}

export function Hero({ studio, artistCount }: HeroProps) {
  return (
    <section id="top" className="bi-hero">
      <div className="bi-hero-media">
        <img
          src="/images/hero-studio.jpg"
          alt="Tattoo artist crafting a fine-line piece inside Black Iris studio in SoHo"
        />
        <div className="bi-hero-scrim" />
      </div>

      <div className="container-xl bi-hero-content">
        <div className="row">
          <div className="col-lg-8 col-xl-7">
            <div className="mb-4">
              <span className="eyebrow-dark">SoHo · New York · Private Atelier</span>
            </div>

            <h1 className="bi-hero-title mb-4">
              Ink Crafted
              <br />
              for <em>Permanence</em>.
            </h1>

            <p
              className="mb-5"
              style={{
                maxWidth: '500px',
                fontSize: '1.05rem',
                lineHeight: 1.7,
                color: 'rgba(242, 238, 230, 0.78)',
              }}
            >
              A private contemporary tattoo house specializing in single-needle fine line,
              black &amp; grey micro-realism, and architectural geometric blackwork.
            </p>

            <div className="d-flex flex-wrap gap-3">
              <a href="#book" className="btn-bi-primary">
                Request a Session
                <ArrowUpRight size={14} />
              </a>
              <a href="#artists" className="btn-bi-ghost">
                Explore {artistCount} Resident Artists
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="bi-hero-meta">
        <div className="container-xl py-3">
          <div className="row align-items-center g-3">
            <div className="col-6 col-md-3">
              <div className="font-mono-label" style={{ color: 'rgba(242,238,230,0.48)' }}>
                Address
              </div>
              <div className="small mt-1">{studio.address_line1 || '214 Mercer Street'}</div>
            </div>
            <div className="col-6 col-md-3">
              <div className="font-mono-label" style={{ color: 'rgba(242,238,230,0.48)' }}>
                Hours
              </div>
              <div className="small mt-1">Tue–Sun · 11 AM – 8 PM</div>
            </div>
            <div className="col-6 col-md-3">
              <div className="font-mono-label" style={{ color: 'rgba(242,238,230,0.48)' }}>
                Booking Deposit
              </div>
              <div className="small mt-1">
                {studio.deposit_percent}% · {studio.min_client_age}+ Photo ID
              </div>
            </div>
            <div className="col-6 col-md-3 d-flex justify-content-md-end">
              <a href="#studio" className="bi-scroll-cue font-mono-label">
                Scroll to Atelier
                <ArrowDown size={13} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
