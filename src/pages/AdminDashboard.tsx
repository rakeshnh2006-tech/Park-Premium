import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Database,
  Grid3X3,
  IndianRupee,
  LayoutDashboard,
  MapPin,
  ParkingSquare,
  Pencil,
  Plus,
  Radio,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AvailabilityBadge, StatusPill } from '../components/ui/Badge';
import { ParkSmartLogo } from '../components/ui/ParkSmartLogo';
import { useToast } from '../components/ui/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { type LocationUpsertInput, useParking } from '../context/ParkingContext';
import { DEMO_OCCUPANCY_TREND, DEMO_REVENUE_TREND } from '../data/demoData';
import { formatCurrency, formatDateTime, formatTimeAgo } from '../lib/format';
import { isSupabaseConfigured } from '../lib/supabase';
import type { ParkingLocationWithStats, SlotStatus, VehicleType } from '../types/parking';

type AdminTab =
  | 'overview'
  | 'locations'
  | 'slots'
  | 'bookings'
  | 'payments'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'locations', label: 'Parking Locations', icon: Building2 },
  { id: 'slots', label: 'Parking Slots', icon: Grid3X3 },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const EMPTY_FORM: LocationUpsertInput = {
  name: '',
  address: '',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  total_slots: 16,
  hourly_rate: 60,
  operating_hours: '24/7',
  amenities: ['Covered', 'CCTV (Simulated)'],
  vehicle_types: ['car', 'ev', 'motorcycle'],
  is_active: true,
};

interface AdminDashboardProps {
  onOpenAuth: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onOpenAuth }) => {
  const { user, isAdmin, enterDemoSession } = useAuth();
  const {
    locations,
    bookings,
    payments,
    sensorEvents,
    isDemoMode,
    realtimeConnected,
    addLocation,
    updateLocation,
    deleteLocation,
    cancelBooking,
    simulateSlotChange,
    simulateLocationPulse,
  } = useParking();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [selectedSlotLocationId, setSelectedSlotLocationId] = useState<string>(
    locations[0]?.id ?? ''
  );
  const [simBusy, setSimBusy] = useState(false);

  // Add/Edit Location modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<LocationUpsertInput>(EMPTY_FORM);
  const [amenitiesInput, setAmenitiesInput] = useState('Covered, CCTV (Simulated)');
  const [formBusy, setFormBusy] = useState(false);

  const stats = useMemo(() => {
    const totalSpaces = locations.reduce((s, l) => s + l.total_slots, 0);
    const availableSpaces = locations.reduce((s, l) => s + l.available_slots, 0);
    const occupiedSpaces = locations.reduce(
      (s, l) => s + l.occupied_slots + l.reserved_slots,
      0
    );
    const activeBookings = bookings.filter((b) =>
      ['pending', 'confirmed', 'active'].includes(b.booking_status)
    ).length;
    const revenue = payments
      .filter((p) => p.payment_status === 'paid')
      .reduce((s, p) => s + Number(p.amount), 0);
    const utilization = totalSpaces > 0 ? Math.round((occupiedSpaces / totalSpaces) * 100) : 0;
    return { totalSpaces, availableSpaces, occupiedSpaces, activeBookings, revenue, utilization };
  }, [locations, bookings, payments]);

  const locationUtilizationChart = useMemo(
    () =>
      locations.map((l) => ({
        name: l.name.length > 14 ? `${l.name.slice(0, 14)}…` : l.name,
        occupied: l.occupied_slots + l.reserved_slots,
        available: l.available_slots,
        rate: l.occupancy_rate,
      })),
    [locations]
  );

  const activeSlotLocation =
    locations.find((l) => l.id === selectedSlotLocationId) ?? locations[0] ?? null;

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setAmenitiesInput(EMPTY_FORM.amenities.join(', '));
    setModalOpen(true);
  };

  const openEditModal = (loc: ParkingLocationWithStats) => {
    setEditingId(loc.id);
    setForm({
      name: loc.name,
      address: loc.address,
      city: loc.city,
      latitude: loc.latitude,
      longitude: loc.longitude,
      total_slots: loc.total_slots,
      hourly_rate: loc.hourly_rate,
      operating_hours: loc.operating_hours,
      amenities: loc.amenities,
      vehicle_types: loc.vehicle_types,
      is_active: loc.is_active,
    });
    setAmenitiesInput(loc.amenities.join(', '));
    setModalOpen(true);
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBusy(true);
    const payload: LocationUpsertInput = {
      ...form,
      amenities: amenitiesInput
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    };

    if (editingId) {
      const res = await updateLocation(editingId, payload);
      setFormBusy(false);
      if (res.error) {
        toast('Update failed', { description: res.error, type: 'error' });
        return;
      }
      toast('Parking location updated', { type: 'success' });
    } else {
      const res = await addLocation(payload);
      setFormBusy(false);
      if (res.error) {
        toast('Create failed', { description: res.error, type: 'error' });
        return;
      }
      toast('Parking location created', {
        description: `${payload.total_slots} simulated bays provisioned.`,
        type: 'success',
      });
    }
    setModalOpen(false);
  };

  const handleDelete = async (loc: ParkingLocationWithStats) => {
    if (!window.confirm(`Delete "${loc.name}" and its ${loc.total_slots} bays?`)) return;
    const res = await deleteLocation(loc.id);
    if (res.error) {
      toast('Delete failed', { description: res.error, type: 'error' });
    } else {
      toast('Location deleted', { type: 'success' });
    }
  };

  const handlePulse = async (locId: string) => {
    setSimBusy(true);
    const res = await simulateLocationPulse(locId, 3);
    setSimBusy(false);
    if (res.error) {
      toast('Simulation blocked', { description: res.error, type: 'error' });
    } else {
      toast('Simulated IoT pulse sent', {
        description: `Updated ${res.updated} bay status readings (software-simulated).`,
        type: 'info',
      });
    }
  };

  const handleSlotToggle = async (slotId: string, nextStatus: SlotStatus) => {
    const res = await simulateSlotChange(slotId, nextStatus, 'Operator console manual toggle');
    if (res.error) {
      toast('Update failed', { description: res.error, type: 'error' });
    } else {
      toast('Bay status updated (simulated)', { type: 'success' });
    }
  };

  // Show honest access gate if connected to real Supabase and user is not admin
  const isBlockedRealAdmin = !isDemoMode && (!user || !isAdmin);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#F7F7F8] lg:flex-row">
      {/* Sidebar */}
      <aside className="flex shrink-0 flex-col border-b border-neutral-200 bg-white lg:w-64 lg:border-r lg:border-b-0">
        <div className="hidden border-b border-neutral-100 px-5 py-4 lg:block">
          <p className="text-[11px] font-semibold tracking-wider text-[#737373] uppercase">
            Operator Console
          </p>
          <p className="mt-0.5 text-sm font-bold text-[#171717]">ParkSmart Admin</p>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:p-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#171717] text-white'
                    : 'text-[#737373] hover:bg-neutral-100 hover:text-[#171717]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#FF7900]' : ''}`} />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto hidden border-t border-neutral-100 p-4 lg:block">
          <div className="rounded-xl bg-[#F7F7F8] p-3 text-[11px] text-[#737373]">
            <p className="flex items-center gap-1.5 font-semibold text-[#171717]">
              <Radio className="h-3.5 w-3.5 text-[#FF7900]" />
              {isDemoMode ? 'Demo Data Mode' : realtimeConnected ? 'Realtime Live' : 'Supabase Mode'}
            </p>
            <p className="mt-1 leading-relaxed">
              Sensor readings are simulated software events. No physical hardware is connected.
            </p>
          </div>
          <Link
            to="/"
            className="mt-3 block text-center text-xs font-medium text-[#737373] hover:text-[#171717]"
          >
            ← Back to driver map
          </Link>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1 p-4 lg:p-7">
        {/* Role warning when live Supabase requires admin */}
        {isBlockedRealAdmin && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="text-sm font-bold text-amber-900">
                  Administrator role required for write operations
                </p>
                <p className="mt-0.5 text-xs text-amber-800">
                  You are connected to Supabase. Row Level Security restricts adding locations,
                  editing capacity, and simulating IoT sensors to users with{' '}
                  <code className="font-mono">profiles.role = 'admin'</code>.
                </p>
              </div>
            </div>
            {!user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-semibold text-white"
              >
                Sign in as admin
              </button>
            )}
          </div>
        )}

        {/* Demo quick switch banner */}
        {isDemoMode && !isAdmin && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
            <p className="text-xs text-[#737373]">
              Viewing local <strong className="text-[#171717]">Demonstration Mode</strong>.
              Switch to Demo Admin to test full location management and simulated IoT updates.
            </p>
            <button
              type="button"
              onClick={() => {
                enterDemoSession('admin');
                toast('Switched to Demo Operator role', { type: 'info' });
              }}
              className="rounded-lg bg-[#FF7900] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#e56c00]"
            >
              Enable Demo Admin
            </button>
          </div>
        )}

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                  Operations Overview
                </h1>
                <p className="mt-0.5 text-xs text-[#737373]">
                  Live bay capacity, reservations, and simulated IoT telemetry.
                </p>
              </div>
              <div className="flex gap-2">
                {activeSlotLocation && (
                  <button
                    type="button"
                    disabled={simBusy || isBlockedRealAdmin}
                    onClick={() => void handlePulse(activeSlotLocation.id)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-[#171717] transition-colors hover:bg-neutral-50 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FF7900]" />
                    Simulate Sensor Pulse
                  </button>
                )}
                <button
                  type="button"
                  disabled={isBlockedRealAdmin}
                  onClick={openAddModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Location
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#737373]">
                  <span>Total spaces</span>
                  <ParkingSquare className="h-4 w-4 text-neutral-400" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                  {stats.totalSpaces}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  Across {locations.length} locations
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#737373]">
                  <span>Available spaces</span>
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#16A34A]">
                  {stats.availableSpaces}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">Ready for check-in</p>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#737373]">
                  <span>Occupied / reserved</span>
                  <Activity className="h-4 w-4 text-[#FF7900]" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                  {stats.occupiedSpaces}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {stats.utilization}% network utilization
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#737373]">
                  <span>Active bookings</span>
                  <CalendarCheck className="h-4 w-4 text-neutral-400" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                  {stats.activeBookings}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">
                  {bookings.length} total records
                </p>
              </div>

              <div className="col-span-2 rounded-xl border border-neutral-200 bg-white p-4 sm:col-span-1">
                <div className="flex items-center justify-between text-xs text-[#737373]">
                  <span>Revenue</span>
                  <IndianRupee className="h-4 w-4 text-[#16A34A]" />
                </div>
                <p className="mt-2 text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                  {formatCurrency(stats.revenue)}
                </p>
                <p className="mt-1 text-[11px] text-[#737373]">Simulated payments</p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#171717]">Occupancy trend (today)</h2>
                    <p className="text-[11px] text-[#737373]">
                      Demonstration hourly baseline · % bays occupied
                    </p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10.5px] font-medium text-[#737373]">
                    Demo baseline
                  </span>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={DEMO_OCCUPANCY_TREND}>
                      <defs>
                        <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#FF7900" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#FF7900" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f2" vertical={false} />
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} unit="%" />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #e5e5e5',
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="occupancy"
                        stroke="#FF7900"
                        strokeWidth={2}
                        fill="url(#occGrad)"
                        name="Occupancy %"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#171717]">Revenue & bookings (7 days)</h2>
                    <p className="text-[11px] text-[#737373]">
                      Demonstration weekly trend · simulated transactions
                    </p>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10.5px] font-medium text-[#737373]">
                    Demo baseline
                  </span>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={DEMO_REVENUE_TREND}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f2" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val) => formatCurrency(Number(val))}
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #e5e5e5',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="revenue" fill="#171717" radius={[6, 6, 0, 0]} name="Revenue" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Simulated sensor event log */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#171717]">Recent simulated sensor events</h2>
                  <p className="text-[11px] text-[#737373]">
                    Software-generated occupancy telemetry stream
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('slots')}
                  className="text-xs font-semibold text-[#FF7900] hover:underline"
                >
                  Open simulator →
                </button>
              </div>
              <div className="divide-y divide-neutral-100">
                {sensorEvents.slice(0, 6).map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="h-2 w-2 rounded-full bg-[#FF7900]" />
                      <span className="font-semibold text-[#171717]">
                        {evt.parking_locations?.name ?? 'Location'}
                      </span>
                      <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#171717]">
                        {evt.parking_slots?.slot_number ?? 'Bay'}
                      </span>
                      <span className="text-[#737373]">
                        {evt.previous_status ?? '—'} → <strong className="text-[#171717]">{evt.new_status}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#737373]">
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        {evt.source.replace(/_/g, ' ')}
                      </span>
                      <span>{formatTimeAgo(evt.created_at)}</span>
                    </div>
                  </div>
                ))}
                {sensorEvents.length === 0 && (
                  <p className="py-6 text-center text-xs text-[#737373]">
                    No simulated events recorded yet. Trigger a pulse from Parking Slots.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* LOCATIONS CRUD */}
        {activeTab === 'locations' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                  Parking Locations
                </h1>
                <p className="mt-0.5 text-xs text-[#737373]">
                  Create, edit, or delete hubs and manage total bay capacity.
                </p>
              </div>
              <button
                type="button"
                disabled={isBlockedRealAdmin}
                onClick={openAddModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF7900] px-4 text-xs font-semibold text-white hover:bg-[#e56c00] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Add Location
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 bg-[#F7F7F8] text-[11px] font-semibold text-[#737373] uppercase">
                    <tr>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Rate / hr</th>
                      <th className="px-4 py-3">Occupancy</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {locations.map((loc) => (
                      <tr key={loc.id} className="hover:bg-neutral-50/60">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#171717]">{loc.name}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#737373]">
                            <MapPin className="h-3 w-3" />
                            {loc.address}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-[#171717]">
                          {formatCurrency(loc.hourly_rate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#171717]">
                              {loc.available_slots}/{loc.total_slots}
                            </span>
                            <span className="text-[11px] text-[#737373]">free</span>
                          </div>
                          <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className={`h-full rounded-full ${
                                loc.occupancy_rate >= 90
                                  ? 'bg-[#DC2626]'
                                  : loc.occupancy_rate >= 65
                                  ? 'bg-[#FF7900]'
                                  : 'bg-[#16A34A]'
                              }`}
                              style={{ width: `${loc.occupancy_rate}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#737373]">{loc.operating_hours}</td>
                        <td className="px-4 py-3.5">
                          <AvailabilityBadge level={loc.availability_level} compact />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBlockedRealAdmin}
                              onClick={() => openEditModal(loc)}
                              className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-[#171717] disabled:opacity-40"
                              title="Edit location"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBlockedRealAdmin}
                              onClick={() => void handleDelete(loc)}
                              className="rounded-lg p-1.5 text-neutral-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                              title="Delete location"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SLOTS & SIMULATED IOT CONTROL */}
        {activeTab === 'slots' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                    Parking Slots & IoT Simulator
                  </h1>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    Simulated Software Sensors
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#737373]">
                  Toggle bay occupancy to test live map marker updates and Supabase Realtime sync.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeSlotLocation?.id ?? ''}
                  onChange={(e) => setSelectedSlotLocationId(e.target.value)}
                  className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-[#171717]"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.available_slots}/{loc.total_slots} free)
                    </option>
                  ))}
                </select>
                {activeSlotLocation && (
                  <button
                    type="button"
                    disabled={simBusy || isBlockedRealAdmin}
                    onClick={() => void handlePulse(activeSlotLocation.id)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF7900] px-4 text-xs font-semibold text-white hover:bg-[#e56c00] disabled:opacity-50"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Trigger Random Pulse (3 bays)
                  </button>
                )}
              </div>
            </div>

            {activeSlotLocation && (
              <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#171717]">
                      {activeSlotLocation.name}
                    </h2>
                    <p className="text-[11px] text-[#737373]">
                      Click a bay to cycle status: Available → Occupied → Maintenance
                    </p>
                  </div>
                  <AvailabilityBadge level={activeSlotLocation.availability_level} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                  {activeSlotLocation.slots.map((slot) => {
                    const nextStatus: SlotStatus =
                      slot.status === 'available'
                        ? 'occupied'
                        : slot.status === 'occupied'
                        ? 'maintenance'
                        : 'available';
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={isBlockedRealAdmin}
                        onClick={() => void handleSlotToggle(slot.id, nextStatus)}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all hover:shadow-xs disabled:opacity-50 ${
                          slot.status === 'available'
                            ? 'border-green-200 bg-green-50/50'
                            : slot.status === 'occupied'
                            ? 'border-red-200 bg-red-50/50'
                            : slot.status === 'reserved'
                            ? 'border-amber-200 bg-amber-50/50'
                            : 'border-neutral-200 bg-neutral-100'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-sm font-bold text-[#171717]">
                            {slot.slot_number}
                          </span>
                          <StatusPill status={slot.status} />
                        </div>
                        <span className="mt-1.5 text-[10.5px] text-[#737373]">
                          Zone {slot.zone} · {slot.vehicle_type.toUpperCase()}
                        </span>
                        <span className="mt-0.5 text-[10px] text-neutral-500">
                          {formatTimeAgo(slot.last_sensor_update)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* BOOKINGS */}
        {activeTab === 'bookings' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">Bookings</h1>
              <p className="mt-0.5 text-xs text-[#737373]">
                All parking reservations across the network.
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 bg-[#F7F7F8] text-[11px] font-semibold text-[#737373] uppercase">
                    <tr>
                      <th className="px-4 py-3">Booking</th>
                      <th className="px-4 py-3">Location / Bay</th>
                      <th className="px-4 py-3">Window</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {bookings.map((bk) => (
                      <tr key={bk.id} className="hover:bg-neutral-50/60">
                        <td className="px-4 py-3">
                          <span className="font-mono text-[11px] font-semibold text-[#171717]">
                            #{bk.id.slice(0, 10)}
                          </span>
                          <p className="text-[11px] text-[#737373]">
                            {bk.vehicle_plate || bk.vehicle_type.toUpperCase()}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#171717]">
                            {bk.parking_locations?.name ?? '—'}
                          </p>
                          <p className="text-[11px] text-[#737373]">
                            Bay {bk.parking_slots?.slot_number ?? '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#737373]">
                          {formatDateTime(bk.start_time)} – {formatDateTime(bk.end_time)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#171717]">
                          {formatCurrency(bk.total_amount, true)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={bk.booking_status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {['pending', 'confirmed', 'active'].includes(bk.booking_status) && (
                            <button
                              type="button"
                              disabled={isBlockedRealAdmin}
                              onClick={async () => {
                                const res = await cancelBooking(bk.id);
                                if (res.error) toast(res.error, { type: 'error' });
                                else toast('Booking cancelled', { type: 'success' });
                              }}
                              className="text-xs font-medium text-red-600 hover:underline disabled:opacity-40"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {bookings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-[#737373]">
                          No bookings found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">Payments</h1>
              <p className="mt-0.5 text-xs text-[#737373]">
                Transaction ledger. All payments in this software-only build are simulated.
              </p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-neutral-200 bg-[#F7F7F8] text-[11px] font-semibold text-[#737373] uppercase">
                    <tr>
                      <th className="px-4 py-3">Transaction Ref</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/60">
                        <td className="px-4 py-3 font-mono font-semibold text-[#171717]">
                          {p.transaction_ref}
                        </td>
                        <td className="px-4 py-3 text-[#171717]">
                          {p.bookings?.parking_locations?.name ?? '—'}
                        </td>
                        <td className="px-4 py-3 capitalize text-[#737373]">
                          {p.payment_method.replace(/_/g, ' ')}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#171717]">
                          {formatCurrency(p.amount, true)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={p.payment_status} />
                        </td>
                        <td className="px-4 py-3 text-[#737373]">
                          {formatDateTime(p.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">Analytics</h1>
              <p className="mt-0.5 text-xs text-[#737373]">
                Live location utilization paired with demonstration trend baselines.
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <h2 className="mb-1 text-sm font-bold text-[#171717]">
                Occupied vs. Available bays by location (live state)
              </h2>
              <p className="mb-4 text-[11px] text-[#737373]">
                Updates instantly when simulated sensor readings or bookings change.
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={locationUtilizationChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f2" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#737373' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        border: '1px solid #e5e5e5',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="occupied" stackId="a" fill="#171717" name="Occupied / Reserved" />
                    <Bar dataKey="available" stackId="a" fill="#16A34A" radius={[4, 4, 0, 0]} name="Available" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                <h2 className="mb-1 text-sm font-bold text-[#171717]">Booking volume trend</h2>
                <p className="mb-4 text-[11px] text-[#737373]">Demonstration weekly series</p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={DEMO_REVENUE_TREND}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f2" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e5e5e5', fontSize: 12 }} />
                      <Area type="monotone" dataKey="bookings" stroke="#171717" fill="#171717" fillOpacity={0.08} strokeWidth={2} name="Bookings" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                <h2 className="mb-1 text-sm font-bold text-[#171717]">Hourly occupancy curve</h2>
                <p className="mb-4 text-[11px] text-[#737373]">Demonstration daily baseline</p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={DEMO_OCCUPANCY_TREND}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f2" vertical={false} />
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} unit="%" />
                      <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e5e5e5', fontSize: 12 }} />
                      <Area type="monotone" dataKey="occupancy" stroke="#FF7900" fill="#FF7900" fillOpacity={0.14} strokeWidth={2} name="Occupancy %" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === 'settings' && (
          <div className="max-w-3xl space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#171717]">
                Platform Settings
              </h1>
              <p className="mt-0.5 text-xs text-[#737373]">
                Supabase connectivity diagnostics, security posture, and deployment checklist.
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-[#171717]">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#171717]">Supabase Backend Status</h2>
                  <p className="text-xs text-[#737373]">
                    {isSupabaseConfigured
                      ? 'Configured via VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY'
                      : 'Not configured — currently running local Demonstration Data'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F7F7F8] p-3.5 text-xs">
                  <p className="text-[#737373]">Database & Auth</p>
                  <p className="mt-1 font-semibold text-[#171717]">
                    {isSupabaseConfigured ? 'Connected' : 'Pending env vars'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F7F8] p-3.5 text-xs">
                  <p className="text-[#737373]">Realtime WebSocket</p>
                  <p className="mt-1 font-semibold text-[#171717]">
                    {realtimeConnected ? 'Subscribed' : isDemoMode ? 'Simulated locally' : 'Idle'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs leading-relaxed text-[#525252]">
                <p className="font-semibold text-[#171717]">Vercel Environment Variables</p>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-[#171717] p-3 font-mono text-[11px] text-neutral-100">
{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}
                </pre>
                <p className="mt-2 text-[11px] text-[#737373]">
                  Never expose your Supabase <code className="font-mono">service_role</code> key in
                  frontend code or Vercel client env vars.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <ParkSmartLogo size="sm" showTagline />
              <p className="mt-3 text-xs leading-relaxed text-[#737373]">
                SQL migrations and Edge Function code are located in{' '}
                <code className="font-mono text-[#171717]">supabase/migrations/</code>,{' '}
                <code className="font-mono text-[#171717]">supabase/seed.sql</code>, and{' '}
                <code className="font-mono text-[#171717]">
                  supabase/functions/simulate-iot-sensors/
                </code>
                .
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Add / Edit Location Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[1500] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setModalOpen(false)}
          />
          <form
            onSubmit={handleSaveLocation}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="text-lg font-bold text-[#171717]">
              {editingId ? 'Edit Parking Location' : 'Add Parking Location'}
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[#171717]">Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#171717]">Address</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-[#171717]">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
                    className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#171717]">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
                    className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-[#171717]">Total slots</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={form.total_slots}
                    onChange={(e) => setForm({ ...form, total_slots: Number(e.target.value) })}
                    className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#171717]">Rate / hr (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.hourly_rate}
                    onChange={(e) => setForm({ ...form, hourly_rate: Number(e.target.value) })}
                    className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#171717]">Hours</label>
                  <input
                    required
                    value={form.operating_hours}
                    onChange={(e) => setForm({ ...form, operating_hours: e.target.value })}
                    className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-[#171717]">
                  Amenities (comma separated)
                </label>
                <input
                  value={amenitiesInput}
                  onChange={(e) => setAmenitiesInput(e.target.value)}
                  className="h-9 w-full rounded-lg border border-neutral-200 px-3"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-medium text-[#171717]">Vehicle types</label>
                <div className="flex flex-wrap gap-2">
                  {(['car', 'ev', 'suv', 'motorcycle'] as VehicleType[]).map((vt) => {
                    const checked = form.vehicle_types.includes(vt);
                    return (
                      <label
                        key={vt}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 capitalize ${
                          checked
                            ? 'border-[#171717] bg-[#171717] text-white'
                            : 'border-neutral-200 text-[#737373]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? form.vehicle_types.filter((t) => t !== vt)
                              : [...form.vehicle_types, vt];
                            setForm({ ...form, vehicle_types: next.length ? next : ['car'] });
                          }}
                        />
                        {vt}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-lg border border-neutral-200 px-4 text-xs font-medium text-[#171717]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formBusy}
                className="h-9 rounded-lg bg-[#FF7900] px-5 text-xs font-semibold text-white hover:bg-[#e56c00] disabled:opacity-50"
              >
                {formBusy ? 'Saving...' : editingId ? 'Save changes' : 'Create location'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
