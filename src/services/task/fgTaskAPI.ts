import { request } from '@umijs/max';
import type { ApiResponse, PageResult, RequestOptions } from '../api-response';

// Shared with order detail queries so order mutations also refresh open records.
export const TASK_QUERY_KEY = ['order-tasks'] as const;

function validTask(task: FgTaskAPI.Task): boolean {
  if (
    !task ||
    ['taskNo', 'taskType', 'phase'].some(
      (key) =>
        typeof task[key as keyof FgTaskAPI.Task] !== 'string' || !(task[key as keyof FgTaskAPI.Task] as string).trim(),
    )
  )
    return false;
  if (
    ['orderNos', 'salesNos'].some((key) => {
      const value = task[key as 'orderNos' | 'salesNos'];
      return value != null && (!Array.isArray(value) || value.some((no) => typeof no !== 'string'));
    })
  )
    return false;
  return ['beforeQty', 'actualQty', 'plannedQty'].every((key) => {
    const value = task[key as 'beforeQty' | 'actualQty' | 'plannedQty'];
    return value == null || (typeof value === 'number' && Number.isFinite(value));
  });
}

/** Server-side filters and pagination; a failed request is never an empty record list. */
export async function getFgTaskPage(
  query: FgTaskAPI.PageQuery,
  options?: RequestOptions,
): Promise<PageResult<FgTaskAPI.Task>> {
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const response = await request<ApiResponse<PageResult<FgTaskAPI.Task>>>(`/admin/fg/task/page?${params}`, {
    ...options,
    method: 'GET',
  });
  if (response?.code !== 200) throw new Error(response?.msg || '获取出入库记录失败');
  const data = response.data;
  if (!Array.isArray(data?.list) || !Number.isInteger(data.total) || data.total < 0 || !data.list.every(validTask))
    throw new Error('任务数据格式异常，请重试');
  return data;
}
