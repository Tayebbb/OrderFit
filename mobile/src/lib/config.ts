/**
 * Runtime configuration from EXPO_PUBLIC_* variables (see mobile/.env.example).
 *
 * dataMode "mock" serves screens from src/lib/mock so the frontend role can build UI before
 * the backend mobile endpoints exist. "live" calls the FastAPI backend at apiUrl.
 * A production bundle with no explicit mode uses the hosted API. Never put secrets in
 * EXPO_PUBLIC_* variables: they ship inside the app bundle.
 */
export type DataMode = 'mock';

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
