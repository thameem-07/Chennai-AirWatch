'use client';

import { ExternalLink, KeyRound, RefreshCw, ShieldAlert, Terminal } from 'lucide-react';

interface SetupRequiredBannerProps {
  onRetry?: () => void;
  retrying?: boolean;
}

export function SetupRequiredBanner({ onRetry, retrying = false }: SetupRequiredBannerProps) {
  return (
    <section
      aria-label="OpenAQ API Key Setup Required"
      className="rounded-lg border border-amber-500/40 bg-[#151F2A] p-5 shadow-lg"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <KeyRound className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                OpenAQ API v3 Key Required for Live Government Sensor Data
              </h2>
              <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-amber-300">
                SETUP REQUIRED
              </span>
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-[#94A3B8]">
              Chennai AirWatch strictly displays authentic measurements from Tamil Nadu Pollution
              Control Board (TNPCB) / CPCB monitoring stations via{' '}
              <span className="font-medium text-[#F1F5F9]">OpenAQ API v3</span>. Because{' '}
              <code className="rounded bg-[#0B0F14] px-1.5 py-0.5 font-mono text-xs text-[#35D399]">
                OPENAQ_API_KEY
              </code>{' '}
              is not yet configured on the backend server, all readings are honestly shown as{' '}
              <span className="font-mono text-[#F1F5F9]">N/A</span> /{' '}
              <span className="font-mono text-[#F1F5F9]">UNAVAILABLE</span> rather than fabricated
              placeholder numbers.
            </p>
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-md border border-[#263443] bg-[#111821] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#35D399]/50 hover:text-[#35D399] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
            {retrying ? 'Checking backend…' : 'Re-check Connection'}
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-3 border-t border-[#263443] pt-4 md:grid-cols-3">
        <div className="rounded-md border border-[#263443] bg-[#0B0F14]/70 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            <span>Step 1</span>
            <span>Register Free Key</span>
          </div>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Create a free OpenAQ developer account and copy your personal API v3 key.
          </p>
          <a
            href="https://explore.openaq.org/register"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#35D399] hover:underline"
          >
            explore.openaq.org/register
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="rounded-md border border-[#263443] bg-[#0B0F14]/70 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            <Terminal className="h-3.5 w-3.5" />
            <span>Step 2 — Configure backend/.env</span>
          </div>
          <pre className="mt-1.5 overflow-x-auto rounded bg-[#111821] p-2 font-mono text-[11px] text-[#F1F5F9]">
{`cp backend/.env.example backend/.env
# Edit backend/.env:
OPENAQ_API_KEY=your_openaq_v3_key`}
          </pre>
        </div>

        <div className="rounded-md border border-[#263443] bg-[#0B0F14]/70 p-3.5">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#60A5FA]">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Step 3 — Restart Backend</span>
          </div>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Restart the Express server so it loads the key server-side. The key is never exposed to
            the browser or frontend bundle.
          </p>
          <code className="mt-2 block rounded bg-[#111821] px-2 py-1 font-mono text-[11px] text-[#35D399]">
            npm run dev:backend
          </code>
        </div>
      </div>
    </section>
  );
}
