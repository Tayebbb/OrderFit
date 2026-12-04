import { useQuery } from '@tanstack/react-query';
import { converter, type Currency } from './currency';
import { demoRates } from './mock/rates';

/** The converter and order entry use the same fixed demonstration table. */
export async function convert(amount: string, from: Currency, to: Currency) {
  return converter(demoRates)(amount, from, to);
}

export function useRates(enabled = true) {
  return useQuery({
    queryKey: ['reference-rates'],
    queryFn: () => demoRates,
    enabled,
    staleTime: Infinity,
  });
}
