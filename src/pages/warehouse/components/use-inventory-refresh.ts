import { useQueryClient } from '@umijs/max';
export function useInventoryRefresh() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      [['inventory'], ['orders'], ['order-tasks'], ['stocktake']].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
}
