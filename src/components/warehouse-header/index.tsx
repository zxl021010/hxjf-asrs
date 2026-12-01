import { Tooltip } from 'antd';
import React, { useEffect, useState } from 'react';
import { deviceLights, type DeviceLight } from './device-status';
import './style.css';
import { useDeviceStatus } from './use-device-status';

const clockFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const HeaderClock: React.FC = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <time className="warehouse-header-clock" dateTime={now.toISOString()} title="北京时间">
      {clockFormat.format(now).replace(/\//g, '-')}
    </time>
  );
};

const StatusChip: React.FC<DeviceLight> = ({ label, tone, title }) => (
  <Tooltip title={title}>
    <span className="warehouse-status-chip">
      <i aria-hidden="true" className={`warehouse-status-dot ${tone}`} />
      {label}
    </span>
  </Tooltip>
);

const WarehouseHeader: React.FC<{ user: React.ReactNode }> = ({ user }) => {
  const result = useDeviceStatus();
  return (
    <div className="warehouse-header-actions" role="group" aria-label="用户、设备状态与北京时间" tabIndex={0}>
      {user}
      {deviceLights(result?.status, result?.error).map((light) => (
        <StatusChip key={light.label.split(' ')[0]} {...light} />
      ))}
      <HeaderClock />
    </div>
  );
};
export default WarehouseHeader;
