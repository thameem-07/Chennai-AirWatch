'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  BarChart3,
  Database,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';
import { StatusBadge } from '@/components/StatusBadge';
import {
  CONFIGURED_STATIONS_LIST,
  fetchHealth,
  fetchStationHistory,
  formatUnit,
  formatValue,
} from '@/lib/api';
import type { HistoryResponse } from '@/types/api';

const POLLUTANTS = [
  { code: 'pm25', label: 'PM2.5' },
  { code: 'pm10', label: 'PM10' },
  { code: 'no2', label: 'NO₂' },
  { code: 'so2', label: 'SO₂' },
  { code: 'co', label: 'CO' },
  { code: 'o3', label: 'O₃' },
];

const RANGES: Array<{ value: '24h' | '7d' | '30d'; label: string }> = [
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
];

function shortTimeLabel(isoUtc: string, range: '24h' | '7d' | '30d'): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  if (range === '24h') {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    hour12: false,
  }).format(date);
}

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const initialStation = Number(searchParams.get('station'));
  const validStation = CONFIGURED_STATIONS_LIST.some((s) => s.id === initialStation)
    ? initialStation
    : 12046;

  const [stationId, setStationId] = useState<number>(validStation);
  const [parameter, setParameter] = useState<string>('pm25');
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('24h');
  const [compareIds, setCompareIds] = useState<number[]>(() =>
    validStation === 12046 ? [12046, 11581] : [validStation, 12046]
  );

  const [openaqConfigured, setOpenaqConfigured] = useState<boolean>(true);
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [comparisons, setComparisons] = useState<HistoryResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (forceRefresh = false) => {
      try {
        setLoading(true);
        setError(null);

        const health = await fetchHealth().catch(() => null);
        if (health) setOpenaqConfigured(health.openaq.configured);

        const uniqueCompareIds = Array.from(new Set([stationId, ...compareIds]));
        const responses = await Promise.all(
          uniqueCompareIds.map((id) =>
            fetchStationHistory(id, { parameter, range, refresh: forceRefresh })
          )
        );

        const primary = responses.find((r) => r.station.id === stationId) ?? responses[0] ?? null;
        setHistory(primary);
        setComparisons(responses.filter((r) => compareIds.includes(r.station.id)));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve historical analytics from backend API.'
        );
      } finally {
        setLoading(false);
      }
    },
    [stationId, parameter, range, compareIds]
  );

  useEffect(() => {
    loadAnalytics(false);
  }, [loadAnalytics]);

  const toggleCompareStation = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const trendChartData = (history?.points ?? []).map((pt) => ({
    label: shortTimeLabel(pt.periodEndUtc, range),
    periodEndIST: pt.periodEndIST,
    value: pt.isGap ? null : pt.value,
    min: pt.min,
    max: pt.max,
    isGap: pt.isGap,
  }));

  const validTableRows = (history?.points ?? [])
    .filter((p) => !p.isGap && p.value !== null)
    .slice()
    .reverse();

  const comparisonBarData = comparisons
    .filter((c) => c.statistics.validCount > 0)
    .map((c) => ({
      station: c.station.shortName,
      avg: c.statistics.avg,
      min: c.statistics.min,
      max: c.statistics.max,
      unit: c.unit ?? '',
    }));

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <section className="rounded-lg border border-[#263443] bg-[#111821] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA]">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Historical Hourly Trends · OpenAQ /v3/sensors/{'{sensorId}'}/hours</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F1F5F9]">
              Historical Air Quality Analytics
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Explore real precomputed hourly measurements from Chennai government sensors. Chart
              gaps are preserved honestly and never interpolated.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadAnalytics(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 self-start rounded-md border border-[#263443] bg-[#151F2A] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#35D399]/50 hover:text-[#35D399] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload History</span>
          </button>
        </div>

        {/* Selectors */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#263443] pt-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="analytics-station"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]"
            >
              Primary Station
            </label>
            <select
              id="analytics-station"
              value={stationId}
              onChange={(e) => setStationId(Number(e.target.value))}
              className="w-full rounded-md border border-[#263443] bg-[#151F2A] px-3 py-2 text-xs text-[#F1F5F9] focus:border-[#35D399] focus:outline-none"
            >
              {CONFIGURED_STATIONS_LIST.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName} (#{s.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              Pollutant
            </span>
            <div className="flex flex-wrap gap-1.5">
              {POLLUTANTS.map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => setParameter(p.code)}
                  className={`rounded-md border px-2.5 py-1.5 font-mono text-xs transition ${
                    parameter === p.code
                      ? 'border-[#35D399]/50 bg-[#35D399]/15 text-[#35D399]'
                      : 'border-[#263443] bg-[#151F2A] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              Time Range
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {RANGES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRange(r.value)}
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                    range === r.value
                      ? 'border-[#60A5FA]/50 bg-[#60A5FA]/15 text-[#60A5FA]'
                      : 'border-[#263443] bg-[#151F2A] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {r.label.replace('Last ', '')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {!openaqConfigured && (
        <SetupRequiredBanner onRetry={() => loadAnalytics(true)} retrying={loading} />
      )}

      {/* Summary Statistics Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-[#263443] bg-[#151F2A] p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Minimum</span>
            <TrendingDown className="h-4 w-4 text-[#35D399]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#F1F5F9]">
            {formatValue(history?.statistics.min)}
            <span className="ml-1.5 text-xs font-normal text-[#94A3B8]">
              {history?.statistics.min !== null ? history?.unit ?? '' : ''}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#263443] bg-[#151F2A] p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Maximum</span>
            <TrendingUp className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#F1F5F9]">
            {formatValue(history?.statistics.max)}
            <span className="ml-1.5 text-xs font-normal text-[#94A3B8]">
              {history?.statistics.max !== null ? history?.unit ?? '' : ''}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#263443] bg-[#151F2A] p-4">
          <div className="text-xs text-[#94A3B8]">Period Average</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#60A5FA]">
            {formatValue(history?.statistics.avg)}
            <span className="ml-1.5 text-xs font-normal text-[#94A3B8]">
              {history?.statistics.avg !== null ? history?.unit ?? '' : ''}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#263443] bg-[#151F2A] p-4">
          <div className="text-xs text-[#94A3B8]">Data Completeness</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#F1F5F9]">
            {history?.statistics.validCount ?? 0}
            <span className="ml-1 text-xs font-normal text-[#94A3B8]">
              / {history?.statistics.expectedSlots ?? 24} hrs
            </span>
          </div>
        </div>
      </section>

      {/* Primary Historical Line Chart */}
      <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                {history?.displayName ?? parameter.toUpperCase()} Hourly Trend —{' '}
                {history?.station.shortName ?? `Station #${stationId}`}
              </h2>
              {history && <StatusBadge status={history.dataStatus} compact />}
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {history?.sensorId
                ? `Sensor #${history.sensorId} · Unit: ${history.unit ?? 'N/A'} · Missing hours appear as explicit breaks (connectNulls=false).`
                : 'No matching OpenAQ sensor available for this parameter at the selected station.'}
            </p>
          </div>
          {history?.lastFetchedAtIST && (
            <span className="font-mono text-[11px] text-[#94A3B8]">
              Fetched: {history.lastFetchedAtIST}
            </span>
          )}
        </div>

        {openaqConfigured && history?.error && (
          <div className="mb-4 flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{history.error}</span>
          </div>
        )}

        {loading ? (
          <div className="h-72 animate-pulse rounded-md bg-[#111821]" />
        ) : trendChartData.some((d) => d.value !== null) ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trendChartData}
                margin={{ top: 10, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#263443" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#263443' }}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#263443' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111821',
                    border: '1px solid #263443',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                  labelFormatter={(_label, payload) => {
                    const first = payload?.[0] as
                      | { payload?: { periodEndIST?: string } }
                      | undefined;
                    return first?.payload?.periodEndIST ?? '';
                  }}
                  formatter={(val) => [
                    val === null || val === undefined
                      ? 'No data (gap)'
                      : `${val} ${history?.unit ?? ''}`,
                    history?.displayName ?? parameter.toUpperCase(),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#35D399"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#35D399' }}
                  activeDot={{ r: 5, fill: '#60A5FA' }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-64 flex-col items-center justify-center rounded-md border border-dashed border-[#263443] bg-[#0B0F14]/50 px-6 text-center">
            <Database className="mb-2.5 h-7 w-7 text-[#64748B]" />
            <p className="text-sm font-medium text-[#F1F5F9]">
              Insufficient Historical Data for Selected Window
            </p>
            <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
              {openaqConfigured
                ? 'OpenAQ API v3 returned no valid hourly measurements for this station, pollutant, and time range. Try selecting 7 Days or 30 Days, or inspect another station.'
                : 'Configure OPENAQ_API_KEY in backend/.env to fetch authentic hourly historical measurements from OpenAQ.'}
            </p>
          </div>
        )}
      </section>

      {/* Station Comparison Chart */}
      <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F1F5F9]">
              Multi-Station Period Comparison ({history?.displayName ?? parameter.toUpperCase()})
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Select stations to compare real period minimum, average, and maximum values
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CONFIGURED_STATIONS_LIST.map((st) => {
              const checked = compareIds.includes(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleCompareStation(st.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    checked
                      ? 'border-[#60A5FA]/50 bg-[#60A5FA]/15 text-[#60A5FA]'
                      : 'border-[#263443] bg-[#111821] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {st.shortName}
                </button>
              );
            })}
          </div>
        </div>

        {comparisonBarData.length > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonBarData}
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
                  contentStyle={{
                    backgroundColor: '#111821',
                    border: '1px solid #263443',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="min" name="Min" fill="#60A5FA" radius={[3, 3, 0, 0]} />
                <Bar dataKey="avg" name="Average" fill="#35D399" radius={[3, 3, 0, 0]} />
                <Bar dataKey="max" name="Max" fill="#F59E0B" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-[#263443] bg-[#0B0F14]/50 p-8 text-center text-xs text-[#94A3B8]">
            No comparable historical data available across the selected stations for{' '}
            {parameter.toUpperCase()} ({range}).
          </div>
        )}
      </section>

      {/* Historical Data Table */}
      <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F1F5F9]">Historical Data Table</h2>
            <p className="text-xs text-[#94A3B8]">
              Hourly measurement records retrieved directly from OpenAQ API v3 (newest first)
            </p>
          </div>
          <span className="font-mono text-xs text-[#94A3B8]">
            {validTableRows.length} records
          </span>
        </div>

        {validTableRows.length > 0 ? (
          <div className="max-h-96 overflow-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="sticky top-0 bg-[#151F2A]">
                <tr className="border-b border-[#263443] text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-2 pr-3 font-medium">Period End (IST)</th>
                  <th className="px-3 py-2 font-medium">Period End (UTC)</th>
                  <th className="px-3 py-2 font-medium">Hourly Value</th>
                  <th className="px-3 py-2 font-medium">Min / Max</th>
                  <th className="py-2 pl-3 text-right font-medium">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263443]/60">
                {validTableRows.map((row) => (
                  <tr key={row.periodEndUtc}>
                    <td className="py-2 pr-3 font-mono text-[#F1F5F9]">{row.periodEndIST}</td>
                    <td className="px-3 py-2 font-mono text-[#64748B]">{row.periodEndUtc}</td>
                    <td className="px-3 py-2 font-mono font-medium text-[#35D399]">
                      {formatValue(row.value)} {formatUnit(history?.unit)}
                    </td>
                    <td className="px-3 py-2 font-mono text-[#94A3B8]">
                      {row.min !== null || row.max !== null
                        ? `${formatValue(row.min)} / ${formatValue(row.max)}`
                        : 'N/A'}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-[#94A3B8]">
                      {row.percentComplete !== null ? `${row.percentComplete.toFixed(0)}%` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-[#263443] bg-[#0B0F14]/50 p-8 text-center text-xs text-[#94A3B8]">
            No historical hourly rows available to tabulate.
          </div>
        )}
      </section>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-lg border border-[#263443] bg-[#151F2A]" />
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
