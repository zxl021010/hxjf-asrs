import { request } from '@umijs/max';
import type { ApiResponse, PageResult, RequestOptions } from '../api-response';

export const EXCEPTION_QUERY_KEY = ['exceptions'] as const;
export async function getExceptionPage(
  query: ExceptionAPI.PageQuery,
  options?: RequestOptions,
): Promise<PageResult<ExceptionAPI.Exception>> {
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const response = await request<ApiResponse<PageResult<ExceptionAPI.Exception>>>(
    `/admin/fg/exception/page?${params}`,
    { ...options, method: 'GET' },
  );
  if (response?.code !== 200) throw new Error(response?.msg || '异常查询失败');
  const data = response.data;
  if (
    !Array.isArray(data?.list) ||
    !Number.isInteger(data.total) ||
    data.total < 0 ||
    data.list.some(
      (item) =>
        !item ||
        !Number.isInteger(item.id) ||
        typeof item.category !== 'string' ||
        typeof item.status !== 'string' ||
        (item.message != null && typeof item.message !== 'string'),
    )
  )
    throw new Error('异常数据格式错误，请重试');
  return data;
}
export async function handleException(
  exceptionId: number,
  action: ExceptionAPI.Action,
  remark?: string,
): Promise<void> {
  if (!Number.isInteger(exceptionId) || exceptionId < 0 || !['RETRY', 'RESEND'].includes(action))
    throw new Error('请选择有效的异常和处理方式');
  const response = await request<ApiResponse<boolean>>('/admin/fg/exception/handle', {
    method: 'POST',
    data: { exceptionId, action, ...(remark?.trim() ? { remark: remark.trim() } : {}) },
  });
  if (response?.code !== 200 || response.data === false) throw new Error(response?.msg || '异常处理失败');
}
