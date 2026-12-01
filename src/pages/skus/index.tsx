import WmsPage, { NoData } from '@/components/wms-page';
import { deleteSku, getSkuList, SKU_QUERY_KEY } from '@/services/sku/skuAPI';
import { history, useMutation, useQuery, useQueryClient } from '@umijs/max';
import { Alert, App, Button, Input, Modal, Space, Table, Tag } from 'antd';
import { useRef, useState } from 'react';
import SkuForm from './sku-form';
import './style.css';

export default function SkusPage() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState<SkuAPI.FgSkuRespVO>();
  const [deleteError, setDeleteError] = useState('');
  const deleteMutation = useMutation({ mutationFn: deleteSku });
  const deletingRef = useRef(false);
  const [keyword, setKeyword] = useState('');
  const [editing, setEditing] = useState<SkuAPI.FgSkuRespVO | null>();
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: SKU_QUERY_KEY, queryFn: ({ signal }) => getSkuList({ signal }), retry: false });
  const skus = query.data ?? [];
  return (
    <WmsPage
      demo={false}
      title={`SKU 产品规格（共 ${skus.length} 种）`}
      actions={
        <Space>
          <Button loading={query.isFetching} onClick={() => void query.refetch()}>
            刷新
          </Button>
          <Button type="primary" onClick={() => setEditing(null)}>
            ＋ 新增产品
          </Button>
        </Space>
      }
    >
      <div className="skus-filter">
        <label htmlFor="sku-keyword">产品搜索：</label>
        <Input
          id="sku-keyword"
          allowClear
          value={keyword}
          placeholder="搜索商品、编码、品类或规格"
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
          onPressEnter={() => setPage(1)}
        />
        <Button type="primary" onClick={() => setPage(1)}>
          查询
        </Button>
        <Button
          onClick={() => {
            setKeyword('');
            setPage(1);
          }}
        >
          重置
        </Button>
      </div>
      {query.isError && (
        <Alert
          type="error"
          showIcon
          message="品类加载失败"
          description={`${query.error instanceof Error ? query.error.message : '请稍后重试'}${
            query.data ? '（当前显示上次成功获取的数据）' : ''
          }`}
          action={<Button onClick={() => void query.refetch()}>重试</Button>}
        />
      )}
      <section className="wms-panel">
        <Table<SkuAPI.FgSkuRespVO>
          rowKey={(s, index) => s.skuCode || `missing-${index}`}
          size="small"
          loading={query.isFetching}
          locale={{
            emptyText: <NoData text={query.isError ? '品类加载失败，请重试' : '暂无产品，点击新增产品创建'} />,
          }}
          scroll={{ x: 930 }}
          pagination={{ pageSize: 10, current: page, onChange: setPage }}
          dataSource={skus.filter(
            (s) =>
              !keyword.trim() ||
              [s.goods, s.skuCode, s.cat, s.spec].some((value) =>
                value?.toLowerCase().includes(keyword.trim().toLowerCase()),
              ),
          )}
          columns={[
            { title: '商品', dataIndex: 'goods', render: (value: string) => value || '—' },
            {
              title: '编码',
              dataIndex: 'skuCode',
              render: (value: string, s) => (
                <>
                  {value || '—'}
                  {s.status === 'DISABLED' && <Tag>已停用</Tag>}
                </>
              ),
            },
            { title: '品类', dataIndex: 'cat', render: (value: string) => value || '—' },
            { title: '规格', dataIndex: 'spec', render: (value: string) => value || '—' },
            { title: '件数', render: (_, s) => `${s.cap ?? '—'} 件/盘` },
            { title: '库存', render: (_, s) => `${s.qty ?? '—'} 件` },
            { title: '关联货盘', render: (_, s) => `已绑定 ${s.boundCount ?? '—'} / 设定 ${s.trayCount ?? '—'} 盘` },
            {
              title: '操作',
              render: (_, s) => (
                <Space size={0}>
                  <Button
                    type="link"
                    size="small"
                    disabled={!s.skuCode}
                    onClick={() => history.push(`/skus/trays?skuCode=${encodeURIComponent(s.skuCode!)}`)}
                  >
                    货盘
                  </Button>
                  <Button type="link" size="small" onClick={() => setEditing(s)}>
                    编辑
                  </Button>
                  <Button
                    type="link"
                    size="small"
                    danger
                    disabled={!s.skuCode?.trim()}
                    onClick={() => {
                      setDeleteError('');
                      setDeleting(s);
                    }}
                  >
                    删除
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </section>
      <Modal
        open={!!deleting}
        title={`删除产品 ${[deleting?.goods, deleting?.spec].filter(Boolean).join(' ') || deleting?.skuCode || ''}？`}
        okText="确认删除"
        cancelText="取消"
        okButtonProps={{ danger: true }}
        confirmLoading={deleteMutation.isPending}
        cancelButtonProps={{ disabled: deleteMutation.isPending }}
        maskClosable={false}
        onCancel={() => {
          if (!deletingRef.current) setDeleting(undefined);
        }}
        onOk={async () => {
          if (deletingRef.current || !deleting?.skuCode) return;
          deletingRef.current = true;
          setDeleteError('');
          try {
            await deleteMutation.mutateAsync(deleting.skuCode);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: SKU_QUERY_KEY }),
              queryClient.invalidateQueries({ queryKey: ['inventory', 'slots'] }),
            ]);
            setPage(1);
            setDeleting(undefined);
            message.success('删除成功');
          } catch (error) {
            setDeleteError(error instanceof Error ? error.message : '删除品类失败，请重试');
          } finally {
            deletingRef.current = false;
          }
        }}
      >
        <p>确认删除该品类（编码：{deleting?.skuCode}）？删除后无法恢复。</p>
        {deleteError && <Alert type="error" showIcon message={deleteError} />}
      </Modal>
      {editing !== undefined && <SkuForm product={editing ?? undefined} onClose={() => setEditing(undefined)} />}
    </WmsPage>
  );
}
