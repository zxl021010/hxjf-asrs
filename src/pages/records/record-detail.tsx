export default function RecordDetail({ task }: { task: FgTaskAPI.Task }) {
  return (
    <div className="record-detail">
      <div>
        臂：{task.arm ?? '—'}｜设备指令：{task.operationNo ?? '—'}｜计划/实际：{task.plannedQty ?? '—'}/
        {task.actualQty ?? '—'}
      </div>
      <div>
        备注：{task.note ?? '—'}
        {task.errMsg && <span className="record-error">｜异常：{task.errMsg}</span>}
      </div>
    </div>
  );
}
