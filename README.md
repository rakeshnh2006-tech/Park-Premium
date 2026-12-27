# ParkSmart — Smart Parking Management System

> **Find. Reserve. Park. Smartly.**

ParkSmart is a software-only smart parking SaaS web application built with **React 19**, **Vite**, **Tailwind CSS**, **Leaflet + OpenStreetMap**, **Recharts**, **Framer Motion**, and **Supabase**. Physical sensors, CCTV, and payment processing are explicitly simulated.

## Features

- **Map-First Driver Discovery (`/`)**: Full-viewport OpenStreetMap view via Leaflet with custom color-coded markers (Green: good, Orange: limited, Red: full), synchronized sidebar cards, hover tooltips, geolocation with fallback center, reset view control, search, availability & price filters, and sorting by nearest location.
- **Parking Details & Atomic Booking (`/locations/:id`)**: Interactive zone/bay grid, vehicle type & plate input, entry/exit time picker, real-time server-matched pricing estimate, and atomic double-booking prevention via PostgreSQL `EXCLUDE USING gist` constraint + `create_booking_atomic` RPC.
- **Driver Account & Bookings (`/bookings`, `/profile`)**: Manage active reservations, cancel & release bays, and store default vehicle details.
- **Admin Dashboard (`/admin`)**: Overview KPIs, Recharts occupancy/revenue/booking analytics, full Parking Locations CRUD, Payments & Bookings tables, Platform Settings diagnostics, and a clearly labeled **Simulated IoT Sensor Control Panel**.
- **Realtime Updates**: Subscribes to Supabase `parking_slots` and `parking_locations` changes with automatic cleanup on unmount.
- **Graceful Demonstration Mode**: When Supabase environment variables are not configured, the app runs with clearly labeled **Demonstration Data** so every map, booking, and admin flow can be previewed cleanly without crashing.

## Local Development

```bash
npm install
npm run dev
```

## Supabase Production Setup

1. Create a new Supabase project.
2. Open the **SQL Editor** and run:
   - [`supabase/migrations/20261227000001_init_parksmart.sql`](supabase/migrations/20261227000001_init_parksmart.sql)
   - [`supabase/seed.sql`](supabase/seed.sql) (optional demonstration locations & simulated bays)
3. Promote an operator account to admin (after signing up in the app):
   ```sql
   update public.profiles set role = 'admin' where email = 'your-admin@domain.com';
   ```
4. (Optional) Deploy the Edge Function for simulated IoT occupancy updates:
   ```bash
   supabase functions deploy simulate-iot-sensors
   ```
5. Copy `.env.example` to `.env.local` and set:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

> **Security**: Never expose your Supabase `service_role` key in frontend code or `VITE_*` variables. All sensitive mutations are enforced by Row Level Security and `public.is_admin()`.

## Vercel Deployment

1. Import the repository into Vercel (Vite framework preset is auto-detected).
2. Add environment variables in **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - Optional: `VITE_DEFAULT_MAP_LAT`, `VITE_DEFAULT_MAP_LNG`, `VITE_DEFAULT_MAP_ZOOM`
3. Deploy. [`vercel.json`](vercel.json) already configures SPA rewrites for React Router and security headers.

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run typecheck` — Run TypeScript type check
- `npm run build` — Production build to `dist/`
- `npm run preview` — Preview production build locally
