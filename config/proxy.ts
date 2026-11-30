import env from './env';

const proxy = env.API_PROXY_TARGET
  ? {
      '/api': {
        target: env.API_PROXY_TARGET,
        changeOrigin: true,
      },
    }
  : {};

export default proxy;
