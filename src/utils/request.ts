import { UserModule } from '@/store/modules/user';
import type { AxiosRequestConfig, AxiosResponse } from '@umijs/max';
import { history } from '@umijs/max';
import { message } from 'antd';
import type { RequestConfig } from 'umi';

const excludeTokenRegex = /^\/?(public|expose)\/?(.*)/;

function redirectToLogin() {
  void UserModule.resetToken();
  if (window.location.pathname !== '/login') {
    history.replace('/login');
  }
}

interface ApiResponseData {
  code?: number;
  msg?: string;
  [key: string]: unknown;
}

interface ExtendedError extends Error {
  response?: { status: number; data?: unknown; config?: AxiosRequestConfig };
  config?: AxiosRequestConfig;
  code?: string | number;
  alreadyHandler?: boolean;
}

export const request: RequestConfig = {
  baseURL: process.env.API_BASE_URL,
  timeout: 60000,
  errorConfig: {},
  requestInterceptors: [
    [
      (config: AxiosRequestConfig): AxiosRequestConfig => {
        if (config.url === '/wms/auth/login' || (config.url && config.url.match(excludeTokenRegex))) {
          return config;
        }
        if (UserModule.token?.accessToken) {
          config.headers = config.headers || {};
          config.headers.Authorization = `Bearer ${UserModule.token.accessToken}`;
        }
        return config;
      },
      (error: unknown) => Promise.reject(error),
    ],
  ],
  responseInterceptors: [
    [
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (response: any) => {
        const res = response as AxiosResponse<ApiResponseData>;
        if (res.data?.code === 401) {
          redirectToLogin();
          return Promise.reject(new Error(res.data.msg || '登录已失效，请重新登录'));
        }
        if (res.status === 200 && res?.data?.code && res?.data?.code !== 200) {
          message.open({ content: res.data.msg, type: 'error' });
        }
        return response;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async (error: any) => {
        const err = error as ExtendedError;
        if (err?.response) {
          const response = err.response;
          if (response.status === 401) {
            redirectToLogin();
            return Promise.reject(error);
          } else if (response.status === 403) {
            message.open({ content: '没有权限执行此操作', type: 'error' });
            return Promise.reject(error);
          } else if (response.status === 500) {
            message.open({ content: '服务器异常', type: 'error' });
            err.alreadyHandler = true;
            return Promise.reject(response.data);
          }
          message.open({ content: `${response.status}:${err.code}`, type: 'error' });
          return Promise.reject(error);
        }
        if (err.toString().includes('Network Error')) {
          message.open({ content: '网络异常', type: 'error' });
          err.alreadyHandler = true;
          return Promise.reject(error);
        }
        return Promise.reject(error);
      },
    ],
  ],
};

export default request;
