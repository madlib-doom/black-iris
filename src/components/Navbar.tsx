import { useEffect, useRef, useState } from 'react';
import { Menu, X, ArrowUpRight, User, LogOut } from 'lucide-react';
import type { AuthProfile } from './AuthModal';

interface NavbarProps {
  studioName: string;
  city: string | null;
  stateRegion: string | null;
  currentUser: AuthProfile | null;
  onOpenAuth: (mode: 'signin' | 'register') => void;
  onSignOut: () => void;
}

const NAV_LINKS = [
  { label: 'Studio', href: '#studio' },
  { label: 'Artists', href: '#artists' },
  { label: 'Portfolio', href: '#portfolio' },
  { label: 'FAQ', href: '#faq' },
];

export function Navbar({ studioName, city, stateRegion, currentUser, onOpenAuth, onSignOut }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const shortBrand = studioName.replace(/\s*Tattoo\s*Studio\s*/i, '').trim() || 'Black Iris';
  const locationText = [city, stateRegion].filter(Boolean).join(', ') || 'New York, NY';
  const firstName = currentUser?.fullName.split(' ')[0] || '';

  return (
    <>
      <header className={`bi-navbar${scrolled ? ' scrolled' : ''}`}>
        <div className="container-xl d-flex align-items-center justify-content-between">
          <a href="#top" className="bi-brand d-flex align-items-center gap-2">
            <span>{shortBrand}</span>
          </a>

          <nav className="d-none d-lg-flex align-items-center gap-5" aria-label="Primary">
            {NAV_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="bi-nav-link">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="d-none d-lg-flex align-items-center gap-3">
            {currentUser ? (
              <div className="position-relative" ref={dropdownRef}>
                <button
                  type="button"
                  className="btn-bi-ghost"
                  style={{ padding: '0.62rem 1.05rem' }}
                  onClick={() => setAccountMenuOpen((o) => !o)}
                >
                  <User size={13} />
                  {firstName}
                </button>
                {accountMenuOpen ? (
                  <div className="bi-account-dropdown">
                    <div className="small mb-1" style={{ color: 'var(--bi-bone)' }}>
                      {currentUser.fullName}
                    </div>
                    <div className="font-mono-label mb-3" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)', textTransform: 'none', letterSpacing: '0.02em' }}>
                      {currentUser.email}
                    </div>
                    {currentUser.preferredStyles.length > 0 ? (
                      <div className="mb-3 pt-2" style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}>
                        <div className="font-mono-label mb-2" style={{ fontSize: '0.55rem', color: 'var(--bi-accent)' }}>
                          Saved Styles
                        </div>
                        <div className="d-flex flex-wrap gap-1">
                          {currentUser.preferredStyles.map((s) => (
                            <span key={s} className="bi-tag-dark" style={{ fontSize: '0.55rem', padding: '0.18rem 0.45rem' }}>
                              {s.replace(/-/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      className="btn-bi-ghost w-100"
                      style={{ padding: '0.55rem 0.9rem' }}
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                    >
                      <LogOut size={12} />
                      Sign Out
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                className="bi-nav-link bg-transparent border-0 p-0"
                style={{ cursor: 'pointer' }}
                onClick={() => onOpenAuth('signin')}
              >
                Sign In
              </button>
            )}
            <a href="#book" className="btn-bi-primary" style={{ padding: '0.68rem 1.45rem' }}>
              Book Now
              <ArrowUpRight size={13} />
            </a>
          </div>

          <button
            type="button"
            className="btn d-lg-none p-2 border-0"
            style={{ color: 'var(--bi-bone)' }}
            aria-label="Open navigation menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={24} />
          </button>
        </div>
      </header>

      {menuOpen ? (
        <div className="bi-drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <aside className="bi-drawer" onClick={(e) => e.stopPropagation()} aria-label="Mobile menu">
            <div>
              <div className="d-flex align-items-center justify-content-between mb-5">
                <span className="bi-brand">{shortBrand}</span>
                <button
                  type="button"
                  className="btn p-1 border-0"
                  style={{ color: 'var(--bi-bone)' }}
                  aria-label="Close navigation menu"
                  onClick={() => setMenuOpen(false)}
                >
                  <X size={22} />
                </button>
              </div>
              <div className="d-flex flex-column gap-4">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="font-display text-decoration-none"
                    style={{ color: 'var(--bi-bone)', fontSize: '2.1rem', lineHeight: 1.1 }}
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </a>
                ))}
                <div className="d-flex flex-column gap-2 mt-2">
                  {currentUser ? (
                    <button
                      type="button"
                      className="btn-bi-ghost w-100"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                    >
                      <LogOut size={14} />
                      Sign Out ({firstName})
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn-bi-ghost w-100"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenAuth('signin');
                        }}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        className="btn-bi-ghost w-100"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenAuth('register');
                        }}
                      >
                        Create Account
                      </button>
                    </>
                  )}
                  <a
                    href="#book"
                    className="btn-bi-primary w-100"
                    onClick={() => setMenuOpen(false)}
                  >
                    Book a Session
                    <ArrowUpRight size={14} />
                  </a>
                </div>
              </div>
            </div>
            <div className="pt-4" style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}>
              <div className="font-mono-label" style={{ color: 'var(--bi-muted-dark)' }}>
                {locationText}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
