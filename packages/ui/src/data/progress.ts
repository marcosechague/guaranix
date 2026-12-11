import type { LoggedProgress, ProgressEntry, ProgressExercise } from '@guaranix/shared/api';
import type { ProgressEntryInput } from '@guaranix/shared/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './ApiProvider';

/** Whose history: the signed-in member (`me`) or a member the staff is looking at. */
export type ProgressOwner = 'me' | { memberId: string };

export const progressKeys = {
  exercises: ['progress', 'exercises'] as const,
  allEntries: ['progress', 'entries'] as const,
  entries: (owner: ProgressOwner) =>
    ['progress', 'entries', owner === 'me' ? 'me' : owner.memberId] as const,
};

const entriesPath = (owner: ProgressOwner) =>
  owner === 'me' ? '/box/progress/me' : `/box/progress/members/${owner.memberId}`;

/** The box's exercises to follow (lifts, calisthenics skills, boxing tests). */
export function useProgressExercises() {
  const api = useApi();
  return useQuery({
    queryKey: progressKeys.exercises,
    queryFn: async () =>
      (await api.get<{ exercises: ProgressExercise[] }>('/box/progress/exercises')).exercises,
    staleTime: 10 * 60_000,
  });
}

/** Every logged attempt of one member, newest first. */
export function useProgressEntries(owner: ProgressOwner, { enabled = true } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: progressKeys.entries(owner),
    queryFn: async () => (await api.get<{ entries: ProgressEntry[] }>(entriesPath(owner))).entries,
    enabled,
  });
}

export function useLogProgress(owner: ProgressOwner) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProgressEntryInput) => api.post<LoggedProgress>(entriesPath(owner), input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: progressKeys.entries(owner) }),
  });
}

export function useDeleteProgressEntry(owner: ProgressOwner) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entryId: string) => api.delete(`/box/progress/entries/${entryId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: progressKeys.entries(owner) }),
  });
}
