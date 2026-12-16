'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bell,
  Info,
  LayoutDashboard,
  MapPin,
  Menu,
  Wind,
  X,
} from 'lucide-react';
import { fetchHealth } from '@/lib/api';
import type { HealthResponse } from '@/types/api';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/stations', label: 'Station Explorer', icon: MapPin },
  { href: '/live', label: 'Live Monitoring', icon: Activity },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/about', label: 'About Data', icon: Info },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [backendOffline, setBackendOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetchHealth();
        if (active) {
          setHealth(res);
          setBackendOffline(false);
        }
      } catch {
        if (active) {
          setHealth(null);
          setBackendOffline(true);
        }
      }
    };
    check();
    const timer = setInterval(check, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const apiPill = (() => {
    if (backendOffline) {
      return {
        label: 'API OFFLINE',
        dot: 'bg-rose-400',
        cls: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
      };
    }
    if (!health) {
      return {
        label: 'CHECKING API',
        dot: 'bg-slate-400 animate-pulse',
        cls: 'border-[#263443] bg-[#111821] text-[#94A3B8]',
      };
    }
    if (!health.openaq.configured) {
      return {
        label: 'API SETUP REQUIRED',
        dot: 'bg-amber-400',
        cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
      };
    }
    return {
      label: 'API ONLINE',
      dot: 'bg-[#35D399]',
      cls: 'border-[#35D399]/35 bg-[#35D399]/10 text-[#35D399]',
    };
  })();

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F14] text-[#F1F5F9]">
      <header className="sticky top-0 z-40 border-b border-[#263443] bg-[#0B0F14]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="group flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#35D399]/30 bg-[#151F2A] text-[#35D399] transition group-hover:border-[#35D399]/60">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-semibold tracking-tight text-[#F1F5F9] sm:text-base">
                  Chennai AirWatch
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Real Data. Cleaner Decisions.
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition ${
                    isActive
                      ? 'border border-[#263443] bg-[#151F2A] text-[#35D399]'
                      : 'border border-transparent text-[#94A3B8] hover:bg-[#111821] hover:text-[#F1F5F9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <div
              className={`hidden items-center gap-2 rounded-md border px-2.5 py-1.5 font-mono text-[11px] tracking-wider sm:inline-flex ${apiPill.cls}`}
              title={
                health?.openaq.configured
                  ? `Connected to backend API (${health.openaq.baseUrl})`
                  : health?.openaq.setupInstructions || 'Checking backend connectivity'
              }
            >
              <span className={`h-1.5 w-1.5 rounded-full ${apiPill.dot}`} />
              <span>{apiPill.label}</span>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#263443] bg-[#111821] text-[#94A3B8] hover:text-[#F1F5F9] lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[#263443] bg-[#111821] px-4 py-3 lg:hidden">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-[#94A3B8]">Navigation</span>
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] ${apiPill.cls}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${apiPill.dot}`} />
                {apiPill.label}
              </span>
            </div>
            <nav className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium ${
                      isActive
                        ? 'border border-[#35D399]/30 bg-[#151F2A] text-[#35D399]'
                        : 'border border-[#263443] bg-[#0B0F14]/60 text-[#94A3B8]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-[#263443] bg-[#111821]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-[#94A3B8] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
            <span>
              DATA SOURCE: <strong className="text-[#F1F5F9]">OPENAQ API V3</strong>
            </span>
            <span className="text-[#263443]">|</span>
            <span>
              STATION OWNER: <strong className="text-[#F1F5F9]">TNPCB</strong>
            </span>
            <span className="text-[#263443]">|</span>
            <span>
              DATA PROVIDER: <strong className="text-[#F1F5F9]">CPCB</strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <a
              href="https://explore.openaq.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#35D399]"
            >
              OpenAQ Explorer
            </a>
            <a
              href="https://docs.openaq.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#35D399]"
            >
              API Docs
            </a>
            <a
              href="https://tnpcb.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#35D399]"
            >
              TNPCB
            </a>
            <Link href="/about" className="text-[#60A5FA] hover:underline">
              Data Transparency
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
