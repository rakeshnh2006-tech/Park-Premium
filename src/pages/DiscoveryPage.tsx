import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { List, Map as MapIcon, Radio, Search, SlidersHorizontal, X } from 'lucide-react';
import { ParkingMap } from '../components/map/ParkingMap';
import { FilterBar } from '../components/parking/FilterBar';
import { ParkingCard } from '../components/parking/ParkingCard';
import { ParkingInfoPanel } from '../components/parking/ParkingInfoPanel';
import { ParkingCardSkeleton } from '../components/ui/Skeleton';
import { useParking } from '../context/ParkingContext';
import { formatTimeAgo } from '../lib/format';
import type { AvailabilityFilter, PriceFilter, SortOption } from '../types/parking';

interface DiscoveryPageProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onBookLocation: (locationId: string) => void;
}

export const DiscoveryPage: React.FC<DiscoveryPageProps> = ({
  searchQuery,
  onSearchChange,
  onBookLocation,
}) => {
  const navigate = useNavigate();
  const {
    locations,
    loading,
    error,
    isDemoMode,
    userCoords,
    locationPermission,
    requestUserLocation,
    lastUpdatedAt,
    refreshData,
  } = useParking();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [price, setPrice] = useState<PriceFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('availability');
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = locations.filter((loc) => {
      if (!loc.is_active) return false;
      if (q) {
        const matches =
          loc.name.toLowerCase().includes(q) ||
          loc.address.toLowerCase().includes(q) ||
          loc.city.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (availability === 'available_only' && loc.available_slots === 0) return false;
      if (availability === 'good' && loc.availability_level !== 'good') return false;
      if (availability === 'limited' && loc.availability_level !== 'limited') return false;

      if (price === 'under_50' && loc.hourly_rate >= 50) return false;
      if (price === '50_to_100' && (loc.hourly_rate < 50 || loc.hourly_rate > 100)) return false;
      if (price === 'over_100' && loc.hourly_rate <= 100) return false;

      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'nearest' && a.distance_km !== null && b.distance_km !== null) {
        return a.distance_km - b.distance_km;
      }
      if (sortBy === 'price_asc') return a.hourly_rate - b.hourly_rate;
      if (sortBy === 'price_desc') return b.hourly_rate - a.hourly_rate;
      return b.available_slots - a.available_slots;
    });

    return list;
  }, [locations, searchQuery, availability, price, sortBy]);

  const totalFree = useMemo(
    () => filteredLocations.reduce((sum, l) => sum + l.available_slots, 0),
    [filteredLocations]
  );

  const selectedLocation = useMemo(
    () => filteredLocations.find((l) => l.id === selectedId) ?? null,
    [filteredLocations, selectedId]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 || availability !== 'all' || price !== 'all';

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setFocusTrigger((n) => n + 1);
  };

  const handleClearAll = () => {
    onSearchChange('');
    setAvailability('all');
    setPrice('all');
    setSortBy('availability');
  };

  return (
    <div className="relative flex h-[calc(100vh-4rem)] w-full overflow-hidden bg-[#F7F7F8]">
      {/* Left Sidebar (Desktop always visible / collapsible on tablet / view-toggle on mobile) */}
      <aside
        className={`z-[700] flex h-full w-full flex-col border-r border-neutral-200 bg-[#F7F7F8] transition-all duration-200 md:w-[376px] md:shrink-0 lg:w-[404px] ${
          mobileView === 'list' ? 'flex' : 'hidden md:flex'
        } ${sidebarOpen ? '' : 'md:hidden'}`}
      >
        {/* Search & Filters header */}
        <div className="shrink-0 space-y-3 border-b border-neutral-200/80 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-[17px] font-bold tracking-[-0.02em] text-[#171717]">
                Find parking nearby
              </h1>
              <p className="mt-0.5 text-xs text-[#737373]">
                {loading
                  ? 'Checking bay availability...'
                  : `${filteredLocations.length} locations · ${totalFree} free bays`}
                {isDemoMode && ' (simulated)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="hidden rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-[#171717] md:inline-flex lg:hidden"
              title="Collapse sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Search input (shown inside sidebar on mobile/tablet where TopNav input is hidden) */}
          <div className="relative lg:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name or address..."
              className="h-9.5 w-full rounded-lg border border-neutral-200 bg-[#F7F7F8] pr-8 pl-9 text-sm text-[#171717] placeholder:text-[#737373] focus:border-[#171717] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-neutral-400 hover:text-neutral-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <FilterBar
            availability={availability}
            onAvailabilityChange={setAvailability}
            price={price}
            onPriceChange={setPrice}
            sortBy={sortBy}
            onSortChange={setSortBy}
            hasUserCoords={Boolean(userCoords)}
            onClearAll={handleClearAll}
            hasActiveFilters={hasActiveFilters}
          />
        </div>

        {/* Demo / simulated data disclosure strip */}
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200/70 bg-neutral-50 px-4 py-1.5 text-[11px] text-[#737373]">
          <span className="inline-flex items-center gap-1.5">
            <Radio className="h-3 w-3 text-[#FF7900]" />
            {isDemoMode
              ? 'Demonstration data · Simulated sensor readings'
              : 'Live occupancy · Simulated IoT sensors'}
          </span>
          {lastUpdatedAt && (
            <span className="tabular-nums">{formatTimeAgo(lastUpdatedAt)}</span>
          )}
        </div>

        {/* Parking Cards List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
              <p className="font-semibold">Unable to load parking locations</p>
              <p className="mt-1">{error}</p>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="mt-2 font-semibold underline hover:text-red-900"
              >
                Try again
              </button>
            </div>
          )}

          {loading ? (
            <>
              <ParkingCardSkeleton />
              <ParkingCardSkeleton />
              <ParkingCardSkeleton />
              <ParkingCardSkeleton />
            </>
          ) : filteredLocations.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-[#737373]">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#171717]">
                No parking matches your filters
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#737373]">
                Try broadening your search terms, price bracket, or availability filter.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="mt-4 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            filteredLocations.map((loc) => (
              <ParkingCard
                key={loc.id}
                location={loc}
                selected={loc.id === selectedId}
                onSelect={() => {
                  handleSelect(loc.id);
                  if (mobileView === 'list') setMobileView('map');
                }}
                onViewDetails={() => navigate(`/locations/${loc.id}`)}
                onBookNow={() => onBookLocation(loc.id)}
              />
            ))
          )}
        </div>
      </aside>

      {/* Main Interactive Map Container */}
      <main
        className={`relative flex-1 ${
          mobileView === 'map' ? 'block' : 'hidden md:block'
        }`}
      >
        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="absolute top-4 left-4 z-[550] hidden h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-semibold text-[#171717] shadow-sm hover:bg-neutral-50 md:inline-flex"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF7900]" />
            Show list ({filteredLocations.length})
          </button>
        )}

        <ParkingMap
          locations={filteredLocations}
          selectedId={selectedId}
          onSelectLocation={(id) => {
            setSelectedId(id);
            setFocusTrigger((n) => n + 1);
          }}
          userCoords={userCoords}
          locationPermission={locationPermission}
          onRequestLocation={requestUserLocation}
          focusTrigger={focusTrigger}
        />

        {/* Selected Parking Popup / Mobile Bottom Sheet */}
        <AnimatePresence>
          {selectedLocation && (
            <ParkingInfoPanel
              key={selectedLocation.id}
              location={selectedLocation}
              onClose={() => setSelectedId(null)}
              onViewDetails={() => navigate(`/locations/${selectedLocation.id}`)}
              onBookNow={() => onBookLocation(selectedLocation.id)}
            />
          )}
        </AnimatePresence>

        {/* Subtle attribution note on mobile list toggle */}
      </main>

      {/* Mobile floating view toggle (Map <-> List) */}
      <div className="pointer-events-none fixed right-0 bottom-5 left-0 z-[800] flex justify-center md:hidden">
        {!(mobileView === 'map' && selectedLocation) && (
          <button
            type="button"
            onClick={() => setMobileView((v) => (v === 'map' ? 'list' : 'map'))}
            className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-semibold text-white shadow-xl"
          >
            {mobileView === 'map' ? (
              <>
                <List className="h-4 w-4 text-[#FF7900]" />
                List ({filteredLocations.length})
              </>
            ) : (
              <>
                <MapIcon className="h-4 w-4 text-[#FF7900]" />
                Map view
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
