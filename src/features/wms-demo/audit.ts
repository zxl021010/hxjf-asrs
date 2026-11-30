import { timestamp } from '../../pages/warehouse/demo-model';
import type { Log, LogModule, State } from './types';
export function audit(state: State, module: LogModule, content: string, level: Log['level'] = '成功'): State {
  const id = `LOG-${state.sequence}`;
  return {
    ...state,
    sequence: state.sequence + 1,
    logs: [{ id, module, content, level, operator: '演示管理员', created: timestamp() }, ...state.logs],
  };
}
