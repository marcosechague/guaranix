import type { ProgressExercise } from '@guaranix/shared/api';
import type { ProgressExerciseInput } from '@guaranix/shared/schemas';
import { progressKeys, useApi } from '@guaranix/ui/data';
import { useMutation, useQueryClient } from '@tanstack/react-query';

function useInvalidateExercises() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: progressKeys.exercises });
}

export function useSaveProgressExercise() {
  const api = useApi();
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: async ({ id, ...input }: ProgressExerciseInput & { id?: string | undefined }) =>
      (id
        ? await api.patch<{ exercise: ProgressExercise }>(`/box/progress/exercises/${id}`, input)
        : await api.post<{ exercise: ProgressExercise }>('/box/progress/exercises', input)
      ).exercise,
    onSuccess: invalidate,
  });
}

export function useArchiveProgressExercise() {
  const api = useApi();
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: (exerciseId: string) => api.delete(`/box/progress/exercises/${exerciseId}`),
    onSuccess: invalidate,
  });
}

export function useAddSuggestedExercises() {
  const api = useApi();
  const invalidate = useInvalidateExercises();
  return useMutation({
    mutationFn: async () =>
      (await api.post<{ exercises: ProgressExercise[] }>('/box/progress/exercises/suggested', {}))
        .exercises,
    onSuccess: invalidate,
  });
}
