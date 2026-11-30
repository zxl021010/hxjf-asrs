import { normalizeSlots, SLOT_STATES } from '@/pages/warehouse/slot-model';
import { getSlotList } from '@/services/slot/slotAPI';
import { useQuery } from '@umijs/max';
import { Alert, App, Button, Drawer, Select, Space, Table, Tag } from 'antd';
import { useMemo, useState } from 'react';

export default function SkuTrays({ product, onClose }: { product: SkuAPI.FgSkuRespVO; onClose: () => void }) {
  const { modal, message } = App.useApp();
  const [selected, setSelected] = useState<string>();
  const query = useQuery({
    queryKey: ['inventory', 'slots'],
    queryFn: ({ signal }) => getSlotList({ signal }),
    retry: false,
  });
  const slots = useMemo(() => normalizeSlots(query.data ?? []), [query.data]);
  const free = slots.filter((slot) => !slot.sku && slot.qty === 0 && slot.state === 'empty' && !slot.hasActiveTask);
  const unavailable = () =>
    modal.info({
      title: '操作尚未提交',
      content: '手动绑定和解绑接口尚未接入。可在编辑产品中调整货盘数量，由服务自动分配或释放空盘。',
      okText: '知道了',
    });
  return (
    <Drawer
      open
      onClose={onClose}
      width={680}
      title={`关联货盘 · ${[product.goods, product.spec].filter(Boolean).join(' ') || product.skuCode || '—'}`}
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          style={{ width: 230 }}
          allowClear
          placeholder="选择未绑定空盘"
          value={selected}
          onChange={setSelected}
          options={free.map((slot) => ({ value: slot.key, label: slot.code }))}
        />
        <Button type="primary" onClick={() => (selected ? unavailable() : message.info('请先选择未绑定空盘'))}>
          绑定货盘
        </Button>
        <Button loading={query.isFetching} onClick={() => void query.refetch()}>
          刷新
        </Button>
      </Space>
      {query.isError && (
        <Alert
          showIcon
          type="error"
          message="货盘加载失败"
          description={query.error instanceof Error ? query.error.message : '请重试'}
        />
      )}
      <p className="wms-muted">当前未绑定空盘 {free.length} 个。只有无库存且未作业的货盘可以解绑。</p>
      <Table
        rowKey="key"
        size="small"
        loading={query.isFetching}
        dataSource={slots.filter((slot) => Boolean(product.skuCode) && slot.sku === product.skuCode)}
        pagination={{ pageSize: 10 }}
        columns={[
          { title: '货盘编码', dataIndex: 'code' },
          { title: '在库件数', dataIndex: 'qty', render: (value?: number) => value ?? '—' },
          { title: '容量', render: () => product.cap ?? '—' },
          {
            title: '状态',
            render: (_, slot) => (
              <Tag color={SLOT_STATES[slot.state].color}>
                {slot.statusLabel}
                {slot.hasActiveTask && ` · ${slot.taskPhaseLabel}`}
              </Tag>
            ),
          },
          {
            title: '操作',
            render: (_, slot) => (
              <Button
                type="link"
                danger
                onClick={() => {
                  if (slot.qty !== 0 || slot.hasActiveTask || slot.state === 'fault') message.info('当前货盘不能解绑');
                  else unavailable();
                }}
              >
                解绑
              </Button>
            ),
          },
        ]}
      />
    </Drawer>
  );
}
