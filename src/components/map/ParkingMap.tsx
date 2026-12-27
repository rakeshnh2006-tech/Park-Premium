import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, RotateCcw } from 'lucide-react';
import { formatCurrency } from '../../lib/format';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM } from '../../lib/supabase';
import type { LatLng, ParkingLocationWithStats } from '../../types/parking';

interface ParkingMapProps {
  locations: ParkingLocationWithStats[];
  selectedId: string | null;
  onSelectLocation: (id: string) => void;
  userCoords: LatLng | null;
  locationPermission: 'prompt' | 'granted' | 'denied' | 'unsupported';
  onRequestLocation: () => void;
  focusTrigger?: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const ParkingMap: React.FC<ParkingMapProps> = ({
  locations,
  selectedId,
  onSelectLocation,
  userCoords,
  locationPermission,
  onRequestLocation,
  focusTrigger = 0,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
      zoom: DEFAULT_MAP_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    mapRef.current = map;

    // Ensure proper layout after container animates/mounts
    const timer = window.setTimeout(() => map.invalidateSize(), 180);

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      markersRef.current.clear();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync parking location markers whenever data or selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set(locations.map((l) => l.id));

    // Remove deleted / filtered-out markers
    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    // Add or update markers
    locations.forEach((loc) => {
      const isSelected = loc.id === selectedId;
      const levelClass = `is-${loc.availability_level}`;
      const selectedClass = isSelected ? 'is-selected' : '';
      const slotLabel =
        loc.available_slots === 0 ? 'Full' : `${loc.available_slots}`;

      const icon = L.divIcon({
        className: 'parksmart-marker-icon',
        html: `
          <button type="button" class="parksmart-pin ${levelClass} ${selectedClass}" aria-label="${escapeHtml(loc.name)}, ${loc.available_slots} available slots, ${formatCurrency(loc.hourly_rate)} per hour">
            <span class="parksmart-pin-dot ${levelClass}"></span>
            <span class="parksmart-pin-price">${formatCurrency(loc.hourly_rate)}</span>
            <span class="parksmart-pin-slots">${slotLabel}</span>
            <span class="parksmart-pin-name">${escapeHtml(loc.name)}</span>
          </button>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const existing = markersRef.current.get(loc.id);
      if (existing) {
        existing.setLatLng([loc.latitude, loc.longitude]);
        existing.setIcon(icon);
        existing.setZIndexOffset(isSelected ? 1000 : loc.availability_level === 'good' ? 200 : 100);
      } else {
        const marker = L.marker([loc.latitude, loc.longitude], {
          icon,
          zIndexOffset: isSelected ? 1000 : 100,
          keyboard: true,
        }).addTo(map);

        marker.on('click', () => {
          onSelectRef.current(loc.id);
        });

        marker.bindTooltip(
          `<div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.35;padding:2px 2px;">
            <strong style="color:#171717;display:block;">${escapeHtml(loc.name)}</strong>
            <span style="color:#525252;">${loc.available_slots} / ${loc.total_slots} free · ${formatCurrency(loc.hourly_rate)}/hr</span>
          </div>`,
          {
            direction: 'top',
            offset: [0, -34],
            opacity: 0.96,
          }
        );

        markersRef.current.set(loc.id, marker);
      }
    });
  }, [locations, selectedId]);

  // Smoothly pan/focus map when selectedId changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const loc = locations.find((l) => l.id === selectedId);
    if (!loc) return;

    map.flyTo([loc.latitude, loc.longitude], Math.max(map.getZoom(), 14), {
      duration: 0.55,
      easeLinearity: 0.25,
    });
  }, [selectedId, focusTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

  // Show user location marker only after permission is granted
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userCoords) {
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      return;
    }

    const userIcon = L.divIcon({
      className: 'parksmart-marker-icon',
      html: `<div class="parksmart-user-marker" title="Your current location"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userCoords.lat, userCoords.lng]);
    } else {
      userMarkerRef.current = L.marker([userCoords.lat, userCoords.lng], {
        icon: userIcon,
        zIndexOffset: 500,
      })
        .addTo(map)
        .bindTooltip('Your location', { direction: 'top', offset: [0, -10] });
    }
  }, [userCoords]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], DEFAULT_MAP_ZOOM, {
      duration: 0.5,
    });
  };

  const handleLocateClick = () => {
    if (userCoords && mapRef.current) {
      mapRef.current.flyTo([userCoords.lat, userCoords.lng], 14, { duration: 0.5 });
      return;
    }
    onRequestLocation();
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#eff1f3]">
      <div
        ref={containerRef}
        className="parksmart-leaflet-map h-full w-full"
        aria-label="Interactive parking locations map"
      />

      {/* Top-right compact map controls */}
      <div className="pointer-events-none absolute top-4 right-4 z-[500] flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={handleResetView}
          className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-[#171717] shadow-sm transition-colors hover:border-neutral-300 hover:bg-neutral-50"
          title="Return to default map view"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#737373]" />
          Reset view
        </button>

        {locationPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={handleLocateClick}
            className={`pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium shadow-sm transition-colors ${
              userCoords
                ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                : 'border-neutral-200 bg-white text-[#171717] hover:border-neutral-300 hover:bg-neutral-50'
            }`}
            title={
              locationPermission === 'denied'
                ? 'Location access denied in browser settings'
                : 'Show your current location'
            }
          >
            <Crosshair className="h-3.5 w-3.5" />
            {userCoords ? 'My location' : 'Use location'}
          </button>
        )}
      </div>

      {/* Bottom-left availability legend */}
      <div className="pointer-events-none absolute bottom-5 left-4 z-[500] hidden sm:block">
        <div className="pointer-events-auto inline-flex items-center gap-3.5 rounded-full border border-neutral-200/90 bg-white/95 px-3.5 py-2 text-[11px] font-medium text-[#171717] shadow-sm backdrop-blur-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
            Good
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF7900]" />
            Limited
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
            Full
          </span>
        </div>
      </div>
    </div>
  );
};
