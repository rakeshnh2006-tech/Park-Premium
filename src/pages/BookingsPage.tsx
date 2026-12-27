import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Car, Clock, MapPin, XCircle } from 'lucide-react';
import { StatusPill } from '../components/ui/Badge';
import { useToast } from '../components/ui/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { useParking } from '../context/ParkingContext';
import { formatCurrency, formatDateTime, VEHICLE_TYPE_LABELS } from '../lib/format';

interface BookingsPageProps {
  onOpenAuth: () => void;
}

export const BookingsPage: React.FC<BookingsPageProps> = ({ onOpenAuth }) => {
  const { user } = useAuth();
  const { bookings, cancelBooking, isDemoMode } = useParking();
  const { toast } = useToast();
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const myBookings = useMemo(() => {
    if (!user) return [];
    return bookings
      .filter((b) => (isDemoMode ? b.user_id === user.id || b.user_id === 'demo-driver' : b.user_id === user.id))
      .filter((b) => {
        if (filter === 'all') return true;
        if (filter === 'active') return ['pending', 'confirmed', 'active'].includes(b.booking_status);
        return b.booking_status === filter;
      });
  }, [bookings, user, filter, isDemoMode]);

  const handleCancel = async (id: string) => {
    setBusyId(id);
    const res = await cancelBooking(id);
    setBusyId(null);
    if (res.error) {
      toast('Could not cancel booking', { description: res.error, type: 'error' });
    } else {
      toast('Booking cancelled & bay released', { type: 'success' });
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-[#171717]">
          <CalendarCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[#171717]">Sign in to view your bookings</h1>
        <p className="mt-1.5 text-sm text-[#737373]">
          Active reservations, digital receipts, and cancellation controls live here.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-[#171717] px-6 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          Sign in
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 lg:px-6 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-[#737373]">
            Manage active passes and review past parking reservations.
            {isDemoMode && ' (Demonstration records)'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white p-1">
          {(['all', 'active', 'completed', 'cancelled'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === tab
                  ? 'bg-[#171717] text-white'
                  : 'text-[#737373] hover:text-[#171717]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {myBookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
            <CalendarCheck className="h-8 w-8 text-neutral-300" />
            <h2 className="mt-3 text-sm font-semibold text-[#171717]">No bookings here yet</h2>
            <p className="mt-1 text-xs text-[#737373]">
              Explore live availability on the map to reserve your first bay.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-[#FF7900] px-4 text-xs font-semibold text-white hover:bg-[#e56c00]"
            >
              Find parking
            </Link>
          </div>
        ) : (
          myBookings.map((bk) => {
            const canCancel = ['pending', 'confirmed', 'active'].includes(bk.booking_status);
            return (
              <div
                key={bk.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={bk.booking_status} />
                    <span className="font-mono text-[11px] text-[#737373]">
                      #{bk.id.slice(0, 10)}
                    </span>
                    <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-[#171717]">
                      Bay {bk.parking_slots?.slot_number ?? '—'}
                    </span>
                  </div>
                  <h3 className="truncate text-base font-bold text-[#171717]">
                    {bk.parking_locations?.name ?? 'Parking Location'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#737373]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {bk.parking_locations?.address ?? '—'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDateTime(bk.start_time)} → {formatDateTime(bk.end_time)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Car className="h-3.5 w-3.5" />
                      {VEHICLE_TYPE_LABELS[bk.vehicle_type] ?? bk.vehicle_type}
                      {bk.vehicle_plate ? ` · ${bk.vehicle_plate}` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 border-t border-neutral-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <p className="text-[11px] text-[#737373]">Total paid</p>
                    <p className="text-lg font-bold text-[#171717]">
                      {formatCurrency(bk.total_amount, true)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={busyId === bk.id}
                      onClick={() => void handleCancel(bk.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {busyId === bk.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
