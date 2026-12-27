import { useState } from 'react';
import { Eye, EyeOff, CheckCircle2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { TattooCategory } from '../types/database';

export interface AuthProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  preferredStyles: string[];
  referralSource: string;
  marketingOptIn: boolean;
}

interface AuthModalProps {
  mode: 'signin' | 'register';
  categories: TattooCategory[];
  onSwitchMode: (mode: 'signin' | 'register') => void;
  onClose: () => void;
  onAuthenticated: (profile: AuthProfile) => void;
}

const REFERRAL_OPTIONS = [
  'Instagram',
  'TikTok',
  'Friend or Referral',
  'Google Search',
  'Walk-by in SoHo',
  'Press or Editorial',
  'Other',
];

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login') || lower.includes('invalid credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please check your inbox and confirm your email address before signing in.';
  }
  if (lower.includes('password') && lower.includes('6')) {
    return 'Please choose a password with at least 8 characters.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts right now. Please wait a moment and try again.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'We could not reach the server. Please check your connection and try again.';
  }
  return 'We could not complete your request. Please check your details and try again.';
}

export function extractAuthProfile(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): AuthProfile {
  const meta = user.user_metadata ?? {};
  return {
    id: user.id,
    email: user.email ?? '',
    fullName: typeof meta.full_name === 'string' ? meta.full_name : (user.email?.split('@')[0] ?? 'Member'),
    phone: typeof meta.phone === 'string' ? meta.phone : '',
    dateOfBirth: typeof meta.date_of_birth === 'string' ? meta.date_of_birth : '',
    preferredStyles: Array.isArray(meta.preferred_styles)
      ? meta.preferred_styles.filter((x): x is string => typeof x === 'string')
      : [],
    referralSource: typeof meta.referral_source === 'string' ? meta.referral_source : '',
    marketingOptIn: Boolean(meta.marketing_opt_in),
  };
}

export function AuthModal({ mode, categories, onSwitchMode, onClose, onAuthenticated }: AuthModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [preferredStyles, setPreferredStyles] = useState<string[]>([]);
  const [referralSource, setReferralSource] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function toggleStyle(slug: string) {
    setPreferredStyles((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Please create a password with at least 8 characters.');
        return;
      }
      if (!dateOfBirth) {
        setError('Please enter your date of birth.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) {
          setError(friendlyAuthError(signInErr.message));
          return;
        }
        if (data.user) {
          onAuthenticated(extractAuthProfile(data.user));
          onClose();
        }
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              phone: phone.trim() || null,
              date_of_birth: dateOfBirth || null,
              preferred_styles: preferredStyles,
              referral_source: referralSource || null,
              marketing_opt_in: marketingOptIn,
            },
          },
        });
        if (signUpErr) {
          setError(friendlyAuthError(signUpErr.message));
          return;
        }
        if (data.session && data.user) {
          onAuthenticated(extractAuthProfile(data.user));
          onClose();
        } else {
          setNotice(
            `Welcome, ${fullName.trim()}. We sent a confirmation link to ${cleanEmail} — please verify your email to sign in.`
          );
        }
      }
    } catch {
      setError('Something went wrong. Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="bi-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signin' ? 'Sign In' : 'Create Account'}
      onClick={onClose}
    >
      <div
        className="bi-modal-dialog p-4 p-md-5"
        style={{ maxWidth: mode === 'register' ? '620px' : '480px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="btn border-0 position-absolute top-0 end-0 m-3 p-2"
          style={{ color: 'var(--bi-bone)' }}
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>

        <span className="eyebrow-dark mb-2">Black Iris Membership</span>
        <h3 className="font-display mb-4" style={{ fontSize: '2.35rem', lineHeight: 1.05 }}>
          {mode === 'signin' ? (
            <>
              Welcome <em>Back</em>.
            </>
          ) : (
            <>
              Create Your <em>Account</em>.
            </>
          )}
        </h3>

        <div className="d-flex gap-4 mb-4" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
          <button
            type="button"
            className={`bi-step-tab${mode === 'signin' ? ' active' : ''}`}
            onClick={() => {
              setError(null);
              setNotice(null);
              onSwitchMode('signin');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`bi-step-tab${mode === 'register' ? ' active' : ''}`}
            onClick={() => {
              setError(null);
              setNotice(null);
              onSwitchMode('register');
            }}
          >
            Create Account
          </button>
        </div>

        {notice ? (
          <div className="py-3">
            <div className="d-flex align-items-start gap-3 p-3 mb-4" style={{ border: '1px solid rgba(200,169,126,0.45)', backgroundColor: 'rgba(200,169,126,0.08)' }}>
              <CheckCircle2 size={20} className="flex-shrink-0 mt-1" style={{ color: 'var(--bi-accent)' }} />
              <div style={{ color: 'var(--bi-bone)', lineHeight: 1.6 }}>{notice}</div>
            </div>
            <button type="button" className="btn-bi-primary w-100" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error ? (
              <div
                className="p-3 mb-4 small"
                role="alert"
                style={{
                  border: '1px solid rgba(200, 120, 100, 0.55)',
                  backgroundColor: 'rgba(180, 72, 56, 0.14)',
                  color: '#f7d4ce',
                }}
              >
                {error}
              </div>
            ) : null}

            <div className="row g-3">
              {mode === 'register' ? (
                <div className="col-12">
                  <label className="bi-field-label" htmlFor="auth-name">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    className="bi-input"
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              ) : null}

              <div className="col-12">
                <label className="bi-field-label" htmlFor="auth-email">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  className="bi-input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="col-12">
                <label className="bi-field-label" htmlFor="auth-password">
                  Password
                </label>
                <div className="position-relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    className="bi-input pe-5"
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn border-0 position-absolute top-50 end-0 translate-middle-y me-2 p-1"
                    style={{ color: 'rgba(242,238,230,0.58)' }}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {mode === 'register' ? (
                <>
                  <div className="col-sm-6">
                    <label className="bi-field-label" htmlFor="auth-phone">
                      Phone Number
                    </label>
                    <input
                      id="auth-phone"
                      type="tel"
                      autoComplete="tel"
                      className="bi-input"
                      placeholder="+1 (555) 000-0000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="bi-field-label" htmlFor="auth-dob">
                      Date of Birth (18+)
                    </label>
                    <input
                      id="auth-dob"
                      type="date"
                      className="bi-input"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      required
                    />
                  </div>

                  <div className="col-12">
                    <span className="bi-field-label">Styles You Love (Personalize Your Experience)</span>
                    <div className="d-flex flex-wrap gap-2">
                      {categories.slice(0, 8).map((cat) => {
                        const active = preferredStyles.includes(cat.slug);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            className={`bi-style-chip${active ? ' active' : ''}`}
                            onClick={() => toggleStyle(cat.slug)}
                          >
                            {cat.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="bi-field-label" htmlFor="auth-referral">
                      How Did You Hear About Us?
                    </label>
                    <select
                      id="auth-referral"
                      className="bi-select"
                      value={referralSource}
                      onChange={(e) => setReferralSource(e.target.value)}
                    >
                      <option value="">Select an option</option>
                      {REFERRAL_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="d-flex align-items-start gap-2 small" style={{ color: 'rgba(242,238,230,0.78)', cursor: 'pointer', lineHeight: 1.55 }}>
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={marketingOptIn}
                        onChange={(e) => setMarketingOptIn(e.target.checked)}
                      />
                      <span>
                        Keep me updated with tailored flash drops, guest artist announcements, and
                        private booking windows based on my preferred styles.
                      </span>
                    </label>
                  </div>
                </>
              ) : null}

              <div className="col-12 pt-2">
                <button type="submit" className="btn-bi-primary w-100" disabled={loading}>
                  {loading
                    ? 'Please wait…'
                    : mode === 'signin'
                      ? 'Sign In'
                      : 'Create Account'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
