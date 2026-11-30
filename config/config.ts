import { defineConfig } from '@umijs/max';
import env, { appEnv } from './env';
import proxy from './proxy';
import routes from './routes';

const { REACT_APP_VERSION, REACT_APP_TIME } = process.env;
const REACT_APP_ENV = appEnv;
export default defineConfig({
  title: '海峡金成品立体库',
  antd: {
    configProvider: {},
    appConfig: {},
  },
  hash: true,
  model: {},
  initialState: {},
  request: {},
  reactQuery: {},
  layout: {},
  routes,
  mock: false,
  manifest: {
    basePath: '/',
  },
  proxy,
  define: {
    'process.env.REACT_APP_ENV': REACT_APP_ENV,
    'process.env.REACT_APP_VERSION': REACT_APP_VERSION,
    'process.env.REACT_APP_TIME': REACT_APP_TIME,
    'process.env.API_BASE_URL': env.API_BASE_URL,
    'process.env.AUTH_BASE_URL': env.AUTH_BASE_URL,
    'process.env.SITE_NAME': env.SITE_NAME,
    'process.env.LOGIN_TITLE': env.LOGIN_TITLE,
    'process.env.LOGO_PNG': env.LOGO_PNG,
    'process.env.FAVICON_ICON': env.FAVICON_ICON,
  },
  npmClient: 'npm',
  extraBabelPlugins: [...(REACT_APP_ENV === 'dev' || REACT_APP_ENV === 'test' ? [] : ['transform-remove-console'])],
  ...(REACT_APP_ENV !== 'dev' ? { utoopack: {} } : {}),
  tailwindcss: {},
});
