import type { DemoJob, DemoTray, JobKind, OrderItem } from '../../pages/warehouse/demo-model';
export interface Product {
  code: string;
  name: string;
  goods: string;
  category: string;
  spec: string;
  cap: number;
  trayCount: number;
}
export interface Order {
  orderNo: string;
  kind: JobKind;
  items: OrderItem[];
  status: '待处理' | '执行中' | '已完成' | '部分完成' | '已取消';
  created: string;
}
export interface Job extends DemoJob {
  beforeQty?: number;
  sku?: string;
}
export type LogModule = 'IN' | 'OUT' | 'PD' | 'REPLENISH' | 'DEV' | 'SLOT' | 'SYS';
export interface Log {
  id: string;
  module: LogModule;
  level: '信息' | '成功' | '警告' | '异常';
  content: string;
  operator: string;
  created: string;
}
export interface Exception {
  id: string;
  category: 'PLC' | 'BIZ' | 'PD';
  trayId?: number;
  message: string;
  status: '待处理' | '已处理';
  created: string;
  action?: string;
  remark?: string;
}
export interface CountItem {
  trayId: number;
  code: string;
  sku: string;
  before: number;
  actual?: number;
  status: '未盘' | '相符' | '待核实' | '已修正' | '已忽略';
}
export interface Round {
  id: string;
  column: number;
  mode: 'auto' | 'manual';
  created: string;
  due: number;
  items: CountItem[];
}
export interface State {
  trays: DemoTray[];
  jobs: Job[];
  sequence: number;
  skus: Product[];
  orders: Order[];
  logs: Log[];
  exceptions: Exception[];
  rounds: Round[];
}
