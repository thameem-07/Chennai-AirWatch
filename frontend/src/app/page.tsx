'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Clock,
  Database,
  ExternalLink,
  Info,
  MapPin,
  Radio,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LiveClockIST } from '@/components/LiveClockIST';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';
import { StatusBadge } from '@/components/StatusBadge';
import {
  fetchOverview,
  formatAge,
  formatUnit,
  formatValue,
  POLL_INTERVAL_MS,
} from '@/lib/api';
import type { OverviewResponse } from '@/types/api';

const POLLUTANT_TABS = [
  { code: 'pm25', label: 'PM2.5' },
  { code: 'pm10', label: 'PM10' },
  { code: 'no2', label: 'NO₂' },
  { code: 'so2', label: 'SO₂' },
  { code: 'co', label: 'CO' },
  { code: 'o3', label: 'O₃' },
];

export default function OverviewPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [compareParam, setCompareParam] = useState<string>('pm25');
  const hasDataRef = useRef(false);

  const loadData = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        setRefreshing(true);
      } else if (!hasDataRef.current) {
        setLoading(true);
      }
      setError(null);
      const res = await fetchOverview(forceRefresh);
      hasDataRef.current = true;
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the Chennai AirWatch backend API.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
    const interval = setInterval(() => {
      loadData(false);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadData]);

  const selectedComparison = data?.pollutants.find((p) => p.parameter === compareParam);
  const comparisonChartData =
    selectedComparison?.stationReadings
      .filter((sr) => sr.value !== null)
      .map((sr) => ({
        station: sr.stationShortName,
        value: sr.value as number,
        unit: sr.unit ?? '',
        status: sr.status,
        measuredAtIST: sr.measuredAtIST ?? 'Unknown',
      })) ?? [];

  return (
    <div className="space-y-6">
      {/* Page Hero Strip */}
      <section className="telemetry-surface rounded-lg border border-[#263443] bg-[#111821] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#35D399]">
              <Radio className="h-3.5 w-3.5" />
              <span>Public Government Monitoring Network · Chennai, Tamil Nadu</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-3xl">
              Chennai Environmental Overview
            </h1>
            <p className="max-w-2xl text-sm text-[#94A3B8]">
              Monitoring publicly reported air-quality measurements across Chennai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <LiveClockIST />
            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
              title="Re-query backend and OpenAQ API v3. Note: refreshing fetches the latest published upstream reading and does not trigger physical sensor sampling."
              className="inline-flex items-center gap-2 rounded-md border border-[#263443] bg-[#151F2A] px-3.5 py-1.5 text-xs font-medium text-[#F1F5F9] transition hover:border-[#35D399]/50 hover:text-[#35D399] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing…' : 'Sync Latest Data'}</span>
            </button>
          </div>
        </div>

        {/* Status Meta Strip */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#263443] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#263443] bg-[#0B0F14]/60 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
              Last API Synchronization
            </div>
            <div className="mt-1 font-mono text-xs text-[#F1F5F9]">
              {data?.lastFetchedAtIST ?? 'Not yet synchronized'}
            </div>
          </div>

          <div className="rounded-md border border-[#263443] bg-[#0B0F14]/60 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
              API Connection Status
            </div>
            <div className="mt-1 flex items-center gap-2 font-mono text-xs">
              {error ? (
                <span className="text-rose-400">BACKEND UNREACHABLE</span>
              ) : data?.apiConnectionStatus === 'online' ? (
                <span className="text-[#35D399]">ONLINE (OPENAQ V3)</span>
              ) : data?.apiConnectionStatus === 'setup_required' ? (
                <span className="text-amber-300">SETUP REQUIRED</span>
              ) : data?.apiConnectionStatus === 'degraded' ? (
                <span className="text-amber-300">PARTIAL / DEGRADED</span>
              ) : (
                <span className="text-rose-400">UPSTREAM UNAVAILABLE</span>
              )}
            </div>
          </div>

          <div className="rounded-md border border-[#263443] bg-[#0B0F14]/60 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
              Available Stations
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono text-xs text-[#F1F5F9]">
              <span className="text-base font-semibold text-[#35D399]">
                {data?.stationCounts.available ?? 0}
              </span>
              <span className="text-[#94A3B8]">
                / {data?.stationCounts.total ?? 4} reporting ({data?.stationCounts.recent ?? 0}{' '}
                recent, {data?.stationCounts.stale ?? 0} stale)
              </span>
            </div>
          </div>

          <div className="rounded-md border border-[#263443] bg-[#0B0F14]/60 px-3.5 py-2.5">
            <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
              Freshness Threshold
            </div>
            <div className="mt-1 font-mono text-xs text-[#F1F5F9]">
              ≤ {data?.freshnessThresholdMinutes ?? 120} min = RECENT
            </div>
          </div>
        </div>
      </section>

      {/* Backend connection error */}
      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <p className="font-medium">Unable to reach Chennai AirWatch backend API</p>
            <p className="mt-1 text-xs text-rose-200/80">
              {error}. Ensure the Express server is running on port 4000 (`npm run dev:backend`).
            </p>
          </div>
        </div>
      )}

      {/* Setup required banner if OPENAQ_API_KEY is not configured */}
      {data && !data.openaqConfigured && (
        <SetupRequiredBanner onRetry={() => loadData(true)} retrying={refreshing} />
      )}

      {/* Upstream warning banner if API key IS configured but upstream returned errors */}
      {data && data.openaqConfigured && data.error && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">Upstream OpenAQ API Notice</p>
            <p className="mt-0.5 text-xs text-amber-200/85">{data.error}</p>
          </div>
        </div>
      )}

      {/* 6 Pollutant Summary Cards */}
      <section aria-labelledby="pollutant-summary-heading">
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="pollutant-summary-heading"
              className="text-base font-semibold text-[#F1F5F9]"
            >
              Latest Public Pollutant Measurements
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Each card shows the latest verified reading attributed to a specific Chennai TNPCB
              station—never averaged across stations.
            </p>
          </div>
          <Link
            href="/live"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:underline"
          >
            Inspect individual stations
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-lg border border-[#263443] bg-[#151F2A] p-5"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.pollutants ?? []).map((card) => (
              <article
                key={card.parameter}
                className="flex flex-col justify-between rounded-lg border border-[#263443] bg-[#151F2A] p-5 transition hover:border-[#334659]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-[#F1F5F9]">
                        {card.displayName}
                      </h3>
                      <span className="font-mono text-[11px] uppercase text-[#94A3B8]">
                        {card.parameter}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">{card.fullName}</p>
                  </div>
                  <StatusBadge status={card.status} compact />
                </div>

                <div className="my-4 flex items-baseline gap-2">
                  <span
                    className={`font-mono text-3xl font-semibold tracking-tight ${
                      card.value === null ? 'text-[#64748B]' : 'text-[#F1F5F9]'
                    }`}
                  >
                    {formatValue(card.value)}
                  </span>
                  <span className="font-mono text-xs text-[#94A3B8]">
                    {card.value !== null ? formatUnit(card.unit) : 'Unavailable'}
                  </span>
                </div>

                <div className="space-y-1.5 border-t border-[#263443] pt-3 text-xs text-[#94A3B8]">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#60A5FA]" />
                      <span>Station</span>
                    </span>
                    <span className="font-medium text-[#F1F5F9]">
                      {card.stationShortName
                        ? `${card.stationShortName} (#${card.stationId})`
                        : 'No station reporting'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#94A3B8]" />
                      <span>Measured</span>
                    </span>
                    <span
                      className="font-mono text-[11px] text-[#F1F5F9]"
                      title={card.measuredAt ?? 'No measurement timestamp'}
                    >
                      {card.measuredAtIST
                        ? `${card.measuredAtIST} (${formatAge(card.ageMinutes)})`
                        : 'N/A'}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Station Availability Summary & Pollutant Comparison Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Station Availability Summary */}
        <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                Chennai Monitoring Stations
              </h2>
              <p className="text-xs text-[#94A3B8]">
                4 configured TNPCB / CPCB government stations
              </p>
            </div>
            <Link
              href="/stations"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#35D399] hover:underline"
            >
              Open Map
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {(data?.stations ?? []).map((st) => (
              <div
                key={st.id}
                className="rounded-md border border-[#263443] bg-[#111821] p-3.5 transition hover:border-[#334659]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium text-[#F1F5F9]">{st.shortName}</h3>
                      <span className="font-mono text-[11px] text-[#94A3B8]">ID {st.id}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">{st.name}</p>
                  </div>
                  <StatusBadge status={st.dataStatus} compact />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#263443]/80 pt-2.5 text-[11px] text-[#94A3B8]">
                  <span className="font-mono">
                    {st.latestMeasurementAtIST
                      ? `Latest: ${st.latestMeasurementAtIST}`
                      : 'No latest timestamp'}
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/live?station=${st.id}`}
                      className="inline-flex items-center gap-1 text-[#60A5FA] hover:underline"
                    >
                      <Activity className="h-3 w-3" />
                      Monitor
                    </Link>
                    <a
                      href={st.openaqExplorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#35D399]"
                    >
                      OpenAQ
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Cross-Station Pollutant Comparison */}
        <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-5 lg:col-span-7">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                Station-to-Station Measurement Comparison
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Compare latest reported concentrations across Chennai locations
              </p>
            </div>

            <div className="flex flex-wrap gap-1">
              {POLLUTANT_TABS.map((tab) => (
                <button
                  key={tab.code}
                  type="button"
                  onClick={() => setCompareParam(tab.code)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition ${
                    compareParam === tab.code
                      ? 'border border-[#35D399]/40 bg-[#35D399]/15 text-[#35D399]'
                      : 'border border-[#263443] bg-[#111821] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {comparisonChartData.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonChartData}
                  margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#263443" vertical={false} />
                  <XAxis
                    dataKey="station"
                    stroke="#94A3B8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#263443' }}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={{ stroke: '#263443' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(96, 165, 250, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#111821',
                      border: '1px solid #263443',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F1F5F9',
                    }}
                    formatter={(val: number, _name, item) => [
                      `${val} ${item?.payload?.unit ?? ''}`,
                      selectedComparison?.displayName ?? compareParam.toUpperCase(),
                    ]}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {comparisonChartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.status === 'recent' ? '#35D399' : '#F59E0B'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-52 flex-col items-center justify-center rounded-md border border-dashed border-[#263443] bg-[#0B0F14]/40 px-6 text-center">
              <Database className="mb-2 h-7 w-7 text-[#64748B]" />
              <p className="text-sm font-medium text-[#F1F5F9]">
                No {selectedComparison?.displayName ?? compareParam.toUpperCase()} comparison
                measurements available
              </p>
              <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
                {data?.openaqConfigured
                  ? 'None of the four configured Chennai TNPCB stations currently returned a valid latest measurement for this pollutant.'
                  : 'Configure OPENAQ_API_KEY in backend/.env to load authentic station measurements for comparison.'}
              </p>
            </div>
          )}

          {comparisonChartData.length > 0 && (
            <div className="mt-2 flex items-center gap-4 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#35D399]" />
                Recent reading
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                Stale reading
              </span>
            </div>
          )}

          {/* Detailed comparison table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#263443] text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-2 pr-3 font-medium">Station</th>
                  <th className="px-3 py-2 font-medium">Value</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="py-2 pl-3 text-right font-medium">Measured At (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263443]/60">
                {(selectedComparison?.stationReadings ?? []).map((row, idx) => (
                  <tr key={`${row.stationId}-${row.sensorId ?? idx}`}>
                    <td className="py-2.5 pr-3 font-medium text-[#F1F5F9]">
                      {row.stationShortName}
                      {row.sensorId && (
                        <span className="ml-1.5 font-mono text-[10px] text-[#64748B]">
                          #{row.sensorId}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#F1F5F9]">
                      {row.value !== null
                        ? `${formatValue(row.value)} ${formatUnit(row.unit)}`
                        : 'N/A'}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={row.status} compact />
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-[11px] text-[#94A3B8]">
                      {row.measuredAtIST ?? 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Methodology & Source Transparency Card */}
      <section className="rounded-lg border border-[#263443] bg-[#111821] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" />
            <div className="space-y-1 text-xs text-[#94A3B8]">
              <p className="font-medium text-[#F1F5F9]">Data Integrity & Attribution Note</p>
              <p className="leading-relaxed">
                {data?.methodologyNote ??
                  'Chennai AirWatch displays individual pollutant concentrations attributed to specific TNPCB/CPCB monitoring stations retrieved from OpenAQ API v3. Measurements are never fabricated, missing readings are never displayed as zero, and composite AQI is not approximated by averaging partial pollutants.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs">
            <Building2 className="h-4 w-4 text-[#35D399]" />
            <Link href="/about" className="font-medium text-[#35D399] hover:underline">
              Read Full Methodology →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
