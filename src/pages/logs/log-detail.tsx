import type { OperationLog } from '@/services/log/fgLogAPI';
import { Button, Modal } from 'antd';
import { LogLevel, logTime, MODULES } from './log-view';
export default function LogDetail({ log, onClose }: { log?: OperationLog; onClose: () => void }) {
  return (
    <Modal open={!!log} onCancel={onClose} title="日志详情" footer={<Button onClick={onClose}>关闭</Button>}>
      {log && (
        <>
          <div className="wms-detail-list">
            <div>
              <span>时间</span>
              <span>{logTime(log.createTime)}</span>
            </div>
            <div>
              <span>模块</span>
              <span>{MODULES[log.module] || log.module}</span>
            </div>
            <div>
              <span>级别</span>
              <LogLevel level={log.level} />
            </div>
            <div>
              <span>操作人</span>
              <span>{log.operator || '—'}</span>
            </div>
          </div>
          <div className="wms-detail-content">{log.content}</div>
        </>
      )}
    </Modal>
  );
}
