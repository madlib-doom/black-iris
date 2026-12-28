import { useMemo, useState } from 'react';
import { ArrowRight, ArrowLeft, CheckCircle2, Clock, ShieldCheck, Upload, Video, X } from 'lucide-react';
import type { ArtistProfile, BookingDraft, Studio, StudioHour } from '../types/database';
import { computeCandidateSlots, formatTime12 } from '../lib/dataService';
import { FLASK_API_URL } from '../lib/supabase';
import { MpesaDepositPanel } from './MpesaDepositPanel';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_REFERENCE_FILES,
  addDaysToIso,
  getLocalNowInTimezone,
  isValidEmail,
  isValidOptionalPhone,
  subtractYearsFromIso,
  validateDateOfBirth,
} from '../lib/validation';
import type { AuthProfile } from './AuthModal';
import type { SavedConfirmation } from '../lib/session';

interface BookingSectionProps {
  studio: Studio;
  hours: StudioHour[];
  artists: ArtistProfile[];
  draft: BookingDraft;
  step: 1 | 2 | 3;
  confirmation: SavedConfirmation | null;
  currentUser: AuthProfile | null;
  onStepChange: (step: 1 | 2 | 3) => void;
  onConfirmationChange: (confirmation: SavedConfirmation | null) => void;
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
  hours,
  artists,
  draft,
  step,
  confirmation,
  currentUser,
  onStepChange,
  onConfirmationChange,
  onOpenAuth,
  onChangeDraft,
}: BookingSectionProps) {
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedArtist = useMemo(() => {
    const found = artists.find((a) => a.id === draft.artistId);
    if (found) return found;
    return artists.find((a) => a.is_accepting_bookings) ?? artists[0] ?? null;
  }, [artists, draft.artistId]);

  const nowStudio = useMemo(() => getLocalNowInTimezone(studio.timezone), [studio.timezone]);
  const todayIso = nowStudio.dateIso;
  const maxDateIso = useMemo(
    () => addDaysToIso(todayIso, studio.booking_window_days),
    [todayIso, studio.booking_window_days]
  );
  const maxDobIso = useMemo(
    () => subtractYearsFromIso(todayIso, studio.min_client_age),
    [todayIso, studio.min_client_age]
  );

  const slots = useMemo(
    () =>
      computeCandidateSlots(
        selectedArtist,
        draft.date,
        draft.durationMinutes,
        studio.timezone,
        hours
      ),
    [selectedArtist, draft.date, draft.durationMinutes, studio.timezone, hours]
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

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const incoming = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (incoming.length === 0) return;

    const valid: string[] = [];
    for (const file of incoming) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setFileError('Only JPEG, PNG, and WebP images are supported.');
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setFileError('Each reference image must be 5 MB or smaller.');
        continue;
      }
      valid.push(file.name);
    }

    const merged = [...draft.referenceFiles, ...valid];
    if (merged.length > MAX_REFERENCE_FILES) {
      setFileError(`You can attach up to ${MAX_REFERENCE_FILES} reference images.`);
    }
    onChangeDraft({ referenceFiles: merged.slice(0, MAX_REFERENCE_FILES) });
  }

  function removeFile(index: number) {
    onChangeDraft({
      referenceFiles: draft.referenceFiles.filter((_, i) => i !== index),
    });
  }

  function handleSelectSize(opt: (typeof SIZE_OPTIONS)[number]) {
    const newDuration = draft.appointmentType === 'consultation' ? 45 : opt.minutes;
    const stillValidSlots = computeCandidateSlots(
      selectedArtist,
      draft.date,
      newDuration,
      studio.timezone,
      hours
    );
    const keepStart = draft.startTime && stillValidSlots.includes(draft.startTime);
    onChangeDraft({
      estimatedSize: opt.value,
      durationMinutes: newDuration,
      startTime: keepStart ? draft.startTime : '',
    });
    if (draft.startTime && !keepStart) {
      onStepChange(1);
      setError(
        `A ${opt.label.toLowerCase()} piece needs ${newDuration} minutes, which extends past closing from your previous start time. Please choose a new time.`
      );
    }
  }

  function validateStep(target: 1 | 2 | 3, jumpOnError = true): boolean {
    setError(null);
    if (target >= 2) {
      if (!selectedArtist || !selectedArtist.is_accepting_bookings) {
        if (jumpOnError) onStepChange(1);
        setError('Please choose an artist who is currently accepting bookings.');
        return false;
      }
      if (!draft.date || draft.date < todayIso || draft.date > maxDateIso) {
        if (jumpOnError) onStepChange(1);
        setError(`Please select a date within the next ${studio.booking_window_days} days.`);
        return false;
      }
      if (!draft.startTime || !slots.includes(draft.startTime)) {
        if (jumpOnError) onStepChange(1);
        setError('Please select an available start time for your chosen date and duration.');
        return false;
      }
    }
    if (target >= 3) {
      if (draft.bodyPlacement.trim().length < 2) {
        if (jumpOnError) onStepChange(2);
        setError('Please tell us where on the body you would like your tattoo placed.');
        return false;
      }
      if (draft.tattooDescription.trim().length < 10) {
        if (jumpOnError) onStepChange(2);
        setError('Please share a brief description of your concept (at least 10 characters).');
        return false;
      }
    }
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateStep(3, true)) return;

    if (draft.customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(draft.customerEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidOptionalPhone(draft.customerPhone)) {
      setError('Please enter a valid phone number, or leave it blank.');
      return;
    }
    const dobError = validateDateOfBirth(
      draft.dateOfBirth,
      draft.date,
      studio.min_client_age,
      'appointment'
    );
    if (dobError) {
      setError(dobError);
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
            tattoo_description: draft.tattooDescription.trim(),
            body_placement: draft.bodyPlacement.trim(),
            estimated_size: draft.estimatedSize,
            estimated_price: estimatedPrice,
            customer_notes: draft.customerNotes.trim(),
          }),
        });
        if (!res.ok) {
          throw new Error('slot_unavailable');
        }
        const body = await res.json();
        onConfirmationChange({
          reference: `BI-${body.appointment?.id ?? Date.now().toString().slice(-5)}`,
          deposit: depositDue,
          email: draft.customerEmail.trim(),
          submittedLive: true,
        });
      } else {
        onConfirmationChange({
          reference: `BI-${Date.now().toString().slice(-6)}`,
          deposit: depositDue,
          email: draft.customerEmail.trim(),
          submittedLive: false,
        });
      }
    } catch {
      setError('That time slot may no longer be available. Please choose another time or call the studio.');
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
                    <span className="font-mono-label">
                      {confirmation.submittedLive ? 'Request Received' : 'Session Brief Ready'} ·{' '}
                      {confirmation.reference}
                    </span>
                  </div>
                  <h3 className="font-display mb-3" style={{ fontSize: '2.5rem', lineHeight: 1.05 }}>
                    Thank You — Your Session Brief Is <em>Ready</em>.
                  </h3>
                  <p className="mb-4" style={{ color: 'rgba(242,238,230,0.74)', lineHeight: 1.75, maxWidth: '560px' }}>
                    {confirmation.submittedLive
                      ? `${selectedArtist?.display_name || 'Your chosen artist'} and our concierge team will review your request and follow up at ${confirmation.email} within ${studio.pending_hold_hours} hours.`
                      : `Your details have been checked against ${selectedArtist?.display_name || "your artist"}'s schedule and studio eligibility guidelines. To finalize and lock in your deposit directly, please call us at ${studio.phone || '+1-555-0100'} or email ${studio.email || 'hello@blackiristattoo.example'} referencing ${confirmation.reference}.`}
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
                  {confirmation.deposit > 0 ? (
                    <MpesaDepositPanel
                      bookingReference={confirmation.reference}
                      depositUsd={confirmation.deposit}
                      initialPhone={draft.customerPhone}
                      initialCheckoutId={confirmation.mpesaCheckoutId}
                      initialMode={confirmation.mpesaMode}
                      initialAmountKes={confirmation.mpesaAmountKes}
                      onPaymentStateChange={(st) => {
                        if (
                          confirmation.mpesaCheckoutId !== st.checkoutId ||
                          confirmation.mpesaMode !== st.mode ||
                          confirmation.mpesaAmountKes !== st.amountKes
                        ) {
                          onConfirmationChange({
                            ...confirmation,
                            mpesaCheckoutId: st.checkoutId,
                            mpesaMode: st.mode,
                            mpesaAmountKes: st.amountKes,
                          });
                        }
                      }}
                    />
                  ) : null}
                  <button
                    type="button"
                    className="btn-bi-ghost"
                    onClick={() => {
                      onConfirmationChange(null);
                      onStepChange(1);
                    }}
                  >
                    Start Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <div className="d-flex gap-4 mb-4" style={{ borderBottom: '1px solid var(--bi-hairline-dark)' }}>
                    <button
                      type="button"
                      className={`bi-step-tab${step === 1 ? ' active' : ''}`}
                      onClick={() => onStepChange(1)}
                    >
                      01 · Artist &amp; Time
                    </button>
                    <button
                      type="button"
                      className={`bi-step-tab${step === 2 ? ' active' : ''}`}
                      onClick={() => validateStep(2, true) && onStepChange(2)}
                    >
                      02 · Concept
                    </button>
                    <button
                      type="button"
                      className={`bi-step-tab${step === 3 ? ' active' : ''}`}
                      onClick={() => validateStep(3, true) && onStepChange(3)}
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
                            <option key={a.id} value={a.id} disabled={!a.is_accepting_bookings}>
                              {a.display_name} (${a.hourly_rate}/hr)
                              {a.is_accepting_bookings ? '' : ' — Waitlist'}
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
                          onClick={() => validateStep(2, true) && onStepChange(2)}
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
                                onClick={() => handleSelectSize(opt)}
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
                          Reference Images (Private · up to {MAX_REFERENCE_FILES})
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
                              ? `${draft.referenceFiles.length} of ${MAX_REFERENCE_FILES} photo(s) attached`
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
                        {fileError ? (
                          <div className="small mt-2" style={{ color: '#f7d4ce' }}>
                            {fileError}
                          </div>
                        ) : null}
                        {draft.referenceFiles.length > 0 ? (
                          <div className="d-flex flex-wrap gap-2 mt-2">
                            {draft.referenceFiles.map((name, idx) => (
                              <span
                                key={`${name}-${idx}`}
                                className="bi-tag-dark d-inline-flex align-items-center gap-2"
                                style={{ textTransform: 'none', letterSpacing: '0.02em' }}
                              >
                                {name}
                                <button
                                  type="button"
                                  className="btn p-0 border-0 d-inline-flex"
                                  style={{ color: 'rgba(242,238,230,0.65)' }}
                                  aria-label={`Remove ${name}`}
                                  onClick={() => removeFile(idx)}
                                >
                                  <X size={12} />
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="col-12 d-flex justify-content-between pt-2">
                        <button type="button" className="btn-bi-ghost" onClick={() => onStepChange(1)}>
                          <ArrowLeft size={14} />
                          Back
                        </button>
                        <button
                          type="button"
                          className="btn-bi-primary"
                          onClick={() => validateStep(3, true) && onStepChange(3)}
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
                          Phone Number (Optional)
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
                          min="1900-01-01"
                          max={maxDobIso}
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
                        <button type="button" className="btn-bi-ghost" onClick={() => onStepChange(2)}>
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
