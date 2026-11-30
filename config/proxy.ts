import env from './env';

const proxy: Record<string, { target: string; changeOrigin: boolean; pathRewrite: Record<string, string> }> =
  env.API_PROXY_TARGET
    ? {
        '/api': {
          target: env.API_PROXY_TARGET,
          changeOrigin: true,
          pathRewrite: { '^/api': '' },
        },
      }
    : {};

export default proxy;
