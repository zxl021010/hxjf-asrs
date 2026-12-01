import { Tag } from 'antd';
import dayjs from 'dayjs';
export const MODULES: Record<string, string> = {
  IN: '入库',
  OUT: '出库',
  PD: '盘点',
  REPLENISH: '补货',
  DEV: '设备',
  SLOT: '格位',
  SYS: '系统',
};
const levels: Record<string, string> = { INFO: '信息', SUCCESS: '成功', WARN: '警告', ERROR: '异常' };
const colors: Record<string, string> = { INFO: 'blue', SUCCESS: 'green', WARN: 'orange', ERROR: 'red' };
export const LogLevel = ({ level }: { level: string }) => <Tag color={colors[level]}>{levels[level] || level}</Tag>;
export const logTime = (time: string | null) =>
  time ? (dayjs(time).isValid() ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : time) : '—';
