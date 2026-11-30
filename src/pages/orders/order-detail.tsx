import { StatusTag } from '@/components/wms-page';
import { useWmsDemo } from '@/features/wms-demo/store';
import type { Order } from '@/features/wms-demo/types';
import { Descriptions, Drawer, Table } from 'antd';
export default function OrderDetail({ order, onClose }: { order?: Order; onClose: () => void }) {
  const state = useWmsDemo();
  return (
    <Drawer open={!!order} onClose={onClose} title="订单详情" width={680}>
      {order && (
        <>
          <Descriptions
            column={1}
            items={[
              { label: '订单编号', children: order.orderNo },
              { label: '类型', children: order.kind === 'inbound' ? '入库单' : '出库单' },
              { label: '状态', children: <StatusTag value={order.status} /> },
              { label: '创建时间', children: order.created },
            ]}
          />
          <h3>商品明细</h3>
          <Table
            size="small"
            rowKey={(_, i) => String(i)}
            pagination={false}
            dataSource={order.items}
            columns={[
              { title: '产品规格', dataIndex: 'sku' },
              { title: '件数', dataIndex: 'qty' },
            ]}
          />
          <h3 style={{ marginTop: 24 }}>关联货盘任务</h3>
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={state.jobs.filter((j) => j.orderNo === order.orderNo)}
            columns={[
              { title: '任务号', dataIndex: 'id' },
              { title: '货盘', render: (_, j) => state.trays.find((t) => t.id === j.trayId)?.code },
              { title: '件数', dataIndex: 'qty' },
              { title: '状态', render: (_, j) => <StatusTag value={j.phase} /> },
            ]}
          />
        </>
      )}
    </Drawer>
  );
}
