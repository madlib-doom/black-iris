import { useMemo, useState } from 'react';
import { ArrowRight, ArrowLeft, CheckCircle2, Clock, ShieldCheck, Upload, Video } from 'lucide-react';
import type { ArtistProfile, BookingDraft, Studio } from '../types/database';
import { computeCandidateSlots, formatTime12 } from '../lib/dataService';
import { FLASK_API_URL } from '../lib/supabase';
import type { AuthProfile } from './AuthModal';

interface BookingSectionProps {
  studio: Studio;
  artists: ArtistProfile[];
  draft: BookingDraft;
  currentUser: AuthProfile | null;
  onOpenAuth: (mode: 'signin' | 'register') => void;
  onChangeDraft: (patch: Partial<BookingDraft>) => void;
}

const SIZE_OPTIONS: { value: BookingDraft['estimatedSize']; label: string; minutes: number }[] = [
  { value: 'tiny', label: 'Tiny (1–2 in)', minutes: 60 },
  { value: 'small', label: 'Small (3–4 in)', minutes: 90 },
  { value: 'medium', label: 'Medium (5–6 in)', minutes: 180 },
  { value: 'large', label: 'Large (7–10 in)', minutes: 240 },
  { value: 'extra_large', label: 'XL / Sleeve', minutes: 360 },
];

export function BookingSection({
  studio,
  artists,
  draft,
  currentUser,
  onOpenAuth,
  onChangeDraft,
}: BookingSectionProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    reference: string;
    deposit: number;
    email: string;
  } | null>(null);

  const selectedArtist = useMemo(
    () => artists.find((a) => a.id === draft.artistId) ?? artists[0] ?? null,
    [artists, draft.artistId]
  );

  const slots = useMemo(
    () => computeCandidateSlots(selectedArtist, draft.date, draft.durationMinutes),
    [selectedArtist, draft.date, draft.durationMinutes]
  );

  const estimatedPrice = useMemo(() => {
    if (draft.appointmentType === 'consultation') return 0;
    if (!selectedArtist) return 0;
    const hourly = selectedArtist.hourly_rate ?? 200;
    const calc = Math.round((hourly * draft.durationMinutes) / 60);
    return Math.max(selectedArtist.min_session_price, calc);
  }, [draft.appointmentType, draft.durationMinutes, selectedArtist]);

  const depositDue = useMemo(() => {
    return Math.round(((estimatedPrice * studio.deposit_percent) / 100) * 100) / 100;
  }, [estimatedPrice, studio.deposit_percent]);

  const todayIso = new Date().toISOString().split('T')[0];
  const maxDateIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + studio.booking_window_days);
    return d.toISOString().split('T')[0];
  }, [studio.booking_window_days]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 5);
    onChangeDraft({ referenceFiles: files.map((f) => f.name) });
  }

  function validateStep(target: 1 | 2 | 3): boolean {
    setError(null);
    if (target >= 2) {
      if (!selectedArtist) {
        setError('Please choose an artist to continue.');
        return false;
      }
      if (!draft.date || !draft.startTime) {
        setError('Please select a date and an available start time.');
        return false;
      }
    }
    if (target >= 3) {
      if (!draft.bodyPlacement.trim() || !draft.tattooDescription.trim()) {
        setError('Please share your placement and a short description of your tattoo.');
        return false;
      }
    }
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateStep(3)) return;
    if (!draft.customerName.trim() || !draft.customerEmail.trim() || !draft.dateOfBirth) {
      setError('Please enter your full name, email address, and date of birth.');
      return;
    }

    const dob = new Date(`${draft.dateOfBirth}T00:00:00`);
    const apptDate = new Date(`${draft.date}T00:00:00`);
    const minEligible = new Date(dob);
    minEligible.setFullYear(minEligible.getFullYear() + studio.min_client_age);
    if (apptDate < minEligible) {
      setError(`Guests must be at least ${studio.min_client_age} years old on the date of their session.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (FLASK_API_URL && selectedArtist) {
        const res = await fetch(`${FLASK_API_URL}/api/appointments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            artist_id: selectedArtist.id,
            appointment_type: draft.appointmentType,
            is_virtual: draft.isVirtual,
            start_at: `${draft.date}T${draft.startTime}`,
            duration_minutes: draft.durationMinutes,
            tattoo_description: draft.tattooDescription,
            body_placement: draft.bodyPlacement,
            estimated_size: draft.estimatedSize,
            estimated_price: estimatedPrice,
            customer_notes: draft.customerNotes,
          }),
        });
        if (!res.ok) {
          throw new Error('That time slot may no longer be available. Please choose another time and try again.');
        }
        const body = await res.json();
        setConfirmation({
          reference: `BI-${body.appointment?.id ?? Date.now().toString().slice(-5)}`,
          deposit: depositDue,
          email: draft.customerEmail.trim(),
        });
      } else {
        await new Promise((r) => setTimeout(r, 420));
        setConfirmation({
          reference: `BI-${Date.now().toString().slice(-6)}`,
          deposit: depositDue,
          email: draft.customerEmail.trim(),
        });
      }
    } catch {
      setError('We could not send your request right now. Please try another time or contact the studio directly.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="book" className="section-obsidian" style={{ paddingTop: '6.5rem', paddingBottom: '6.5rem' }}>
      <div className="container-xl">
        <div className="row align-items-end g-4 mb-5">
          <div className="col-lg-7">
            <span className="eyebrow-dark mb-3">Appointments &amp; Consultations</span>
            <h2 className="display-section-title">
              Reserve Your <em>Chair</em>.
            </h2>
          </div>
          <div className="col-lg-5">
            <p className="mb-0" style={{ color: 'var(--bi-muted-dark)', lineHeight: 1.75 }}>
              Select a resident artist, preferred date, and open window. Your chosen time is held
              for {studio.pending_hold_hours} hours while our team reviews your concept and
              confirms next steps.
            </p>
          </div>
        </div>

        <div className="row g-4">
          <div className="col-lg-8">
            <div className="bi-book-panel p-4 p-md-5">
              {confirmation ? (
                <div className="py-4">
                  <div className="d-inline-flex align-items-center gap-2 mb-3" style={{ color: 'var(--bi-accent)' }}>
                    <CheckCircle2 size={22} />
                    <span className="font-mono-label">Request Received · {confirmation.reference}</span>
                  </div>
                  <h3 className="font-display mb-3" style={{ fontSize: '2.5rem', lineHeight: 1.05 }}>
                    Thank You — Your Session Brief Is <em>With Us</em>.
                  </h3>
                  <p className="mb-4" style={{ color: 'rgba(242,238,230,0.74)', lineHeight: 1.75, maxWidth: '560px' }}>
                    {selectedArtist?.display_name || 'Your chosen artist'} and our concierge team
                    will review your request and follow up at{' '}
                    <strong style={{ color: 'var(--bi-bone)' }}>{confirmation.email}</strong> within{' '}
                    {studio.pending_hold_hours} hours.
                  </p>
                  <div className="row g-3 mb-4 pt-3" style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}>
                    <div className="col-sm-4">
                      <div className="font-mono-label" style={{ color: 'var(--bi-muted-dark)', fontSize: '0.6rem' }}>
                        Artist
                      </div>
                      <div className="mt-1">{selectedArtist?.display_name}</div>
                    </div>
                    <div className="col-sm-4">
                      <div className="font-mono-label" style={{ color: 'var(--bi-muted-dark)', fontSize: '0.6rem' }}>
                        Requested Slot
                      </div>
                      <div className="mt-1">
                        {draft.date} · {formatTime12(draft.startTime)}
                      </div>
                    </div>
                    <div className="col-sm-4">
                      <div className="font-mono-label" style={{ color: 'var(--bi-muted-dark)', fontSize: '0.6rem' }}>
                        Est. Deposit ({studio.deposit_percent}%)
                      </div>
                      <div className="mt-1">
                        {confirmation.deposit === 0 ? 'Complimentary' : `$${confirmation.deposit.toFixed(2)}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-bi-ghost"
                    onClick={() => {
                      setConfirmation(null);
                      setStep(1);
                    }}
                  >
                    Start Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="d-flex gap-4 mb-4" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <button
                      type="button"
                      className={`bi-step-tab${step === 1 ? ' active' : ''}`}
                      onClick={() => setStep(1)}
                    >
                      01 · Artist &amp; Time
                    </button>
                    <button
                      type="button"
                      className={`bi-step-tab${step === 2 ? ' active' : ''}`}
                      onClick={() => validateStep(2) && setStep(2)}
                    >
                      02 · Concept
                    </button>
                    <button
                      type="button"
                      className={`bi-step-tab${step === 3 ? ' active' : ''}`}
                      onClick={() => validateStep(3) && setStep(3)}
                    >
                      03 · Details
                    </button>
                  </div>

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

                  {step === 1 ? (
                    <div className="row g-4">
                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-artist">
                          Preferred Artist
                        </label>
                        <select
                          id="book-artist"
                          className="bi-select"
                          value={selectedArtist?.id ?? ''}
                          onChange={(e) =>
                            onChangeDraft({ artistId: Number(e.target.value), startTime: '' })
                          }
                        >
                          {artists.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.display_name} (${a.hourly_rate}/hr)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-md-6">
                        <span className="bi-field-label">Session Type</span>
                        <div className="row g-2">
                          <div className="col-6">
                            <button
                              type="button"
                              className={`bi-choice-btn${draft.appointmentType === 'tattoo_session' ? ' active' : ''}`}
                              onClick={() =>
                                onChangeDraft({
                                  appointmentType: 'tattoo_session',
                                  isVirtual: false,
                                  durationMinutes: 180,
                                  startTime: '',
                                })
                              }
                            >
                              Tattoo Session
                            </button>
                          </div>
                          <div className="col-6">
                            <button
                              type="button"
                              className={`bi-choice-btn${draft.appointmentType === 'consultation' ? ' active' : ''}`}
                              onClick={() =>
                                onChangeDraft({
                                  appointmentType: 'consultation',
                                  durationMinutes: 45,
                                  startTime: '',
                                })
                              }
                            >
                              Free Consult
                            </button>
                          </div>
                        </div>
                      </div>

                      {draft.appointmentType === 'consultation' ? (
                        <div className="col-12">
                          <label className="d-inline-flex align-items-center gap-2 small" style={{ color: 'rgba(242,238,230,0.8)', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={draft.isVirtual}
                              onChange={(e) => onChangeDraft({ isVirtual: e.target.checked })}
                            />
                            <Video size={14} style={{ color: 'var(--bi-accent)' }} />
                            Video call consultation (private link sent upon confirmation)
                          </label>
                        </div>
                      ) : null}

                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-date">
                          Preferred Date
                        </label>
                        <input
                          id="book-date"
                          type="date"
                          className="bi-input"
                          min={todayIso}
                          max={maxDateIso}
                          value={draft.date}
                          onChange={(e) => onChangeDraft({ date: e.target.value, startTime: '' })}
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-duration">
                          Estimated Duration
                        </label>
                        <select
                          id="book-duration"
                          className="bi-select"
                          disabled={draft.appointmentType === 'consultation'}
                          value={draft.durationMinutes}
                          onChange={(e) =>
                            onChangeDraft({ durationMinutes: Number(e.target.value), startTime: '' })
                          }
                        >
                          {draft.appointmentType === 'consultation' ? (
                            <option value={45}>45 minutes (complimentary)</option>
                          ) : (
                            <>
                              <option value={60}>1 hour</option>
                              <option value={90}>1.5 hours</option>
                              <option value={120}>2 hours</option>
                              <option value={180}>3 hours</option>
                              <option value={240}>4 hours</option>
                              <option value={360}>6 hours (full session)</option>
                            </>
                          )}
                        </select>
                      </div>

                      <div className="col-12">
                        <span className="bi-field-label">
                          Available Start Times ({selectedArtist?.display_name?.split(' ')[0]})
                        </span>
                        {slots.length === 0 ? (
                          <div className="p-3 small" style={{ border: '1px solid var(--bi-hairline-dark)', color: 'var(--bi-muted-dark)' }}>
                            No open times on this date for {selectedArtist?.display_name?.split(' ')[0]}. Please try another day (e.g. Wednesday–Saturday).
                          </div>
                        ) : (
                          <div className="row g-2">
                            {slots.map((slot) => (
                              <div key={slot} className="col-4 col-sm-3 col-md-2">
                                <button
                                  type="button"
                                  className={`bi-slot-btn${draft.startTime === slot ? ' active' : ''}`}
                                  onClick={() => onChangeDraft({ startTime: slot })}
                                >
                                  {formatTime12(slot)}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="col-12 d-flex justify-content-end pt-2">
                        <button
                          type="button"
                          className="btn-bi-primary"
                          onClick={() => validateStep(2) && setStep(2)}
                        >
                          Continue to Concept
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {step === 2 ? (
                    <div className="row g-4">
                      <div className="col-12">
                        <span className="bi-field-label">Estimated Size</span>
                        <div className="row g-2">
                          {SIZE_OPTIONS.map((opt) => (
                            <div key={opt.value} className="col-6 col-md-4">
                              <button
                                type="button"
                                className={`bi-choice-btn${draft.estimatedSize === opt.value ? ' active' : ''}`}
                                onClick={() =>
                                  onChangeDraft({
                                    estimatedSize: opt.value,
                                    durationMinutes:
                                      draft.appointmentType === 'consultation' ? 45 : opt.minutes,
                                  })
                                }
                              >
                                {opt.label}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="col-12">
                        <label className="bi-field-label" htmlFor="book-placement">
                          Body Placement
                        </label>
                        <input
                          id="book-placement"
                          type="text"
                          className="bi-input"
                          placeholder="e.g. Inner left forearm, outer upper arm, sternum"
                          value={draft.bodyPlacement}
                          onChange={(e) => onChangeDraft({ bodyPlacement: e.target.value })}
                        />
                      </div>

                      <div className="col-12">
                        <label className="bi-field-label" htmlFor="book-desc">
                          Tattoo Description
                        </label>
                        <textarea
                          id="book-desc"
                          rows={4}
                          className="bi-textarea"
                          placeholder="Describe imagery, linework weight, shading, and mood..."
                          value={draft.tattooDescription}
                          onChange={(e) => onChangeDraft({ tattooDescription: e.target.value })}
                        />
                      </div>

                      <div className="col-12">
                        <label className="bi-field-label" htmlFor="book-refs">
                          Reference Images (Private · up to 5)
                        </label>
                        <label
                          htmlFor="book-refs"
                          className="d-flex flex-column align-items-center justify-content-center p-4 text-center"
                          style={{
                            border: '1px dashed rgba(242,238,230,0.28)',
                            backgroundColor: 'var(--bi-surface-2)',
                            cursor: 'pointer',
                          }}
                        >
                          <Upload size={18} style={{ color: 'var(--bi-accent)' }} className="mb-2" />
                          <span className="small" style={{ color: 'rgba(242,238,230,0.82)' }}>
                            {draft.referenceFiles.length
                              ? `${draft.referenceFiles.length} photo(s) attached`
                              : 'Attach JPEG, PNG, or WebP inspiration images (max 5 MB each)'}
                          </span>
                          <span className="font-mono-label mt-1" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)' }}>
                            Kept strictly private between you and your artist
                          </span>
                          <input
                            id="book-refs"
                            type="file"
                            className="d-none"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleFileChange}
                          />
                        </label>
                      </div>

                      <div className="col-12 d-flex justify-content-between pt-2">
                        <button type="button" className="btn-bi-ghost" onClick={() => setStep(1)}>
                          <ArrowLeft size={14} />
                          Back
                        </button>
                        <button
                          type="button"
                          className="btn-bi-primary"
                          onClick={() => validateStep(3) && setStep(3)}
                        >
                          Continue to Details
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {step === 3 ? (
                    <div className="row g-4">
                      {!currentUser ? (
                        <div className="col-12">
                          <div
                            className="p-3 d-flex flex-wrap align-items-center justify-content-between gap-3"
                            style={{ border: '1px solid rgba(200,169,126,0.34)', backgroundColor: 'rgba(200,169,126,0.06)' }}
                          >
                            <div className="small" style={{ color: 'rgba(242,238,230,0.84)' }}>
                              Have an account? Sign in to pre-fill your details and save your style preferences.
                            </div>
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn-bi-ghost"
                                style={{ padding: '0.45rem 0.9rem' }}
                                onClick={() => onOpenAuth('signin')}
                              >
                                Sign In
                              </button>
                              <button
                                type="button"
                                className="btn-bi-primary"
                                style={{ padding: '0.45rem 0.9rem' }}
                                onClick={() => onOpenAuth('register')}
                              >
                                Join
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-name">
                          Full Name
                        </label>
                        <input
                          id="book-name"
                          type="text"
                          className="bi-input"
                          placeholder="Your legal name"
                          value={draft.customerName}
                          onChange={(e) => onChangeDraft({ customerName: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-email">
                          Email Address
                        </label>
                        <input
                          id="book-email"
                          type="email"
                          className="bi-input"
                          placeholder="you@example.com"
                          value={draft.customerEmail}
                          onChange={(e) => onChangeDraft({ customerEmail: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-phone">
                          Phone Number
                        </label>
                        <input
                          id="book-phone"
                          type="tel"
                          className="bi-input"
                          placeholder="+1 (555) 000-0000"
                          value={draft.customerPhone}
                          onChange={(e) => onChangeDraft({ customerPhone: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="bi-field-label" htmlFor="book-dob">
                          Date of Birth ({studio.min_client_age}+ Required)
                        </label>
                        <input
                          id="book-dob"
                          type="date"
                          className="bi-input"
                          value={draft.dateOfBirth}
                          onChange={(e) => onChangeDraft({ dateOfBirth: e.target.value })}
                        />
                      </div>
                      <div className="col-12">
                        <label className="bi-field-label" htmlFor="book-notes">
                          Additional Notes (Optional)
                        </label>
                        <textarea
                          id="book-notes"
                          rows={2}
                          className="bi-textarea"
                          placeholder="Preferred lighting, cover-up details, or accessibility notes..."
                          value={draft.customerNotes}
                          onChange={(e) => onChangeDraft({ customerNotes: e.target.value })}
                        />
                      </div>

                      <div className="col-12 d-flex justify-content-between pt-2">
                        <button type="button" className="btn-bi-ghost" onClick={() => setStep(2)}>
                          <ArrowLeft size={14} />
                          Back
                        </button>
                        <button type="submit" className="btn-bi-primary" disabled={submitting}>
                          {submitting ? 'Sending Request…' : 'Submit Booking Request'}
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ) : null}
                </form>
              )}
            </div>
          </div>

          <div className="col-lg-4">
            <aside className="bi-book-panel p-4 p-xl-5 h-100 d-flex flex-column justify-content-between">
              <div>
                <span className="eyebrow-dark mb-3">Session Summary</span>
                <h3 className="font-display mb-4" style={{ fontSize: '2rem', lineHeight: 1.05 }}>
                  Booking Brief
                </h3>

                <div className="d-flex flex-column gap-3 small">
                  <div className="d-flex justify-content-between pb-3" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <span style={{ color: 'var(--bi-muted-dark)' }}>Artist</span>
                    <span>{selectedArtist?.display_name || '—'}</span>
                  </div>
                  <div className="d-flex justify-content-between pb-3" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <span style={{ color: 'var(--bi-muted-dark)' }}>Format</span>
                    <span>
                      {draft.appointmentType === 'consultation'
                        ? draft.isVirtual
                          ? 'Video Consult'
                          : 'In-Person Consult'
                        : 'Tattoo Session'}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between pb-3" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <span style={{ color: 'var(--bi-muted-dark)' }}>Date</span>
                    <span>{draft.date || '—'}</span>
                  </div>
                  <div className="d-flex justify-content-between pb-3" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <span style={{ color: 'var(--bi-muted-dark)' }}>Start</span>
                    <span>{draft.startTime ? formatTime12(draft.startTime) : '—'}</span>
                  </div>
                  <div className="d-flex justify-content-between pb-3" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <span style={{ color: 'var(--bi-muted-dark)' }}>Duration</span>
                    <span>{draft.durationMinutes} min</span>
                  </div>
                  <div className="d-flex justify-content-between pb-3" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <span style={{ color: 'var(--bi-muted-dark)' }}>Est. Total</span>
                    <span className="font-display" style={{ fontSize: '1.35rem' }}>
                      {estimatedPrice === 0 ? 'Complimentary' : `$${estimatedPrice}`}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between">
                    <span style={{ color: 'var(--bi-muted-dark)' }}>
                      Deposit ({studio.deposit_percent}%)
                    </span>
                    <span style={{ color: 'var(--bi-accent)' }}>
                      {depositDue === 0 ? '$0' : `$${depositDue.toFixed(2)}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 d-flex flex-column gap-3" style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}>
                <div className="d-flex gap-2 align-items-start small" style={{ color: 'var(--bi-muted-dark)' }}>
                  <ShieldCheck size={16} className="flex-shrink-0 mt-1" style={{ color: 'var(--bi-accent)' }} />
                  <span>Confirmed appointments are reserved exclusively for you — no double-bookings.</span>
                </div>
                <div className="d-flex gap-2 align-items-start small" style={{ color: 'var(--bi-muted-dark)' }}>
                  <Clock size={16} className="flex-shrink-0 mt-1" style={{ color: 'var(--bi-accent)' }} />
                  <span>Pending requests hold your slot for {studio.pending_hold_hours} hours while reviewed.</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
