import { useState } from 'react';
import { ArrowRight, ArrowUp, Check, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import type { Studio, StudioHour } from '../types/database';
import { DAY_SHORT, formatTime12 } from '../lib/dataService';
import { isValidEmail } from '../lib/validation';

interface FooterProps {
  studio: Studio;
  hours: StudioHour[];
}

function summarizeHours(hours: StudioHour[]): { label: string; value: string }[] {
  if (!hours.length) {
    return [
      { label: 'Tue – Sun', value: '11 AM – 8 PM' },
      { label: 'Monday', value: 'Closed' },
    ];
  }
  const sorted = [...hours].sort((a, b) => a.day_of_week - b.day_of_week);
  const groups: { start: number; end: number; value: string }[] = [];
  for (const h of sorted) {
    const val = h.is_closed ? 'Closed' : `${formatTime12(h.open_time)} – ${formatTime12(h.close_time)}`;
    const prev = groups[groups.length - 1];
    if (prev && prev.value === val && prev.end + 1 === h.day_of_week) {
      prev.end = h.day_of_week;
    } else {
      groups.push({ start: h.day_of_week, end: h.day_of_week, value: val });
    }
  }
  return groups.map((g) => ({
    label: g.start === g.end ? DAY_SHORT[g.start] : `${DAY_SHORT[g.start]} – ${DAY_SHORT[g.end]}`,
    value: g.value,
  }));
}

export function Footer({ studio, hours }: FooterProps) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const groupedHours = summarizeHours(hours);
  const shortBrand = studio.name.replace(/\s*Tattoo\s*Studio\s*/i, '').trim() || 'Black Iris';

  function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError(null);
    setSubscribed(true);
    setEmail('');
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <footer className="bi-perfume-footer">
      <div className="container-xl">
        {/* Top luxury fragrance-house tier: Newsletter + 4 refined columns */}
        <div className="row g-5 pb-5">
          <div className="col-lg-4 pe-lg-5">
            <span className="eyebrow-dark mb-3">Private Dispatch</span>
            <h3
              className="font-display mb-3"
              style={{ fontSize: 'clamp(1.85rem, 3vw, 2.5rem)', lineHeight: 1.08, color: 'var(--bi-bone)' }}
            >
              Quiet drops, guest artists &amp; open <em>books</em>.
            </h3>
            <p className="mb-4" style={{ color: 'rgba(242,238,230,0.58)', fontSize: '0.92rem', lineHeight: 1.7 }}>
              Occasional letters from Mercer Street announcing seasonal flash releases and private
              booking windows.
            </p>

            {subscribed ? (
              <div
                className="d-inline-flex align-items-center gap-2 py-2"
                style={{ color: 'var(--bi-accent)', borderBottom: '1px solid var(--bi-accent)' }}
              >
                <Check size={15} />
                <span className="font-mono-label" style={{ fontSize: '0.64rem' }}>
                  You&apos;re on the private list
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} noValidate>
                <div className="bi-footer-newsletter">
                  <label htmlFor="footer-email" className="visually-hidden">
                    Email address
                  </label>
                  <input
                    id="footer-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    placeholder="Enter your email"
                    className="bi-footer-input"
                  />
                  <button type="submit" className="bi-footer-submit" aria-label="Subscribe">
                    <ArrowRight size={17} />
                  </button>
                </div>
                {emailError ? (
                  <div className="small mt-2" style={{ color: '#f7d4ce' }}>
                    {emailError}
                  </div>
                ) : null}
              </form>
            )}
          </div>

          <div className="col-lg-8">
            <div className="row g-4">
              {/* Atelier / Location */}
              <div className="col-6 col-md-3">
                <h4 className="bi-footer-heading">Location</h4>
                <address className="mb-3" style={{ fontStyle: 'normal', color: 'rgba(242,238,230,0.72)', fontSize: '0.9rem', lineHeight: 1.75 }}>
                  {studio.address_line1 || '214 Mercer Street'}
                  <br />
                  {[studio.city, studio.state_region].filter(Boolean).join(', ')} {studio.postal_code}
                  <br />
                  {studio.country || 'United States'}
                </address>
                <a
                  href="#book"
                  className="bi-footer-link d-inline-flex align-items-center gap-1"
                  style={{ color: 'var(--bi-accent)' }}
                >
                  <MapPin size={12} />
                  Visit Suite
                </a>
              </div>

              {/* Hours (live from studio_hours) */}
              <div className="col-6 col-md-3">
                <h4 className="bi-footer-heading">Hours</h4>
                <div className="d-flex flex-column gap-2">
                  {groupedHours.map((row) => (
                    <div key={row.label} style={{ fontSize: '0.88rem', lineHeight: 1.55 }}>
                      <div style={{ color: 'var(--bi-bone)' }}>{row.label}</div>
                      <div style={{ color: 'rgba(242,238,230,0.58)' }}>{row.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Explore */}
              <div className="col-6 col-md-3">
                <h4 className="bi-footer-heading">Atelier</h4>
                <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                  <li>
                    <a href="#studio" className="bi-footer-link">The Studio</a>
                  </li>
                  <li>
                    <a href="#artists" className="bi-footer-link">Resident Artists</a>
                  </li>
                  <li>
                    <a href="#portfolio" className="bi-footer-link">Selected Archive</a>
                  </li>
                  <li>
                    <a href="#book" className="bi-footer-link">Reserve a Session</a>
                  </li>
                  <li>
                    <a href="#faq" className="bi-footer-link">Care &amp; FAQ</a>
                  </li>
                </ul>
              </div>

              {/* Concierge / Follow */}
              <div className="col-6 col-md-3">
                <h4 className="bi-footer-heading">Concierge</h4>
                <ul className="list-unstyled d-flex flex-column gap-2 mb-4">
                  <li>
                    <a
                      href={`tel:${(studio.phone || '+15550100').replace(/[^\d+]/g, '')}`}
                      className="bi-footer-link d-inline-flex align-items-center gap-2"
                    >
                      <Phone size={12} style={{ color: 'var(--bi-accent)' }} />
                      {studio.phone || '+1-555-0100'}
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${studio.email || 'hello@blackiristattoo.example'}`}
                      className="bi-footer-link d-inline-flex align-items-center gap-2 text-break"
                    >
                      <Mail size={12} style={{ color: 'var(--bi-accent)' }} />
                      {studio.email || 'hello@blackiristattoo.example'}
                    </a>
                  </li>
                </ul>
                <div className="d-flex gap-2">
                  <a href="#top" className="bi-social-orb" aria-label="Instagram">
                    <Instagram size={15} />
                  </a>
                  <a
                    href={`mailto:${studio.email || 'hello@blackiristattoo.example'}`}
                    className="bi-social-orb"
                    aria-label="Email studio"
                  >
                    <Mail size={15} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Utility hairline strip */}
        <div className="bi-footer-utility">
          <div className="d-flex flex-wrap align-items-center gap-4">
            <span className="font-mono-label" style={{ color: 'rgba(242,238,230,0.48)', fontSize: '0.62rem' }}>
              © {new Date().getFullYear()} {shortBrand.toUpperCase()} NYC
            </span>
            <a href="#faq" className="bi-footer-legal">Privacy</a>
            <a href="#faq" className="bi-footer-legal">Terms</a>
            <a href="#faq" className="bi-footer-legal">Accessibility</a>
          </div>

          <button type="button" onClick={scrollTop} className="bi-back-top">
            <span className="bi-back-top-circle">
              <ArrowUp size={13} />
            </span>
            <span className="font-mono-label" style={{ fontSize: '0.62rem' }}>
              Back to Top
            </span>
          </button>
        </div>
      </div>

      {/* Signature monumental perfume-maison wordmark */}
      <div className="bi-footer-wordmark-wrap" aria-hidden="true">
        <div className="bi-footer-wordmark">{shortBrand}</div>
      </div>
    </footer>
  );
}
