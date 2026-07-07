/**
 * Helpers to use TanStack Query with the app's Api layer.
 * Api.get / Api.post / etc. return { data, error, message, status } and do not throw.
 * useQuery/useMutation expect: return data on success, throw on error.
 */

type ApiResponse = {
  data?: unknown;
  error?: string | Record<string, unknown> | null;
  message?: string | null;
  status?: string | number;
};

/**
 * Use in queryFn: unwraps Api response, throws on error so TanStack Query can handle it.
 *
 * @example
 * const { data } = useQuery({
 *   queryKey: ['demand', selector, horizon],
 *   queryFn: () => queryFromApi(Api.get(url)) or queryFromApi(Api.post(url, body)),
 * });
 */
export async function queryFromApi<T>(promise: Promise<ApiResponse>): Promise<T> {
  const res = await promise;
  if (res.error != null || (res.status && Number(res.status) >= 400)) {
    const msg = typeof res.error === 'string' ? res.error : (res.message ?? 'Request failed');
    throw new Error(msg);
  }
  return (res.data ?? res) as T;
}

/**
 * Use in mutationFn: same as queryFromApi but for mutations. Return data on success.
 *
 * @example
 * const mutation = useMutation({
 *   mutationFn: (payload) => mutateFromApi(Api.post(ENDPOINTS.DEMAND_ITEMS, payload)),
 *   onSuccess: () => queryClient.invalidateQueries({ queryKey: ['demand'] }),
 * });
 */
export async function mutateFromApi<T>(promise: Promise<ApiResponse>): Promise<T> {
  return queryFromApi<T>(promise);
}
