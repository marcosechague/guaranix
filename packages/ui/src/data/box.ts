import { calendarDateIn, setVocabulary, vocabularyFor } from '@guaranix/shared';
import type { CurrentBoxResponse } from '@guaranix/shared/api';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './ApiProvider';

export const currentBoxKey = ['box'] as const;

export function useCurrentBox() {
  const api = useApi();
  return useQuery({
    queryKey: currentBoxKey,
    queryFn: async () => {
      const current = await api.get<CurrentBoxResponse>('/box/current');
      // Before the screens re-render with the box, so they already say "gimnasio" if it is one.
      setVocabulary(current.box ? vocabularyFor(current.box.businessType) : 'box');
      return current;
    },
    staleTime: 10 * 60_000,
  });
}

const FALLBACK_TIME_ZONE = 'America/Asuncion';

/** Box time zone and today's date there; times on screen are always box-local. */
export function useBoxClock() {
  const { data } = useCurrentBox();
  const timeZone = data?.box?.timezone ?? FALLBACK_TIME_ZONE;
  return {
    timeZone,
    today: calendarDateIn(timeZone, new Date()),
    boxName: data?.box?.name,
    role: data?.role,
    /** Undefined until the box loads. */
    checkInModes: data?.box?.checkInModes,
    /** WOD, timer and marks. Undefined until the box loads, so nothing flashes off and on. */
    workoutsEnabled: data?.box?.workoutsEnabled,
    /** The store, when the box's GuaraniX plan includes it. Undefined until the box loads. */
    storeEnabled: data?.box?.storeEnabled,
  };
}
