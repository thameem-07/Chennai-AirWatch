# Assignment Submission: Chennai AirWatch
## Real-Time Urban Air Quality Monitoring Using Public Government Sensor Data

---

## 1. Project Title

**Chennai AirWatch** — *Real Data. Cleaner Decisions.*  
A Software-Only Urban Air Quality Monitoring Platform Consuming Public Government Sensor Data via OpenAQ API v3.

---

## 2. Problem Statement

Urban air pollution in rapidly growing Indian metropolitan cities such as Chennai poses significant environmental and public health concerns. Although government regulatory agencies—specifically the Tamil Nadu Pollution Control Board (TNPCB) and the Central Pollution Control Board (CPCB)—operate Continuous Ambient Air Quality Monitoring Stations (CAAQMS) across Chennai, raw environmental telemetry is often scattered across technical portals, difficult to compare across neighborhoods, and unclear regarding measurement freshness or missing sensors. Many academic and consumer dashboards also obscure data provenance by displaying unverified averages, filling gaps with zero values, or simulating measurements when stations go offline. There is a need for a transparent, data-authentic web platform that aggregates official public station measurements in one interface while clearly communicating timestamp freshness, sensor gaps, and data ownership.

---

## 3. Project Objectives

1. Monitor publicly reported air-quality concentrations across Chennai using authentic government station data retrieved via **OpenAQ API v3**.
2. Provide station-level visibility into core regulated pollutants (**PM2.5, PM10, NO₂, SO₂, CO, and O₃**) plus meteorological parameters (temperature and humidity) strictly where reported.
3. Enable geographic exploration of Chennai monitoring stations using **Leaflet** and **OpenStreetMap** driven exclusively by verified OpenAQ coordinates.
4. Provide historical hourly trend analysis (`24h`, `7d`, `30d`) with summary statistics (min, max, average) without fabricating missing time periods.
5. Clearly distinguish **Recent**, **Stale**, and **Unavailable** readings by separating the source measurement timestamp from the backend synchronization timestamp.
6. Implement configurable, threshold-based application alerts with explicit non-official disclaimers, alongside stale-data and station-offline notifications.
7. Maintain strict security practices by keeping the OpenAQ API key exclusively on the backend server.

---

## 4. Real-World Use Case

- **Citizens & Commuters in Chennai:** Compare current publicly reported particulate and gas concentrations across Perungudi (IT corridor), Arumbakkam (central-west urban hub), Kodungaiyur (north industrial/landfill corridor), and Royapuram (north-east coastal zone) before outdoor commutes or exercise.
- **Environmental Researchers & Students:** Audit hourly pollutant variability, inspect sensor coverage gaps, and trace every data point directly back to its OpenAQ sensor ID and TNPCB station page.
- **Civic & Urban Planners:** Observe which stations are reporting reliably versus experiencing extended downtime or stale upstream telemetry feeds.

---

## 5. Explanation of the Public Monitoring Stations

Chennai AirWatch integrates four verified public government monitoring stations in Chennai, Tamil Nadu, India:

| # | Station Name | OpenAQ Location ID | Urban Zone | Station Owner | Data Provider | Instrument Type |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Perungudi, Chennai - TNPCB | `12046` | South Chennai / OMR Corridor | TNPCB | CPCB | Government Monitor |
| 2 | Arumbakkam, Chennai - TNPCB | `11581` | Central-West Chennai | TNPCB | CPCB | Government Monitor |
| 3 | Kodungaiyur, Chennai - TNPCB | `11579` | North Chennai | TNPCB | CPCB | Government Monitor |
| 4 | Royapuram, Chennai - TNPCB | `11578` | North-East Coastal Chennai | TNPCB | CPCB | Government Monitor |

**Important Ownership Principle:** Chennai AirWatch does **not** own, install, calibrate, or control any of these monitoring stations. Every station is publicly operated by TNPCB, aggregated by CPCB, and accessed via OpenAQ API v3. If any station goes offline or ceases reporting a pollutant, the application transparently reports its `UNAVAILABLE` or `STALE` state without substituting invented locations or values.

---

## 6. Sensor Selection and Justification

The physical analyzers at TNPCB CAAQMS sites measure regulatory pollutants relevant to urban air quality:

| Parameter | Chemical / Physical Name | Purpose & Justification |
| --- | --- | --- |
| **PM2.5** | Fine Particulate Matter (≤ 2.5 µm) | Primary indicator of fine combustion aerosols (vehicle exhaust, biomass burning, secondary sulfates/nitrates) capable of penetrating deep into alveoli and bloodstream. |
| **PM10** | Inhalable Particulate Matter (≤ 10 µm) | Captures coarse road dust, construction particulates, and coastal aerosols common across Chennai urban corridors. |
| **NO₂** | Nitrogen Dioxide | Key marker of vehicular traffic emissions and thermal combustion; precursor to photochemical smog. |
| **SO₂** | Sulfur Dioxide | Tracks industrial fuel combustion, port/shipping emissions, and high-sulfur fossil fuel usage. |
| **CO** | Carbon Monoxide | Indicates incomplete combustion in dense traffic corridors and diesel generators. |
| **O₃** | Ground-Level Ozone | Secondary photochemical pollutant peaking during strong tropical sunlight in coastal urban environments. |
| **Temperature & Humidity** | Ambient Meteorological Sensors | Included **only where the specific station actually reports them**; helpful for contextualizing pollutant dispersion and photochemical ozone formation. |

**Sensor Availability Reality:** Sensor availability differs across monitoring stations depending on station hardware configuration and analyzer maintenance schedules. Chennai AirWatch dynamically queries `/v3/locations/{locationId}/sensors` and never assumes every station reports every pollutant.

---

## 7. Existing Controller / Data Acquisition Explanation

Unlike hardware-prototyping IoT projects that deploy microcontrollers (such as **ESP32** or **Arduino**) connected to hobbyist sensors, Chennai AirWatch operates as a **cloud-to-cloud software IoT integration**:

- Each government CAAQMS site already contains an **industrial Station Data Acquisition System (DAS) / Data Logger** owned and maintained by TNPCB.
- The station DAS interfaces with reference-grade gas and particulate analyzers, performs automated span/zero calibration checks, computes periodic averages (typically 15-minute or 1-hour windows), and transmits logs over existing government telemetry links to TNPCB/CPCB servers.
- Our system does not interact with or control the physical DAS; it consumes the resulting published environmental telemetry through OpenAQ's standardized API.

---

## 8. Communication Protocol Selection and Justification

| Communication Link | Selected Protocol | Justification |
| --- | --- | --- |
| **Station Hardware → CPCB** | Existing Government Telemetry Network | Managed exclusively by TNPCB/CPCB; outside our software scope. |
| **OpenAQ API v3 → Node.js Backend** | **HTTPS REST API (GET) + JSON** with `X-API-Key` header | OpenAQ API v3 natively exposes authenticated RESTful JSON endpoints over TLS (HTTPS). REST is stateless, firewall-friendly, cacheable, and ideal for periodic polling (e.g., 5-minute TTL) of hourly government datasets. Protocols like MQTT or CoAP are unnecessary here because we do not subscribe to private microcontroller brokers. |
| **Node.js Backend → Next.js Frontend** | **HTTP/HTTPS REST API (GET) + JSON** | Decouples the browser UI from upstream API authentication, hides `OPENAQ_API_KEY` server-side, enables centralized caching and data normalization, and delivers lightweight JSON directly to React components. |

---

## 9. Backend Architecture

Built in `backend/` using **Node.js, Express.js, TypeScript, Zod, Helmet, and CORS**:

- **Configuration & Security (`src/config/env.ts`, `src/config/stations.ts`):** Validates environment variables at startup using Zod, verifies whether `OPENAQ_API_KEY` is configured (rejecting empty/placeholder strings), and stores API secrets strictly server-side.
- **OpenAQ API v3 Client (`src/services/openaqClient.ts`):** Implements all five OpenAQ v3 operations (`/locations/{id}`, `/locations/{id}/sensors`, `/locations/{id}/latest`, `/sensors/{id}/hours`, `/sensors/{id}`) using native `fetch` with `AbortController` timeouts, HTTP 401/403/404/429/5xx error handling, and secret-safe error messages.
- **Safe Caching (`src/utils/cache.ts`):** In-memory TTL cache (default 300s / 5 minutes) prevents excessive API calls and retains expired real responses strictly for transparent stale-while-error fallback when OpenAQ experiences temporary outages or timeouts.
- **Data Normalization Service (`src/services/airQualityService.ts`):** Matches `/latest` readings to `/sensors` metadata, preserves multiple sensors for the same pollutant without merging incompatible units, converts UTC timestamps to `Asia/Kolkata` (IST), evaluates `recent` / `stale` / `unavailable` freshness states, inserts explicit gap markers in historical series, and computes application-configured threshold alerts.
- **API Routing & Rate Limiting (`src/routes/api.ts`, `src/middleware/rateLimit.ts`):** Validates route/query inputs with Zod, enforces per-IP rate limiting, and logs structured JSON requests with automatic key redaction (`src/utils/logger.ts`).

---

## 10. Frontend Architecture

Built in `frontend/` using **Next.js (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide React, and Leaflet + OpenStreetMap**:

- **Theme & Visual Hierarchy:** Precision dark-mode palette (`#0B0F14` primary background, `#111821` secondary surface, `#151F2A` card background, `#263443` borders, `#35D399` emerald primary accent, `#60A5FA` blue secondary accent, `#F1F5F9` primary text, `#94A3B8` muted text).
- **Persistent Navigation Shell (`src/components/AppShell.tsx`):** Responsive top header with navigation across all six pages, live API health indicator pill, and attribution footer.
- **Setup Guidance (`src/components/SetupRequiredBanner.tsx`):** When `OPENAQ_API_KEY` is not yet configured on the backend, displays a transparent setup workflow without fabricating live measurements.
- **Six Functional Pages:**
  1. `/` — **Overview:** IST clock, last sync timestamp, API status, available station counts, 6 station-attributed pollutant cards, station availability list, and cross-station comparison bar chart & table.
  2. `/stations` — **Station Explorer:** Client-side dynamically loaded Leaflet/OpenStreetMap dark map plotting only verified OpenAQ coordinates, side station list, and click-to-inspect Station Details panel with OpenAQ Explorer link.
  3. `/live` — **Live Monitoring:** Station selector for all 4 Chennai stations, showing ONLY parameters actually reported by that station, with `RECENT` / `STALE` / `UNAVAILABLE` badges, separate measurement vs. fetch timestamps, and manual refresh.
  4. `/analytics` — **Analytics:** Pollutant, station, and time-range (`24h` / `7d` / `30d`) selectors, min/max/avg/completeness cards, gap-honest Recharts `LineChart` (`connectNulls={false}`), multi-station comparison chart, and tabular historical records.
  5. `/alerts` — **Alerts:** Interactive application-configured warning threshold editor (persisted in `localStorage` and evaluated by `/api/alerts`), explicit non-official disclaimer, category filters, and severity-ranked alerts.
  6. `/about` — **About Data:** Full transparency documentation, verbatim non-ownership statement, visual 9-layer IoT data flow diagram, pollutant sensor reference, and official clickable links.

---

## 11. Complete IoT Architecture Diagram

```text
+-----------------------------------------------------------------------+
|  LAYER 1: Government Air Quality Sensors (TNPCB CAAQMS Analyzers)     |
|  PM2.5 | PM10 | NO2 | SO2 | CO | O3 | Meteorological (where equipped) |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  LAYER 2: Existing Government Monitoring Stations (Chennai, TN)       |
|  Perungudi (12046) | Arumbakkam (11581) | Kodungaiyur (11579) |       |
|  Royapuram (11578) — Owned by TNPCB                                   |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  LAYER 3: Station Data Acquisition Controller (Government DAS)        |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  LAYER 4: Existing Communication Network (Outside Our Control)        |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  LAYER 5: CPCB Data Provider  --->  OpenAQ Open Data Platform         |
+-----------------------------------+-----------------------------------+
                                    |
                                    v  HTTPS REST (GET) + JSON
                                    |  Header: X-API-Key (Server-Side)
+-----------------------------------------------------------------------+
|  LAYER 6: OpenAQ API v3 (https://api.openaq.org/v3)                   |
|  /locations/{id} | /sensors | /latest | /sensors/{id}/hours           |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  LAYER 7: Chennai AirWatch Node.js + Express Backend (Port 4000)      |
|  Auth Proxy | TTL Cache (5 min) | Timeout Handling | Rate Limiter     |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  LAYER 8: Data Validation & Normalization Engine                      |
|  Unit Preservation | UTC -> IST | Freshness (Recent/Stale/Unavail.)   |
+-----------------------------------+-----------------------------------+
                                    |
                                    v  HTTP/HTTPS REST (GET) + JSON
+-----------------------------------------------------------------------+
|  LAYER 9: Next.js Dark-Mode Environmental Dashboard (Port 3000)       |
|  Overview | Station Map | Live View | Analytics | Alerts | About Data |
+-----------------------------------------------------------------------+
```

---

## 12. Backend API Endpoint Descriptions

1. **`GET /api/health`** — Returns backend service status, `openaq.configured` boolean, cache hit/miss counts, freshness threshold, and server timestamps in UTC & IST.
2. **`GET /api/stations`** — Returns all 4 configured Chennai stations with metadata, dynamically fetched coordinates (or `null`), sensor count, availability state (`recent` / `stale` / `unavailable`), and latest measurement timestamp.
3. **`GET /api/stations/:stationId`** — Returns detailed metadata and full sensor list (`sensorId`, `parameter`, `unit`, `datetimeFirst`, `datetimeLast`) for a single configured station.
4. **`GET /api/readings/:stationId`** — Returns normalized latest measurements for a station, keeping individual sensors distinct (`allSensorReadings`) and explicitly marking unreported core pollutants as `value: null, status: "unavailable"`.
5. **`GET /api/readings/:stationId/history`** — Accepts `parameter`, `range` (`24h` | `7d` | `30d`), and optional `sensorId`. Queries OpenAQ `/v3/sensors/{sensorId}/hours`, inserts explicit gap markers (`isGap: true, value: null`), and computes real `min`, `max`, `avg`, and `validCount`.
6. **`GET /api/overview`** — Returns city-level summary counts, station-attributed pollutant cards (without averaging stations), and per-station comparison rows.
7. **`GET /api/alerts`** — Evaluates real station readings against application-configured thresholds (optional query params `pm25`, `pm10`, `no2`, `so2`, `co`, `o3`) and appends `stale_data` and `station_unavailable` alerts.

---

## 13. Example JSON Request/Response Payloads

> **Schema Note:** The payloads below illustrate the internal JSON response schema structure using placeholder/null values. At runtime, all non-null environmental readings are populated exclusively from authentic OpenAQ API v3 responses.

### Request 1: `GET /api/readings/12046`

Response (`200 OK`, schema illustration when station data is unavailable):

```json
{
  "station": {
    "id": 12046,
    "name": "Perungudi, Chennai - TNPCB",
    "shortName": "Perungudi",
    "locality": "Perungudi, South Chennai",
    "owner": "Tamil Nadu Pollution Control Board (TNPCB)",
    "provider": "Central Pollution Control Board (CPCB)",
    "instrumentType": "Government Monitor",
    "coordinates": null,
    "openaqExplorerUrl": "https://explore.openaq.org/locations/12046"
  },
  "source": "OpenAQ API v3",
  "measurements": [
    {
      "parameter": "pm25",
      "displayName": "PM2.5",
      "value": null,
      "unit": "µg/m³",
      "sensorId": null,
      "stationId": 12046,
      "measuredAt": null,
      "measuredAtIST": null,
      "ageMinutes": null,
      "status": "unavailable",
      "reportedByStation": false,
      "source": "OpenAQ API v3"
    }
  ],
  "allSensorReadings": [],
  "hasMultipleSensorsForSameParameter": false,
  "lastFetchedAt": null,
  "lastFetchedAtIST": null,
  "latestMeasurementAt": null,
  "latestMeasurementAtIST": null,
  "freshnessThresholdMinutes": 120,
  "dataStatus": "unavailable",
  "isCached": false,
  "error": "OpenAQ API key is not configured. Set OPENAQ_API_KEY in backend/.env to fetch live government station measurements."
}
```

### Request 2: `GET /api/health`

Response (`200 OK`):

```json
{
  "status": "degraded",
  "service": "Chennai AirWatch API",
  "version": "1.0.0",
  "timestampUtc": "2026-12-16T04:15:00.000Z",
  "timestampIST": "16 Dec 2026, 09:45:00 am IST",
  "openaq": {
    "configured": false,
    "baseUrl": "https://api.openaq.org/v3",
    "status": "setup_required"
  },
  "settings": {
    "freshnessThresholdMinutes": 120,
    "cacheTtlSeconds": 300,
    "requestTimeoutMs": 10000
  },
  "cache": {
    "entries": 0,
    "hits": 0,
    "misses": 0
  }
}
```

---

## 14. Dashboard Wireframe

```text
+------------------------------------------------------------------------------+
| CHENNAI AIRWATCH  "Real Data. Cleaner Decisions."       [API STATUS: ONLINE] |
| Overview | Station Explorer | Live Monitoring | Analytics | Alerts | About   |
+------------------------------------------------------------------------------+
| CHENNAI ENVIRONMENTAL OVERVIEW                      [IST Clock] [Sync Data]  |
| Last API Sync: <IST Time> | Available Stations: X/4 | Freshness: <= 120 min  |
+------------------------------------------------------------------------------+
| [PM2.5]            [PM10]             [NO2]              [SO2]               |
| Actual / N/A       Actual / N/A       Actual / N/A       Actual / N/A        |
| Station + IST      Station + IST      Station + IST      Station + IST       |
| [RECENT/STALE/N/A] [RECENT/STALE/N/A] [RECENT/STALE/N/A] [RECENT/STALE/N/A]  |
+------------------------------------------------------------------------------+
| [CO]               [O3]               [CHENNAI STATIONS]                     |
| Actual / N/A       Actual / N/A       - Perungudi (#12046)    [STATUS]       |
| Station + IST      Station + IST      - Arumbakkam (#11581)   [STATUS]       |
|                                       - Kodungaiyur (#11579)  [STATUS]       |
|                                       - Royapuram (#11578)    [STATUS]       |
+------------------------------------------------------------------------------+
| [STATION-TO-STATION COMPARISON BAR CHART & TABLE]   (PM2.5|PM10|NO2|SO2|CO|O3)|
+------------------------------------------------------------------------------+
| DATA SOURCE: OPENAQ API V3 | STATION OWNER: TNPCB | DATA PROVIDER: CPCB      |
+------------------------------------------------------------------------------+
```

---

## 15. Software Test Cases

| Test ID | Test Case Name | Preconditions / Input | Expected Result | Verification Method |
| --- | --- | --- | --- | --- |
| **Test 1** | Fetch Configured Chennai Monitoring Stations | Call `GET /api/stations` and open `/stations` | All 4 TNPCB stations (`12046`, `11581`, `11579`, `11578`) appear with accurate names, IDs, ownership (TNPCB/CPCB), and availability states; coordinates appear only if returned by OpenAQ. | Automated Vitest + Live HTTP check |
| **Test 2** | Fetch a Station's Latest Measurements | Call `GET /api/readings/12046` with valid OpenAQ response | Actual pollutant values, native units, sensor IDs, UTC and IST timestamps, and `RECENT`/`STALE` freshness badges are displayed accurately; `X-API-Key` is never exposed in response. | Automated Vitest (`app.test.ts`) |
| **Test 3** | Switch Between Monitoring Stations | On `/live`, click Perungudi → Arumbakkam → Kodungaiyur → Royapuram | Dashboard fetches `/api/readings/:stationId` for each selected station and updates displayed sensors, timestamps, and OpenAQ links accordingly. | Frontend runtime & route verification |
| **Test 4** | Missing Pollutant Data Handling | Station does not report `pm10` (or sensor has no reading) | Backend returns `value: null, status: "unavailable"`; UI displays `N/A` / `UNAVAILABLE` and NEVER displays `0` or fabricated numbers. | Automated Vitest (`app.test.ts`) |
| **Test 5** | Historical Gap Preservation & Statistics | Call `GET /api/readings/12046/history?parameter=pm25&range=24h` where hours are missing | Explicit gap marker (`isGap: true, value: null`) is inserted between discontinuous hours; Recharts renders with `connectNulls={false}`; `min`, `max`, `avg` are calculated solely over valid values. | Automated Vitest (`app.test.ts`) |
| **Test 6** | Threshold Alert Evaluation & Disclaimer | Call `GET /api/alerts?pm25=50` with reading `95.5 µg/m³` | Generates `critical` alert containing station name, actual value, unit, timestamp, configured threshold, and explicit `"Application-Configured Warning Threshold"` label + non-official disclaimer. | Automated Vitest (`app.test.ts`) |

---

## 16. Failure-Handling Test Cases

| Test ID | Failure Scenario | Simulated Condition | Expected Result | Verification Method |
| --- | --- | --- | --- | --- |
| **Fail 1** | OpenAQ API Failure or Timeout (with Warm Cache) | Prior request succeeded, then forced refresh (`?refresh=true`) triggers `AbortError` timeout | Backend catches timeout cleanly, returns HTTP `200` with `isCached: true`, surfaces clear upstream timeout error message, and preserves last real cached readings honestly labeled as cached. | Automated Vitest (`app.test.ts`) |
| **Fail 2** | OpenAQ API Timeout (with Cold Cache) | Upstream times out for station `11578` with no prior cached data | Returns `dataStatus: "unavailable"`, all measurement values `null`, clear timeout message, zero fabricated fallback values. | Automated Vitest (`app.test.ts`) |
| **Fail 3** | Missing `OPENAQ_API_KEY` | Backend starts without `OPENAQ_API_KEY` | `/api/health` reports `openaq.status: "setup_required"`; frontend renders clear OpenAQ API setup instructions and honest `N/A` / `UNAVAILABLE` states across all pages. | Automated Vitest + Live Server Test |
| **Fail 4** | Invalid or Unconfigured Station ID | Request `GET /api/stations/not-a-number` and `GET /api/stations/999999` | Returns HTTP `400 Bad Request` for non-numeric ID and HTTP `404 Not Found` with list of valid configured station IDs for unknown IDs. | Automated Vitest + Live HTTP check |

---

## 17. Limitations

1. **Upstream Publishing Latency:** Government stations report hourly/periodic aggregates rather than second-by-second streams; delays in TNPCB → CPCB → OpenAQ ingestion pipelines directly affect measurement freshness.
2. **Incomplete Sensor Coverage:** Individual analyzers may be absent or offline for maintenance at certain Chennai stations, limiting cross-station comparisons for specific gases.
3. **No Official AQI Computation Without Full Averaging Windows:** Official Indian CPCB National AQI requires validated 24-hour/8-hour rolling averages across at least three pollutants (including PM2.5 or PM10). Computing an ad-hoc AQI from instantaneous or partial readings would be scientifically invalid.
4. **OpenAQ API Key & Rate Limits:** Live data retrieval requires a free OpenAQ API v3 key configured in `backend/.env` and is subject to OpenAQ's API rate limits (mitigated via server-side 5-minute caching).
5. **In-Memory Cache Persistence:** Server-side caching resets on backend restart unless backed by optional SQLite/Redis storage.

---

## 18. Future Improvements

1. **Optional SQLite Snapshot Archive:** Persist verified historical snapshots locally (strictly from real OpenAQ responses) to accelerate 30-day comparative analytics and preserve audit history across restarts.
2. **Official CPCB National AQI Engine:** Implement the exact CPCB sub-index breakpoint formula strictly when a station meets the full 24-hour/8-hour averaging and ≥ 3 pollutant prerequisite criteria.
3. **Dynamic Station Discovery:** Allow administrators to search and add additional verified Chennai/Tamil Nadu OpenAQ monitoring stations directly from a configuration endpoint.
4. **Notification Channels:** Optional email or webhook digests for application-configured threshold breaches or prolonged station downtime.
5. **CSV/JSON Data Export:** Enable researchers and students to export verified historical tables with full OpenAQ sensor and timestamp provenance.

---

## 19. References

1. **OpenAQ Explorer:** https://explore.openaq.org/
2. **OpenAQ API v3 Documentation:** https://docs.openaq.org/
3. **OpenAQ API Registration:** https://explore.openaq.org/register
4. **Tamil Nadu Pollution Control Board (TNPCB):** https://tnpcb.gov.in/
5. **Central Pollution Control Board (CPCB) — National Air Quality Index:** https://cpcb.nic.in/
6. **Leaflet Mapping Library:** https://leafletjs.com/
7. **OpenStreetMap Contributors:** https://www.openstreetmap.org/
