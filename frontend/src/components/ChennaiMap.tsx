'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { StationSummary } from '@/types/api';

interface ChennaiMapProps {
  stations: StationSummary[];
  selectedStationId: number | null;
  onSelectStation: (stationId: number) => void;
}

const CHENNAI_CENTER: [number, number] = [13.04, 80.24];

function getStatusColor(status: StationSummary['dataStatus']): string {
  if (status === 'recent') return '#35D399';
  if (status === 'stale') return '#F59E0B';
  return '#64748B';
}

export default function ChennaiMap({
  stations,
  selectedStationId,
  onSelectStation,
}: ChennaiMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<number, { marker: L.CircleMarker; station: StationSummary }>>(
    new Map()
  );
  const hasFitBoundsRef = useRef(false);
  const onSelectRef = useRef(onSelectStation);
  onSelectRef.current = onSelectStation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: CHENNAI_CENTER,
      zoom: 11,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    // Dark OpenStreetMap-derived tile layer (CARTO Dark Matter, OSM data attribution)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      markersByIdRef.current.clear();
      hasFitBoundsRef.current = false;
    };
  }, []);

  // Rebuild markers only when stations array updates (never on selection click)
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();

    // Strictly plot ONLY stations that have verified coordinates from OpenAQ metadata
    const plottable = stations.filter(
      (s) =>
        s.coordinates !== null &&
        typeof s.coordinates.latitude === 'number' &&
        typeof s.coordinates.longitude === 'number'
    );

    const bounds: [number, number][] = [];

    for (const station of plottable) {
      const { latitude, longitude } = station.coordinates!;
      bounds.push([latitude, longitude]);

      const color = getStatusColor(station.dataStatus);
      const isSelected = station.id === selectedStationId;

      const marker = L.circleMarker([latitude, longitude], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? '#F1F5F9' : color,
        weight: isSelected ? 2.5 : 2,
        fillColor: color,
        fillOpacity: isSelected ? 0.95 : 0.75,
      });

      marker.bindPopup(
        `<div style="min-width:210px">
          <div style="font-weight:600;font-size:13px;color:#F1F5F9">${station.shortName}</div>
          <div style="font-size:11px;color:#94A3B8;margin-top:2px">${station.name}</div>
          <div style="margin-top:8px;font-size:11px;color:#94A3B8;line-height:1.5">
            <div><strong style="color:#F1F5F9">Status:</strong> ${station.dataStatus.toUpperCase()}</div>
            <div><strong style="color:#F1F5F9">Coords:</strong> ${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E</div>
            <div><strong style="color:#F1F5F9">Owner:</strong> ${station.owner}</div>
            <div><strong style="color:#F1F5F9">Latest:</strong> ${station.latestMeasurementAtIST ?? 'N/A'}</div>
          </div>
        </div>`
      );

      marker.on('click', () => {
        onSelectRef.current(station.id);
      });

      marker.addTo(layer);
      markersByIdRef.current.set(station.id, { marker, station });
    }

    if (!hasFitBoundsRef.current && bounds.length > 0) {
      hasFitBoundsRef.current = true;
      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
      } else {
        map.setView(bounds[0], 13);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stations]);

  // Update marker highlight & open popup smoothly on selection without resetting zoom
  useEffect(() => {
    for (const [id, entry] of markersByIdRef.current.entries()) {
      const color = getStatusColor(entry.station.dataStatus);
      const isSelected = id === selectedStationId;
      entry.marker.setStyle({
        radius: isSelected ? 11 : 8,
        color: isSelected ? '#F1F5F9' : color,
        weight: isSelected ? 2.5 : 2,
        fillColor: color,
        fillOpacity: isSelected ? 0.95 : 0.75,
      });
      if (isSelected) {
        entry.marker.bringToFront();
        entry.marker.openPopup();
      }
    }
  }, [selectedStationId]);

  const plottedCount = stations.filter((s) => s.coordinates !== null).length;

  return (
    <div className="relative h-[360px] w-full overflow-hidden rounded-lg border border-[#263443] bg-[#0B0F14] sm:h-[440px] lg:h-[560px]">
      <div ref={containerRef} className="h-full w-full" />

      {plottedCount === 0 && (
        <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[400] flex justify-center">
          <div className="pointer-events-auto max-w-lg rounded-md border border-amber-500/40 bg-[#111821]/95 px-4 py-3 text-xs text-[#F1F5F9] shadow-xl backdrop-blur">
            <p className="font-semibold text-amber-300">
              No OpenAQ Station Coordinates Available to Plot
            </p>
            <p className="mt-1 leading-relaxed text-[#94A3B8]">
              Chennai AirWatch obtains station GPS coordinates dynamically from OpenAQ API v3
              metadata and never places fabricated map markers. Once{' '}
              <code className="font-mono text-[#35D399]">OPENAQ_API_KEY</code> is configured and
              station metadata loads, verified TNPCB station markers will appear here.
            </p>
          </div>
        </div>
      )}

      {/* Map Legend */}
      <div className="absolute right-3 top-3 z-[400] rounded-md border border-[#263443] bg-[#111821]/90 px-3 py-2 text-[11px] backdrop-blur">
        <div className="mb-1 font-medium text-[#F1F5F9]">Station Status</div>
        <div className="space-y-1 text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#35D399]" />
            <span>Recent</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span>Stale</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
            <span>Unavailable</span>
          </div>
        </div>
      </div>
    </div>
  );
}
