import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Search,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useParking } from '../../context/ParkingContext';
import { ParkSmartLogo } from '../ui/ParkSmartLogo';

interface TopNavProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  showSearch?: boolean;
}

export const TopNav: React.FC<TopNavProps> = ({
  searchQuery = '',
  onSearchChange,
  showSearch = false,
}) => {
  const { user, profile, isAdmin, signOut, isDemoAuth } = useAuth();
  const { isDemoMode, realtimeConnected } = useParking();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const initials = (profile?.full_name || user?.email || user?.phone || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-[1000] flex h-16 shrink-0 items-center justify-between gap-3 border-b border-neutral-200/90 bg-white px-4 lg:px-6">
      <div className="flex items-center gap-5">
        <Link to="/" className="shrink-0 focus:outline-none">
          <ParkSmartLogo size="sm" />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          <Link
            to="/"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              isActive('/')
                ? 'bg-neutral-100 text-[#171717]'
                : 'text-[#737373] hover:bg-neutral-50 hover:text-[#171717]'
            }`}
          >
            <MapPin className="h-4 w-4" />
            Find Parking
          </Link>
          <Link
            to="/bookings"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              isActive('/bookings')
                ? 'bg-neutral-100 text-[#171717]'
                : 'text-[#737373] hover:bg-neutral-50 hover:text-[#171717]'
            }`}
          >
            <CalendarCheck className="h-4 w-4" />
            My Bookings
          </Link>
          <Link
            to="/admin"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              isActive('/admin')
                ? 'bg-neutral-100 text-[#171717]'
                : 'text-[#737373] hover:bg-neutral-50 hover:text-[#171717]'
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            Admin
          </Link>
        </nav>
      </div>

      {showSearch && (
        <div className="hidden max-w-md flex-1 lg:block">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Search by parking name or street address..."
              className="h-9.5 w-full rounded-lg border border-neutral-200 bg-[#F7F7F8] pr-8 pl-9 text-sm text-[#171717] placeholder:text-[#737373] transition-colors focus:border-[#171717] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange?.('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-neutral-400 hover:text-neutral-700"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        {/* Honest data source indicator */}
        <div
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
            isDemoMode
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : realtimeConnected
              ? 'border-green-200 bg-green-50 text-green-700'
              : 'border-neutral-200 bg-neutral-50 text-neutral-600'
          }`}
          title={
            isDemoMode
              ? 'Displaying simulated demonstration data because Supabase env vars are not configured.'
              : realtimeConnected
              ? 'Connected to Supabase Realtime for live slot updates'
              : 'Connecting to Supabase Realtime...'
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isDemoMode
                ? 'bg-[#F59E0B]'
                : realtimeConnected
                ? 'bg-[#16A34A]'
                : 'bg-neutral-400'
            }`}
          />
          {isDemoMode ? 'Demo Data · Simulated' : realtimeConnected ? 'Live Sync' : 'Supabase'}
        </div>

        {user ? (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white py-1 pr-2.5 pl-1 transition-colors hover:border-neutral-300 hover:bg-neutral-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#171717] text-[11px] font-semibold text-white">
                {initials}
              </span>
              <span className="hidden max-w-[120px] truncate text-xs font-medium text-[#171717] sm:inline">
                {profile?.full_name || user.email || user.phone}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#737373]" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl">
                <div className="border-b border-neutral-100 px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-[#171717]">
                    {profile?.full_name || 'ParkSmart Driver'}
                  </p>
                  <p className="truncate text-xs text-[#737373]">{user.email || user.phone}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-neutral-700">
                      <Shield className="h-2.5 w-2.5" />
                      {profile?.role ?? 'driver'}
                    </span>
                    {isDemoAuth && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                        Demo
                      </span>
                    )}
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    to="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#171717] hover:bg-neutral-50 md:hidden"
                  >
                    <MapPin className="h-4 w-4 text-[#737373]" />
                    Find Parking
                  </Link>
                  <Link
                    to="/bookings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#171717] hover:bg-neutral-50"
                  >
                    <CalendarCheck className="h-4 w-4 text-[#737373]" />
                    My Bookings
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#171717] hover:bg-neutral-50"
                  >
                    <UserIcon className="h-4 w-4 text-[#737373]" />
                    Account & Vehicle
                  </Link>
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#171717] hover:bg-neutral-50"
                  >
                    <LayoutDashboard className="h-4 w-4 text-[#737373]" />
                    {isAdmin ? 'Admin Console' : 'Admin Preview'}
                  </Link>
                </div>

                <div className="border-t border-neutral-100 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await signOut();
                      navigate('/');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/admin"
              className="hidden shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium text-[#737373] transition-colors hover:bg-neutral-100 hover:text-[#171717] sm:inline-flex md:hidden"
            >
              Admin
            </Link>
            <Link
              to="/login"
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center justify-center rounded-lg border border-neutral-200 bg-white px-3.5 text-sm font-medium text-[#171717] transition-colors hover:bg-neutral-50"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="inline-flex h-9 shrink-0 whitespace-nowrap items-center justify-center rounded-lg bg-[#FF7900] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#e56c00]"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};
