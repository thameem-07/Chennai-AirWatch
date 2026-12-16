'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Database,
  ExternalLink,
  Info,
  RefreshCw,
} from 'lucide-react';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';
import { StatusBadge } from '@/components/StatusBadge';
import {
  CONFIGURED_STATIONS_LIST,
  fetchHealth,
  fetchStationReadings,
  formatAge,
  formatUnit,
  formatValue,
  POLL_INTERVAL_MS,
} from '@/lib/api';
import type { NormalizedMeasurement, StationReadingsResponse } from '@/types/api';

const PARAMETER_SORT_ORDER: Record<string, number> = {
  pm25: 1,
  pm10: 2,
  no2: 3,
  so2: 4,
  co: 5,
  o3: 6,
  no: 7,
  nox: 8,
  temperature: 9,
  relativehumidity: 10,
  rh: 10,
  windspeed: 11,
  winddirection: 12,
};

function sortMeasurements(list: NormalizedMeasurement[]): NormalizedMeasurement[] {
  return [...list].sort((a, b) => {
    const rankA = PARAMETER_SORT_ORDER[a.parameter] ?? 99;
    const rankB = PARAMETER_SORT_ORDER[b.parameter] ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return a.displayName.localeCompare(b.displayName);
  });
}

function LiveMonitoringContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = Number(searchParams.get('station'));
  const validFromUrl = CONFIGURED_STATIONS_LIST.some((s) => s.id === initialParam)
    ? initialParam
    : 12046;

  const [selectedStationId, setSelectedStationId] = useState<number>(validFromUrl);
  const [data, setData] = useState<StationReadingsResponse | null>(null);
  const [openaqConfigured, setOpenaqConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Sync if URL query parameter changes (e.g. navigating from Overview or Station Explorer)
  useEffect(() => {
    if (validFromUrl !== selectedStationId && searchParams.get('station')) {
      setSelectedStationId(validFromUrl);
    }
  }, [validFromUrl, selectedStationId, searchParams]);

  const handleSelectStation = (stationId: number) => {
    setSelectedStationId(stationId);
    router.replace(`/live?station=${stationId}`, { scroll: false });
  };

  const loadStation = useCallback(async (stationId: number, forceRefresh = false) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const [health, readings] = await Promise.all([
        fetchHealth(controller.signal).catch(() => null),
        fetchStationReadings(stationId, forceRefresh, controller.signal),
      ]);

      if (controller.signal.aborted) return;
      if (health) setOpenaqConfigured(health.openaq.configured);
      setData(readings);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to retrieve station measurements from backend API.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadStation(selectedStationId, false);
    const interval = setInterval(() => {
      loadStation(selectedStationId, false);
    }, POLL_INTERVAL_MS);
    return () => {
      clearInterval(interval);
      abortRef.current?.abort();
    };
  }, [selectedStationId, loadStation]);

  // Strictly display ONLY parameters actually reported by that station, ordered logically
  const reportedSensors = useMemo(
    () => sortMeasurements(data?.allSensorReadings ?? []),
    [data]
  );

  // Core pollutants not reported by this specific station (e.g., CO & O3 on Arumbakkam)
  const unreportedCorePollutants = useMemo(
    () =>
      (data?.measurements ?? []).filter(
        (m) => !m.reportedByStation && m.status === 'unavailable'
      ),
    [data]
  );

  const staleSensors = useMemo(
    () => reportedSensors.filter((s) => s.status === 'stale'),
    [reportedSensors]
  );

  const isSwitchingStation = loading && data !== null && data.station.id !== selectedStationId;

  return (
    <div className="space-y-6">
      {/* Header & Station Selector */}
      <section className="rounded-lg border border-[#263443] bg-[#111821] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#35D399]">
              <Activity className="h-3.5 w-3.5" />
              <span>Station Telemetry Inspector · Government Monitor Data</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F1F5F9]">
              Live Station Monitoring
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Select a Chennai TNPCB monitoring station to inspect only the parameters actually
              reported by its government instruments.
            </p>
          </div>

          <div className="flex flex-col items-start gap-1.5 lg:items-end">
            <button
              type="button"
              onClick={() => loadStation(selectedStationId, true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-2 rounded-md border border-[#263443] bg-[#151F2A] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#35D399]/50 hover:text-[#35D399] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing || loading ? 'animate-spin' : ''}`}
              />
              <span>{refreshing ? 'Checking OpenAQ…' : 'Refresh Measurements'}</span>
            </button>
            <span className="text-[11px] text-[#64748B]">
              Queries latest published OpenAQ records — does not trigger physical sensor sampling.
            </span>
          </div>
        </div>

        {/* Station Selector Pills */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#263443] pt-4 sm:grid-cols-4">
          {CONFIGURED_STATIONS_LIST.map((st) => {
            const active = st.id === selectedStationId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelectStation(st.id)}
                className={`rounded-md border px-3.5 py-3 text-left transition ${
                  active
                    ? 'border-[#35D399]/60 bg-[#151F2A] text-[#F1F5F9]'
                    : 'border-[#263443] bg-[#0B0F14]/60 text-[#94A3B8] hover:border-[#334659] hover:text-[#F1F5F9]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{st.shortName}</span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      active ? 'bg-[#35D399]' : 'bg-[#263443]'
                    }`}
                  />
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                  OpenAQ #{st.id}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {!openaqConfigured && (
        <SetupRequiredBanner
          onRetry={() => loadStation(selectedStationId, true)}
          retrying={refreshing}
        />
      )}

      {/* Selected Station Metadata Bar */}
      {data && (
        <section
          className={`rounded-lg border border-[#263443] bg-[#151F2A] p-5 transition-opacity ${
            isSwitchingStation ? 'opacity-60' : 'opacity-100'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-semibold text-[#F1F5F9]">{data.station.name}</h2>
                <StatusBadge status={data.dataStatus} />
                {data.isCached && (
                  <span className="rounded border border-[#60A5FA]/30 bg-[#60A5FA]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#60A5FA]">
                    CACHED RESPONSE
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {data.station.owner} · Provider: {data.station.provider} · Instrument:{' '}
                {data.station.instrumentType}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/analytics?station=${data.station.id}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#263443] bg-[#111821] px-3 py-1.5 text-xs font-medium text-[#60A5FA] hover:border-[#60A5FA]/50"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                View History
              </Link>
              <a
                href={data.station.openaqExplorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#263443] bg-[#111821] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#35D399]"
              >
                OpenAQ Page
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Separate Measurement Timestamp vs API Fetch Timestamp */}
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#263443] pt-4 sm:grid-cols-3">
            <div className="rounded border border-[#263443] bg-[#111821] px-3 py-2">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Latest Sensor Measurement
              </div>
              <div className="mt-1 font-mono text-xs text-[#F1F5F9]">
                {data.latestMeasurementAtIST ?? 'Unavailable'}
              </div>
            </div>
            <div className="rounded border border-[#263443] bg-[#111821] px-3 py-2">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Last Successful API Fetch
              </div>
              <div className="mt-1 font-mono text-xs text-[#F1F5F9]">
                {data.lastFetchedAtIST ?? 'Not yet fetched'}
              </div>
            </div>
            <div className="rounded border border-[#263443] bg-[#111821] px-3 py-2">
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Freshness Rule
              </div>
              <div className="mt-1 font-mono text-xs text-[#F1F5F9]">
                ≤ {data.freshnessThresholdMinutes} min = Recent · &gt;{' '}
                {data.freshnessThresholdMinutes} min = Stale
              </div>
            </div>
          </div>

          {/* Station-wide stale warning */}
          {data.dataStatus === 'stale' && (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <strong className="font-semibold">Stale Data Warning:</strong> The most recent
                upstream measurement for this station is older than{' '}
                {data.freshnessThresholdMinutes} minutes. Government CPCB/TNPCB feeds may
                experience reporting delays or maintenance windows.
              </div>
            </div>
          )}

          {/* Individual stale sensors notice on an otherwise-recent station */}
          {data.dataStatus === 'recent' && staleSensors.length > 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <strong className="font-semibold">
                  {staleSensors.length} Individual Stale{' '}
                  {staleSensors.length === 1 ? 'Sensor' : 'Sensors'} Detected:
                </strong>{' '}
                {staleSensors.map((s) => s.displayName).join(', ')}{' '}
                {staleSensors.length === 1 ? 'has' : 'have'} not updated within the{' '}
                {data.freshnessThresholdMinutes}-minute freshness threshold and{' '}
                {staleSensors.length === 1 ? 'is' : 'are'} individually flagged{' '}
                <span className="font-mono text-amber-300">STALE</span> below.
              </div>
            </div>
          )}

          {/* Upstream error notice when serving cached fallback or unavailable */}
          {openaqConfigured && data.error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div>{data.error}</div>
            </div>
          )}

          {/* Multiple sensors note */}
          {data.hasMultipleSensorsForSameParameter && (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-[#60A5FA]/30 bg-[#60A5FA]/10 p-3 text-xs text-blue-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" />
              <span>
                This station has multiple OpenAQ sensors measuring the same pollutant. Each sensor
                is shown separately with its own Sensor ID and native measurement unit so
                incompatible units are never silently merged.
              </span>
            </div>
          )}
        </section>
      )}

      {/* Individual Pollutant Cards (ONLY parameters reported by the station) */}
      <section aria-label="Reported sensor measurements">
        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-lg border border-[#263443] bg-[#151F2A]"
              />
            ))}
          </div>
        ) : reportedSensors.length > 0 ? (
          <div
            className={`grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${
              isSwitchingStation ? 'opacity-50' : 'opacity-100'
            }`}
          >
            {reportedSensors.map((sensor) => {
              const isStale = sensor.status === 'stale';
              return (
                <article
                  key={`${sensor.sensorId}-${sensor.parameter}`}
                  className={`flex flex-col justify-between rounded-lg border bg-[#151F2A] p-5 ${
                    isStale ? 'border-amber-500/45' : 'border-[#263443]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#F1F5F9]">
                        {sensor.displayName}
                      </h3>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        Parameter: {sensor.parameter} · Sensor #{sensor.sensorId ?? 'N/A'}
                      </p>
                    </div>
                    <StatusBadge status={sensor.status} compact />
                  </div>

                  <div className="my-5 flex items-baseline gap-2">
                    <span
                      className={`font-mono text-3xl font-semibold ${
                        sensor.value === null
                          ? 'text-[#64748B]'
                          : isStale
                            ? 'text-amber-200'
                            : 'text-[#F1F5F9]'
                      }`}
                    >
                      {formatValue(sensor.value)}
                    </span>
                    <span className="font-mono text-xs text-[#94A3B8]">
                      {sensor.value !== null ? formatUnit(sensor.unit) : 'Unavailable'}
                    </span>
                  </div>

                  {isStale && (
                    <div className="mb-3 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                      Stale reading — last updated {formatAge(sensor.ageMinutes)} (threshold:{' '}
                      {data?.freshnessThresholdMinutes ?? 120}m)
                    </div>
                  )}

                  <div className="space-y-1.5 border-t border-[#263443] pt-3 text-[11px] text-[#94A3B8]">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Measured (IST)
                      </span>
                      <span className="font-mono text-[#F1F5F9]">
                        {sensor.measuredAtIST ?? 'N/A'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span>Measured (UTC)</span>
                      <span className="font-mono text-[#64748B]">
                        {sensor.measuredAt ?? 'N/A'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span>Age</span>
                      <span
                        className={`font-mono ${isStale ? 'text-amber-300' : 'text-[#94A3B8]'}`}
                      >
                        {formatAge(sensor.ageMinutes)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#263443] bg-[#151F2A]/60 px-6 py-14 text-center">
            <Database className="mb-3 h-8 w-8 text-[#64748B]" />
            <h3 className="text-base font-semibold text-[#F1F5F9]">
              No Reported Sensor Measurements Currently Available
            </h3>
            <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-[#94A3B8]">
              {openaqConfigured
                ? 'This monitoring station did not return active sensor readings from OpenAQ API v3. Chennai AirWatch displays unavailable states transparently and never substitutes zeros or simulated readings.'
                : 'Configure OPENAQ_API_KEY in backend/.env to dynamically retrieve the exact sensor inventory and latest measurements for this Chennai TNPCB monitoring station.'}
            </p>
          </div>
        )}
      </section>

      {/* Transparent notice for core pollutants NOT reported by this station */}
      {reportedSensors.length > 0 && unreportedCorePollutants.length > 0 && (
        <section className="rounded-lg border border-[#263443] bg-[#111821] p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
            <Info className="h-4 w-4 text-[#60A5FA]" />
            <span>Core Pollutants Not Reported by {data?.station.shortName}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unreportedCorePollutants.map((m) => (
              <div
                key={m.parameter}
                className="inline-flex items-center gap-2 rounded-md border border-[#263443] bg-[#151F2A] px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-[#F1F5F9]">{m.displayName}</span>
                <span className="font-mono text-[#64748B]">N/A</span>
                <StatusBadge status="unavailable" compact />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-[#94A3B8]">
            These parameters are absent from this station&apos;s OpenAQ sensor inventory and are
            displayed as unavailable—never replaced with zero or synthetic estimates.
          </p>
        </section>
      )}
    </div>
  );
}

export default function LiveMonitoringPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-lg border border-[#263443] bg-[#151F2A]" />
      }
    >
      <LiveMonitoringContent />
    </Suspense>
  );
}
