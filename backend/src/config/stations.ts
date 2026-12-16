export interface ConfiguredStation {
  id: number;
  name: string;
  shortName: string;
  locality: string;
  city: string;
  state: string;
  country: string;
  owner: string;
  provider: string;
  instrumentType: string;
  openaqExplorerUrl: string;
}

/**
 * Verified public government air quality monitoring stations in Chennai, Tamil Nadu, India.
 * Station metadata (including GPS coordinates, active sensors, and latest timestamps)
 * is retrieved dynamically from OpenAQ API v3 — coordinates are NEVER hardcoded or invented.
 */
export const CHENNAI_STATIONS: readonly ConfiguredStation[] = [
  {
    id: 12046,
    name: 'Perungudi, Chennai - TNPCB',
    shortName: 'Perungudi',
    locality: 'Perungudi, South Chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    owner: 'Tamil Nadu Pollution Control Board (TNPCB)',
    provider: 'Central Pollution Control Board (CPCB)',
    instrumentType: 'Government Monitor',
    openaqExplorerUrl: 'https://explore.openaq.org/locations/12046',
  },
  {
    id: 11581,
    name: 'Arumbakkam, Chennai - TNPCB',
    shortName: 'Arumbakkam',
    locality: 'Arumbakkam, Central-West Chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    owner: 'Tamil Nadu Pollution Control Board (TNPCB)',
    provider: 'Central Pollution Control Board (CPCB)',
    instrumentType: 'Government Monitor',
    openaqExplorerUrl: 'https://explore.openaq.org/locations/11581',
  },
  {
    id: 11579,
    name: 'Kodungaiyur, Chennai - TNPCB',
    shortName: 'Kodungaiyur',
    locality: 'Kodungaiyur, North Chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    owner: 'Tamil Nadu Pollution Control Board (TNPCB)',
    provider: 'Central Pollution Control Board (CPCB)',
    instrumentType: 'Government Monitor',
    openaqExplorerUrl: 'https://explore.openaq.org/locations/11579',
  },
  {
    id: 11578,
    name: 'Royapuram, Chennai - TNPCB',
    shortName: 'Royapuram',
    locality: 'Royapuram, North-East Chennai',
    city: 'Chennai',
    state: 'Tamil Nadu',
    country: 'India',
    owner: 'Tamil Nadu Pollution Control Board (TNPCB)',
    provider: 'Central Pollution Control Board (CPCB)',
    instrumentType: 'Government Monitor',
    openaqExplorerUrl: 'https://explore.openaq.org/locations/11578',
  },
] as const;

export const CORE_POLLUTANTS = ['pm25', 'pm10', 'no2', 'so2', 'co', 'o3'] as const;
export type CorePollutant = (typeof CORE_POLLUTANTS)[number];

export interface ParameterDescriptor {
  code: string;
  displayName: string;
  fullName: string;
  defaultUnit: string;
  category: 'particulate' | 'gas' | 'meteorological' | 'other';
  description: string;
}

export const PARAMETER_DESCRIPTORS: Record<string, ParameterDescriptor> = {
  pm25: {
    code: 'pm25',
    displayName: 'PM2.5',
    fullName: 'Fine Particulate Matter (≤ 2.5 µm)',
    defaultUnit: 'µg/m³',
    category: 'particulate',
    description: 'Fine inhalable airborne particles with aerodynamic diameter 2.5 micrometers or smaller.',
  },
  pm10: {
    code: 'pm10',
    displayName: 'PM10',
    fullName: 'Inhalable Particulate Matter (≤ 10 µm)',
    defaultUnit: 'µg/m³',
    category: 'particulate',
    description: 'Coarse and fine inhalable dust and aerosol particles 10 micrometers or smaller.',
  },
  no2: {
    code: 'no2',
    displayName: 'NO₂',
    fullName: 'Nitrogen Dioxide',
    defaultUnit: 'µg/m³',
    category: 'gas',
    description: 'Reactive nitrogen oxide gas primarily emitted by motor vehicles and power generation.',
  },
  so2: {
    code: 'so2',
    displayName: 'SO₂',
    fullName: 'Sulfur Dioxide',
    defaultUnit: 'µg/m³',
    category: 'gas',
    description: 'Sulfur-containing gas produced by industrial combustion and high-sulfur fuel burning.',
  },
  co: {
    code: 'co',
    displayName: 'CO',
    fullName: 'Carbon Monoxide',
    defaultUnit: 'µg/m³',
    category: 'gas',
    description: 'Colorless, odorless gas formed by incomplete combustion of carbon-based fuels.',
  },
  o3: {
    code: 'o3',
    displayName: 'O₃',
    fullName: 'Ground-Level Ozone',
    defaultUnit: 'µg/m³',
    category: 'gas',
    description: 'Secondary photochemical pollutant formed when nitrogen oxides and VOCs react in sunlight.',
  },
  temperature: {
    code: 'temperature',
    displayName: 'Temperature',
    fullName: 'Ambient Temperature',
    defaultUnit: '°C',
    category: 'meteorological',
    description: 'Ambient air temperature reported by station meteorological instruments.',
  },
  relativehumidity: {
    code: 'relativehumidity',
    displayName: 'Humidity',
    fullName: 'Relative Humidity',
    defaultUnit: '%',
    category: 'meteorological',
    description: 'Relative humidity percentage reported by station meteorological instruments.',
  },
  rh: {
    code: 'rh',
    displayName: 'Humidity',
    fullName: 'Relative Humidity',
    defaultUnit: '%',
    category: 'meteorological',
    description: 'Relative humidity percentage reported by station meteorological instruments.',
  },
};

export function findConfiguredStation(stationId: number): ConfiguredStation | undefined {
  return CHENNAI_STATIONS.find((s) => s.id === stationId);
}
