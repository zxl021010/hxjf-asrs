import { bindTray } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import type { Product } from '@/features/wms-demo/types';
import { isActiveJob } from '@/pages/warehouse/demo-model';
import { App, Button, Drawer, Select, Space, Table, Tag } from 'antd';
import { useState } from 'react';
export default function SkuTrays({ product, onClose }: { product?: Product; onClose: () => void }) {
  const state = useWmsDemo();
  const { message, modal } = App.useApp();
  const [selected, setSelected] = useState<number>();
  const locked = (id: number) =>
    state.jobs.some((j) => j.trayId === id && isActiveJob(j)) ||
    state.rounds.some((r) => r.items.some((i) => i.trayId === id && ['未盘', '待核实'].includes(i.status)));
  const bind = (id: number, code?: string) => {
    try {
      update((s) => bindTray(s, id, code));
      setSelected(undefined);
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  const free = state.trays.filter((t) => !t.sku && !t.qty && !t.fault && !locked(t.id));
  return (
    <Drawer open={!!product} onClose={onClose} width={680} title={`关联货盘 · ${product?.name || ''}`}>
      {product && (
        <>
          <Space wrap style={{ marginBottom: 16 }}>
            <Select
              style={{ width: 230 }}
              allowClear
              placeholder="选择未绑定空盘"
              value={selected}
              onChange={setSelected}
              options={free.map((t) => ({ value: t.id, label: t.code }))}
            />
            <Button type="primary" disabled={!selected} onClick={() => selected && bind(selected, product.code)}>
              绑定货盘
            </Button>
          </Space>
          <p className="wms-muted">当前未绑定空盘 {free.length} 个。只有无库存且未作业的货盘可以解绑。</p>
          <Table
            rowKey="id"
            size="small"
            dataSource={state.trays.filter((t) => t.sku === product.name)}
            pagination={{ pageSize: 10 }}
            columns={[
              { title: '货盘编码', dataIndex: 'code' },
              { title: '在库件数', dataIndex: 'qty' },
              { title: '容量', dataIndex: 'capacity' },
              {
                title: '状态',
                render: (_, t) => (
                  <Tag color={t.fault ? 'red' : 'blue'}>
                    {t.fault ? '故障' : locked(t.id) ? '作业中' : t.offline ? '不在货架' : '在架'}
                  </Tag>
                ),
              },
              {
                title: '操作',
                render: (_, t) => (
                  <Button
                    type="link"
                    danger
                    disabled={!!t.qty || t.fault || locked(t.id)}
                    onClick={() =>
                      modal.confirm({
                        title: `解绑货盘 ${t.code}？`,
                        okText: '解绑',
                        cancelText: '取消',
                        onOk: () => bind(t.id),
                      })
                    }
                  >
                    解绑
                  </Button>
                ),
              },
            ]}
          />
        </>
      )}
    </Drawer>
  );
}
