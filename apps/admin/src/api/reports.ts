import type { ClassReport, CollectionReport, EntryReport } from '@guaranix/shared/api';
import { useApi } from '@guaranix/ui/data';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from './keys';

/** Reports change slowly: a minute of cache keeps switching periods instant. */
const REPORT_STALE_MS = 60_000;

export function useClassReport(from: string, to: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.classReport(from, to),
    queryFn: () => api.get<ClassReport>('/box/reports/classes', { from, to }),
    placeholderData: keepPreviousData,
    staleTime: REPORT_STALE_MS,
  });
}

export function useEntryReport(from: string, to: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.entryReport(from, to),
    queryFn: () => api.get<EntryReport>('/box/reports/entries', { from, to }),
    placeholderData: keepPreviousData,
    staleTime: REPORT_STALE_MS,
  });
}

export function useCollectionReport(months: number) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.collectionReport(months),
    queryFn: () =>
      api.get<CollectionReport>('/box/reports/collections', { months: String(months) }),
    placeholderData: keepPreviousData,
    staleTime: REPORT_STALE_MS,
  });
}
