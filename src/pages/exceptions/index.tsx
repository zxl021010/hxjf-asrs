import WmsPage, { FilterChips, NoData } from '@/components/wms-page';
import { getExceptionCounts, getExceptionQueue } from '@/services/exception/exception-summary';
import { EXCEPTION_QUERY_KEY, getExceptionPage } from '@/services/exception/exceptionAPI';
import { useQuery, useQueryClient } from '@umijs/max';
import { Alert, Button, Pagination, Spin, Tag } from 'antd';
import { useState } from 'react';
import { actionLabel, CATEGORIES, exceptionTime } from './exception-view';
import HandleModal from './handle-modal';
import './style.css';

export default function ExceptionsPage() {
  const client = useQueryClient();
  const [category, setCategory] = useState<ExceptionAPI.Category>('PLC');
  const [pager, setPager] = useState({ page: 1, size: 20 });
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const list = useQuery({
    queryKey: [...EXCEPTION_QUERY_KEY, 'page', category, pager],
    queryFn: ({ signal }) => getExceptionPage({ ...pager, category }, { signal }),
    retry: false,
    refetchInterval: busy ? false : 15000,
    refetchOnWindowFocus: false,
  });
  const counts = useQuery({
    queryKey: [...EXCEPTION_QUERY_KEY, 'counts'],
    queryFn: ({ signal }) => getExceptionCounts(signal),
    retry: false,
    refetchInterval: 15000,
  });
  const queue = useQuery({
    queryKey: [...EXCEPTION_QUERY_KEY, 'queue'],
    queryFn: ({ signal }) => getExceptionQueue(signal),
    retry: false,
    refetchInterval: busy ? false : 15000,
  });
  const handling = list.data?.list.find((e) => e.id === selected);
  const refresh = () =>
    Promise.all(
      [EXCEPTION_QUERY_KEY, ['order-tasks'], ['inventory'], ['stocktake'], ['operation-logs']].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
  const data = queue.isError ? undefined : queue.data;
  const error = list.isError ? list.error : counts.isError ? counts.error : undefined;
  return (
    <div className="exceptions-page">
      <WmsPage
        title="异常任务"
        demo={false}
        actions={
          <Button
            disabled={busy}
            loading={list.isFetching || counts.isFetching || queue.isFetching}
            onClick={() => void refresh()}
          >
            刷新
          </Button>
        }
      >
        <div className="exceptions-tabs">
          <FilterChips
            value={category}
            options={CATEGORIES.map((c) => ({
              ...c,
              label: `${c.label}（${counts.isError ? '—' : counts.data?.[c.value] ?? '—'}）`,
            }))}
            onChange={(value) => {
              if (busy) return;
              setCategory(value as ExceptionAPI.Category);
              setPager({ ...pager, page: 1 });
              setSelected(undefined);
            }}
          />
        </div>
        {notice && <Alert type="success" message={notice} closable onClose={() => setNotice('')} showIcon />}
        {error && (
          <Alert
            type="error"
            showIcon
            message={error instanceof Error ? error.message : '异常加载失败'}
            action={
              <Button disabled={busy} onClick={() => void refresh()}>
                重试
              </Button>
            }
          />
        )}
        {queue.isError && (
          <Alert
            type="warning"
            showIcon
            message="队列状态暂不可用"
            description={queue.error instanceof Error ? queue.error.message : undefined}
            action={<Button onClick={() => void queue.refetch()}>重试队列</Button>}
          />
        )}
        {data &&
          (!data.plcConnected && data.queued > 0 ? (
            <div className="exception-queue red">
              <b>PLC 已断开</b>
              <span>指令无法下发，队列已暂停（等待下发 {data.queued} 条）；恢复连接后自动继续下发</span>
            </div>
          ) : data.failed > 0 ? (
            <div className="exception-queue orange">
              <b>队列已暂停</b>
              <span>
                存在 {data.failed} 条未处理异常，处理完毕（继续/重新下发）后队列自动按序继续下发；等待下发 {data.queued}{' '}
                条
              </span>
            </div>
          ) : data.queued > 0 ? (
            <div className="exception-queue gray">队列等待下发中：{data.queued} 条指令（当前指令完成后自动继续）</div>
          ) : null)}
        <Spin spinning={list.isFetching}>
          <div className="wms-exception-list">
            {(list.data?.list ?? []).map((e) => (
              <section key={e.id} className={`wms-exception-card c-${e.category}`}>
                <div className="exception-card-content">
                  <div className="exception-card-title">
                    <Tag className={e.status === 'OPEN' ? 'exception-open' : ''}>
                      {e.status === 'OPEN' ? '待处理' : '已处理'}
                    </Tag>
                    <b>{e.taskNo || `#${e.id}`}</b>
                    <Tag className="exception-stage">{e.stage || '—'}</Tag>
                  </div>
                  <p>{e.message || '—'}</p>
                  <div className="wms-muted">
                    {exceptionTime(e.createTime)}
                    {e.handledBy &&
                      ` ｜ ${actionLabel(e.handleAction)} · ${e.handledBy} · ${exceptionTime(e.handleTime)}`}
                  </div>
                  {e.handleRemark && <p className="wms-muted">备注：{e.handleRemark}</p>}
                </div>
                {e.status === 'OPEN' && (
                  <Button
                    type="primary"
                    disabled={busy || list.isFetching || list.isError}
                    onClick={() => setSelected(e.id)}
                  >
                    处理
                  </Button>
                )}
              </section>
            ))}
            {!list.isPending && !list.data?.list.length && (
              <NoData text={list.isError ? '异常加载失败，请重试' : '暂无异常任务'} />
            )}
            {list.isPending && <div style={{ minHeight: 120 }} />}
          </div>
        </Spin>
        <div className="wms-pagination">
          <Pagination
            current={pager.page}
            pageSize={pager.size}
            total={list.data?.total ?? 0}
            showSizeChanger
            disabled={busy}
            pageSizeOptions={[10, 20, 50, 100]}
            showTotal={(total) => `共 ${total} 条`}
            onChange={(page, size) => {
              setSelected(undefined);
              setPager({ page: size === pager.size ? page : 1, size });
            }}
          />
        </div>
        {selected !== undefined && (
          <HandleModal
            exception={handling}
            disabled={list.isError || list.isFetching}
            onBusy={setBusy}
            onClose={() => setSelected(undefined)}
            onSuccess={async (message) => {
              setNotice(message);
              setSelected(undefined);
              await refresh();
            }}
          />
        )}
      </WmsPage>
    </div>
  );
}
