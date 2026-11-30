import { StatusTag } from '@/components/wms-page';
import { confirmJob, takeEmptyTray } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import type { Job } from '@/features/wms-demo/types';
import { App, Button, Descriptions, Drawer, Space } from 'antd';
export default function RecordDetail({ job, onClose }: { job?: Job; onClose: () => void }) {
  const { message } = App.useApp();
  const state = useWmsDemo();
  const tray = state.trays.find((t) => t.id === job?.trayId);
  const act = (cancel: boolean) => {
    if (!job) return;
    try {
      update((s) => confirmJob(s, job.id, cancel));
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  return (
    <Drawer open={!!job} onClose={onClose} title="出入库任务详情" width={520}>
      {job && (
        <>
          <Descriptions
            column={1}
            items={[
              { label: '任务号', children: job.id },
              { label: '订单号', children: job.orderNo },
              { label: '货盘', children: tray?.code },
              { label: '产品', children: job.sku },
              { label: '设备', children: job.kind === 'inbound' ? '外臂' : '内臂' },
              { label: '计划件数', children: job.qty },
              { label: '变动前数量', children: job.beforeQty },
              { label: '状态', children: <StatusTag value={job.phase} /> },
              { label: '创建时间', children: job.created },
            ]}
          />
          <Space wrap style={{ marginTop: 20 }}>
            {job.phase === '端盘中' && (
              <Button
                type="primary"
                onClick={() => {
                  if (job.kind === 'outbound' && tray?.qty === 0) {
                    try {
                      update((s) => takeEmptyTray(s, job.id));
                    } catch (e) {
                      message.error((e as Error).message);
                    }
                  } else act(false);
                }}
              >
                {job.kind === 'inbound' ? '放货完成 · 回库' : tray?.qty === 0 ? '确认空盘离架' : '取货完成 · 回库'}
              </Button>
            )}
            {['端盘中', '执行中'].includes(job.phase) && (
              <Button danger onClick={() => act(true)}>
                取消任务并回库
              </Button>
            )}
          </Space>
        </>
      )}
    </Drawer>
  );
}
