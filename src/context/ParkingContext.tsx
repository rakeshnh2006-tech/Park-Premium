import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  buildSlotsForLocation,
  DEMO_BOOKINGS,
  DEMO_LOCATIONS,
  DEMO_PAYMENTS,
  DEMO_SENSOR_EVENTS,
  DEMO_SLOTS,
} from '../data/demoData';
import { calculateEstimatedPrice, enrichLocation } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Booking,
  LatLng,
  ParkingLocation,
  ParkingLocationWithStats,
  ParkingSlot,
  Payment,
  SensorEvent,
  SlotStatus,
  VehicleType,
} from '../types/parking';
import { useAuth } from './AuthContext';

export interface CreateBookingInput {
  locationId: string;
  slotId: string;
  startTime: string;
  endTime: string;
  vehicleType: VehicleType;
  vehiclePlate?: string;
  paymentMethod?: string;
}

export interface LocationUpsertInput {
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  total_slots: number;
  hourly_rate: number;
  operating_hours: string;
  amenities: string[];
  vehicle_types: VehicleType[];
  is_active: boolean;
}

interface ParkingContextValue {
  locations: ParkingLocationWithStats[];
  rawLocations: ParkingLocation[];
  slots: ParkingSlot[];
  bookings: Booking[];
  payments: Payment[];
  sensorEvents: SensorEvent[];
  loading: boolean;
  error: string | null;
  realtimeConnected: boolean;
  isDemoMode: boolean;
  userCoords: LatLng | null;
  locationPermission: 'prompt' | 'granted' | 'denied' | 'unsupported';
  lastUpdatedAt: string | null;
  requestUserLocation: () => void;
  refreshData: () => Promise<void>;
  createBooking: (
    input: CreateBookingInput
  ) => Promise<{ data: Booking | null; error: string | null }>;
  cancelBooking: (bookingId: string) => Promise<{ error: string | null }>;
  addLocation: (
    input: LocationUpsertInput
  ) => Promise<{ data: ParkingLocation | null; error: string | null }>;
  updateLocation: (
    id: string,
    input: Partial<LocationUpsertInput>
  ) => Promise<{ error: string | null }>;
  deleteLocation: (id: string) => Promise<{ error: string | null }>;
  simulateSlotChange: (
    slotId: string,
    newStatus: SlotStatus,
    note?: string
  ) => Promise<{ error: string | null }>;
  simulateLocationPulse: (
    locationId: string,
    changes?: number
  ) => Promise<{ updated: number; error: string | null }>;
  fetchSlotBookingsForDay: (locationId: string, dateIso: string) => Promise<Booking[]>;
}

const ParkingContext = createContext<ParkingContextValue | null>(null);

export const ParkingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin } = useAuth();
  const [rawLocations, setRawLocations] = useState<ParkingLocation[]>([]);
  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [sensorEvents, setSensorEvents] = useState<SensorEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<LatLng | null>(null);
  const [locationPermission, setLocationPermission] = useState<
    'prompt' | 'granted' | 'denied' | 'unsupported'
  >(typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unsupported');

  const isDemoMode = !isSupabaseConfigured;

  const loadSupabaseData = useCallback(async () => {
    if (!supabase) return;
    setError(null);

    try {
      const [locRes, slotRes] = await Promise.all([
        supabase
          .from('parking_locations')
          .select('*')
          .order('created_at', { ascending: true }),
        supabase
          .from('parking_slots')
          .select('*')
          .order('slot_number', { ascending: true }),
      ]);

      if (locRes.error) throw locRes.error;
      if (slotRes.error) throw slotRes.error;

      setRawLocations((locRes.data ?? []) as ParkingLocation[]);
      setSlots((slotRes.data ?? []) as ParkingSlot[]);
      setLastUpdatedAt(new Date().toISOString());

      if (user) {
        const [bkRes, payRes] = await Promise.all([
          supabase
            .from('bookings')
            .select(
              '*, parking_locations(id, name, address, city, hourly_rate), parking_slots(id, slot_number, zone, floor, vehicle_type)'
            )
            .order('created_at', { ascending: false }),
          supabase
            .from('payments')
            .select('*, bookings(id, parking_location_id, start_time, end_time, booking_status, parking_locations(name))')
            .order('created_at', { ascending: false }),
        ]);

        if (!bkRes.error) setBookings((bkRes.data ?? []) as Booking[]);
        if (!payRes.error) setPayments((payRes.data ?? []) as Payment[]);

        if (isAdmin) {
          const evtRes = await supabase
            .from('sensor_events')
            .select('*, parking_locations(name), parking_slots(slot_number)')
            .order('created_at', { ascending: false })
            .limit(40);
          if (!evtRes.error) setSensorEvents((evtRes.data ?? []) as SensorEvent[]);
        }
      } else {
        setBookings([]);
        setPayments([]);
        setSensorEvents([]);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'PGRST205') {
        setError(
          'Connected to Supabase, but the ParkSmart tables do not exist yet. Run supabase/migrations/20261227000001_init_parksmart.sql and supabase/seed.sql in your Supabase SQL Editor.'
        );
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load parking data from Supabase.');
      }
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  // Initial load
  useEffect(() => {
    if (isDemoMode) {
      // Seed demonstration data with a brief loading tick so skeletons feel natural
      setRawLocations(DEMO_LOCATIONS);
      setSlots(DEMO_SLOTS);
      setBookings(DEMO_BOOKINGS);
      setPayments(DEMO_PAYMENTS);
      setSensorEvents(DEMO_SENSOR_EVENTS);
      setLastUpdatedAt(new Date().toISOString());
      setRealtimeConnected(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    void loadSupabaseData();
  }, [isDemoMode, loadSupabaseData]);

  // Supabase Realtime subscriptions with proper cleanup
  useEffect(() => {
    if (isDemoMode || !supabase) return;

    const channel = supabase
      .channel('parksmart-live-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'parking_slots' },
        (payload) => {
          setLastUpdatedAt(new Date().toISOString());
          if (payload.eventType === 'INSERT') {
            const added = payload.new as ParkingSlot;
            setSlots((prev) =>
              prev.some((s) => s.id === added.id) ? prev : [...prev, added]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as ParkingSlot;
            setSlots((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id: string };
            setSlots((prev) => prev.filter((s) => s.id !== removed.id));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'parking_locations' },
        (payload) => {
          setLastUpdatedAt(new Date().toISOString());
          if (payload.eventType === 'INSERT') {
            const added = payload.new as ParkingLocation;
            setRawLocations((prev) =>
              prev.some((l) => l.id === added.id) ? prev : [...prev, added]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as ParkingLocation;
            setRawLocations((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id: string };
            setRawLocations((prev) => prev.filter((l) => l.id !== removed.id));
          }
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      setRealtimeConnected(false);
      void supabase!.removeChannel(channel);
    };
  }, [isDemoMode]);

  const requestUserLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocationPermission('unsupported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationPermission('granted');
      },
      () => {
        setLocationPermission('denied');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  const locations = useMemo<ParkingLocationWithStats[]>(() => {
    return rawLocations
      .filter((loc) => loc.is_active || isAdmin)
      .map((loc) => enrichLocation(loc, slots, userCoords));
  }, [rawLocations, slots, userCoords, isAdmin]);

  const refreshData = useCallback(async () => {
    if (isDemoMode) {
      setLastUpdatedAt(new Date().toISOString());
      return;
    }
    await loadSupabaseData();
  }, [isDemoMode, loadSupabaseData]);

  const fetchSlotBookingsForDay = useCallback(
    async (locationId: string, dateIso: string): Promise<Booking[]> => {
      const targetDay = dateIso.slice(0, 10);
      if (isDemoMode) {
        return bookings.filter(
          (b) =>
            b.parking_location_id === locationId &&
            ['pending', 'confirmed', 'active'].includes(b.booking_status) &&
            b.start_time.slice(0, 10) <= targetDay &&
            b.end_time.slice(0, 10) >= targetDay
        );
      }
      if (!supabase || !user) return [];
      const dayStart = new Date(`${targetDay}T00:00:00`).toISOString();
      const dayEnd = new Date(`${targetDay}T23:59:59`).toISOString();
      const { data } = await supabase
        .from('bookings')
        .select('*')
        .eq('parking_location_id', locationId)
        .in('booking_status', ['pending', 'confirmed', 'active'])
        .lt('start_time', dayEnd)
        .gt('end_time', dayStart);
      return (data ?? []) as Booking[];
    },
    [isDemoMode, bookings, user]
  );

  const createBooking = useCallback(
    async (input: CreateBookingInput): Promise<{ data: Booking | null; error: string | null }> => {
      if (isDemoMode) {
        if (!user) {
          return { data: null, error: 'Please sign in (or continue in Demo Mode) to book a bay.' };
        }
        const loc = rawLocations.find((l) => l.id === input.locationId);
        const slot = slots.find((s) => s.id === input.slotId);
        if (!loc || !slot) return { data: null, error: 'Parking location or bay not found.' };
        if (slot.status === 'maintenance') {
          return { data: null, error: 'Selected bay is currently under maintenance.' };
        }

        const startMs = new Date(input.startTime).getTime();
        const endMs = new Date(input.endTime).getTime();
        if (!(endMs > startMs)) {
          return { data: null, error: 'Exit time must be after entry time.' };
        }

        // Mirror database exclusion check in demo state
        const overlaps = bookings.some(
          (b) =>
            b.parking_slot_id === input.slotId &&
            ['pending', 'confirmed', 'active'].includes(b.booking_status) &&
            new Date(b.start_time).getTime() < endMs &&
            new Date(b.end_time).getTime() > startMs
        );
        if (overlaps) {
          return {
            data: null,
            error:
              'This bay is already reserved during that time window. Please choose another bay or time.',
          };
        }

        const est = calculateEstimatedPrice(loc.hourly_rate, input.startTime, input.endTime);
        const newBooking: Booking = {
          id: `demo-bk-${Date.now()}`,
          user_id: user.id,
          parking_location_id: loc.id,
          parking_slot_id: slot.id,
          vehicle_type: input.vehicleType,
          vehicle_plate: input.vehiclePlate?.trim().toUpperCase() || null,
          start_time: input.startTime,
          end_time: input.endTime,
          total_amount: est.amount,
          booking_status:
            startMs <= Date.now() + 15 * 60_000 ? 'active' : 'confirmed',
          created_at: new Date().toISOString(),
          parking_locations: {
            id: loc.id,
            name: loc.name,
            address: loc.address,
            city: loc.city,
            hourly_rate: loc.hourly_rate,
          },
          parking_slots: {
            id: slot.id,
            slot_number: slot.slot_number,
            zone: slot.zone,
            floor: slot.floor,
            vehicle_type: slot.vehicle_type,
          },
        };

        const newPayment: Payment = {
          id: `demo-pay-${Date.now()}`,
          booking_id: newBooking.id,
          user_id: user.id,
          amount: est.amount,
          currency: 'INR',
          payment_method: input.paymentMethod || 'simulated_upi_card',
          payment_status: 'paid',
          transaction_ref: `PS-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
          created_at: new Date().toISOString(),
          bookings: {
            id: newBooking.id,
            parking_location_id: loc.id,
            start_time: input.startTime,
            end_time: input.endTime,
            booking_status: newBooking.booking_status,
            parking_locations: { name: loc.name },
          },
        };

        setBookings((prev) => [newBooking, ...prev]);
        setPayments((prev) => [newPayment, ...prev]);
        if (slot.status === 'available' && startMs <= Date.now() + 2 * 3_600_000) {
          setSlots((prev) =>
            prev.map((s) =>
              s.id === slot.id
                ? { ...s, status: 'reserved', last_sensor_update: new Date().toISOString() }
                : s
            )
          );
          setSensorEvents((prev) => [
            {
              id: `evt-${Date.now()}`,
              parking_location_id: loc.id,
              parking_slot_id: slot.id,
              previous_status: slot.status,
              new_status: 'reserved',
              source: 'booking_system',
              triggered_by: user.id,
              metadata: { simulated: true, booking_id: newBooking.id },
              created_at: new Date().toISOString(),
              parking_locations: { name: loc.name },
              parking_slots: { slot_number: slot.slot_number },
            },
            ...prev,
          ]);
        }
        setLastUpdatedAt(new Date().toISOString());
        return { data: newBooking, error: null };
      }

      if (!supabase) return { data: null, error: 'Supabase client unavailable.' };
      if (!user) return { data: null, error: 'Please sign in to confirm your booking.' };

      const { data, error: rpcError } = await supabase.rpc('create_booking_atomic', {
        p_parking_location_id: input.locationId,
        p_parking_slot_id: input.slotId,
        p_start_time: input.startTime,
        p_end_time: input.endTime,
        p_vehicle_type: input.vehicleType,
        p_vehicle_plate: input.vehiclePlate || null,
        p_payment_method: input.paymentMethod || 'simulated_upi_card',
      });

      if (rpcError) {
        return { data: null, error: rpcError.message };
      }

      await loadSupabaseData();
      return { data: (data?.booking ?? null) as Booking | null, error: null };
    },
    [isDemoMode, user, rawLocations, slots, bookings, loadSupabaseData]
  );

  const cancelBooking = useCallback(
    async (bookingId: string) => {
      if (isDemoMode) {
        const target = bookings.find((b) => b.id === bookingId);
        if (!target) return { error: 'Booking not found.' };
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId ? { ...b, booking_status: 'cancelled' } : b
          )
        );
        setPayments((prev) =>
          prev.map((p) =>
            p.booking_id === bookingId ? { ...p, payment_status: 'refunded' } : p
          )
        );
        setSlots((prev) =>
          prev.map((s) =>
            s.id === target.parking_slot_id && s.status === 'reserved'
              ? { ...s, status: 'available', last_sensor_update: new Date().toISOString() }
              : s
          )
        );
        setLastUpdatedAt(new Date().toISOString());
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase client unavailable.' };
      const { error: rpcError } = await supabase.rpc('cancel_booking', {
        p_booking_id: bookingId,
      });
      if (rpcError) return { error: rpcError.message };
      await loadSupabaseData();
      return { error: null };
    },
    [isDemoMode, bookings, loadSupabaseData]
  );

  const addLocation = useCallback(
    async (input: LocationUpsertInput) => {
      if (isDemoMode) {
        const created: ParkingLocation = {
          ...input,
          id: `demo-loc-${Date.now()}`,
          created_at: new Date().toISOString(),
        };
        const generatedSlots = buildSlotsForLocation(created, 0.2);
        setRawLocations((prev) => [...prev, created]);
        setSlots((prev) => [...prev, ...generatedSlots]);
        setLastUpdatedAt(new Date().toISOString());
        return { data: created, error: null };
      }

      if (!supabase) return { data: null, error: 'Supabase client unavailable.' };
      const { data: loc, error: locErr } = await supabase
        .from('parking_locations')
        .insert(input)
        .select('*')
        .single();
      if (locErr) return { data: null, error: locErr.message };

      // Provision matching slot rows for the new location
      const createdLoc = loc as ParkingLocation;
      const half = Math.ceil(createdLoc.total_slots / 2);
      const newSlots = Array.from({ length: createdLoc.total_slots }, (_, idx) => {
        const n = idx + 1;
        const zone = n <= half ? 'A' : 'B';
        return {
          parking_location_id: createdLoc.id,
          slot_number: `${zone}-${String(n).padStart(2, '0')}`,
          zone,
          floor: zone === 'A' ? 1 : 2,
          vehicle_type:
            n % 5 === 0 && createdLoc.vehicle_types.includes('ev') ? 'ev' : 'car',
          status: 'available',
          is_simulated: true,
        };
      });
      if (newSlots.length > 0) {
        await supabase.from('parking_slots').insert(newSlots);
      }
      await loadSupabaseData();
      return { data: createdLoc, error: null };
    },
    [isDemoMode, loadSupabaseData]
  );

  const updateLocation = useCallback(
    async (id: string, input: Partial<LocationUpsertInput>) => {
      if (isDemoMode) {
        setRawLocations((prev) =>
          prev.map((l) => (l.id === id ? { ...l, ...input } : l))
        );
        if (typeof input.total_slots === 'number') {
          setSlots((prev) => {
            const current = prev.filter((s) => s.parking_location_id === id);
            const others = prev.filter((s) => s.parking_location_id !== id);
            if (input.total_slots! > current.length) {
              const additions: ParkingSlot[] = [];
              for (let i = current.length + 1; i <= input.total_slots!; i++) {
                const zone = i <= Math.ceil(input.total_slots! / 2) ? 'A' : 'B';
                additions.push({
                  id: `${id}-new-${Date.now()}-${i}`,
                  parking_location_id: id,
                  slot_number: `${zone}-${String(i).padStart(2, '0')}`,
                  zone,
                  floor: zone === 'A' ? 1 : 2,
                  vehicle_type: i % 5 === 0 ? 'ev' : 'car',
                  status: 'available',
                  is_simulated: true,
                  last_sensor_update: new Date().toISOString(),
                  created_at: new Date().toISOString(),
                });
              }
              return [...others, ...current, ...additions];
            }
            if (input.total_slots! < current.length) {
              return [...others, ...current.slice(0, input.total_slots!)];
            }
            return prev;
          });
        }
        setLastUpdatedAt(new Date().toISOString());
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase client unavailable.' };
      const { error: updErr } = await supabase
        .from('parking_locations')
        .update(input)
        .eq('id', id);
      if (updErr) return { error: updErr.message };

      if (typeof input.total_slots === 'number') {
        const currentSlots = slots.filter((s) => s.parking_location_id === id);
        if (input.total_slots > currentSlots.length) {
          const additions = [];
          for (let i = currentSlots.length + 1; i <= input.total_slots; i++) {
            const zone = i <= Math.ceil(input.total_slots / 2) ? 'A' : 'B';
            additions.push({
              parking_location_id: id,
              slot_number: `${zone}-${String(i).padStart(2, '0')}`,
              zone,
              floor: zone === 'A' ? 1 : 2,
              vehicle_type: 'car',
              status: 'available',
              is_simulated: true,
            });
          }
          await supabase.from('parking_slots').insert(additions);
        }
      }

      await loadSupabaseData();
      return { error: null };
    },
    [isDemoMode, slots, loadSupabaseData]
  );

  const deleteLocation = useCallback(
    async (id: string) => {
      if (isDemoMode) {
        setRawLocations((prev) => prev.filter((l) => l.id !== id));
        setSlots((prev) => prev.filter((s) => s.parking_location_id !== id));
        setLastUpdatedAt(new Date().toISOString());
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase client unavailable.' };
      const { error: delErr } = await supabase
        .from('parking_locations')
        .delete()
        .eq('id', id);
      if (delErr) return { error: delErr.message };
      await loadSupabaseData();
      return { error: null };
    },
    [isDemoMode, loadSupabaseData]
  );

  const simulateSlotChange = useCallback(
    async (slotId: string, newStatus: SlotStatus, note?: string) => {
      if (isDemoMode) {
        const target = slots.find((s) => s.id === slotId);
        if (!target) return { error: 'Slot not found.' };
        const loc = rawLocations.find((l) => l.id === target.parking_location_id);
        setSlots((prev) =>
          prev.map((s) =>
            s.id === slotId
              ? { ...s, status: newStatus, last_sensor_update: new Date().toISOString() }
              : s
          )
        );
        setSensorEvents((prev) => [
          {
            id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            parking_location_id: target.parking_location_id,
            parking_slot_id: target.id,
            previous_status: target.status,
            new_status: newStatus,
            source: 'simulated_iot',
            triggered_by: user?.id ?? null,
            metadata: { simulated: true, note: note ?? 'Simulated IoT dashboard toggle' },
            created_at: new Date().toISOString(),
            parking_locations: loc ? { name: loc.name } : null,
            parking_slots: { slot_number: target.slot_number },
          },
          ...prev.slice(0, 39),
        ]);
        setLastUpdatedAt(new Date().toISOString());
        return { error: null };
      }

      if (!supabase) return { error: 'Supabase client unavailable.' };
      const { error: rpcErr } = await supabase.rpc('simulate_slot_occupancy', {
        p_slot_id: slotId,
        p_new_status: newStatus,
        p_note: note ?? 'Admin dashboard simulated IoT sensor update',
      });
      if (rpcErr) return { error: rpcErr.message };
      return { error: null };
    },
    [isDemoMode, slots, rawLocations, user]
  );

  const simulateLocationPulse = useCallback(
    async (locationId: string, changes = 3) => {
      if (isDemoMode) {
        const candidates = slots.filter(
          (s) =>
            s.parking_location_id === locationId &&
            (s.status === 'available' || s.status === 'occupied')
        );
        if (candidates.length === 0) {
          return { updated: 0, error: 'No toggleable bays available at this location.' };
        }
        const shuffled = [...candidates].sort(() => Math.random() - 0.5);
        const selected = shuffled.slice(0, Math.min(changes, candidates.length));
        const loc = rawLocations.find((l) => l.id === locationId);

        setSlots((prev) =>
          prev.map((s) => {
            const match = selected.find((c) => c.id === s.id);
            if (!match) return s;
            return {
              ...s,
              status: s.status === 'available' ? 'occupied' : 'available',
              last_sensor_update: new Date().toISOString(),
            };
          })
        );

        const newEvents: SensorEvent[] = selected.map((c, idx) => ({
          id: `evt-${Date.now()}-${idx}`,
          parking_location_id: locationId,
          parking_slot_id: c.id,
          previous_status: c.status,
          new_status: c.status === 'available' ? 'occupied' : 'available',
          source: 'simulated_iot',
          triggered_by: user?.id ?? null,
          metadata: { simulated: true, trigger: 'location_pulse' },
          created_at: new Date().toISOString(),
          parking_locations: loc ? { name: loc.name } : null,
          parking_slots: { slot_number: c.slot_number },
        }));

        setSensorEvents((prev) => [...newEvents, ...prev].slice(0, 40));
        setLastUpdatedAt(new Date().toISOString());
        return { updated: selected.length, error: null };
      }

      if (!supabase) return { updated: 0, error: 'Supabase client unavailable.' };
      const { data, error: rpcErr } = await supabase.rpc('simulate_location_pulse', {
        p_location_id: locationId,
        p_changes: changes,
      });
      if (rpcErr) return { updated: 0, error: rpcErr.message };
      return { updated: Number(data?.updated_slots ?? 0), error: null };
    },
    [isDemoMode, slots, rawLocations, user]
  );

  return (
    <ParkingContext.Provider
      value={{
        locations,
        rawLocations,
        slots,
        bookings,
        payments,
        sensorEvents,
        loading,
        error,
        realtimeConnected,
        isDemoMode,
        userCoords,
        locationPermission,
        lastUpdatedAt,
        requestUserLocation,
        refreshData,
        createBooking,
        cancelBooking,
        addLocation,
        updateLocation,
        deleteLocation,
        simulateSlotChange,
        simulateLocationPulse,
        fetchSlotBookingsForDay,
      }}
    >
      {children}
    </ParkingContext.Provider>
  );
};

export function useParking() {
  const ctx = useContext(ParkingContext);
  if (!ctx) throw new Error('useParking must be used within ParkingProvider');
  return ctx;
}
