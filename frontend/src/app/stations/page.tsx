'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Activity,
  Building2,
  Clock,
  Compass,
  ExternalLink,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';
import { StatusBadge } from '@/components/StatusBadge';
import {
  fetchStationReadings,
  fetchStations,
  formatUnit,
  formatValue,
} from '@/lib/api';
import type { StationReadingsResponse, StationsResponse } from '@/types/api';

const ChennaiMap = dynamic(() => import('@/components/ChennaiMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[440px] w-full items-center justify-center rounded-lg border border-[#263443] bg-[#111821] text-xs text-[#94A3B8] lg:h-[560px]">
      Loading interactive Chennai OpenStreetMap…
    </div>
  ),
});

export default function StationExplorerPage() {
  const [stationsData, setStationsData] = useState<StationsResponse | null>(null);
  const [selectedId, setSelectedId] = useState<number>(12046);
  const [selectedReadings, setSelectedReadings] = useState<StationReadingsResponse | null>(null);
  const [loadingStations, setLoadingStations] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStations = useCallback(async (forceRefresh = false) => {
    try {
      setLoadingStations(true);
      setError(null);
      const res = await fetchStations(forceRefresh);
      setStationsData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Chennai stations.');
    } finally {
      setLoadingStations(false);
    }
  }, []);

  const loadSelectedDetails = useCallback(async (stationId: number, forceRefresh = false) => {
    try {
      setLoadingDetail(true);
      const res = await fetchStationReadings(stationId, forceRefresh);
      setSelectedReadings(res);
    } catch {
      setSelectedReadings(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadStations(false);
  }, [loadStations]);

  useEffect(() => {
    loadSelectedDetails(selectedId, false);
  }, [selectedId, loadSelectedDetails]);

  const selectedSummary = stationsData?.stations.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 rounded-lg border border-[#263443] bg-[#111821] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA]">
            <MapPin className="h-3.5 w-3.5" />
            <span>Interactive Geospatial Network · OpenStreetMap + OpenAQ v3</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Chennai Station Explorer
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Inspect TNPCB / CPCB government monitoring stations across Chennai. Click a station
            marker or list item to view verified pollutants, units, and timestamps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadStations(true);
            loadSelectedDetails(selectedId, true);
          }}
          disabled={loadingStations || loadingDetail}
          className="inline-flex items-center gap-2 self-start rounded-md border border-[#263443] bg-[#151F2A] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#35D399]/50 hover:text-[#35D399] disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingStations || loadingDetail ? 'animate-spin' : ''}`}
          />
          <span>Refresh Stations</span>
        </button>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {stationsData && !stationsData.openaqConfigured && (
        <SetupRequiredBanner onRetry={() => loadStations(true)} retrying={loadingStations} />
      )}

      {/* Map + Station List Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChennaiMap
            stations={stationsData?.stations ?? []}
            selectedStationId={selectedId}
            onSelectStation={(id) => setSelectedId(id)}
          />
        </div>

        {/* Station List View */}
        <aside className="flex flex-col gap-3 lg:col-span-5">
          <div className="rounded-lg border border-[#263443] bg-[#151F2A] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Configured Stations ({stationsData?.stations.length ?? 4})
              </h2>
              <span className="font-mono text-[11px] text-[#94A3B8]">TNPCB · CPCB</span>
            </div>

            <div className="space-y-2.5">
              {(stationsData?.stations ?? []).map((st) => {
                const isSelected = st.id === selectedId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedId(st.id)}
                    className={`w-full rounded-md border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-[#35D399]/60 bg-[#1B2735]'
                        : 'border-[#263443] bg-[#111821] hover:border-[#334659]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#F1F5F9]">
                            {st.shortName}
                          </span>
                          <span className="font-mono text-[11px] text-[#94A3B8]">
                            #{st.id}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#94A3B8]">{st.locality}</p>
                      </div>
                      <StatusBadge status={st.dataStatus} compact />
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-[#94A3B8]">
                      <div className="truncate">
                        Owner: <span className="text-[#F1F5F9]">TNPCB</span>
                      </div>
                      <div className="truncate text-right font-mono">
                        {st.coordinates
                          ? `${st.coordinates.latitude.toFixed(4)}, ${st.coordinates.longitude.toFixed(4)}`
                          : 'Coords: N/A'}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between border-t border-[#263443]/70 pt-2 text-[11px] text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" />
                        {st.latestMeasurementAtIST ?? 'No latest reading'}
                      </span>
                      <span>{st.availableSensorCount} sensors</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Selected Station Details Panel */}
      <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
        <div className="flex flex-col gap-4 border-b border-[#263443] pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-[#F1F5F9]">
                {selectedReadings?.station.name ?? selectedSummary?.name ?? `Station #${selectedId}`}
              </h2>
              <StatusBadge
                status={selectedReadings?.dataStatus ?? selectedSummary?.dataStatus ?? 'unavailable'}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                Owner: {selectedReadings?.station.owner ?? selectedSummary?.owner ?? 'TNPCB'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#35D399]" />
                Provider: {selectedReadings?.station.provider ?? selectedSummary?.provider ?? 'CPCB'}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Compass className="h-3.5 w-3.5 text-[#94A3B8]" />
                {selectedReadings?.station.coordinates
                  ? `${selectedReadings.station.coordinates.latitude.toFixed(5)}°N, ${selectedReadings.station.coordinates.longitude.toFixed(5)}°E`
                  : 'GPS coordinates unavailable from OpenAQ'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/live?station=${selectedId}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#35D399]/40 bg-[#35D399]/10 px-3 py-2 text-xs font-medium text-[#35D399] transition hover:bg-[#35D399]/20"
            >
              <Activity className="h-3.5 w-3.5" />
              Open Live Monitoring
            </Link>
            <a
              href={
                selectedReadings?.station.openaqExplorerUrl ??
                `https://explore.openaq.org/locations/${selectedId}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#263443] bg-[#111821] px-3 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#60A5FA]/50 hover:text-[#60A5FA]"
            >
              <span>Open on OpenAQ Explorer</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Station Pollutants Table */}
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>
              Available Sensors & Measurements — Source:{' '}
              <strong className="text-[#F1F5F9]">OpenAQ API v3</strong>
            </span>
            <span className="font-mono">
              Last API Fetch: {selectedReadings?.lastFetchedAtIST ?? 'N/A'}
            </span>
          </div>

          {loadingDetail ? (
            <div className="h-32 animate-pulse rounded-md bg-[#111821]" />
          ) : selectedReadings && selectedReadings.allSensorReadings.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#263443] text-[11px] uppercase tracking-wider text-[#94A3B8]">
                    <th className="py-2 pr-3 font-medium">Pollutant</th>
                    <th className="px-3 py-2 font-medium">Sensor ID</th>
                    <th className="px-3 py-2 font-medium">Latest Value</th>
                    <th className="px-3 py-2 font-medium">Unit</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="py-2 pl-3 text-right font-medium">Measured At (IST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263443]/60">
                  {selectedReadings.allSensorReadings.map((m) => (
                    <tr
                      key={`${m.sensorId}-${m.parameter}`}
                      className={m.status === 'stale' ? 'bg-amber-500/5' : ''}
                    >
                      <td className="py-2.5 pr-3 font-medium text-[#F1F5F9]">
                        {m.displayName}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#94A3B8]">
                        #{m.sensorId ?? 'N/A'}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-mono ${
                          m.status === 'stale' ? 'text-amber-200' : 'text-[#F1F5F9]'
                        }`}
                      >
                        {formatValue(m.value)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#94A3B8]">
                        {m.unit ? formatUnit(m.unit) : 'N/A'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={m.status} compact />
                      </td>
                      <td
                        className="py-2.5 pl-3 text-right font-mono text-[11px] text-[#94A3B8]"
                        title={m.measuredAt ?? undefined}
                      >
                        {m.measuredAtIST ?? 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-[#263443] bg-[#0B0F14]/50 p-6 text-center text-xs text-[#94A3B8]">
              {selectedReadings?.error ??
                'No active sensor metadata returned for this station yet.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
