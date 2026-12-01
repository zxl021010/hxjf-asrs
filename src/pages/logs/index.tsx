import WmsPage, { FilterChips, NoData } from '@/components/wms-page';
import { getOperationLogs, LOG_QUERY_KEY, type OperationLog } from '@/services/log/fgLogAPI';
import { useQuery } from '@umijs/max';
import { Alert, Button, Pagination, Spin } from 'antd';
import { useState } from 'react';
import LogDetail from './log-detail';
import { LogLevel, logTime, MODULES } from './log-view';
import './style.css';

export default function LogsPage() {
  const [module, setModule] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [selected, setSelected] = useState<OperationLog>();
  const query = useQuery({
    queryKey: [...LOG_QUERY_KEY, module, page, size],
    queryFn: ({ signal }) => getOperationLogs({ page, size, module }, { signal }),
    retry: false,
  });
  return (
    <WmsPage
      title="操作日志"
      demo={false}
      actions={
        <Button loading={query.isFetching} onClick={() => void query.refetch()}>
          刷新
        </Button>
      }
    >
      <div className="logs-modules">
        <FilterChips
          value={module}
          options={[
            { value: '', label: '全部' },
            ...Object.entries(MODULES).map(([value, label]) => ({ value, label })),
          ]}
          onChange={(value) => {
            setModule(value);
            setPage(1);
            setSelected(undefined);
          }}
        />
      </div>
      {query.isError && (
        <Alert
          type="error"
          showIcon
          message={query.error instanceof Error ? query.error.message : '操作日志加载失败'}
          description={query.data ? '当前保留上次查询结果，请重试获取最新日志。' : undefined}
          action={
            <Button loading={query.isFetching} onClick={() => void query.refetch()}>
              重试
            </Button>
          }
        />
      )}
      <Spin spinning={query.isFetching}>
        <div className="wms-log-list">
          {(query.data?.list ?? []).map((log) => (
            <button type="button" key={log.id} className="wms-log-card" onClick={() => setSelected(log)}>
              <time>{logTime(log.createTime)}</time>
              <h3>{MODULES[log.module] || log.module}</h3>
              <p className={log.level === 'SUCCESS' ? 'success' : ''}>{log.content}</p>
              <div className="meta">
                <LogLevel level={log.level} />
                <span>{MODULES[log.module] || log.module}</span>
              </div>
            </button>
          ))}
          {!query.isPending && !query.data?.list.length && (
            <section className="wms-panel">
              <NoData text={query.isError ? '日志加载失败，请重试' : '暂无日志'} />
            </section>
          )}
          {query.isPending && <div style={{ minHeight: 120 }} />}
        </div>
      </Spin>
      <div className="wms-pagination">
        <Pagination
          current={page}
          pageSize={size}
          total={query.data?.total ?? 0}
          showSizeChanger
          pageSizeOptions={[10, 20, 50, 100]}
          showTotal={(total) => `共 ${total} 条`}
          onChange={(next, nextSize) => {
            setPage(nextSize === size ? next : 1);
            setSize(nextSize);
            setSelected(undefined);
          }}
        />
      </div>
      <LogDetail log={selected} onClose={() => setSelected(undefined)} />
    </WmsPage>
  );
}
