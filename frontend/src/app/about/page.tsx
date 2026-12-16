import {
  ArrowDown,
  Building2,
  Cloud,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  Info,
  Layers,
  Monitor,
  Server,
  ShieldCheck,
  Wind,
} from 'lucide-react';

const ARCHITECTURE_LAYERS = [
  {
    step: '01',
    title: 'Government Air Quality Sensors',
    owner: 'Existing Public Infrastructure (TNPCB)',
    description:
      'Reference-grade continuous ambient air quality analyzers (beta-attenuation / optical particulate monitors and gas analyzers for PM2.5, PM10, NO₂, SO₂, CO, O₃) installed at Chennai CAAQMS sites.',
    icon: Wind,
  },
  {
    step: '02',
    title: 'Existing Government Monitoring Station',
    owner: 'TNPCB Stations: Perungudi (12046), Arumbakkam (11581), Kodungaiyur (11579), Royapuram (11578)',
    description:
      'Physical Continuous Ambient Air Quality Monitoring Stations (CAAQMS) operated by the Tamil Nadu Pollution Control Board across Chennai.',
    icon: Building2,
  },
  {
    step: '03',
    title: 'Station Data Acquisition Controller',
    owner: 'Government Station Hardware (Not Controlled by Us)',
    description:
      'Industrial station data logger / DAS unit owned by the government infrastructure that samples analyzers, performs calibration checks, and packages readings.',
    icon: Cpu,
  },
  {
    step: '04',
    title: 'Existing Communication Network',
    owner: 'Public Telemetry Infrastructure (Outside Our Control)',
    description:
      'Government telemetry links transmit station readings periodically to central state/national pollution control board servers.',
    icon: Globe,
  },
  {
    step: '05',
    title: 'CPCB Data Provider / OpenAQ Platform',
    owner: 'Central Pollution Control Board → OpenAQ Aggregation',
    description:
      'CPCB publishes official ambient air quality data, which OpenAQ ingests, harmonizes into standard schemas, and archives with provenance metadata.',
    icon: Cloud,
  },
  {
    step: '06',
    title: 'OpenAQ API v3 (HTTPS REST + JSON)',
    owner: 'https://api.openaq.org/v3',
    description:
      'Authenticated RESTful endpoints (/locations/{id}, /locations/{id}/sensors, /locations/{id}/latest, /sensors/{id}/hours, /sensors/{id}) accessed with server-side X-API-Key header.',
    icon: Database,
  },
  {
    step: '07',
    title: 'Chennai AirWatch Node.js / Express Backend',
    owner: 'Our Application Server Layer',
    description:
      'Handles API key protection, rate-limit protection, timeout handling, server-side TTL caching (default 5 min), and explicit stale-while-error fallback.',
    icon: Server,
  },
  {
    step: '08',
    title: 'Data Validation & Normalization Layer',
    owner: 'Our Data Integrity Engine',
    description:
      'Matches latest readings to sensor metadata, preserves distinct sensor units without silent merging, converts UTC timestamps to Asia/Kolkata (IST), and classifies RECENT / STALE / UNAVAILABLE states.',
    icon: ShieldCheck,
  },
  {
    step: '09',
    title: 'Next.js Environmental Intelligence Dashboard',
    owner: 'Our Presentation Layer (HTTP/HTTPS REST + JSON)',
    description:
      'Responsive dark-mode web application providing station maps, live station telemetry, gap-honest historical Recharts analytics, and configurable application alerts.',
    icon: Monitor,
  },
];

const POLLUTANT_GUIDE = [
  {
    code: 'PM2.5',
    name: 'Fine Particulate Matter (≤ 2.5 µm)',
    desc: 'Microscopic combustion aerosols and secondary particles capable of penetrating deep into lungs.',
  },
  {
    code: 'PM10',
    name: 'Inhalable Particulate Matter (≤ 10 µm)',
    desc: 'Coarse and fine dust, road resuspension, construction dust, and sea-salt aerosols.',
  },
  {
    code: 'NO₂',
    name: 'Nitrogen Dioxide',
    desc: 'Traffic- and power-generation-related gas that contributes to smog and respiratory irritation.',
  },
  {
    code: 'SO₂',
    name: 'Sulfur Dioxide',
    desc: 'Emitted from industrial fuel combustion, shipping, and sulfur-bearing fossil fuels.',
  },
  {
    code: 'CO',
    name: 'Carbon Monoxide',
    desc: 'Product of incomplete fuel combustion in vehicles and generators.',
  },
  {
    code: 'O₃',
    name: 'Ground-Level Ozone',
    desc: 'Secondary photochemical pollutant formed under strong sunlight from NOₓ and VOC precursors.',
  },
];

export default function AboutDataPage() {
  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-lg border border-[#263443] bg-[#111821] p-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#35D399]">
          <Info className="h-3.5 w-3.5" />
          <span>Data Provenance, Methodology & Software-Only IoT Architecture</span>
        </div>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-3xl">
          About Chennai AirWatch Data
        </h1>

        {/* Mandatory Verbatim Ownership Statement */}
        <blockquote className="mt-4 rounded-md border-l-4 border-[#35D399] bg-[#151F2A] p-4 text-sm font-medium leading-relaxed text-[#F1F5F9]">
          &ldquo;This application does not own, operate, or control any physical monitoring station.
          It retrieves publicly available measurements from existing government monitoring
          infrastructure through OpenAQ API v3.&rdquo;
        </blockquote>
      </section>

      {/* Core Transparency Explanations */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
          <h2 className="text-base font-semibold text-[#F1F5F9]">
            What Chennai AirWatch Does
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
            Chennai AirWatch is a software-only environmental monitoring platform built to make
            public government air-quality measurements across Chennai easy to inspect, compare, and
            audit. Every numerical reading shown in the interface originates exclusively from live
            or archived OpenAQ API v3 responses. No random values, sample datasets, or simulated
            sensors are ever injected.
          </p>
        </article>

        <article className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
          <h2 className="text-base font-semibold text-[#F1F5F9]">
            TNPCB, CPCB & OpenAQ Roles
          </h2>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#94A3B8]">
            <li>
              <strong className="text-[#F1F5F9]">TNPCB (Station Owner):</strong> The Tamil Nadu
              Pollution Control Board owns and maintains the Continuous Ambient Air Quality
              Monitoring Stations (CAAQMS) in Perungudi, Arumbakkam, Kodungaiyur, and Royapuram.
            </li>
            <li>
              <strong className="text-[#F1F5F9]">CPCB (Data Provider):</strong> The Central
              Pollution Control Board aggregates and publishes ambient monitoring data from state
              boards across India.
            </li>
            <li>
              <strong className="text-[#F1F5F9]">OpenAQ (Open Data Platform):</strong> OpenAQ is a
              non-profit open air-quality platform that ingests public government feeds and exposes
              standardized historical and latest measurements through OpenAQ API v3.
            </li>
          </ul>
        </article>

        <article className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
          <h2 className="text-base font-semibold text-[#F1F5F9]">
            Why Readings May Be Delayed or Stale
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
            Government air quality stations do not stream second-by-second data to public APIs.
            Analyzers typically compute 15-minute or 1-hour averages, upload periodically to
            TNPCB/CPCB servers, and are then polled by OpenAQ on scheduled ingestion cycles.
            Maintenance, power outages, calibration checks, or upstream feed outages can pause
            updates. Chennai AirWatch separates the{' '}
            <strong className="text-[#F1F5F9]">source measurement timestamp</strong> from the{' '}
            <strong className="text-[#F1F5F9]">last API fetch time</strong> and automatically flags
            old measurements as <span className="font-mono text-amber-300">STALE</span>.
          </p>
        </article>

        <article className="rounded-lg border border-[#263443] bg-[#151F2A] p-5">
          <h2 className="text-base font-semibold text-[#F1F5F9]">
            Why Sensor Availability Varies &amp; Why AQI Is Not Fabricated
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
            Not every monitoring station is equipped with every pollutant analyzer, and individual
            analyzers may go offline for servicing independently. Missing parameters are displayed
            as <span className="font-mono text-[#F1F5F9]">N/A</span> /{' '}
            <span className="font-mono text-[#F1F5F9]">UNAVAILABLE</span>—never zero. Furthermore,
            official Indian CPCB National AQI requires specific multi-hour averaging windows (such
            as 24-hour averages for PM2.5/PM10 and at least three valid pollutants including a
            particulate metric). Chennai AirWatch therefore displays authentic individual pollutant
            concentrations rather than inventing an invalid AQI average.
          </p>
        </article>
      </section>

      {/* Complete 9-Layer IoT Data Flow Architecture */}
      <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-6">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60A5FA]">
              <Layers className="h-3.5 w-3.5" />
              <span>Software-Only Public IoT Integration Architecture</span>
            </div>
            <h2 className="mt-1 text-lg font-semibold text-[#F1F5F9]">
              End-to-End Environmental Data Flow
            </h2>
          </div>
          <span className="rounded border border-[#263443] bg-[#111821] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8]">
            HTTPS REST · JSON · No Private Hardware
          </span>
        </div>

        <div className="space-y-2">
          {ARCHITECTURE_LAYERS.map((layer, index) => {
            const Icon = layer.icon;
            const isOurs = index >= 6;
            return (
              <div key={layer.step}>
                <div
                  className={`flex flex-col gap-3 rounded-md border p-4 sm:flex-row sm:items-start ${
                    isOurs
                      ? 'border-[#35D399]/35 bg-[#111821]'
                      : 'border-[#263443] bg-[#0B0F14]/70'
                  }`}
                >
                  <div className="flex items-center gap-3 sm:w-56 sm:shrink-0">
                    <span className="font-mono text-xs text-[#64748B]">{layer.step}</span>
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded border ${
                        isOurs
                          ? 'border-[#35D399]/40 bg-[#35D399]/10 text-[#35D399]'
                          : 'border-[#263443] bg-[#151F2A] text-[#60A5FA]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="text-xs font-semibold text-[#F1F5F9] sm:hidden">
                      {layer.title}
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="hidden text-sm font-semibold text-[#F1F5F9] sm:block">
                        {layer.title}
                      </h3>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                          isOurs
                            ? 'bg-[#35D399]/10 text-[#35D399]'
                            : 'bg-[#151F2A] text-[#94A3B8]'
                        }`}
                      >
                        {layer.owner}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                      {layer.description}
                    </p>
                  </div>
                </div>
                {index < ARCHITECTURE_LAYERS.length - 1 && (
                  <div className="flex justify-center py-0.5">
                    <ArrowDown className="h-4 w-4 text-[#334659]" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Monitored Pollutants Reference */}
      <section className="rounded-lg border border-[#263443] bg-[#151F2A] p-6">
        <h2 className="text-base font-semibold text-[#F1F5F9]">
          Government Station Pollutant Sensors
        </h2>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Core ambient air-quality parameters monitored where supported by each station.
          Temperature and relative humidity are displayed only when reported by the station.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POLLUTANT_GUIDE.map((item) => (
            <div
              key={item.code}
              className="rounded-md border border-[#263443] bg-[#111821] p-3.5"
            >
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-sm font-semibold text-[#35D399]">
                  {item.code}
                </span>
                <span className="text-[11px] text-[#94A3B8]">{item.name}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Official Clickable References */}
      <section className="rounded-lg border border-[#263443] bg-[#111821] p-5">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Official Data Sources & References</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              title: 'OpenAQ Explorer',
              url: 'https://explore.openaq.org/',
              desc: 'Browse global and Chennai monitoring stations and raw historical datasets.',
            },
            {
              title: 'OpenAQ API v3 Documentation',
              url: 'https://docs.openaq.org/',
              desc: 'Official REST API endpoints, authentication, and response schemas.',
            },
            {
              title: 'Tamil Nadu Pollution Control Board (TNPCB)',
              url: 'https://tnpcb.gov.in/',
              desc: 'Official state regulatory body owning the Chennai CAAQMS stations.',
            },
          ].map((ref) => (
            <a
              key={ref.url}
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-md border border-[#263443] bg-[#151F2A] p-4 transition hover:border-[#35D399]/50"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#F1F5F9] group-hover:text-[#35D399]">
                  {ref.title}
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-[#94A3B8] group-hover:text-[#35D399]" />
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8]">{ref.desc}</p>
              <div className="mt-2 font-mono text-[11px] text-[#60A5FA]">{ref.url}</div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
