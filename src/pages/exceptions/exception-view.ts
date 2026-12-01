import dayjs from 'dayjs';
export const CATEGORIES = [
  { value: 'PLC', label: 'PLC 异常' },
  { value: 'BIZ', label: '业务异常' },
  { value: 'PD', label: '盘点异常' },
] as const;
export const exceptionTime = (time: string | null) =>
  !time ? '—' : dayjs(time).isValid() ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : time;
export const actionLabel = (action: string | null) =>
  action === 'RETRY' ? '继续' : action === 'RESEND' ? '重新下发' : action || '—';
