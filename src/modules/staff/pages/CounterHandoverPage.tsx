import {
  AlertTriangle,
  BadgeCheck,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardList,
  Delete,
  KeyRound,
  Lock,
  QrCode,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { resetOtpAttempts, verifyPickup } from '../../../api/ordersApi';
import { isVerifiedPaidStatus } from '../../../api/payments';
import {
  Button,
  Card,
  CardBody,
  ErrorBanner,
  SkeletonHandoverReadyList,
  SkeletonRows,
  StatusPill,
  useToast,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import type { KitchenOrderDto, VerifyPickupResponse } from '../../../types/orders';
import { ManualOverrideModal } from '../components/ManualOverrideModal';
import { useKitchenRealtime } from '../hooks/useKitchenRealtime';
import {
  evaluateHandoverEligibility,
  getOrderStatusTone,
  getPaymentVerificationSummary,
  isOrderAlreadyCompleted,
  normalizeStatusValue,
  validateOtpCode,
} from '../utils/handover';
import { formatEstimatedPrepMinutes, formatEstimatedReadyAt } from '../utils/orderEta';

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Back'] as const;

interface PendingHandoverConfirmation {
  details: VerifyPickupResponse;
  otp_code?: string;
  qr_token?: string;
}

export function CounterHandoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedOrderId = searchParams.get('order_id') ?? '';
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const {
    orders,
    verifiedPaymentsByOrderId,
    loading: queueLoading,
    error: queueError,
    removeOrderFromQueue,
    refreshQueue,
  } = useKitchenRealtime();

  const getEffectivePaymentStatus = useCallback(
    (orderId: string, inlineStatus?: string | null): string | undefined => {
      if (inlineStatus) return inlineStatus;
      return isVerifiedPaidStatus(verifiedPaymentsByOrderId[orderId]?.status)
        ? 'CONFIRMED'
        : undefined;
    },
    [verifiedPaymentsByOrderId],
  );

  const readyOrders = useMemo(
    () => orders.filter((o) => o.status === 'READY'),
    [orders],
  );
  const selectedOrder: KitchenOrderDto | undefined = useMemo(
    () => readyOrders.find((o) => o.id === selectedOrderId) ?? orders.find((o) => o.id === selectedOrderId),
    [readyOrders, orders, selectedOrderId],
  );

  const selectedOrderPaymentStatus = selectedOrder
    ? getEffectivePaymentStatus(selectedOrder.id, selectedOrder.payment_status)
    : undefined;
  const selectedOrderPaymentSummary = selectedOrderPaymentStatus
    ? getPaymentVerificationSummary(selectedOrderPaymentStatus, selectedOrder?.payment_provider)
    : null;

  const [otp, setOtp] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [verifiedResult, setVerifiedResult] = useState<VerifyPickupResponse | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingHandoverConfirmation | null>(null);
  const [confirmingCollection, setConfirmingCollection] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<{
    message: string;
    attemptsRemaining?: number;
  } | null>(null);
  const [lockedOrderId, setLockedOrderId] = useState<string | null>(null);
  const [resettingLock, setResettingLock] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const qrScannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const scannerProcessingRef = useRef(false);
  const lookupInFlightRef = useRef(false);
  const completeInFlightRef = useRef(false);

  const stopCameraScanner = useCallback(async () => {
    const scanner = qrScannerRef.current;
    qrScannerRef.current = null;
    setCameraActive(false);
    if (scanner) {
      try {
        await scanner.stop();
        scanner.clear();
      } catch {
        // Ignore scanner stop cleanup error
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      void stopCameraScanner();
    };
  }, [stopCameraScanner]);

  useEffect(() => {
    if (selectedOrder?.otp_locked) {
      setLockedOrderId(selectedOrder.id);
    } else {
      setLockedOrderId(null);
    }
    setOtpError(null);
  }, [selectedOrder]);

  const submitVerification = useCallback(
    async (payload: { otp_code?: string; qr_token?: string }) => {
      if (lookupInFlightRef.current) return;
      lookupInFlightRef.current = true;
      setSubmitting(true);
      setOtpError(null);
      setConfirmError(null);
      setVerifiedResult(null);
      setPendingConfirmation(null);

      try {
        const res = await verifyPickup({
          ...(selectedOrderId ? { order_id: selectedOrderId } : {}),
          ...payload,
          preview_only: true,
        });
        setPendingConfirmation({
          details: res,
          ...payload,
        });
        // Clear sensitive OTP/QR inputs from form fields right after successful verification.
        setOtp('');
        setQrInput('');
      } catch (err) {
        if (err instanceof AppApiError) {
          if (err.status === 422 && err.code === 'INVALID_OTP') {
            setOtpError({
              message: err.message,
              attemptsRemaining: err.details?.attempts_remaining,
            });
            return;
          }
          if (err.status === 423 || err.code === 'OTP_LOCKED') {
            setLockedOrderId(selectedOrderId || 'locked');
            setOtpError({
              message: err.message,
              attemptsRemaining: 0,
            });
            return;
          }
        }
        setOtpError({
          message: getErrorMessage(err, 'Pickup verification failed.'),
        });
      } finally {
        lookupInFlightRef.current = false;
        setSubmitting(false);
      }
    },
    [selectedOrderId],
  );

  const handleConfirmCollection = async () => {
    if (!pendingConfirmation || completeInFlightRef.current) return;

    const eligibility = evaluateHandoverEligibility({
      status: pendingConfirmation.details.status,
      payment_status: getEffectivePaymentStatus(
        pendingConfirmation.details.order_id,
        pendingConfirmation.details.payment_status,
      ),
    });
    if (!eligibility.canComplete) {
      setConfirmError(eligibility.explanation);
      return;
    }

    completeInFlightRef.current = true;
    setConfirmingCollection(true);
    setConfirmError(null);

    try {
      const completed = await verifyPickup({
        order_id: pendingConfirmation.details.order_id,
        ...(pendingConfirmation.otp_code ? { otp_code: pendingConfirmation.otp_code } : {}),
        ...(pendingConfirmation.qr_token ? { qr_token: pendingConfirmation.qr_token } : {}),
        preview_only: false,
      });
      setVerifiedResult(completed);
      setPendingConfirmation(null);
      setOtp('');
      setQrInput('');
      setLockedOrderId(null);
      if (selectedOrderId) {
        setSearchParams({});
      }
      if (isOrderAlreadyCompleted(completed.status)) {
        removeOrderFromQueue(completed.order_id);
      } else {
        void refreshQueue(true);
      }
      const statusLabel = normalizeStatusValue(completed.status) || 'COMPLETED';
      pushToast(`Order #${completed.order_number} marked ${statusLabel}.`, 'success');
    } catch (err) {
      setConfirmError(getErrorMessage(err, 'Failed to mark order as completed.'));
    } finally {
      completeInFlightRef.current = false;
      setConfirmingCollection(false);
    }
  };

  const startCameraScanner = async () => {
    setCameraError(null);
    setCameraActive(true);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('skiptray-qr-reader');
      qrScannerRef.current = instance;
      scannerProcessingRef.current = false;

      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          if (scannerProcessingRef.current) return;
          scannerProcessingRef.current = true;
          void stopCameraScanner();
          void submitVerification({ qr_token: decodedText });
        },
        () => {
          // Ignore per-frame decode misses
        },
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Webcam unavailable: ${err.message}`
          : 'Unable to access webcam. Use the USB scanner input or 6-digit OTP below.',
      );
    }
  };

  const handleOtpSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || lookupInFlightRef.current) return;
    const validation = validateOtpCode(otp);
    if (!validation.valid) {
      setOtpError({ message: validation.error });
      return;
    }
    void submitVerification({ otp_code: validation.otpCode });
  };

  const handleQrSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || lookupInFlightRef.current) return;
    const trimmed = qrInput.trim();
    if (!trimmed) return;
    void submitVerification({ qr_token: trimmed });
  };

  const handleKeypadPress = (key: (typeof KEYPAD_KEYS)[number]) => {
    if (submitting) return;
    if (key === 'Clear') {
      setOtp('');
      return;
    }
    if (key === 'Back') {
      setOtp((prev) => prev.slice(0, -1));
      return;
    }
    setOtp((prev) => (prev.length < 6 ? `${prev}${key}` : prev));
  };

  const handleResetOtpAttempts = async () => {
    const targetId = selectedOrderId || lockedOrderId;
    if (!targetId || targetId === 'locked') return;
    setResettingLock(true);
    try {
      await resetOtpAttempts(targetId);
      setLockedOrderId(null);
      setOtpError(null);
      await refreshQueue(true);
      pushToast('OTP attempts reset. Consumer may retry pickup.', 'success');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Unable to reset OTP attempts.'), 'error');
    } finally {
      setResettingLock(false);
    }
  };

  const handleResetToNext = () => {
    setVerifiedResult(null);
    setPendingConfirmation(null);
    setConfirmError(null);
    setOtp('');
    setQrInput('');
    setOtpError(null);
    setLockedOrderId(null);
    setSearchParams({});
  };

  const effectiveLockedOrderId =
    lockedOrderId && lockedOrderId !== 'locked' ? lockedOrderId : selectedOrderId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Counter Handover &amp; Pickup Verification
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter the 6-digit OTP or scan the QR pass to review the matched order and confirm
            collection.
          </p>
        </div>

        {selectedOrder && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
            <span className="font-semibold text-slate-900">
              Selected: Order #{selectedOrder.order_number}
            </span>
            {selectedOrderPaymentSummary && (
              <StatusPill
                label={selectedOrderPaymentSummary.label}
                tone={selectedOrderPaymentSummary.tone}
              />
            )}
            <StatusPill
              label={selectedOrder.is_takeaway ? 'TAKEAWAY' : 'DINE-IN'}
              tone={selectedOrder.is_takeaway ? 'amber' : 'slate'}
            />
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="ml-1 text-slate-400 hover:text-slate-700"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {queueError && (
        <ErrorBanner
          title="Unable to Load Ready Queue"
          message={queueError}
          onRetry={() => void refreshQueue()}
        />
      )}

      {verifiedResult && (() => {
        const resultPayment = getPaymentVerificationSummary(
          getEffectivePaymentStatus(verifiedResult.order_id, verifiedResult.payment_status),
          verifiedResult.payment_provider,
        );
        const resultOrderStatus = normalizeStatusValue(verifiedResult.status) || 'COMPLETED';
        return (
          <Card className="border-emerald-300 bg-emerald-50">
            <CardBody className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-emerald-950">
                      Order #{verifiedResult.order_number} — {resultOrderStatus}
                    </h2>
                    <StatusPill label={resultOrderStatus} tone={getOrderStatusTone(resultOrderStatus)} />
                    <StatusPill label={resultPayment.label} tone={resultPayment.tone} />
                  </div>
                  <p className="mt-1 text-sm text-emerald-800">
                    Handover verified ({verifiedResult.is_takeaway ? 'TAKEAWAY' : 'DINE-IN'}).
                    {verifiedResult.collected_at &&
                      ` Completed at ${new Date(verifiedResult.collected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`}
                    {(verifiedResult.items ?? []).length > 0 &&
                      ` Items: ${(verifiedResult.items ?? [])
                        .map((i) => `${i.quantity}× ${i.item_name ?? i.name ?? 'Menu Item'}`)
                        .join(', ')}`}
                  </p>
                </div>
              </div>
              <Button variant="primary" onClick={handleResetToNext}>
                Next Handover
              </Button>
            </CardBody>
          </Card>
        );
      })()}

      {lockedOrderId && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-rose-950 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-rose-900">
                  423 OTP Locked — Maximum Failed Attempts Reached
                </h2>
                <p className="mt-1 text-sm text-rose-800">
                  OTP verification is locked for this order to prevent brute-force attempts. Verify
                  physical Campus ID for a manual override
                  {profile?.role === 'CANTEEN_ADMIN'
                    ? ' or reset OTP attempts below.'
                    : '.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {profile?.role === 'CANTEEN_ADMIN' && effectiveLockedOrderId && (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={resettingLock}
                  onClick={() => void handleResetOtpAttempts()}
                  icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Reset OTP Attempts
                </Button>
              )}
              {effectiveLockedOrderId && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setOverrideOpen(true)}
                  icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Manual Collection Override
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {otpError && !lockedOrderId && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">{otpError.message}</p>
              {typeof otpError.attemptsRemaining === 'number' && (
                <p className="mt-0.5 text-xs font-medium text-rose-700 tabular-nums">
                  Attempts remaining before lockout: {otpError.attemptsRemaining}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardBody className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">QR / Barcode Scan</h2>
              </div>
              {cameraActive ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void stopCameraScanner()}
                  icon={<CameraOff className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Stop Camera
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void startCameraScanner()}
                  icon={<Camera className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Start Webcam Scanner
                </Button>
              )}
            </div>

            {cameraError && <ErrorBanner title="Camera Error" message={cameraError} />}

            <div
              id="skiptray-qr-reader"
              className={`overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 ${cameraActive ? 'min-h-60' : 'hidden'
                }`}
            />

            {!cameraActive && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center">
                <QrCode className="h-9 w-9 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-slate-600">
                  Use a USB handheld scanner or click Start Webcam Scanner above.
                </p>
              </div>
            )}

            <form onSubmit={handleQrSubmit} className="space-y-2.5 border-t border-slate-100 pt-4">
              <label htmlFor="usb-qr-input" className="block text-xs font-medium text-slate-700">
                USB Scanner / Direct QR Token Input
              </label>
              <div className="flex gap-2">
                <input
                  id="usb-qr-input"
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Scan QR or paste pickup token..."
                  className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                />
                <Button type="submit" variant="primary" loading={submitting} disabled={!qrInput.trim()}>
                  Verify
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <Card className="lg:col-span-4">
          <CardBody className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">6-Digit OTP Entry</h2>
              </div>
              {selectedOrderPaymentSummary ? (
                <StatusPill
                  label={selectedOrderPaymentSummary.label}
                  tone={selectedOrderPaymentSummary.tone}
                />
              ) : (
                <span className="text-[11px] font-medium text-slate-500">OTP-Only Lookup</span>
              )}
            </div>

            <form onSubmit={handleOtpSubmit} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                aria-label="6-digit pickup OTP"
                disabled={submitting}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="• • • • • •"
                className="h-14 w-full rounded-xl border border-slate-300 bg-slate-50 text-center font-mono text-2xl font-bold tracking-[0.45em] text-slate-900 placeholder:tracking-normal placeholder:text-slate-300 focus:border-[var(--color-primary)] focus:bg-white focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none disabled:opacity-60"
              />

              <div className="grid grid-cols-3 gap-2">
                {KEYPAD_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleKeypadPress(key)}
                    className="flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-base font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50"
                  >
                    {key === 'Back' ? (
                      <Delete className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      key
                    )}
                  </button>
                ))}
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={submitting || otp.length !== 6}
                className="h-11 w-full text-sm font-semibold"
              >
                Verify Order OTP
              </Button>
            </form>
          </CardBody>
        </Card>

        <Card className="lg:col-span-3">
          <CardBody className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Ready at Counter</h2>
              <StatusPill label={`${readyOrders.length}`} tone="emerald" />
            </div>

            {queueLoading && orders.length === 0 ? (
              <SkeletonHandoverReadyList count={3} />
            ) : readyOrders.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No orders currently in READY state.
              </p>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {readyOrders.map((order) => {
                  const active = order.id === selectedOrderId;
                  const rowPaymentStatus = getEffectivePaymentStatus(order.id, order.payment_status);
                  const rowPaymentSummary = rowPaymentStatus
                    ? getPaymentVerificationSummary(rowPaymentStatus, order.payment_provider)
                    : null;
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => setSearchParams({ order_id: order.id })}
                      className={`w-full rounded-lg border p-2.5 text-left transition-colors ${active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-slate-900 tabular-nums">
                          #{order.order_number}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {rowPaymentSummary && (
                            <StatusPill
                              label={rowPaymentSummary.label}
                              tone={rowPaymentSummary.tone}
                            />
                          )}
                          <span className="text-[11px] font-medium text-slate-600">
                            {order.is_takeaway ? 'TAKEAWAY' : 'DINE-IN'}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-600">
                        {(order.items ?? []).map((i) => `${i.quantity}× ${i.item_name ?? i.name ?? 'Menu Item'}`).join(', ')}
                      </p>
                      {(order.estimated_prep_minutes != null || order.estimated_ready_at) && (
                        <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                          {[
                            formatEstimatedPrepMinutes(order.estimated_prep_minutes, true)
                              ? `Prep: ${formatEstimatedPrepMinutes(order.estimated_prep_minutes, true)}`
                              : null,
                            formatEstimatedReadyAt(order.estimated_ready_at)
                              ? `Ready: ${formatEstimatedReadyAt(order.estimated_ready_at)}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {effectiveLockedOrderId && (
        <ManualOverrideModal
          open={overrideOpen}
          orderId={effectiveLockedOrderId}
          orderNumber={selectedOrder?.order_number}
          onClose={() => setOverrideOpen(false)}
          onOverridden={(res) => {
            setVerifiedResult(res);
            setPendingConfirmation(null);
            setLockedOrderId(null);
            setOtpError(null);
            removeOrderFromQueue(res.order_id);
          }}
        />
      )}

      <Card aria-live="polite">
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">
                Order Preview &amp; PAID Verification
              </h2>
            </div>
            {pendingConfirmation && (
              <Button
                variant="secondary"
                size="sm"
                disabled={confirmingCollection}
                onClick={() => {
                  setPendingConfirmation(null);
                  setConfirmError(null);
                }}
              >
                Clear Preview
              </Button>
            )}
          </div>

          {submitting ? (
            <div className="space-y-2 py-2">
              <p className="text-xs font-medium text-slate-500">
                Verifying OTP and loading order preview...
              </p>
              <SkeletonRows rows={3} columns={3} />
            </div>
          ) : !pendingConfirmation ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center">
              <p className="text-sm font-medium text-slate-700">
                No order loaded for handover yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Enter a customer&apos;s 6-digit OTP or scan a QR pass above to preview items and
                verify PAID payment status before marking completed.
              </p>
            </div>
          ) : (() => {
            const { details } = pendingConfirmation;
            const matchedQueueOrder = orders.find((o) => o.id === details.order_id);
            const resolvedPrepMinutes =
              details.estimated_prep_minutes ?? matchedQueueOrder?.estimated_prep_minutes;
            const resolvedReadyAt =
              details.estimated_ready_at ?? matchedQueueOrder?.estimated_ready_at;
            const prepLabel = formatEstimatedPrepMinutes(resolvedPrepMinutes);
            const readyAtLabel = formatEstimatedReadyAt(resolvedReadyAt);
            const detailItems = details.items ?? [];
            const orderStatusLabel = normalizeStatusValue(details.status) || 'UNKNOWN';
            const effectivePaymentStatus = getEffectivePaymentStatus(
              details.order_id,
              details.payment_status,
            );
            const paymentSummary = getPaymentVerificationSummary(
              effectivePaymentStatus,
              details.payment_provider,
            );
            const eligibility = evaluateHandoverEligibility({
              status: details.status,
              payment_status: effectivePaymentStatus,
            });

            return (
              <div className="space-y-4">
                {confirmError && <ErrorBanner title="Handover Failed" message={confirmError} />}

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Order Reference
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                      Order #{details.order_number}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <StatusPill
                        label={details.is_takeaway ? 'TAKEAWAY' : 'DINE-IN'}
                        tone={details.is_takeaway ? 'amber' : 'slate'}
                      />
                      {(details.customer_name || details.pickup_time) && (
                        <span>
                          {[details.customer_name, details.pickup_time].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Preparation &amp; ETA
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {prepLabel ?? '—'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                      Ready at: <span className="font-medium text-slate-900">{readyAtLabel ?? '—'}</span>
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Order Status
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <StatusPill
                        label={orderStatusLabel}
                        tone={getOrderStatusTone(orderStatusLabel)}
                      />
                    </div>
                    {details.collected_at && (
                      <p className="mt-1 text-xs text-slate-500">
                        Completed:{' '}
                        {new Date(details.collected_at).toLocaleString([], {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Payment Verification
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {paymentSummary.isPaid && (
                        <BadgeCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      )}
                      <StatusPill label={paymentSummary.label} tone={paymentSummary.tone} />
                    </div>
                    {details.payment_intent_id && (
                      <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                        Ref: {details.payment_intent_id}
                      </p>
                    )}
                  </div>
                </div>

                {eligibility.canComplete ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                    <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <p>{eligibility.explanation}</p>
                  </div>
                ) : (
                  <div
                    role="alert"
                    className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                      eligibility.reason === 'already_completed'
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-950'
                        : 'border-rose-300 bg-rose-50 text-rose-950'
                    }`}
                  >
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        eligibility.reason === 'already_completed'
                          ? 'text-indigo-600'
                          : 'text-rose-600'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">
                        {eligibility.reason === 'unpaid'
                          ? 'Payment Verification Required — Completion Blocked'
                          : eligibility.reason === 'already_completed'
                            ? 'Order Already Completed'
                            : 'Order Not Eligible for Handover'}
                      </p>
                      <p className="mt-0.5">{eligibility.explanation}</p>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Items in Order ({detailItems.reduce((sum, item) => sum + item.quantity, 0)}{' '}
                    total)
                  </p>
                  {detailItems.length === 0 ? (
                    <p className="rounded-lg border border-slate-200 px-3 py-3 text-xs text-slate-500">
                      No line items were returned in the order preview.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                      {detailItems.map((item) => {
                        const isVeg = item.veg_non_veg
                          ? item.veg_non_veg.toUpperCase() === 'VEG'
                          : item.is_veg;
                        return (
                          <li
                            key={item.id}
                            className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm"
                          >
                            <div className="flex items-start gap-2.5">
                              {typeof isVeg === 'boolean' && (
                                <span
                                  title={isVeg ? 'Veg' : 'Non-Veg'}
                                  className={`mt-1 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs border ${
                                    isVeg ? 'border-emerald-600' : 'border-rose-600'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                                    }`}
                                  />
                                </span>
                              )}
                              <div>
                                <p className="font-medium text-slate-900">
                                  {item.item_name ?? item.name ?? 'Menu Item'}
                                </p>
                                {item.notes && (
                                  <p className="mt-0.5 text-xs text-amber-700">
                                    Note: {item.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                              ×{item.quantity}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {eligibility.canComplete && (
                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
                    <Button
                      variant="primary"
                      loading={confirmingCollection}
                      disabled={confirmingCollection}
                      onClick={() => void handleConfirmCollection()}
                      icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                    >
                      Mark as Completed
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}
        </CardBody>
      </Card>
    </div>
  );
}
