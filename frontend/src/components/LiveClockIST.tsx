'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

const IST_CLOCK_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

export function LiveClockIST() {
  const [timeStr, setTimeStr] = useState<string>('');

  useEffect(() => {
    const update = () => {
      setTimeStr(`${IST_CLOCK_FORMATTER.format(new Date())} IST`);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-[#263443] bg-[#111821] px-3 py-1.5 text-xs text-[#94A3B8]">
      <Clock className="h-3.5 w-3.5 text-[#60A5FA]" />
      <span className="font-mono text-[#F1F5F9]">
        {timeStr || 'Loading IST clock…'}
      </span>
    </div>
  );
}
