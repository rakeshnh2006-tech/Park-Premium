import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useParking } from '../../context/ParkingContext';
import {
  calculateEstimatedPrice,
  formatCurrency,
  toLocalDateInput,
  toLocalTimeInput,
  VEHICLE_TYPE_LABELS,
} from '../../lib/format';
import type { ParkingLocationWithStats, VehicleType } from '../../types/parking';
import { AvailabilityBadge } from '../ui/Badge';
import { useToast } from '../ui/ToastProvider';
import { DemoPaymentGateway, type DemoPaymentMethod } from './DemoPaymentGateway';

interface BookingModalProps {
  location: ParkingLocationWithStats | null;
  initialSlotId?: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  location,
  initialSlotId,
  onClose,
  onRequireAuth,
}) => {
  const { user, profile } = useAuth();
  const { createBooking, isDemoMode } = useParking();
  const { toast } = useToast();

  const defaultStart = useMemo(() => {
    const d = new Date(Date.now() + 15 * 60_000);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    return d;
  }, []);

  const defaultEnd = useMemo(() => new Date(defaultStart.getTime() + 2 * 3_600_000), [defaultStart]);

  const [date, setDate] = useState(toLocalDateInput(defaultStart));
  const [entryTime, setEntryTime] = useState(toLocalTimeInput(defaultStart));
  const [exitTime, setExitTime] = useState(toLocalTimeInput(defaultEnd));
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    profile?.default_vehicle_type ?? 'car'
  );
  const [vehiclePlate, setVehiclePlate] = useState(profile?.default_vehicle_plate ?? '');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<DemoPaymentMethod>('simulated_upi');
  const [step, setStep] = useState<'details' | 'payment' | 'confirmed'>('details');
  const [error, setError] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  useEffect(() => {
    if (!location) return;
    setError(null);
    setConfirmedRef(null);
    setStep('details');
    if (initialSlotId && location.slots.some((s) => s.id === initialSlotId)) {
      setSelectedSlotId(initialSlotId);
    } else {
      const firstOpen = location.slots.find((s) => s.status === 'available');
      setSelectedSlotId(firstOpen?.id ?? null);
    }
    if (profile?.default_vehicle_plate) {
      setVehiclePlate(profile.default_vehicle_plate);
    }
  }, [location, initialSlotId, profile]);

  const startIso = useMemo(() => {
    const d = new Date(`${date}T${entryTime}:00`);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }, [date, entryTime]);

  // Automatically treat exit <= entry as an overnight booking (+1 day)
  const { endIso, isOvernight } = useMemo(() => {
    const start = new Date(`${date}T${entryTime}:00`);
    const end = new Date(`${date}T${exitTime}:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return { endIso: '', isOvernight: false };
    }
    if (end.getTime() <= start.getTime()) {
      end.setDate(end.getDate() + 1);
      return { endIso: end.toISOString(), isOvernight: true };
    }
    return { endIso: end.toISOString(), isOvernight: false };
  }, [date, entryTime, exitTime]);

  const estimate = useMemo(
    () =>
      location
        ? calculateEstimatedPrice(location.hourly_rate, startIso, endIso)
        : { hours: 0, billableHours: 0, amount: 0, valid: false },
    [location, startIso, endIso]
  );

  const zones = useMemo(() => {
    if (!location) return [];
    const grouped = new Map<string, typeof location.slots>();
    location.slots.forEach((slot) => {
      const list = grouped.get(slot.zone) ?? [];
      list.push(slot);
      grouped.set(slot.zone, list);
    });
    return Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [location]);

  const selectedSlot = location?.slots.find((s) => s.id === selectedSlotId) ?? null;

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!selectedSlotId) {
      setError('Please select an available parking bay.');
      return;
    }
    if (!estimate.valid) {
      setError('Please select a valid entry and exit time.');
      return;
    }
    setError(null);
    setStep('payment');
  };

  const handleApproveDemoPayment = async (
    chosenMethod: DemoPaymentMethod
  ): Promise<{ error: string | null }> => {
    if (!location || !selectedSlotId) {
      return { error: 'Missing location or parking bay selection.' };
    }
    setPaymentMethod(chosenMethod);
    const res = await createBooking({
      locationId: location.id,
      slotId: selectedSlotId,
      startTime: startIso,
      endTime: endIso,
      vehicleType,
      vehiclePlate: vehiclePlate.trim() || undefined,
      paymentMethod: chosenMethod,
    });

    if (res.error) {
      return { error: res.error };
    }

    setConfirmedRef(res.data?.id ?? 'CONFIRMED');
    setStep('confirmed');
    toast('Payment succeeded & bay reserved (Demo)', {
      description: `${location.name} · Bay ${selectedSlot?.slot_number ?? ''}`,
      type: 'success',
    });
    return { error: null };
  };

  return (
    <AnimatePresence>
      {location && (
        <div
          className="fixed inset-0 z-[1400] flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Book parking at ${location.name}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-neutral-200 bg-white shadow-2xl sm:rounded-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between border-b border-neutral-200 px-5 py-4">
              <div className="min-w-0 pr-4">
                <div className="flex items-center gap-2">
                  <AvailabilityBadge level={location.availability_level} compact />
                  <span className="text-xs font-medium text-[#737373]">
                    {formatCurrency(location.hourly_rate)}/hr · {location.operating_hours}
                  </span>
                </div>
                <h2 className="mt-1 truncate text-lg font-bold tracking-[-0.02em] text-[#171717]">
                  {location.name}
                </h2>
                <p className="truncate text-xs text-[#737373]">{location.address}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-[#171717]"
                aria-label="Close booking dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {step === 'confirmed' && confirmedRef ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-[#16A34A]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-xl font-bold tracking-[-0.02em] text-[#171717]">
                  Payment & reservation confirmed
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-[#737373]">
                  Bay <strong className="text-[#171717]">{selectedSlot?.slot_number}</strong> at{' '}
                  <strong className="text-[#171717]">{location.name}</strong> is locked for your
                  window.
                </p>

                <div className="mt-5 w-full max-w-sm rounded-xl border border-neutral-200 bg-[#F7F7F8] p-4 text-left text-xs">
                  <div className="flex justify-between py-1">
                    <span className="text-[#737373]">Booking ID</span>
                    <span className="font-mono font-semibold text-[#171717]">
                      {confirmedRef.slice(0, 12)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#737373]">Window</span>
                    <span className="font-medium text-[#171717]">
                      {date} · {entryTime}–{exitTime}
                      {isOvernight ? ' (+1 day)' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#737373]">Method</span>
                    <span className="font-medium capitalize text-[#171717]">
                      {paymentMethod.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#737373]">Amount (demo paid)</span>
                    <span className="font-bold text-[#16A34A]">
                      {formatCurrency(estimate.amount, true)}
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex w-full max-w-sm gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#171717] text-sm font-semibold text-white hover:bg-neutral-800"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : step === 'payment' ? (
              <DemoPaymentGateway
                locationName={location.name}
                slotNumber={selectedSlot?.slot_number ?? '—'}
                dateLabel={date}
                windowLabel={`${entryTime} – ${exitTime}${isOvernight ? ' (+1 day)' : ''}`}
                billableHours={estimate.billableHours}
                amount={estimate.amount}
                initialMethod={paymentMethod}
                onBack={() => setStep('details')}
                onApprovePayment={handleApproveDemoPayment}
              />
            ) : (
              <form onSubmit={handleProceedToPayment} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                  {/* Date & Time */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#171717]">
                        <Calendar className="h-3.5 w-3.5 text-[#737373]" />
                        Booking date
                      </label>
                      <input
                        type="date"
                        required
                        min={toLocalDateInput(new Date())}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="h-9.5 w-full rounded-lg border border-neutral-200 px-3 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#171717]">
                        <Clock className="h-3.5 w-3.5 text-[#737373]" />
                        Entry time
                      </label>
                      <input
                        type="time"
                        required
                        value={entryTime}
                        onChange={(e) => setEntryTime(e.target.value)}
                        className="h-9.5 w-full rounded-lg border border-neutral-200 px-3 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#171717]">
                        <Clock className="h-3.5 w-3.5 text-[#737373]" />
                        Exit time
                        {isOvernight && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            +1 day
                          </span>
                        )}
                      </label>
                      <input
                        type="time"
                        required
                        value={exitTime}
                        onChange={(e) => setExitTime(e.target.value)}
                        className="h-9.5 w-full rounded-lg border border-neutral-200 px-3 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Vehicle details */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#171717]">
                        <Car className="h-3.5 w-3.5 text-[#737373]" />
                        Vehicle type
                      </label>
                      <select
                        value={vehicleType}
                        onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                        className="h-9.5 w-full rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-[#171717] focus:border-[#171717] focus:outline-none"
                      >
                        {location.vehicle_types.map((vt) => (
                          <option key={vt} value={vt}>
                            {VEHICLE_TYPE_LABELS[vt] ?? vt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#171717]">
                        License plate (optional)
                      </label>
                      <input
                        type="text"
                        value={vehiclePlate}
                        onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                        placeholder="KA01MJ4820"
                        maxLength={14}
                        className="h-9.5 w-full rounded-lg border border-neutral-200 px-3 font-mono text-xs uppercase text-[#171717] placeholder:text-neutral-400 focus:border-[#171717] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bay Selection */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#171717]">
                        Select a parking bay
                      </span>
                      <div className="flex items-center gap-3 text-[11px] text-[#737373]">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-xs border border-[#16A34A] bg-green-50" />
                          Open
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-xs bg-red-100" />
                          Occupied
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-xs bg-amber-100" />
                          Reserved
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 rounded-xl border border-neutral-200 bg-[#F7F7F8] p-3">
                      {zones.map(([zone, zoneSlots]) => (
                        <div key={zone}>
                          <p className="mb-1.5 text-[10.5px] font-semibold tracking-wider text-[#737373] uppercase">
                            Zone {zone} · Level {zoneSlots[0]?.floor ?? 1}
                          </p>
                          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                            {zoneSlots.map((slot) => {
                              const isSelected = slot.id === selectedSlotId;
                              const isOpen = slot.status === 'available';
                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  disabled={!isOpen}
                                  onClick={() => setSelectedSlotId(slot.id)}
                                  className={`relative flex h-10 flex-col items-center justify-center rounded-lg border text-[11px] font-semibold transition-all ${
                                    isSelected
                                      ? 'border-[#171717] bg-[#171717] text-white ring-2 ring-[#FF7900]/45'
                                      : isOpen
                                      ? 'border-green-200 bg-white text-[#171717] hover:border-[#16A34A] hover:bg-green-50'
                                      : slot.status === 'reserved'
                                      ? 'cursor-not-allowed border-amber-200 bg-amber-50 text-amber-700/80'
                                      : slot.status === 'occupied'
                                      ? 'cursor-not-allowed border-red-200 bg-red-50/70 text-red-400 line-through'
                                      : 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400'
                                  }`}
                                  title={`${slot.slot_number} (${slot.vehicle_type}) — ${slot.status}`}
                                >
                                  <span>{slot.slot_number}</span>
                                  {slot.vehicle_type === 'ev' && (
                                    <Zap
                                      className={`absolute top-1 right-1 h-2.5 w-2.5 ${
                                        isSelected ? 'text-[#FF7900]' : 'text-[#16A34A]'
                                      }`}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Simulated payment method */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="h-4 w-4 text-[#737373]" />
                      <div>
                        <p className="text-xs font-semibold text-[#171717]">
                          Payment method (simulated)
                        </p>
                        <p className="text-[11px] text-[#737373]">
                          No real charge is processed in this software-only build.
                        </p>
                      </div>
                    </div>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as DemoPaymentMethod)}
                      className="h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#171717]"
                    >
                      <option value="simulated_upi">UPI (Demo)</option>
                      <option value="simulated_card">Card (Demo)</option>
                      <option value="simulated_wallet">ParkSmart Wallet</option>
                    </select>
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-[11px] text-[#737373]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                    <span>
                      {isDemoMode
                        ? 'Overlap protection active (mirrored in Demo Mode; backed by PostgreSQL GiST constraint in Supabase).'
                        : 'Protected by server-side pricing and PostgreSQL exclusion constraint against double-booking.'}
                    </span>
                  </div>
                </div>

                {/* Sticky footer summary */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-neutral-200 bg-[#F7F7F8] px-5 py-4">
                  <div>
                    <p className="text-[11px] font-medium text-[#737373]">
                      Estimated total{' '}
                      {estimate.valid ? `(${estimate.billableHours} hr billable)` : ''}
                    </p>
                    <p className="text-xl font-bold tracking-[-0.02em] text-[#171717]">
                      {estimate.valid ? formatCurrency(estimate.amount, true) : '—'}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={!estimate.valid || !selectedSlotId}
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-[#FF7900] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#e56c00] disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
                  >
                    {!user ? 'Sign in to pay' : 'Proceed to Demo Pay'}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
