import React, { useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthModal } from './components/auth/AuthModal';
import { TopNav } from './components/layout/TopNav';
import { BookingModal } from './components/parking/BookingModal';
import { ToastProvider } from './components/ui/ToastProvider';
import { AuthProvider } from './context/AuthContext';
import { ParkingProvider, useParking } from './context/ParkingContext';
import { AdminDashboard } from './pages/AdminDashboard';
import { AuthPage } from './pages/AuthPage';
import { BookingsPage } from './pages/BookingsPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { LocationDetailsPage } from './pages/LocationDetailsPage';
import { ProfilePage } from './pages/ProfilePage';

const AppShell: React.FC = () => {
  const { locations } = useParking();
  const route = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: 'signin' | 'signup' }>({
    open: false,
    mode: 'signin',
  });
  const [bookingState, setBookingState] = useState<{
    locationId: string | null;
    slotId: string | null;
  }>({ locationId: null, slotId: null });

  const bookingLocation = useMemo(
    () =>
      bookingState.locationId
        ? locations.find((l) => l.id === bookingState.locationId) ?? null
        : null,
    [locations, bookingState.locationId]
  );

  const openBooking = (locationId: string, slotId?: string) => {
    setBookingState({ locationId, slotId: slotId ?? null });
  };

  const openAuth = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthModal({ open: true, mode });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F8]">
      <TopNav
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        showSearch={route.pathname === '/'}
      />

      <div className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <DiscoveryPage
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onBookLocation={(id) => openBooking(id)}
              />
            }
          />
          <Route
            path="/locations/:id"
            element={<LocationDetailsPage onBookLocation={openBooking} />}
          />
          <Route
            path="/bookings"
            element={<BookingsPage onOpenAuth={() => openAuth('signin')} />}
          />
          <Route
            path="/profile"
            element={<ProfilePage onOpenAuth={() => openAuth('signin')} />}
          />
          <Route
            path="/admin"
            element={<AdminDashboard onOpenAuth={() => openAuth('signin')} />}
          />
          <Route path="/login" element={<AuthPage initialMode="signin" />} />
          <Route path="/signin" element={<AuthPage initialMode="signin" />} />
          <Route path="/signup" element={<AuthPage initialMode="signup" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      <BookingModal
        location={bookingLocation}
        initialSlotId={bookingState.slotId}
        onClose={() => setBookingState({ locationId: null, slotId: null })}
        onRequireAuth={() => openAuth('signin')}
      />

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ParkingProvider>
            <AppShell />
          </ParkingProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
