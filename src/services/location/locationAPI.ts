import { request } from '@umijs/max';
import { ApiResponse, RequestOptions } from '../api-response';

/** 标记货位故障 */
export async function markLocationFault(
  locationNo: string,
  reason?: string,
  options?: RequestOptions,
): Promise<ApiResponse<boolean>> {
  return request<ApiResponse<boolean>>(`/locations/${locationNo}/mark-fault`, {
    method: 'POST',
    params: reason ? { reason } : undefined,
    ...(options || {}),
  });
}

/** 故障货位重新入库 */
export async function reInboundLocation(
  locationNo: string,
  data: LocationAPI.BoxReInboundReqVO,
  options?: RequestOptions,
): Promise<ApiResponse<LocationAPI.InboundResultVO>> {
  return request<ApiResponse<LocationAPI.InboundResultVO>>(`/locations/${locationNo}/re-inbound`, {
    method: 'POST',
    data,
    params: { locationNo },
    ...(options || {}),
  });
}
