import WmsPage, { NoData } from '@/components/wms-page';
import { removeSku } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import type { Product } from '@/features/wms-demo/types';
import { App, Button, Input, Space, Table } from 'antd';
import { useState } from 'react';
import SkuForm from './sku-form';
import SkuTrays from './sku-trays';
export default function SkusPage() {
  const state = useWmsDemo();
  const { modal, message } = App.useApp();
  const [keyword, setKeyword] = useState('');
  const [editing, setEditing] = useState<string | null>();
  const [trays, setTrays] = useState<string>();
  const [page, setPage] = useState(1);
  return (
    <WmsPage
      title={`SKU 产品规格（共 ${state.skus.length} 种）`}
      actions={
        <Button type="primary" onClick={() => setEditing(null)}>
          ＋ 新增产品
        </Button>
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
      <section className="wms-panel">
        <Table<Product>
          rowKey="code"
          size="small"
          locale={{ emptyText: <NoData text="暂无产品，点击新增产品创建" /> }}
          scroll={{ x: 930 }}
          pagination={{ pageSize: 10, current: page, onChange: setPage }}
          dataSource={state.skus.filter((s) =>
            `${s.name} ${s.code} ${s.category}`.toLowerCase().includes(keyword.trim().toLowerCase()),
          )}
          columns={[
            { title: '商品', dataIndex: 'goods' },
            { title: '编码', dataIndex: 'code' },
            { title: '品类', dataIndex: 'category' },
            { title: '规格', dataIndex: 'spec' },
            { title: '件数', render: (_, s) => `${s.cap} 件/盘` },
            {
              title: '库存',
              render: (_, s) => `${state.trays.filter((t) => t.sku === s.name).reduce((n, t) => n + t.qty, 0)} 件`,
            },
            {
              title: '关联货盘',
              render: (_, s) => `已绑定 ${state.trays.filter((t) => t.sku === s.name).length} / 设定 ${s.trayCount} 盘`,
            },
            {
              title: '操作',
              render: (_, s) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => setTrays(s.code)}>
                    货盘
                  </Button>
                  <Button type="link" size="small" onClick={() => setEditing(s.code)}>
                    编辑
                  </Button>
                  <Button
                    type="link"
                    danger
                    size="small"
                    onClick={() =>
                      modal.confirm({
                        title: `删除产品 ${s.name}？`,
                        content: '删除后释放其空盘；存在库存或未完成订单时不能删除。',
                        okText: '删除',
                        cancelText: '取消',
                        onOk: () => {
                          try {
                            update((state) => removeSku(state, s.code));
                          } catch (e) {
                            message.error((e as Error).message);
                          }
                        },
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
      {editing !== undefined && (
        <SkuForm product={state.skus.find((s) => s.code === editing)} onClose={() => setEditing(undefined)} />
      )}
      <SkuTrays product={state.skus.find((s) => s.code === trays)} onClose={() => setTrays(undefined)} />
    </WmsPage>
  );
}
