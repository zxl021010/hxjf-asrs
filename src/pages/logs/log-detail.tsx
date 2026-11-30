import { StatusTag } from '@/components/wms-page';
import type { Log } from '@/features/wms-demo/types';
import { Button, Modal } from 'antd';
export default function LogDetail({ log, onClose }: { log?: Log; onClose: () => void }) {
  return (
    <Modal open={!!log} onCancel={onClose} title="日志详情" footer={<Button onClick={onClose}>关闭</Button>}>
      {log && (
        <>
          <div className="wms-detail-list">
            <div>
              <span>时间</span>
              {log.created}
            </div>
            <div>
              <span>级别</span>
              <StatusTag value={log.level} />
            </div>
            <div>
              <span>操作人</span>
              {log.operator}
            </div>
          </div>
          <div className="wms-detail-content">{log.content}</div>
        </>
      )}
    </Modal>
  );
}
