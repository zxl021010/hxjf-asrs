import { request } from '@umijs/max';
import { ApiResponse, RequestOptions } from '../api-response';

/** 账号密码登录 */
export async function login(data: UserAPI.LoginReqVO, options?: RequestOptions): Promise<ApiResponse<UserAPI.LoginVO>> {
  return request<ApiResponse<UserAPI.LoginVO>>('/wms/auth/login', {
    method: 'POST',
    data,
    ...(options || {}),
  });
}

/** 退出登录 */
export async function logout(): Promise<ApiResponse<boolean>> {
  return request<ApiResponse<boolean>>('/wms/auth/logout', {
    method: 'POST',
  });
}

/** 获取账号信息 */
export async function getUserInfo(): Promise<ApiResponse<UserAPI.LoginVO>> {
  return request<ApiResponse<UserAPI.LoginVO>>('/wms/auth/info', {
    method: 'GET',
  });
}
