'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';
import { DEFAULT_THRESHOLDS, fetchAlerts, formatUnit, formatValue } from '@/lib/api';
import type { AlertItem, AlertsResponse, AlertThresholds } from '@/types/api';

const STORAGE_KEY = 'chennai_airwatch_thresholds_v1';

const THRESHOLD_FIELDS: Array<{
  key: keyof AlertThresholds;
  label: string;
  unit: string;
}> = [
  { key: 'pm25', label: 'PM2.5', unit: 'µg/m³' },
  { key: 'pm10', label: 'PM10', unit: 'µg/m³' },
  { key: 'no2', label: 'NO₂', unit: 'µg/m³' },
  { key: 'so2', label: 'SO₂', unit: 'µg/m³' },
  { key: 'co', label: 'CO', unit: 'µg/m³' },
  { key: 'o3', label: 'O₃', unit: 'µg/m³' },
];

export default function AlertsPage() {
  const [thresholds, setThresholds] = useState<AlertThresholds>(DEFAULT_THRESHOLDS);
  const [draftThresholds, setDraftThresholds] = useState<AlertThresholds>(DEFAULT_THRESHOLDS);
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [savedToast, setSavedToast] = useState(false);

  // Restore saved thresholds from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AlertThresholds>;
        const merged: AlertThresholds = {
          pm25: Number(parsed.pm25) > 0 ? Number(parsed.pm25) : DEFAULT_THRESHOLDS.pm25,
          pm10: Number(parsed.pm10) > 0 ? Number(parsed.pm10) : DEFAULT_THRESHOLDS.pm10,
          no2: Number(parsed.no2) > 0 ? Number(parsed.no2) : DEFAULT_THRESHOLDS.no2,
          so2: Number(parsed.so2) > 0 ? Number(parsed.so2) : DEFAULT_THRESHOLDS.so2,
          co: Number(parsed.co) > 0 ? Number(parsed.co) : DEFAULT_THRESHOLDS.co,
          o3: Number(parsed.o3) > 0 ? Number(parsed.o3) : DEFAULT_THRESHOLDS.o3,
        };
        setThresholds(merged);
        setDraftThresholds(merged);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadAlerts = useCallback(
    async (activeThresholds: AlertThresholds, forceRefresh = false) => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchAlerts(activeThresholds, forceRefresh);
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve alerts from Chennai AirWatch backend.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadAlerts(thresholds, false);
  }, [thresholds, loadAlerts]);

  const handleApplyThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholds(draftThresholds);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draftThresholds));
    } catch {
      // ignore
    }
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleReset = () => {
    setDraftThresholds(DEFAULT_THRESHOLDS);
    setThresholds(DEFAULT_THRESHOLDS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const filteredAlerts = (data?.alerts ?? []).filter((a) =>
    categoryFilter === 'all' ? true : a.category === categoryFilter
  );

  const severityStyle = (severity: AlertItem['severity']) => {
    if (severity === 'critical') {
      return {
        border: 'border-rose-500/40',
        badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
        icon: <AlertOctagon className="h-4 w-4 text-rose-400" />,
      };
    }
    if (severity === 'warning') {
      return {
        border: 'border-amber-500/40',
        badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
        icon: <AlertTriangle className="h-4 w-4 text-amber-400" />,
      };
    }
    return {
      border: 'border-[#60A5FA]/40',
      badge: 'border-[#60A5FA]/40 bg-[#60A5FA]/15 text-[#60A5FA]',
      icon: <Info className="h-4 w-4 text-[#60A5FA]" />,
    };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-3 rounded-lg border border-[#263443] bg-[#111821] p-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <Bell className="h-3.5 w-3.5" />
            <span>Threshold & Data Freshness Monitoring</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Monitoring Alerts & Thresholds
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#94A3B8]">
            Automated alerts derived exclusively from actual OpenAQ measurements, stale sensor
            timestamps, and station availability checks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadAlerts(thresholds, true)}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-md border border-[#263443] bg-[#151F2A] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#35D399]/50 hover:text-[#35D399] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Re-evaluate Alerts</span>
        </button>
      </section>

      {/* Mandatory Advisory Disclaimer */}
      <section className="flex items-start gap-3 rounded-lg border border-[#60A5FA]/35 bg-[#60A5FA]/10 p-4 text-xs text-blue-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" />
        <div className="space-y-1">
          <p className="font-semibold text-[#F1F5F9]">
            Application-Configured Warning Thresholds (Not Official Health Advisories)
          </p>
          <p className="leading-relaxed text-blue-200/85">
            {data?.disclaimer ??
              'Pollutant thresholds shown here are application-configured warning thresholds for exploratory monitoring and do NOT represent official government health advisories or CPCB AQI notifications.'}
          </p>
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {data && !data.openaqConfigured && (
        <SetupRequiredBanner onRetry={() => loadAlerts(thresholds, true)} retrying={loading} />
      )}

      {/* Main Grid: Threshold Configuration + Active Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Configurable Thresholds Panel */}
        <aside className="rounded-lg border border-[#263443] bg-[#151F2A] p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#35D399]" />
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Application Warning Thresholds
              </h2>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          <p className="mb-4 text-xs leading-relaxed text-[#94A3B8]">
            Adjust thresholds below to re-evaluate real Chennai station measurements. Values at or
            above 1.5× threshold are marked <span className="text-rose-300">CRITICAL</span>.
          </p>

          <form onSubmit={handleApplyThresholds} className="space-y-3">
            {THRESHOLD_FIELDS.map(({ key, label, unit }) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <label htmlFor={`threshold-${key}`} className="text-xs font-medium text-[#F1F5F9]">
                  {label}{' '}
                  <span className="font-mono text-[11px] text-[#64748B]">({unit})</span>
                </label>
                <input
                  id={`threshold-${key}`}
                  type="number"
                  min={1}
                  max={50000}
                  step="any"
                  required
                  value={draftThresholds[key]}
                  onChange={(e) =>
                    setDraftThresholds((prev) => ({
                      ...prev,
                      [key]: Number(e.target.value),
                    }))
                  }
                  className="w-28 rounded-md border border-[#263443] bg-[#111821] px-2.5 py-1.5 text-right font-mono text-xs text-[#F1F5F9] focus:border-[#35D399] focus:outline-none"
                />
              </div>
            ))}

            <div className="pt-3">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-[#35D399]/50 bg-[#35D399]/15 px-4 py-2 text-xs font-semibold text-[#35D399] transition hover:bg-[#35D399]/25"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Apply & Re-evaluate Thresholds</span>
              </button>
              {savedToast && (
                <p className="mt-2 text-center text-[11px] text-[#35D399]">
                  Thresholds saved and applied to backend evaluation.
                </p>
              )}
            </div>
          </form>
        </aside>

        {/* Active Alerts List */}
        <section className="space-y-4 lg:col-span-8">
          {/* Counts + Filter Tabs */}
          <div className="flex flex-col gap-3 rounded-lg border border-[#263443] bg-[#151F2A] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
              <span className="text-[#F1F5F9]">
                Total: <strong>{data?.counts.total ?? 0}</strong>
              </span>
              <span className="text-rose-400">
                Critical: <strong>{data?.counts.critical ?? 0}</strong>
              </span>
              <span className="text-amber-300">
                Warning: <strong>{data?.counts.warning ?? 0}</strong>
              </span>
              <span className="text-[#60A5FA]">
                Info: <strong>{data?.counts.info ?? 0}</strong>
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'pollutant_threshold', label: 'Pollutant' },
                { id: 'stale_data', label: 'Stale' },
                { id: 'station_unavailable', label: 'Unavailable' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`rounded border px-2.5 py-1 text-xs transition ${
                    categoryFilter === tab.id
                      ? 'border-[#35D399]/50 bg-[#35D399]/15 text-[#35D399]'
                      : 'border-[#263443] bg-[#111821] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-lg border border-[#263443] bg-[#151F2A]"
                />
              ))}
            </div>
          ) : filteredAlerts.length > 0 ? (
            <div className="space-y-3">
              {filteredAlerts.map((alert) => {
                const st = severityStyle(alert.severity);
                return (
                  <article
                    key={alert.id}
                    className={`rounded-lg border bg-[#151F2A] p-4 ${st.border}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5">{st.icon}</div>
                        <div>
                          <h3 className="text-sm font-semibold text-[#F1F5F9]">{alert.title}</h3>
                          <p className="mt-0.5 text-xs text-[#94A3B8]">{alert.stationName}</p>
                        </div>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${st.badge}`}
                      >
                        {alert.severity}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[#F1F5F9]/90">
                      {alert.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[#263443] pt-2.5 font-mono text-[11px] text-[#94A3B8]">
                      {alert.actualValue !== null && (
                        <span>
                          Actual:{' '}
                          <strong className="text-[#F1F5F9]">
                            {formatValue(alert.actualValue)} {formatUnit(alert.unit)}
                          </strong>
                        </span>
                      )}
                      {alert.threshold !== null && (
                        <span>
                          Threshold:{' '}
                          <strong className="text-[#F1F5F9]">
                            {alert.threshold}{' '}
                            {alert.category === 'stale_data' ? 'min' : alert.unit ?? 'µg/m³'}
                          </strong>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {alert.measuredAtIST ?? 'No measurement timestamp'}
                      </span>
                      <span className="text-[#60A5FA]">{alert.thresholdLabel}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-[#263443] bg-[#151F2A] px-6 py-12 text-center">
              <CheckCircle2 className="mb-2.5 h-8 w-8 text-[#35D399]" />
              <h3 className="text-sm font-semibold text-[#F1F5F9]">
                No Active Alerts in This Category
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
                No configured Chennai stations currently trigger an alert under the selected
                category and application-configured thresholds.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
