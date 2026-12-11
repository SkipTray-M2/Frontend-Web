import { Plus, RefreshCw, RotateCcw, Save, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  getCanteenSchedule,
  getCanteenTaxConfig,
  patchCanteenSchedule,
  updateCanteenSchedule,
  updateCanteenTaxConfig,
} from '../../../api/canteenAdminApi';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  ErrorBanner,
  SkeletonRows,
  useToast,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { validateMaxItemsPerOrder } from '../../../core/utils/cartLimits';
import { isValidGstin } from '../../../core/utils/validators';
import type { CanteenScheduleDto, CanteenTaxConfigDto, SlotMode } from '../../../types/canteenAdmin';
import { MissingCanteenNotice } from '../components/MissingCanteenNotice';

const GST_SLABS = [0, 5, 12, 18, 28];

function toHhMm(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  const match = /^(\d{2}:\d{2})/.exec(trimmed);
  return match?.[1] ?? fallback;
}

export function SettingsPage() {
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const canteenId = profile?.canteen_id ?? null;

  const [scheduleInitial, setScheduleInitial] = useState<CanteenScheduleDto | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleLoadError, setScheduleLoadError] = useState<string | null>(null);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleSaveError, setScheduleSaveError] = useState<string | null>(null);

  const [isLunchEnabled, setIsLunchEnabled] = useState(true);
  const [isSundayClosed, setIsSundayClosed] = useState(true);
  const [slotMode, setSlotMode] = useState<SlotMode>('FIXED');
  const [serviceStartTime, setServiceStartTime] = useState('11:00');
  const [serviceEndTime, setServiceEndTime] = useState('15:00');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState('30');
  const [customSlots, setCustomSlots] = useState<string[]>([]);
  const [newCustomSlot, setNewCustomSlot] = useState('12:00');
  const [disabledSlots, setDisabledSlots] = useState<string[]>([]);
  const [newDisabledSlot, setNewDisabledSlot] = useState('13:30');
  const [defaultSlotCapacity, setDefaultSlotCapacity] = useState('50');
  const [maxConcurrentOrders, setMaxConcurrentOrders] = useState('40');
  const [minNoticeMinutes, setMinNoticeMinutes] = useState('15');
  const [orderCutoffMinutes, setOrderCutoffMinutes] = useState('5');
  const [kitchenParallelism, setKitchenParallelism] = useState('4');
  const [maxItemsPerOrder, setMaxItemsPerOrder] = useState('');
  const [maxItemsFieldError, setMaxItemsFieldError] = useState<string | null>(null);

  const [taxInitial, setTaxInitial] = useState<CanteenTaxConfigDto | null>(null);
  const [taxLoading, setTaxLoading] = useState(true);
  const [taxLoadError, setTaxLoadError] = useState<string | null>(null);
  const [taxSaving, setTaxSaving] = useState(false);
  const [taxSaveError, setTaxSaveError] = useState<string | null>(null);

  const [gstRatePercent, setGstRatePercent] = useState('5');
  const [isTaxInclusive, setIsTaxInclusive] = useState(true);
  const [gstin, setGstin] = useState('');

  const hydrateScheduleForm = useCallback((cfg: CanteenScheduleDto) => {
    setIsLunchEnabled(cfg.is_lunch_enabled);
    setIsSundayClosed(cfg.is_sunday_closed);
    setSlotMode(cfg.slot_mode);
    setServiceStartTime(toHhMm(cfg.service_start_time, '11:00'));
    setServiceEndTime(toHhMm(cfg.service_end_time, '15:00'));
    setSlotDurationMinutes(String(cfg.slot_duration_minutes));
    setCustomSlots(cfg.custom_slots ?? []);
    setDisabledSlots(cfg.disabled_slots ?? []);
    setDefaultSlotCapacity(String(cfg.default_slot_capacity));
    setMaxConcurrentOrders(String(cfg.max_concurrent_orders));
    setMinNoticeMinutes(String(cfg.min_notice_minutes));
    setOrderCutoffMinutes(String(cfg.order_cutoff_minutes));
    setKitchenParallelism(String(cfg.kitchen_parallelism));
    setMaxItemsPerOrder(
      cfg.max_items_per_order !== null && cfg.max_items_per_order !== undefined
        ? String(cfg.max_items_per_order)
        : '',
    );
    setMaxItemsFieldError(null);
    setScheduleSaveError(null);
  }, []);

  const hydrateTaxForm = useCallback((cfg: CanteenTaxConfigDto) => {
    setGstRatePercent(String(Number(cfg.gst_rate_percent ?? 0)));
    setIsTaxInclusive(Boolean(cfg.is_tax_inclusive));
    setGstin(cfg.gstin ?? '');
    setTaxSaveError(null);
  }, []);

  const loadSettings = useCallback(
    async (signal?: AbortSignal) => {
      if (!canteenId) {
        setScheduleLoading(false);
        setTaxLoading(false);
        return;
      }

      setScheduleLoading(true);
      setTaxLoading(true);
      setScheduleLoadError(null);
      setTaxLoadError(null);

      const [schedRes, taxRes] = await Promise.allSettled([
        getCanteenSchedule(canteenId, signal),
        getCanteenTaxConfig(canteenId, signal),
      ]);

      const aborted = [schedRes, taxRes].some(
        (res) =>
          res.status === 'rejected' &&
          res.reason instanceof DOMException &&
          res.reason.name === 'AbortError',
      );
      if (aborted) return;

      if (schedRes.status === 'fulfilled') {
        setScheduleInitial(schedRes.value);
        hydrateScheduleForm(schedRes.value);
      } else {
        setScheduleLoadError(getErrorMessage(schedRes.reason, 'Failed to load canteen schedule.'));
      }
      setScheduleLoading(false);

      if (taxRes.status === 'fulfilled') {
        setTaxInitial(taxRes.value);
        hydrateTaxForm(taxRes.value);
      } else {
        setTaxLoadError(getErrorMessage(taxRes.reason, 'Failed to load GST configuration.'));
      }
      setTaxLoading(false);
    },
    [canteenId, hydrateScheduleForm, hydrateTaxForm],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadSettings(controller.signal);
    return () => controller.abort();
  }, [loadSettings]);

  if (!canteenId) {
    return <MissingCanteenNotice />;
  }

  const handleAddCustomSlot = () => {
    const clean = toHhMm(newCustomSlot, '');
    if (!clean) return;
    setCustomSlots((prev) => Array.from(new Set([...prev, clean])).sort());
  };

  const handleAddDisabledSlot = () => {
    const clean = toHhMm(newDisabledSlot, '');
    if (!clean) return;
    setDisabledSlots((prev) => Array.from(new Set([...prev, clean])).sort());
  };

  const handleSaveSchedule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setScheduleSaveError(null);
    setMaxItemsFieldError(null);

    if (!serviceStartTime || !serviceEndTime || serviceStartTime >= serviceEndTime) {
      setScheduleSaveError('Service start time must be earlier than end time.');
      return;
    }

    const duration = Number(slotDurationMinutes);
    const capacity = Number(defaultSlotCapacity);
    const maxConcurrent = Number(maxConcurrentOrders);
    const minNotice = Number(minNoticeMinutes);
    const cutoff = Number(orderCutoffMinutes);
    const parallelism = Number(kitchenParallelism);
    const maxItemsCheck = validateMaxItemsPerOrder(maxItemsPerOrder);

    if (!Number.isInteger(duration) || duration < 5 || duration > 180) {
      setScheduleSaveError('Slot duration must be a whole number between 5 and 180 minutes.');
      return;
    }
    if (slotMode === 'CUSTOM' && customSlots.length === 0) {
      setScheduleSaveError('Add at least one pickup slot time when using CUSTOM mode.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setScheduleSaveError('Default slot capacity must be at least 1 order.');
      return;
    }
    if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1) {
      setScheduleSaveError('Max concurrent orders must be at least 1.');
      return;
    }
    if (!Number.isInteger(minNotice) || minNotice < 0) {
      setScheduleSaveError('Minimum notice minutes must be zero or positive.');
      return;
    }
    if (!Number.isInteger(cutoff) || cutoff < 0) {
      setScheduleSaveError('Order cutoff minutes must be zero or positive.');
      return;
    }
    if (!Number.isInteger(parallelism) || parallelism < 1) {
      setScheduleSaveError('Kitchen parallelism must be at least 1.');
      return;
    }
    if (!maxItemsCheck.valid) {
      setMaxItemsFieldError(maxItemsCheck.error);
      setScheduleSaveError(maxItemsCheck.error);
      return;
    }

    const fullPayload = {
      is_lunch_enabled: isLunchEnabled,
      is_sunday_closed: isSundayClosed,
      slot_mode: slotMode,
      service_start_time: serviceStartTime,
      service_end_time: serviceEndTime,
      slot_duration_minutes: duration,
      custom_slots: customSlots,
      disabled_slots: disabledSlots,
      slot_capacities: scheduleInitial?.slot_capacities ?? {},
      default_slot_capacity: capacity,
      max_concurrent_orders: maxConcurrent,
      min_notice_minutes: minNotice,
      order_cutoff_minutes: cutoff,
      kitchen_parallelism: parallelism,
      max_items_per_order: maxItemsCheck.value,
    };

    const onlyMaxItemsChanged =
      scheduleInitial !== null &&
      scheduleInitial.is_lunch_enabled === isLunchEnabled &&
      scheduleInitial.is_sunday_closed === isSundayClosed &&
      scheduleInitial.slot_mode === slotMode &&
      toHhMm(scheduleInitial.service_start_time, '11:00') === serviceStartTime &&
      toHhMm(scheduleInitial.service_end_time, '15:00') === serviceEndTime &&
      scheduleInitial.slot_duration_minutes === duration &&
      JSON.stringify(scheduleInitial.custom_slots ?? []) === JSON.stringify(customSlots) &&
      JSON.stringify(scheduleInitial.disabled_slots ?? []) === JSON.stringify(disabledSlots) &&
      scheduleInitial.default_slot_capacity === capacity &&
      scheduleInitial.max_concurrent_orders === maxConcurrent &&
      scheduleInitial.min_notice_minutes === minNotice &&
      scheduleInitial.order_cutoff_minutes === cutoff &&
      scheduleInitial.kitchen_parallelism === parallelism &&
      scheduleInitial.max_items_per_order !== maxItemsCheck.value;

    setScheduleSaving(true);
    try {
      let updated;
      if (onlyMaxItemsChanged) {
        try {
          updated = await patchCanteenSchedule(canteenId, {
            max_items_per_order: maxItemsCheck.value,
          });
        } catch (patchErr) {
          if (patchErr instanceof AppApiError && patchErr.status === 405) {
            updated = await updateCanteenSchedule(canteenId, fullPayload);
          } else {
            throw patchErr;
          }
        }
      } else {
        updated = await updateCanteenSchedule(canteenId, fullPayload);
      }
      setScheduleInitial(updated);
      hydrateScheduleForm(updated);
      pushToast('Operating schedule updated.', 'success');
    } catch (err) {
      setScheduleSaveError(getErrorMessage(err, 'Failed to update schedule settings.'));
    } finally {
      setScheduleSaving(false);
    }
  };

  const trimmedGstin = gstin.trim().toUpperCase();
  const gstinValid = !trimmedGstin || isValidGstin(trimmedGstin);

  const handleSaveTax = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTaxSaveError(null);

    const parsedGst = Number(gstRatePercent);
    if (!Number.isFinite(parsedGst) || parsedGst < 0 || parsedGst > 28) {
      setTaxSaveError('GST slab must be between 0% and 28%.');
      return;
    }
    if (!gstinValid) {
      setTaxSaveError('GSTIN must be a valid 15-character uppercase alphanumeric tax ID.');
      return;
    }

    setTaxSaving(true);
    try {
      const updated = await updateCanteenTaxConfig(canteenId, {
        gst_rate_percent: Math.round(parsedGst * 100) / 100,
        is_tax_inclusive: isTaxInclusive,
        gstin: trimmedGstin || null,
      });
      setTaxInitial(updated);
      hydrateTaxForm(updated);
      pushToast('GST and tax configuration saved.', 'success');
    } catch (err) {
      setTaxSaveError(getErrorMessage(err, 'Failed to save GST settings.'));
    } finally {
      setTaxSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Schedule &amp; GST Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure service hours, fixed or custom lunch pickup windows, capacity limits, and GST
            compliance.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadSettings()}
          loading={scheduleLoading || taxLoading}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Reload Settings
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <form onSubmit={handleSaveSchedule}>
            <CardHeader>
              <h2 className="text-base font-semibold text-slate-900">
                Operating Hours &amp; Lunch Slot Mode
              </h2>
              <p className="text-xs text-slate-500">
                Controls fixed interval generation vs explicit custom pickup slots.
              </p>
            </CardHeader>

            <CardBody className="space-y-5">
              {scheduleLoadError && (
                <ErrorBanner
                  title="Unable to Load Schedule"
                  message={scheduleLoadError}
                  onRetry={() => void loadSettings()}
                />
              )}
              {scheduleSaveError && (
                <ErrorBanner title="Invalid Schedule Configuration" message={scheduleSaveError} />
              )}

              {scheduleLoading && !scheduleInitial ? (
                <SkeletonRows rows={4} columns={2} />
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        checked={isLunchEnabled}
                        onChange={(e) => setIsLunchEnabled(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Enable advance lunch slots</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        checked={isSundayClosed}
                        onChange={(e) => setIsSundayClosed(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Closed on Sundays</span>
                    </label>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-700">Slot Generation Mode</p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSlotMode('FIXED')}
                        className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                          slotMode === 'FIXED'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <p className="font-semibold">FIXED Intervals</p>
                        <p className="text-xs opacity-80">Even slots from start to end</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlotMode('CUSTOM')}
                        className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                          slotMode === 'CUSTOM'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <p className="font-semibold">CUSTOM Windows</p>
                        <p className="text-xs opacity-80">Explicit pickup timestamps</p>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="sched-start" className="block text-xs font-medium text-slate-700">
                        Service Start Time
                      </label>
                      <input
                        id="sched-start"
                        type="time"
                        required
                        value={serviceStartTime}
                        onChange={(e) => setServiceStartTime(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-end" className="block text-xs font-medium text-slate-700">
                        Service End Time
                      </label>
                      <input
                        id="sched-end"
                        type="time"
                        required
                        value={serviceEndTime}
                        onChange={(e) => setServiceEndTime(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-duration" className="block text-xs font-medium text-slate-700">
                        Slot Duration (min)
                      </label>
                      <input
                        id="sched-duration"
                        type="number"
                        min={5}
                        max={180}
                        step={5}
                        value={slotDurationMinutes}
                        onChange={(e) => setSlotDurationMinutes(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>
                  </div>

                  {slotMode === 'CUSTOM' && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-medium text-slate-700">Custom Pickup Slots (24h)</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="time"
                          value={newCustomSlot}
                          onChange={(e) => setNewCustomSlot(e.target.value)}
                          aria-label="New custom slot time"
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={handleAddCustomSlot}
                          icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Add Slot
                        </Button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {customSlots.length === 0 ? (
                          <span className="text-xs text-slate-500">No custom slots added yet.</span>
                        ) : (
                          customSlots.map((slot) => (
                            <span
                              key={slot}
                              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-2.5 py-1 font-mono text-xs font-medium text-slate-800"
                            >
                              {slot}
                              <button
                                type="button"
                                aria-label={`Remove slot ${slot}`}
                                onClick={() =>
                                  setCustomSlots((prev) => prev.filter((item) => item !== slot))
                                }
                                className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  <div className="rounded-lg border border-slate-200 p-3.5">
                    <p className="text-xs font-medium text-slate-700">
                      Disabled Blackout Slots <span className="font-normal text-slate-400">(optional)</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        value={newDisabledSlot}
                        onChange={(e) => setNewDisabledSlot(e.target.value)}
                        aria-label="Disabled slot time"
                        className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleAddDisabledSlot}
                        icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Disable Slot
                      </Button>
                    </div>
                    {disabledSlots.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {disabledSlots.map((slot) => (
                          <span
                            key={slot}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-xs font-medium text-rose-800"
                          >
                            {slot}
                            <button
                              type="button"
                              aria-label={`Re-enable slot ${slot}`}
                              onClick={() =>
                                setDisabledSlots((prev) => prev.filter((item) => item !== slot))
                              }
                              className="rounded-full p-0.5 text-rose-500 hover:bg-rose-100"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="sched-capacity" className="block text-xs font-medium text-slate-700">
                        Default Slot Capacity
                      </label>
                      <input
                        id="sched-capacity"
                        type="number"
                        min={1}
                        step={1}
                        value={defaultSlotCapacity}
                        onChange={(e) => setDefaultSlotCapacity(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-concurrent" className="block text-xs font-medium text-slate-700">
                        Max Concurrent Orders
                      </label>
                      <input
                        id="sched-concurrent"
                        type="number"
                        min={1}
                        step={1}
                        value={maxConcurrentOrders}
                        onChange={(e) => setMaxConcurrentOrders(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-parallelism" className="block text-xs font-medium text-slate-700">
                        Kitchen Parallelism
                      </label>
                      <input
                        id="sched-parallelism"
                        type="number"
                        min={1}
                        step={1}
                        value={kitchenParallelism}
                        onChange={(e) => setKitchenParallelism(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-notice" className="block text-xs font-medium text-slate-700">
                        Min Notice (minutes)
                      </label>
                      <input
                        id="sched-notice"
                        type="number"
                        min={0}
                        step={1}
                        value={minNoticeMinutes}
                        onChange={(e) => setMinNoticeMinutes(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="sched-cutoff" className="block text-xs font-medium text-slate-700">
                        Order Cutoff (minutes)
                      </label>
                      <input
                        id="sched-cutoff"
                        type="number"
                        min={0}
                        step={1}
                        value={orderCutoffMinutes}
                        onChange={(e) => setOrderCutoffMinutes(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-start">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="sched-max-items"
                          className="block text-sm font-medium text-slate-900"
                        >
                          Maximum Items Per Order
                        </label>
                        <p className="mt-1 text-xs text-slate-500">
                          Set the maximum total number of individual items a customer can place in
                          one order.
                        </p>
                      </div>
                      <div>
                        <input
                          id="sched-max-items"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          placeholder="e.g. 5"
                          value={maxItemsPerOrder}
                          aria-invalid={Boolean(maxItemsFieldError)}
                          aria-describedby="sched-max-items-error"
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setMaxItemsPerOrder(nextVal);
                            const check = validateMaxItemsPerOrder(nextVal);
                            setMaxItemsFieldError(check.valid ? null : check.error);
                          }}
                          className={`h-9 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 tabular-nums focus:ring-2 focus:outline-none ${
                            maxItemsFieldError
                              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                              : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                          }`}
                        />
                        {maxItemsFieldError && (
                          <p id="sched-max-items-error" className="mt-1.5 text-xs text-rose-600">
                            {maxItemsFieldError}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardBody>

            <CardFooter className="flex flex-wrap items-center justify-end gap-2.5">
              {scheduleInitial && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={scheduleSaving}
                  onClick={() => hydrateScheduleForm(scheduleInitial)}
                  icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Reset
                </Button>
              )}
              <Button
                type="submit"
                loading={scheduleSaving}
                disabled={scheduleLoading && !scheduleInitial}
                icon={<Save className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Save Schedule
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card className="xl:col-span-5">
          <form onSubmit={handleSaveTax}>
            <CardHeader>
              <h2 className="text-base font-semibold text-slate-900">GST &amp; Tax Configuration</h2>
              <p className="text-xs text-slate-500">
                Set canteen default GST slab (0–28%), tax pricing mode, and optional 15-digit GSTIN.
              </p>
            </CardHeader>

            <CardBody className="space-y-5">
              {taxLoadError && (
                <ErrorBanner
                  title="Unable to Load Tax Config"
                  message={taxLoadError}
                  onRetry={() => void loadSettings()}
                />
              )}
              {taxSaveError && (
                <ErrorBanner title="Invalid GST Settings" message={taxSaveError} />
              )}

              {taxLoading && !taxInitial ? (
                <SkeletonRows rows={3} columns={1} />
              ) : (
                <>
                  <div>
                    <label htmlFor="gst-rate" className="block text-xs font-medium text-slate-700">
                      Default GST Slab (%)
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {GST_SLABS.map((slab) => (
                        <button
                          key={slab}
                          type="button"
                          onClick={() => setGstRatePercent(String(slab))}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                            Number(gstRatePercent) === slab
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {slab}%
                        </button>
                      ))}
                    </div>
                    <input
                      id="gst-rate"
                      type="number"
                      required
                      min={0}
                      max={28}
                      step="0.01"
                      value={gstRatePercent}
                      onChange={(e) => setGstRatePercent(e.target.value)}
                      className="mt-2.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={isTaxInclusive}
                      onChange={(e) => setIsTaxInclusive(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Menu prices are GST-inclusive</span>
                  </label>

                  <div>
                    <label htmlFor="gstin-input" className="block text-xs font-medium text-slate-700">
                      GSTIN <span className="font-normal text-slate-400">(optional, 15 characters)</span>
                    </label>
                    <input
                      id="gstin-input"
                      type="text"
                      maxLength={15}
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="29ABCDE1234F1Z5"
                      className={`mt-1.5 h-9 w-full rounded-lg border px-3 font-mono text-sm uppercase text-slate-900 focus:ring-2 focus:outline-none ${
                        gstinValid
                          ? 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                          : 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                      }`}
                    />
                    <p
                      className={`mt-1 text-xs ${
                        gstinValid ? 'text-slate-500' : 'text-rose-600'
                      }`}
                    >
                      {gstinValid
                        ? 'Must be 15 uppercase alphanumeric characters (e.g. 29ABCDE1234F1Z5).'
                        : 'Invalid GSTIN format. Enter exactly 15 letters and digits or leave blank.'}
                    </p>
                  </div>
                </>
              )}
            </CardBody>

            <CardFooter className="flex flex-wrap items-center justify-end gap-2.5">
              {taxInitial && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={taxSaving}
                  onClick={() => hydrateTaxForm(taxInitial)}
                  icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Reset
                </Button>
              )}
              <Button
                type="submit"
                loading={taxSaving}
                disabled={!gstinValid || (taxLoading && !taxInitial)}
                icon={<Save className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Save GST Config
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
