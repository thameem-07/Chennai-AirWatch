# Chennai AirWatch — IoT Architecture & Technical Documentation

**Tagline:** *Real Data. Cleaner Decisions.*  
**Scope:** Software-Only Urban Air Quality Monitoring Platform Consuming Public Government Sensor Data via OpenAQ API v3

---

## 1. Architectural Scope & Hardware Disclaimer

> "This application does not own, operate, or control any physical monitoring station. It retrieves publicly available measurements from existing government monitoring infrastructure through OpenAQ API v3."

Chennai AirWatch is strictly a **software-only IoT data consumer and analytics platform**. Unlike DIY sensor projects built around microcontrollers (such as ESP32 or Arduino boards) or private MQTT brokers, all physical environmental sensing, calibration, and data logging are owned and maintained by the **Tamil Nadu Pollution Control Board (TNPCB)** and published through the **Central Pollution Control Board (CPCB)** and **OpenAQ**.

---

## 2. End-to-End IoT Data Flow Architecture

```text
Government Air Quality Sensors (TNPCB CAAQMS Analyzers)
        |
        v
Existing Government Monitoring Station
  [Perungudi #12046 | Arumbakkam #11581 | Kodungaiyur #11579 | Royapuram #11578]
        |
        v
Station Data Acquisition Controller (Government DAS / Data Logger)
        |
        v
Existing Communication Network (Public Telemetry Infrastructure)
        |
        v
CPCB Data Provider / OpenAQ Platform (Ingestion & Harmonization)
        |
        v
OpenAQ API v3 (https://api.openaq.org/v3 — HTTPS REST + JSON, X-API-Key)
        |
        v
Our Node.js / Express Backend (Auth Proxy, Caching, Rate Limiting, Timeouts)
        |
        v
Data Validation and Normalization Engine (Unit Preservation, IST Conversion, Freshness)
        |
        v
Next.js Frontend Dashboard (Overview, Map, Live Telemetry, Analytics, Alerts)
```

### Layer-by-Layer Explanation

1. **Government Air Quality Sensors:** Reference-grade regulatory analyzers deployed inside TNPCB Continuous Ambient Air Quality Monitoring Stations (CAAQMS). These analyzers measure particulate matter (PM2.5, PM10) and trace gases (NO₂, SO₂, CO, O₃), plus meteorological parameters where equipped.
2. **Existing Government Monitoring Station:** Fixed urban monitoring enclosures situated across Chennai (Perungudi, Arumbakkam, Kodungaiyur, and Royapuram) owned by TNPCB.
3. **Station Data Acquisition Controller:** Industrial station data acquisition systems (DAS) owned by the monitoring authority. They collect analyzer signals, run automated quality checks, and aggregate measurements (typically into 15-minute or 1-hour averages). Our software has zero control over these controllers.
4. **Existing Communication Network:** Government telemetry channels (broadband/cellular backhaul managed by TNPCB/CPCB) that periodically push station logs to state and national servers. This transport layer is entirely outside our application's control.
5. **CPCB Data Provider / OpenAQ Platform:** CPCB publishes official ambient data, which OpenAQ ingests on scheduled cycles, normalizes into consistent location/sensor identifiers, and stores with full timestamp and unit provenance.
6. **OpenAQ API v3:** Public HTTPS REST API requiring an `X-API-Key` header. Exposes station metadata, sensor inventories, latest readings, and precomputed hourly historical time series in JSON format.
7. **Node.js / Express Backend (`backend/`):** Server-side proxy that keeps `OPENAQ_API_KEY` completely private, enforces HTTP timeouts (`AbortController`), applies per-IP rate limiting, caches upstream responses safely (default 5-minute TTL), and retains stale cache entries strictly for transparent stale-while-error fallback.
8. **Data Validation & Normalization (`backend/src/services/airQualityService.ts`):** Matches `/latest` readings to `/sensors` metadata using `sensorsId`, preserves multiple sensors per parameter without merging incompatible units, retains original UTC timestamps alongside `Asia/Kolkata` (IST) conversions, and classifies every reading into `recent`, `stale`, or `unavailable`.
9. **Next.js Frontend Dashboard (`frontend/`):** Responsive dark-mode React application communicating exclusively with our Express backend via HTTP/HTTPS REST JSON endpoints. Never holds or transmits the OpenAQ API key.

---

## 3. Communication Protocols

| Hop | Protocol | Payload Format | Ownership / Notes |
| --- | --- | --- | --- |
| Analyzers → Station DAS → CPCB | Proprietary industrial telemetry / government WAN | Vendor/CPCB formats | Outside application control |
| OpenAQ API v3 ↔ Express Backend | **HTTPS REST (GET)** with `X-API-Key` header | **JSON** (`OpenAQEnvelope<T>`) | Server-side only; timeout & 429 handling enabled |
| Express Backend ↔ Next.js Frontend | **HTTP/HTTPS REST (GET)** | **Normalized JSON** | CORS-restricted; zero API secrets exposed |

---

## 4. Configured Chennai Monitoring Stations

Configured in `backend/src/config/stations.ts` for easy maintenance:

| OpenAQ Location ID | Station Name | Short Name | Owner | Data Provider | Instrument Type |
| --- | --- | --- | --- | --- | --- |
| `12046` | Perungudi, Chennai - TNPCB | Perungudi | TNPCB | CPCB | Government Monitor |
| `11581` | Arumbakkam, Chennai - TNPCB | Arumbakkam | TNPCB | CPCB | Government Monitor |
| `11579` | Kodungaiyur, Chennai - TNPCB | Kodungaiyur | TNPCB | CPCB | Government Monitor |
| `11578` | Royapuram, Chennai - TNPCB | Royapuram | TNPCB | CPCB | Government Monitor |

*Note:* GPS coordinates are **never hardcoded or fabricated**. They are retrieved dynamically from OpenAQ `/v3/locations/{locationId}` metadata.

---

## 5. OpenAQ API v3 Integration Operations

Implemented in `backend/src/services/openaqClient.ts`:

| Operation | OpenAQ v3 Endpoint | Purpose |
| --- | --- | --- |
| A | `GET /v3/locations/{locationId}` | Retrieve station metadata, owner, provider, coordinates, and `datetimeLast` |
| B | `GET /v3/locations/{locationId}/sensors` | Retrieve all sensors installed at the station with parameter & unit metadata |
| C | `GET /v3/locations/{locationId}/latest` | Retrieve latest measurements across the station's sensors (`sensorsId`, `value`, `datetime`) |
| D | `GET /v3/sensors/{sensorId}/hours` | Retrieve precomputed hourly historical measurements (`datetime_from`, `datetime_to`, `limit`, `page`) |
| E | `GET /v3/sensors/{sensorId}` | Retrieve individual sensor metadata if a latest reading references an unlisted sensor |

---

## 6. Data Integrity & Freshness Policy

1. **Zero Fabrication:** No random numbers, placeholder live values, or fallback synthetic readings exist anywhere in the codebase.
2. **Missing Values:** Missing or unreported pollutants are represented as `null` in JSON and rendered as `N/A` in the UI—never `0`.
3. **Dual Timestamps:** Source measurement timestamps (`measuredAt` / `measuredAtIST`) are strictly separated from backend fetch timestamps (`lastFetchedAt` / `lastFetchedAtIST`).
4. **Three Data States:**
   - `recent` (`LIVE / RECENT`): Valid numeric reading with age ≤ `FRESHNESS_THRESHOLD_MINUTES` (default 120 minutes, configurable via `backend/.env`).
   - `stale` (`STALE`): Valid numeric reading older than `FRESHNESS_THRESHOLD_MINUTES`.
   - `unavailable` (`UNAVAILABLE`): No valid reading available or upstream unreachable without cached data.
5. **No Synthetic AQI:** Official Indian CPCB National AQI requires strict multi-hour averaging windows and pollutant prerequisites; Chennai AirWatch therefore displays individual pollutant concentrations rather than computing an inaccurate average of PM2.5 and PM10.
6. **Honest Chart Gaps:** Historical endpoints insert explicit `isGap: true, value: null` markers whenever consecutive hourly records exceed a 1-hour gap, and Recharts renders with `connectNulls={false}`.

---

## 7. Backend REST API Reference

Base URL (local development): `http://localhost:4000`

| Endpoint | Method | Query Params | Description |
| --- | --- | --- | --- |
| `/api/health` | `GET` | — | Backend health, OpenAQ API key configuration status, cache statistics, and settings |
| `/api/stations` | `GET` | `refresh=true\|false` | Summary of all configured Chennai stations, availability, sensor counts, and coordinates |
| `/api/stations/:stationId` | `GET` | `refresh=true\|false` | Detailed metadata and full sensor inventory for one configured station |
| `/api/readings/:stationId` | `GET` | `refresh=true\|false` | Normalized latest measurements, individual sensor records, freshness state, and timestamps |
| `/api/readings/:stationId/history` | `GET` | `parameter`, `range=24h\|7d\|30d`, `sensorId`, `refresh` | Hourly historical measurements with gap markers and computed min/max/avg statistics |
| `/api/overview` | `GET` | `refresh=true\|false` | City summary with station-attributed pollutant cards and per-station comparison data |
| `/api/alerts` | `GET` | `pm25`, `pm10`, `no2`, `so2`, `co`, `o3`, `refresh` | Application-configured threshold alerts plus stale-data and station-unavailable alerts |

### HTTP Status Codes

- `200 OK`: Request validated and processed (individual station unavailability is represented transparently inside the JSON payload so partial outages do not break the dashboard).
- `400 Bad Request`: Invalid `stationId` format or invalid query parameter (validated via `zod`).
- `404 Not Found`: Valid numeric `stationId` not present in the configured Chennai stations list, or unknown route.
- `429 Too Many Requests`: Client exceeded per-minute rate limit (`RATE_LIMIT_MAX_PER_MIN`).
- `500 Internal Server Error`: Sanitized unexpected error (never exposes `OPENAQ_API_KEY` or stack traces).
