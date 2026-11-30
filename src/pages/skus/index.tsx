import WmsPage, { NoData } from '@/components/wms-page';
import { getSkuList, SKU_QUERY_KEY } from '@/services/sku/skuAPI';
import { history, useQuery } from '@umijs/max';
import { Alert, App, Button, Input, Space, Table, Tag } from 'antd';
import { useState } from 'react';
import SkuForm from './sku-form';

export default function SkusPage() {
  const { modal } = App.useApp();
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
      <div className="wms-toolbar">
        <Input
          allowClear
          value={keyword}
          placeholder="搜索商品、编码、品类或规格"
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
        />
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
                    onClick={() =>
                      modal.info({
                        title: `删除产品 ${[s.goods, s.spec].filter(Boolean).join(' ') || s.skuCode}？`,
                        content: '删除接口尚未接入，未提交任何变更。',
                        okText: '知道了',
                      })
                    }
                  >
                    删除
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </section>
      {editing !== undefined && <SkuForm product={editing ?? undefined} onClose={() => setEditing(undefined)} />}
    </WmsPage>
  );
}
