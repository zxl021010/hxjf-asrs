export type RecordTab = 'all' | 'in' | 'out' | 'run';
export function buildRecordQuery(
  tab: RecordTab,
  filters: Omit<FgTaskAPI.PageQuery, 'types' | 'active'>,
): FgTaskAPI.PageQuery {
  return {
    ...filters,
    ...(tab === 'in'
      ? { types: 'IN,EMPTY_IN,REPLENISH' }
      : tab === 'out'
      ? { types: 'OUT' }
      : tab === 'run'
      ? { active: true }
      : {}),
  };
}

const inboundTypes = new Set(['IN', 'EMPTY_IN', 'REPLENISH']);
export function afterQty(task: Pick<FgTaskAPI.Task, 'taskType' | 'beforeQty' | 'actualQty'>): number | null {
  if (task.beforeQty == null || task.actualQty == null) return null;
  if (inboundTypes.has(task.taskType)) return task.beforeQty + task.actualQty;
  if (task.taskType === 'OUT') return task.beforeQty - task.actualQty;
  return null;
}
export function taskTypeLabel(type: string): string {
  if (type.startsWith('PD')) return '盘点';
  return ({ IN: '入库', EMPTY_IN: '空盘入库', REPLENISH: '补货', OUT: '出库' } as Record<string, string>)[type] || type;
}
export function phaseLabel(phase: string): string {
  return (
    (
      {
        QUEUED: '排队中',
        RUNNING: '执行中',
        HELD: '端盘中',
        CHECKING: '核对中',
        RETURNING: '回库中',
        DONE: '完成',
        CANCELLED: '已取消',
        FAILED: '失败',
        ABNORMAL: '异常',
      } as Record<string, string>
    )[phase] || phase
  );
}
