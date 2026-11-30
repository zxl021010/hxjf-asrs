import { useWmsDemo } from '@/features/wms-demo/store';
import { isActiveJob } from '@/pages/warehouse/demo-model';
import { Tooltip } from 'antd';
import React, { useEffect, useState } from 'react';
import './style.css';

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

const StatusChip: React.FC<{ label: string; busy?: boolean; unknown?: boolean; title: string }> = ({
  label,
  busy,
  unknown,
  title,
}) => (
  <Tooltip title={title}>
    <span className="warehouse-status-chip">
      <i aria-hidden="true" className={`warehouse-status-dot ${unknown ? 'unknown' : busy ? 'busy' : ''}`} />
      {label}
    </span>
  </Tooltip>
);

const WarehouseHeader: React.FC<{ user: React.ReactNode }> = ({ user }) => {
  const { jobs, rounds } = useWmsDemo();
  const active = jobs.filter(isActiveJob);
  const counting = rounds[0]?.mode === 'auto' && rounds[0].items.some((i) => i.status === '未盘');
  const status = {
    outerBusy: !!counting || active.some((j) => j.kind === 'inbound'),
    innerBusy: !!counting || active.some((j) => j.kind === 'outbound'),
    cameraBusy: !!counting || active.some((j) => j.phase === '飞拍中'),
  };
  const isDemo = true;
  return (
    <div className="warehouse-header-actions" role="group" aria-label="用户、设备状态与北京时间" tabIndex={0}>
      {user}
      <StatusChip label="PLC 已连接（模拟）" title="演示模式：模拟 PLC 连接" />
      <StatusChip
        label={`外臂 ${isDemo ? (status.outerBusy ? '运行中' : '空闲') : '未接入'}`}
        busy={isDemo && status.outerBusy}
        unknown={!isDemo}
        title={isDemo ? '演示外臂：入库、补货及回库作业' : '尚未接入外臂独立状态'}
      />
      <StatusChip
        label={`内臂 ${isDemo ? (status.innerBusy ? '运行中' : '空闲') : '未接入'}`}
        busy={isDemo && status.innerBusy}
        unknown={!isDemo}
        title={isDemo ? '演示内臂：出库及回库作业' : '尚未接入内臂独立状态'}
      />
      <StatusChip
        label={`飞拍仪 ${isDemo ? (status.cameraBusy ? '识别中' : '在线') : '未接入'}`}
        busy={isDemo && status.cameraBusy}
        unknown={!isDemo}
        title={isDemo ? '演示模式：模拟飞拍识别状态' : '尚未接入飞拍仪独立状态'}
      />
      <HeaderClock />
    </div>
  );
};
export default WarehouseHeader;
