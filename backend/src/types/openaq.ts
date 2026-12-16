/**
 * Official OpenAQ API v3 Response Type Definitions
 * Reference: https://docs.openaq.org/
 */

export interface OpenAQMeta {
  name: string;
  website: string;
  page: number;
  limit: number;
  found: number | string;
}

export interface OpenAQEnvelope<T> {
  meta: OpenAQMeta;
  results: T[];
}

export interface OpenAQDatetime {
  utc: string;
  local: string;
}

export interface OpenAQCoordinates {
  latitude: number | null;
  longitude: number | null;
}

export interface OpenAQNamedEntity {
  id: number;
  name: string;
}

export interface OpenAQCountry {
  id: number;
  code: string;
  name: string;
}

export interface OpenAQParameter {
  id: number;
  name: string;
  units: string;
  displayName?: string | null;
}

export interface OpenAQLocationSensorSummary {
  id: number;
  name: string;
  parameter?: OpenAQParameter;
}

export interface OpenAQLocation {
  id: number;
  name: string;
  locality?: string | null;
  timezone?: string | null;
  country?: OpenAQCountry | null;
  owner?: OpenAQNamedEntity | null;
  provider?: OpenAQNamedEntity | null;
  isMobile?: boolean;
  isMonitor?: boolean;
  instruments?: OpenAQNamedEntity[];
  sensors?: OpenAQLocationSensorSummary[];
  coordinates?: OpenAQCoordinates | null;
  bounds?: number[] | null;
  datetimeFirst?: OpenAQDatetime | null;
  datetimeLast?: OpenAQDatetime | null;
}

export interface OpenAQSensorLatest {
  datetime: OpenAQDatetime;
  value: number;
  coordinates?: OpenAQCoordinates | null;
}

export interface OpenAQSensorSummary {
  min?: number | null;
  q02?: number | null;
  q25?: number | null;
  median?: number | null;
  q75?: number | null;
  q98?: number | null;
  max?: number | null;
  avg?: number | null;
  sd?: number | null;
}

export interface OpenAQCoverage {
  expectedCount?: number | null;
  expectedInterval?: string | null;
  observedCount?: number | null;
  observedInterval?: string | null;
  percentComplete?: number | null;
  percentCoverage?: number | null;
  datetimeFrom?: OpenAQDatetime | null;
  datetimeTo?: OpenAQDatetime | null;
}

export interface OpenAQSensor {
  id: number;
  name: string;
  parameter: OpenAQParameter;
  datetimeFirst?: OpenAQDatetime | null;
  datetimeLast?: OpenAQDatetime | null;
  coverage?: OpenAQCoverage | null;
  latest?: OpenAQSensorLatest | null;
  summary?: OpenAQSensorSummary | null;
}

export interface OpenAQLatestReading {
  datetime: OpenAQDatetime;
  value: number;
  coordinates?: OpenAQCoordinates | null;
  sensorsId: number;
  locationsId: number;
}

export interface OpenAQPeriod {
  label?: string;
  interval?: string;
  datetimeFrom: OpenAQDatetime;
  datetimeTo: OpenAQDatetime;
}

export interface OpenAQHourRecord {
  value: number;
  parameter: OpenAQParameter;
  period: OpenAQPeriod;
  coordinates?: OpenAQCoordinates | null;
  summary?: OpenAQSensorSummary | null;
  coverage?: OpenAQCoverage | null;
}
