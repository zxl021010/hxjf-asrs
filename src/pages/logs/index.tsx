import WmsPage, { FilterChips, NoData, StatusTag } from '@/components/wms-page';
import { useWmsDemo } from '@/features/wms-demo/store';
import { Input, Pagination } from 'antd';
import { useState } from 'react';
import LogDetail from './log-detail';
import './style.css';
export const MODULES: Record<string, string> = {
  IN: '入库',
  OUT: '出库',
  PD: '盘点',
  REPLENISH: '补货',
  DEV: '设备',
  SLOT: '格位',
  SYS: '系统',
};
export default function LogsPage() {
  const { logs } = useWmsDemo();
  const [module, setModule] = useState('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [selected, setSelected] = useState<string>();
  const rows = logs.filter(
    (l) => (!module || l.module === module) && `${l.content} ${l.operator}`.includes(keyword.trim()),
  );
  return (
    <WmsPage title="操作日志">
      <FilterChips
        value={module}
        options={[{ value: '', label: '全部' }, ...Object.entries(MODULES).map(([value, label]) => ({ value, label }))]}
        onChange={(v) => {
          setModule(v);
          setPage(1);
        }}
      />
      <div className="wms-toolbar">
        <Input
          allowClear
          placeholder="搜索日志内容、订单或操作人"
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
        />
        <span className="wms-muted">共 {rows.length} 条日志</span>
      </div>
      <div className="wms-log-list">
        {rows.slice((page - 1) * size, page * size).map((l) => (
          <button type="button" key={l.id} className="wms-log-card" onClick={() => setSelected(l.id)}>
            <time>{l.created}</time>
            <h3>{MODULES[l.module]}</h3>
            <p className={l.level === '成功' ? 'success' : ''}>{l.content}</p>
            <div className="meta">
              <StatusTag value={l.level} />
              <span>{MODULES[l.module]}</span>
            </div>
          </button>
        ))}
        {!rows.length && (
          <section className="wms-panel">
            <NoData text="暂无日志" />
          </section>
        )}
      </div>
      <div className="wms-pagination">
        <Pagination
          current={page}
          pageSize={size}
          total={rows.length}
          showSizeChanger
          showTotal={(n) => `共 ${n} 条`}
          onChange={(p, s) => {
            setPage(s === size ? p : 1);
            setSize(s);
          }}
        />
      </div>
      <LogDetail log={logs.find((l) => l.id === selected)} onClose={() => setSelected(undefined)} />
    </WmsPage>
  );
}
