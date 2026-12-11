import type {
  AccessActivityView,
  AccessCredentialInput,
  AccessDoorView,
  CreateAccessDoorInput,
  DoorOpenOutcome,
  MemberAccessView,
  UnknownCardView,
  UpdateAccessDoorInput,
} from '@guaranix/shared/schemas';
import { useApi } from '@guaranix/ui/data';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './keys';

/** The box's turnstiles and doors; ZKTeco ones show whether the device is calling in. */
export function useAccessDoors(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.accessDoors,
    queryFn: async () => (await api.get<{ doors: AccessDoorView[] }>('/box/access/doors')).doors,
    enabled,
    staleTime: 60_000,
  });
}

/** Creates a door, or updates one when `doorId` is set. */
export function useSaveAccessDoor(doorId: string | null) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateAccessDoorInput | UpdateAccessDoorInput) =>
      doorId
        ? (await api.patch<{ door: AccessDoorView }>(`/box/access/doors/${doorId}`, input)).door
        : (await api.post<{ door: AccessDoorView }>('/box/access/doors', input)).door,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accessDoors }),
  });
}

export function useOpenDoor() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (doorId: string) =>
      (await api.post<{ door: DoorOpenOutcome }>(`/box/access/doors/${doorId}/open`, {})).door,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.allAccessActivity }),
  });
}

export function useResyncDoor() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (doorId: string) => api.post(`/box/access/doors/${doorId}/resync`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.accessDoors }),
  });
}

/** One box day at the doors; refreshed while the screen is open, like a live board. */
export function useAccessActivity(date: string, locationId: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.accessActivity(date, locationId),
    queryFn: async () =>
      (
        await api.get<{ activity: AccessActivityView }>('/box/access/events', {
          date,
          ...(locationId ? { locationId } : {}),
        })
      ).activity,
    refetchInterval: 15_000,
  });
}

export function useMemberAccess(memberId: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.memberAccess(memberId),
    queryFn: async () =>
      (await api.get<{ access: MemberAccessView }>(`/box/access/members/${memberId}`)).access,
  });
}

export function useSaveMemberAccess(memberId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AccessCredentialInput) =>
      (await api.put<{ access: MemberAccessView }>(`/box/access/members/${memberId}`, input))
        .access,
    onSuccess: (access) => {
      queryClient.setQueryData(queryKeys.memberAccess(memberId), access);
      void queryClient.invalidateQueries({ queryKey: queryKeys.unknownCards });
    },
  });
}

/** Cards just tapped on a turnstile that nobody has: the front desk picks one to hand out. */
export function useUnknownCards(enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.unknownCards,
    queryFn: async () =>
      (await api.get<{ cards: UnknownCardView[] }>('/box/access/unknown-cards')).cards,
    enabled,
    refetchInterval: enabled ? 5_000 : false,
  });
}

/** "Accesos" in the menu: for the front desk, once the box has a door. */
export function useShowsAccess(canSee: boolean): boolean {
  const doors = useAccessDoors(canSee);
  return canSee && (doors.data ?? []).length > 0;
}
