import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

export const appEnv = process.env.REACT_APP_ENV || 'dev';

const envFiles: Record<string, string> = {
  dev: '.env.development',
  test: '.env.test',
  prod: '.env.production',
};
const envFile = envFiles[appEnv];

if (!envFile) {
  throw new Error(`不支持的 REACT_APP_ENV: ${appEnv}，请使用 dev、test 或 prod`);
}

const root = resolve(__dirname, '..');
const env = {
  ...parseEnv(readFileSync(resolve(root, '.env'), 'utf8')),
  ...parseEnv(readFileSync(resolve(root, envFile), 'utf8')),
};

// 本地覆盖文件不提交到仓库，环境专属的本地配置优先级最高。
for (const file of ['.env.local', `${envFile}.local`]) {
  const path = resolve(root, file);
  if (existsSync(path)) {
    Object.assign(env, parseEnv(readFileSync(path, 'utf8')));
  }
}

export default env;
