import type { StoreProductInput, StoreSaleInput } from '@guaranix/shared/schemas';
import type { StoreProduct, StoreSale, StoreSalesSummary } from '@guaranix/shared/api';
import { useApi } from '@guaranix/ui/data';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './keys';

export function useStoreProducts() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.storeProducts,
    queryFn: async () =>
      (await api.get<{ products: StoreProduct[] }>('/box/store/products')).products,
  });
}

export function useSaveStoreProduct(productId: string | null) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: StoreProductInput) => {
      const response = productId
        ? await api.put<{ product: StoreProduct }>(`/box/store/products/${productId}`, input)
        : await api.post<{ product: StoreProduct }>('/box/store/products', input);
      return response.product;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.storeProducts }),
  });
}

/** Box-local dates, both included. */
export function useStoreSales(from: string, to: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.storeSales(from, to),
    queryFn: () => api.get<StoreSalesSummary>('/box/store/sales', { from, to }),
  });
}

/** A sale changes stock and, charged to a member, what they owe: Cobros refreshes too. */
async function invalidateAfterSale(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all(
    [
      queryKeys.storeProducts,
      queryKeys.allStoreSales,
      queryKeys.allCharges,
      queryKeys.debtors,
      ['dashboard'],
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function useCreateStoreSale() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: StoreSaleInput) =>
      (await api.post<{ sale: StoreSale }>('/box/store/sales', input)).sale,
    onSuccess: () => invalidateAfterSale(queryClient),
  });
}

export function useVoidStoreSale() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (saleId: string) =>
      (await api.post<{ sale: StoreSale }>(`/box/store/sales/${saleId}/void`, {})).sale,
    onSuccess: () => invalidateAfterSale(queryClient),
  });
}
