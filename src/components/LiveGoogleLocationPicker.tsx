import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LiveGoogleLocation } from '../utils/checkout';

const DEFAULT_CENTER = { lat: 27.7172, lng: 85.324 }; // Kathmandu / Lazimpat hospitality zone

interface LiveGoogleLocationPickerProps {
  value: LiveGoogleLocation | null;
  onChange: (next: LiveGoogleLocation | null) => void;
  error?: string;
}

function MapCameraSync({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);

  return null;
}

function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
}

export function LiveGoogleLocationPicker({
  value,
  onChange,
  error,
}: LiveGoogleLocationPickerProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>(
    value ? { lat: value.lat, lng: value.lng } : DEFAULT_CENTER,
  );

  const stampNow = () =>
    new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleRequestLiveGps = () => {
    setGeoNotice(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoNotice(
        'Browser GPS is unavailable here. Tap your exact spot on the Google Map below or confirm the map pin.',
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracyMeters = Math.round(position.coords.accuracy || 25);
        setCameraCenter({ lat, lng });
        onChange({
          lat,
          lng,
          accuracyMeters,
          capturedAt: stampNow(),
          source: 'gps',
        });
        setLocating(false);
        setGeoNotice(null);
      },
      () => {
        setLocating(false);
        setGeoNotice(
          'Location permission was not granted. You can still tap your spot on the live Google Map or click "Confirm Map Pin" below.',
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 0,
      },
    );
  };

  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    const lat = Number(latLng.lat.toFixed(6));
    const lng = Number(latLng.lng.toFixed(6));
    setCameraCenter({ lat, lng });
    setGeoNotice(null);
    onChange({
      lat,
      lng,
      capturedAt: stampNow(),
      source: 'map-pin',
    });
  };

  const handleConfirmCenterPin = () => {
    setGeoNotice(null);
    onChange({
      lat: Number(cameraCenter.lat.toFixed(6)),
      lng: Number(cameraCenter.lng.toFixed(6)),
      capturedAt: stampNow(),
      source: 'map-pin',
    });
  };

  const handleRevokeLocation = () => {
    onChange(null);
    setGeoNotice(null);
  };

  return (
    <div
      data-testid="cod-live-location-panel"
      className="rounded-2xl bg-[#FFF7ED] dark:bg-[#241A12] border border-[#EA580C]/35 dark:border-[#FB923C]/35 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
            value
              ? 'bg-[#15803D] text-white'
              : 'bg-[#EA580C] text-white'
          }`}
          aria-hidden="true"
        >
          {value ? <ShieldCheck className="w-4.5 h-4.5" /> : <ShieldAlert className="w-4.5 h-4.5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-[13px] font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            Cash on Delivery Security · Live Google Location Required
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#D6D3D1] leading-relaxed">
            Because you&apos;re ordering Cash on Delivery outside of home, please share your live
            Google Maps pin for delivery rider security. Shared only with your consent—you can
            clear it anytime.
          </p>
        </div>
      </div>

      {/* Explicit Consent Action Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="share-live-gps-btn"
          onClick={handleRequestLiveGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          {locating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{locating ? 'Locating via GPS…' : 'Share My Live Google Location'}</span>
        </button>

        <button
          type="button"
          data-testid="confirm-map-pin-btn"
          onClick={handleConfirmCenterPin}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/15 dark:border-white/15 hover:border-[#EA580C] text-[#1C1917] dark:text-[#FAF8F5] px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
          <span>Confirm Pin on Map</span>
        </button>
      </div>

      {geoNotice && (
        <p className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
          {geoNotice}
        </p>
      )}

      {/* Interactive Google Map */}
      {apiKey ? (
        <div
          data-testid="live-google-map-container"
          className="relative h-52 w-full rounded-xl overflow-hidden border border-[#1E293B]/15 dark:border-white/15 bg-[#E7E5E4] dark:bg-[#1C1917]"
        >
          <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="NP">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={cameraCenter}
              defaultZoom={15}
              gestureHandling="greedy"
              disableDefaultUI={false}
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={false}
              onClick={handleMapClick}
              onCameraChanged={(ev) => {
                if (ev.detail.center) {
                  setCameraCenter({
                    lat: ev.detail.center.lat,
                    lng: ev.detail.center.lng,
                  });
                }
              }}
              className="h-full w-full"
            >
              <MapCameraSync lat={cameraCenter.lat} lng={cameraCenter.lng} />
              {value && (
                <AdvancedMarker
                  position={{ lat: value.lat, lng: value.lng }}
                  title="Verified Live Delivery Location"
                >
                  <Pin
                    background="#EA580C"
                    borderColor="#9A3412"
                    glyphColor="#FFFFFF"
                    scale={1.15}
                  />
                </AdvancedMarker>
              )}
            </GoogleMap>
          </APIProvider>

          {!value && (
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex justify-center">
              <span className="rounded-lg bg-[#1C1917]/85 text-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium shadow-sm">
                Tap anywhere on Google Maps to drop your live delivery pin
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/12 p-3 text-xs text-[#64748B] dark:text-[#A8A29E]">
          Google Maps key is not configured yet—use &ldquo;Share My Live Google Location&rdquo; or
          &ldquo;Confirm Pin on Map&rdquo; to attach live coordinates.
        </div>
      )}

      {/* Verified Live Coordinates Summary + Revoke */}
      {value && (
        <div
          data-testid="verified-live-location-badge"
          className="rounded-xl bg-[#15803D]/12 dark:bg-[#15803D]/22 border border-[#15803D]/30 dark:border-[#4ADE80]/35 px-3 py-2.5 flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className="w-4.5 h-4.5 text-[#15803D] dark:text-[#4ADE80] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                {value.source === 'gps' ? 'Live GPS Location Verified' : 'Live Google Map Pin Verified'}
              </p>
              <p className="text-[11px] font-mono text-[#15803D] dark:text-[#4ADE80] truncate">
                {formatCoords(value.lat, value.lng)} · {value.capturedAt}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="revoke-live-location-btn"
            onClick={handleRevokeLocation}
            aria-label="Clear shared live location"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#64748B] dark:text-[#D6D3D1] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-white/60 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          data-testid="cod-live-location-error"
          className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
