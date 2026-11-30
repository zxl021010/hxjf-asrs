import WmsPage, { FilterChips, NoData, StatusTag } from '@/components/wms-page';
import { useWmsDemo } from '@/features/wms-demo/store';
import { Alert, Button, Pagination, Select } from 'antd';
import { useState } from 'react';
import HandleModal from './handle-modal';
import './style.css';
const categories = [
  { value: '', label: '全部异常' },
  { value: 'PLC', label: '设备异常' },
  { value: 'BIZ', label: '业务异常' },
  { value: 'PD', label: '盘点异常' },
];
export default function ExceptionsPage() {
  const { exceptions } = useWmsDemo();
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<string>();
  const [page, setPage] = useState(1);
  const list = exceptions.filter((e) => (!category || e.category === category) && (!status || e.status === status));
  const pending = exceptions.filter((e) => e.status === '待处理').length;
  return (
    <WmsPage title="异常管理">
      <FilterChips
        value={category}
        onChange={(v) => {
          setCategory(v);
          setPage(1);
        }}
        options={categories.map((c) => ({
          ...c,
          label: `${c.label}（${exceptions.filter((e) => !c.value || e.category === c.value).length}）`,
        }))}
      />
      <div className="wms-toolbar">
        <Select
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: '', label: '全部状态' },
            { value: '待处理', label: '待处理' },
            { value: '已处理', label: '已处理' },
          ]}
        />
      </div>
      <Alert
        type={pending ? 'warning' : 'success'}
        showIcon
        message={pending ? `当前有 ${pending} 条异常待处理` : '当前没有待处理异常'}
        description={
          pending ? '故障货盘暂不可分配。处理并解除故障后，可在库存总览重新入库。' : '可切换筛选条件查看历史处理记录。'
        }
      />
      <div className="wms-exception-list">
        {list.slice((page - 1) * 10, page * 10).map((e) => (
          <section key={e.id} className={`wms-exception-card ${e.status === '已处理' ? 'resolved' : ''}`}>
            <div>
              <div className="wms-actions">
                <StatusTag value={e.status} />
                <b>{e.id}</b>
                <span className="wms-muted">{categories.find((c) => c.value === e.category)?.label}</span>
              </div>
              <p>{e.message}</p>
              <div className="wms-muted">
                {e.created}
                {e.action && ` ｜ ${e.action} · 演示管理员`}
              </div>
              {e.remark && <p className="wms-muted">处理备注：{e.remark}</p>}
            </div>
            {e.status === '待处理' && (
              <Button type="primary" onClick={() => setSelected(e.id)}>
                处理
              </Button>
            )}
          </section>
        ))}
        {!list.length && <NoData text="暂无此类异常" />}
      </div>
      <div className="wms-pagination">
        <Pagination current={page} total={list.length} pageSize={10} showSizeChanger={false} onChange={setPage} />
      </div>
      <HandleModal exception={exceptions.find((e) => e.id === selected)} onClose={() => setSelected(undefined)} />
    </WmsPage>
  );
}
