import { resetDemo } from '@/features/wms-demo/store';
import { PageContainer } from '@ant-design/pro-components';
import { App, Button, Empty, Tag } from 'antd';
import React from 'react';
import './style.css';
export const StatusTag = ({ value }: { value: string }) => (
  <Tag
    color={
      ['已完成', '相符', '成功', '已修正', '已处理'].includes(value)
        ? 'green'
        : ['待处理', '执行中', '端盘中', '待核实', '警告'].includes(value)
        ? 'orange'
        : ['异常', '故障'].includes(value)
        ? 'red'
        : 'blue'
    }
  >
    {value}
  </Tag>
);
export const NoData = ({ text = '暂无符合条件的数据' }: { text?: string }) => (
  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} />
);
export function FilterChips({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: React.ReactNode }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="wms-chips">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`wms-chip ${value === o.value ? 'active' : ''}`}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
export default function WmsPage({
  title,
  actions,
  children,
  demo = true,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  demo?: boolean;
}) {
  const { modal } = App.useApp();
  return (
    <PageContainer pageHeaderRender={false}>
      <main className="wms-page">
        {demo && (
          <div className="wms-demo-banner">
            <span>
              <b>演示模式</b> 各菜单共享模拟数据，不连接真实设备
            </span>
            <Button
              size="small"
              type="link"
              onClick={() =>
                modal.confirm({
                  title: '重置全部演示数据？',
                  content: '将清空本次操作并恢复初始库存、订单与日志。',
                  okText: '重置',
                  cancelText: '取消',
                  onOk: resetDemo,
                })
              }
            >
              重置演示
            </Button>
          </div>
        )}
        <div className="wms-heading">
          <h2>{title}</h2>
          <div className="wms-actions">{actions}</div>
        </div>
        {children}
      </main>
    </PageContainer>
  );
}
