'use client';

import type { DataStatus } from '@/types/api';

interface StatusBadgeProps {
  status: DataStatus;
  compact?: boolean;
}

const STATUS_CONFIG: Record<
  DataStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  recent: {
    label: 'RECENT',
    dotClass: 'bg-[#35D399]',
    badgeClass: 'bg-[#35D399]/10 text-[#35D399] border-[#35D399]/30',
  },
  stale: {
    label: 'STALE',
    dotClass: 'bg-amber-400',
    badgeClass: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
  },
  unavailable: {
    label: 'UNAVAILABLE',
    dotClass: 'bg-slate-500',
    badgeClass: 'bg-slate-500/10 text-slate-400 border-slate-600/40',
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.unavailable;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-mono uppercase tracking-wider ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${cfg.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  );
}
