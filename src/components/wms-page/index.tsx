import { PageContainer } from '@ant-design/pro-components';
import { Empty, Tag } from 'antd';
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
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  demo?: boolean;
}) {
  return (
    <PageContainer pageHeaderRender={false}>
      <main className="wms-page">
        <div className="wms-heading">
          <h2>{title}</h2>
          <div className="wms-actions">{actions}</div>
        </div>
        {children}
      </main>
    </PageContainer>
  );
}
