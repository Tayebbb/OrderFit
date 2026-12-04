/** Standalone runtime configuration: mock data is always enabled. */
export type DataMode = 'mock' | 'live';

export const hostedApiUrl = '';

export function resolveDataMode(_requested?: string, _nodeEnv?: string): DataMode {
  return 'mock';
}

export function resolveApiUrl(_requested: string | undefined, _mode: DataMode): string {
  return '';
}

const dataMode = resolveDataMode(process.env.EXPO_PUBLIC_DATA_MODE, process.env.NODE_ENV);

export const config = {
  apiUrl: '',
  dataMode,
  requestTimeoutMs: 15000,
} as const;
