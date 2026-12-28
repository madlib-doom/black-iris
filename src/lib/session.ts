import type { BookingDraft } from '../types/database';

export const SESSION_MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours

const SESSION_STARTED_KEY = 'bi_session_started_at';
const RESUME_STATE_KEY = 'bi_resume_state_v1';

export interface SavedConfirmation {
  reference: string;
  deposit: number;
  email: string;
  submittedLive: boolean;
  mpesaCheckoutId?: string | null;
  mpesaMode?: 'simulation' | 'sandbox' | 'production';
  mpesaAmountKes?: string;
}

export interface ResumeState {
  step: 1 | 2 | 3;
  draft: BookingDraft;
  selectedArtistSlug: string;
  activeSection: string;
  confirmation: SavedConfirmation | null;
  lastEmail?: string;
  savedAt: number;
}

export function markSessionStarted(timestampMs = Date.now()): void {
  try {
    window.localStorage.setItem(SESSION_STARTED_KEY, String(timestampMs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getSessionStartedAt(): number | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STARTED_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function clearSessionStarted(): void {
  try {
    window.localStorage.removeItem(SESSION_STARTED_KEY);
  } catch {
    // Ignore
  }
}

export function getRemainingSessionMs(nowMs = Date.now()): number {
  const started = getSessionStartedAt();
  if (!started) return SESSION_MAX_AGE_MS;
  return Math.max(0, started + SESSION_MAX_AGE_MS - nowMs);
}

export function isSessionExpired(nowMs = Date.now()): boolean {
  const started = getSessionStartedAt();
  if (!started) return false;
  return nowMs - started >= SESSION_MAX_AGE_MS;
}

export function saveResumeState(state: ResumeState): void {
  try {
    window.localStorage.setItem(RESUME_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function loadResumeState(): ResumeState | null {
  try {
    const raw = window.localStorage.getItem(RESUME_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResumeState>;
    if (!parsed || !parsed.draft) return null;
    // Discard resume snapshots older than 7 days
    if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > 7 * 24 * 60 * 60 * 1000) {
      window.localStorage.removeItem(RESUME_STATE_KEY);
      return null;
    }
    const step: 1 | 2 | 3 = parsed.step === 2 || parsed.step === 3 ? parsed.step : 1;
    return {
      step,
      draft: parsed.draft,
      selectedArtistSlug: parsed.selectedArtistSlug || 'all',
      activeSection: parsed.activeSection || 'top',
      confirmation: parsed.confirmation ?? null,
      lastEmail: parsed.lastEmail || '',
      savedAt: parsed.savedAt ?? Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearResumeState(keepLastEmail = false): void {
  try {
    if (keepLastEmail) {
      const existing = loadResumeState();
      if (existing?.lastEmail) {
        window.localStorage.setItem(
          RESUME_STATE_KEY,
          JSON.stringify({
            step: 1,
            draft: null,
            selectedArtistSlug: 'all',
            activeSection: 'top',
            confirmation: null,
            lastEmail: existing.lastEmail,
            savedAt: Date.now(),
          })
        );
        return;
      }
    }
    window.localStorage.removeItem(RESUME_STATE_KEY);
  } catch {
    // Ignore
  }
}
