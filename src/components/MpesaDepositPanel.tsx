import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Smartphone, XCircle } from 'lucide-react';
import { SUPABASE_FUNCTIONS_URL } from '../lib/supabase';

interface MpesaDepositPanelProps {
  bookingReference: string;
  depositUsd: number;
  initialPhone?: string;
  initialCheckoutId?: string | null;
  initialMode?: 'simulation' | 'sandbox' | 'production';
  initialAmountKes?: string;
  onPaymentStateChange?: (state: {
    checkoutId: string | null;
    mode: 'simulation' | 'sandbox' | 'production';
    amountKes: string;
  }) => void;
}

type PaymentPhase = 'idle' | 'sending' | 'pending' | 'succeeded' | 'failed' | 'cancelled';

const POLL_TIMEOUT_MS = 90_000;

function isValidKenyanPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  let norm = digits;
  if (digits.startsWith('0') && digits.length === 10) norm = `254${digits.slice(1)}`;
  else if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    norm = `254${digits}`;
  }
  return /^254[71]\d{8}$/.test(norm);
}

function generateMockReceipt(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  let out = 'T';
  for (let i = 0; i < 9; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function formatDarajaDate(): number {
  const now = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return Number(
    `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}` +
      `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`
  );
}

function friendlyResultMessage(code: string | number | null | undefined, desc?: string | null): string {
  const c = String(code ?? '');
  if (c === '1032') return 'The payment prompt was cancelled on the phone.';
  if (c === '1037') return 'The payment prompt timed out before a PIN was entered. Please unlock your phone and try again.';
  if (c === '1') return 'Insufficient M-Pesa balance to complete this deposit.';
  if (c === '2001') return 'An incorrect M-Pesa PIN was entered. Please try again.';
  if (desc && desc.length < 140) return desc;
  return 'The payment could not be completed. Please try again.';
}

export function MpesaDepositPanel({
  bookingReference,
  depositUsd,
  initialPhone = '',
  initialCheckoutId = null,
  initialMode = 'simulation',
  initialAmountKes = '1',
  onPaymentStateChange,
}: MpesaDepositPanelProps) {
  const [phone, setPhone] = useState(initialPhone);
  const [amountKes, setAmountKes] = useState<string>(initialAmountKes || '1');
  const [phase, setPhase] = useState<PaymentPhase>(initialCheckoutId ? 'pending' : 'idle');
  const [checkoutId, setCheckoutId] = useState<string | null>(initialCheckoutId);
  const [mode, setMode] = useState<'simulation' | 'sandbox' | 'production'>(initialMode);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(
    initialCheckoutId ? 'Checking the status of your previous M-Pesa request…' : null
  );
  const [error, setError] = useState<string | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  // Persist active payment state so session expiry/reload resumes automatically
  useEffect(() => {
    onPaymentStateChange?.({ checkoutId, mode, amountKes });
  }, [checkoutId, mode, amountKes]);

  // Poll live status from mpesa-status Edge Function while awaiting PIN
  useEffect(() => {
    if (phase !== 'pending' || !checkoutId) return;
    let active = true;
    const startedAt = Date.now();

    const checkStatus = async () => {
      try {
        const res = await fetch(
          `${SUPABASE_FUNCTIONS_URL}/mpesa-status?checkoutRequestId=${encodeURIComponent(checkoutId)}`
        );
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data.mode) setMode(data.mode);
        if (data.status === 'succeeded') {
          setPhase('succeeded');
          setReceipt(data.receiptNumber || null);
          setMessage('Deposit confirmed. Your receipt is ready below.');
        } else if (data.status === 'cancelled') {
          setPhase('cancelled');
          setMessage(friendlyResultMessage(data.resultCode || '1032', data.resultDesc));
        } else if (data.status === 'failed') {
          setPhase('failed');
          setMessage(friendlyResultMessage(data.resultCode, data.resultDesc));
        } else if (data.mode !== 'simulation' && Date.now() - startedAt >= POLL_TIMEOUT_MS) {
          setPhase('failed');
          setMessage(
            'We did not receive confirmation yet. If you did not see a prompt on your phone, unlock it and try again.'
          );
        } else if (data.mode === 'simulation') {
          setMessage(
            'Test mode is active — no prompt was sent to your phone yet. Use the test controls below to simulate the response.'
          );
        }
      } catch {
        // Keep polling quietly on transient network hiccups
      }
    };

    checkStatus();
    const interval = window.setInterval(checkStatus, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [phase, checkoutId]);

  async function handleInitiate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!isValidKenyanPhone(phone)) {
      setError('Enter a valid Safaricom M-Pesa phone number (e.g. 0712345678 or 254712345678).');
      return;
    }
    const amt = Math.round(Number(amountKes));
    if (!Number.isFinite(amt) || amt < 1 || amt > 150000) {
      setError('Please enter a deposit amount between KES 1 and KES 150,000.');
      return;
    }

    setPhase('sending');
    try {
      const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/mpesa-stk-push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          amount: amt,
          bookingReference,
          description: `Deposit ${bookingReference}`.slice(0, 13),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPhase('idle');
        setError(data.error || 'Unable to send the M-Pesa prompt right now. Please try again.');
        return;
      }

      setCheckoutId(data.checkoutRequestId);
      setMode(data.mode || 'simulation');
      setMessage(
        data.mode === 'simulation'
          ? 'Test mode is active — no prompt was sent to your phone yet. Use the test controls below to simulate the response.'
          : data.message || 'Check your phone now and enter your M-Pesa PIN.'
      );
      setPhase('pending');
    } catch {
      setPhase('idle');
      setError('We could not reach the payment service. Please try again in a moment.');
    }
  }

  async function handleSimulateCallback(success: boolean) {
    if (!checkoutId) return;
    setSimLoading(true);
    setError(null);
    const mockReceipt = generateMockReceipt();
    try {
      await fetch(`${SUPABASE_FUNCTIONS_URL}/mpesa-callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          simulated: true,
          Body: {
            stkCallback: {
              MerchantRequestID: `SIM-MR-${Date.now()}`,
              CheckoutRequestID: checkoutId,
              ResultCode: success ? 0 : 1032,
              ResultDesc: success
                ? 'The service request is processed successfully.'
                : 'Request cancelled by user.',
              ...(success
                ? {
                    CallbackMetadata: {
                      Item: [
                        { Name: 'Amount', Value: Math.round(Number(amountKes)) },
                        { Name: 'MpesaReceiptNumber', Value: mockReceipt },
                        { Name: 'TransactionDate', Value: formatDarajaDate() },
                      ],
                    },
                  }
                : {}),
            },
          },
        }),
      });

      const statusRes = await fetch(
        `${SUPABASE_FUNCTIONS_URL}/mpesa-status?checkoutRequestId=${encodeURIComponent(checkoutId)}`
      );
      if (statusRes.ok) {
        const st = await statusRes.json();
        setPhase(st.status === 'succeeded' ? 'succeeded' : 'cancelled');
        setReceipt(st.receiptNumber || null);
        setMessage(
          st.status === 'succeeded'
            ? 'Deposit confirmed. Your receipt is ready below.'
            : 'The payment prompt was cancelled on the phone.'
        );
      }
    } catch {
      setError('Could not complete test confirmation. Please try again.');
    } finally {
      setSimLoading(false);
    }
  }

  function resetToIdle() {
    setPhase('idle');
    setCheckoutId(null);
    setMessage(null);
    setError(null);
  }

  return (
    <div
      className="p-4 mt-4 mb-4"
      style={{
        border: '1px solid rgba(200, 169, 126, 0.38)',
        backgroundColor: 'rgba(200, 169, 126, 0.05)',
      }}
    >
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-inline-flex align-items-center gap-2">
          <Smartphone size={16} style={{ color: 'var(--bi-accent)' }} />
          <span className="font-mono-label" style={{ color: 'var(--bi-accent)' }}>
            Pay Deposit via M-Pesa
          </span>
        </div>
        <span className="font-mono-label" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)' }}>
          Est. Studio Deposit: ${depositUsd.toFixed(2)}
        </span>
      </div>

      {phase === 'succeeded' ? (
        <div className="py-2">
          <div className="d-flex align-items-start gap-2 mb-2" style={{ color: '#a8e0b7' }}>
            <CheckCircle2 size={18} className="flex-shrink-0 mt-1" />
            <div>
              <div className="small fw-medium" style={{ color: 'var(--bi-bone)' }}>
                {message || 'Deposit received.'}
              </div>
              <div className="font-mono-label mt-1" style={{ fontSize: '0.64rem', color: 'var(--bi-accent)' }}>
                Receipt: {receipt || 'CONFIRMED'} · KES {Math.round(Number(amountKes))}
              </div>
            </div>
          </div>
          {mode === 'simulation' ? (
            <div className="font-mono-label mt-2" style={{ fontSize: '0.56rem', color: 'var(--bi-muted-dark)' }}>
              Test Mode — No real money was charged
            </div>
          ) : null}
        </div>
      ) : null}

      {phase === 'failed' || phase === 'cancelled' ? (
        <div className="py-2">
          <div className="d-flex align-items-start gap-2 mb-3" style={{ color: '#f7d4ce' }}>
            <XCircle size={18} className="flex-shrink-0 mt-1" />
            <span className="small">{message || 'Payment was not completed.'}</span>
          </div>
          <button
            type="button"
            className="btn-bi-ghost"
            style={{ padding: '0.55rem 1.1rem' }}
            onClick={resetToIdle}
          >
            Try Again
          </button>
        </div>
      ) : null}

      {phase === 'pending' ? (
        <div className="py-2">
          <div className="d-flex align-items-center gap-2 mb-2">
            <Loader2 size={16} className="spin" style={{ color: 'var(--bi-accent)' }} />
            <span className="small" style={{ color: 'var(--bi-bone)' }}>
              {message || 'Awaiting M-Pesa PIN confirmation…'}
            </span>
          </div>
          <div className="font-mono-label mb-3" style={{ fontSize: '0.58rem', color: 'var(--bi-muted-dark)' }}>
            Ref: {bookingReference} · Amount: KES {Math.round(Number(amountKes))}
          </div>

          {mode === 'simulation' ? (
            <div className="pt-3" style={{ borderTop: '1px solid var(--bi-hairline-dark)' }}>
              <div className="font-mono-label mb-2" style={{ fontSize: '0.58rem', color: 'var(--bi-accent)' }}>
                Test Mode Controls (No Prompt Sent · No Real Charge)
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-bi-primary"
                  style={{ padding: '0.55rem 1rem' }}
                  disabled={simLoading}
                  onClick={() => handleSimulateCallback(true)}
                >
                  {simLoading ? 'Processing…' : 'Simulate PIN Entered'}
                </button>
                <button
                  type="button"
                  className="btn-bi-ghost"
                  style={{ padding: '0.55rem 1rem' }}
                  disabled={simLoading}
                  onClick={() => handleSimulateCallback(false)}
                >
                  Simulate Cancelled
                </button>
                <button
                  type="button"
                  className="btn-bi-ghost"
                  style={{ padding: '0.55rem 1rem' }}
                  onClick={resetToIdle}
                >
                  New Request
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-2">
              <button
                type="button"
                className="btn-bi-ghost"
                style={{ padding: '0.45rem 0.9rem' }}
                onClick={resetToIdle}
              >
                Send Prompt Again
              </button>
            </div>
          )}
        </div>
      ) : null}

      {phase === 'idle' || phase === 'sending' ? (
        <form onSubmit={handleInitiate} noValidate>
          <p className="small mb-3" style={{ color: 'rgba(242,238,230,0.72)', lineHeight: 1.6 }}>
            Enter your Safaricom phone number to receive an instant M-Pesa payment prompt. Use{' '}
            <strong style={{ color: 'var(--bi-bone)' }}>KES 1</strong> for quick test verification.
          </p>

          {error ? (
            <div
              className="p-2 px-3 mb-3 small"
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

          <div className="row g-3 align-items-end">
            <div className="col-sm-6">
              <label className="bi-field-label" htmlFor="mpesa-phone">
                M-Pesa Phone Number
              </label>
              <input
                id="mpesa-phone"
                type="tel"
                className="bi-input"
                placeholder="0712345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="col-sm-3">
              <label className="bi-field-label" htmlFor="mpesa-amount">
                Amount (KES)
              </label>
              <input
                id="mpesa-amount"
                type="number"
                min={1}
                max={150000}
                step={1}
                className="bi-input"
                value={amountKes}
                onChange={(e) => setAmountKes(e.target.value)}
              />
            </div>
            <div className="col-sm-3">
              <button
                type="submit"
                className="btn-bi-primary w-100"
                style={{ padding: '0.82rem 0.75rem' }}
                disabled={phase === 'sending'}
              >
                {phase === 'sending' ? 'Sending…' : 'Pay Now'}
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
