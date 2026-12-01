import { request } from '@umijs/max';
import type { ApiResponse, RequestOptions } from '../api-response';

function isArm(value: DeviceAPI.Arm): boolean {
  return (
    !!value && typeof value.online === 'boolean' && typeof value.busy === 'boolean' && typeof value.alarm === 'boolean'
  );
}

export async function getDeviceStatus(options?: RequestOptions): Promise<DeviceAPI.Status> {
  const response = await request<ApiResponse<DeviceAPI.Status>>('/admin/fg/device/status', {
    ...options,
    method: 'GET',
    timeout: 8000,
  });
  if (response?.code !== 200) throw new Error(response?.msg || '设备状态查询失败');
  const data = response.data;
  if (
    !data ||
    typeof data.plcConnected !== 'boolean' ||
    !isArm(data.inbound) ||
    !isArm(data.outbound) ||
    typeof data.flyCamStatus !== 'string'
  ) {
    throw new Error('设备状态数据格式异常');
  }
  return data;
}
