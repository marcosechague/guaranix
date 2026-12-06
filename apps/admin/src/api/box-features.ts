import type { BoxFeatures } from '@guaranix/shared/schemas';
import { currentBoxKey, useApi } from '@guaranix/ui/data';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './keys';

export function useBoxFeatures() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.boxFeatures,
    queryFn: async () =>
      (await api.get<{ features: BoxFeatures }>('/box/settings/features')).features,
  });
}

export function useSaveBoxFeatures() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (features: BoxFeatures) =>
      (await api.patch<{ features: BoxFeatures }>('/box/settings/features', features)).features,
    onSuccess: async (features) => {
      queryClient.setQueryData(queryKeys.boxFeatures, features);
      // The menu and the home show the WOD only while it is on.
      await queryClient.invalidateQueries({ queryKey: currentBoxKey });
    },
  });
}
