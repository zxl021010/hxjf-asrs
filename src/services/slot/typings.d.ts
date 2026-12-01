declare namespace SlotAPI {
  /** 同时兼容接口说明和枚举中列出的值。 */
  type Status = 'EMPTY' | 'OCCUPIED' | 'OFF_SHELF' | 'FAULT' | 'DISABLED' | 'EXECUTING' | 'FULL' | 'PARTIAL';
  type ActiveTaskPhase =
    | 'QUEUED'
    | 'RUNNING'
    | 'HELD'
    | 'RETURNING'
    | 'ABNORMAL'
    | 'CANCELLED'
    | 'CHECKING'
    | 'DONE'
    | 'FAILED'
    | 'IDLE';
  type ActiveTaskType = 'IN' | 'EMPTY_IN' | 'OUT' | 'PD' | 'PD_TAKEOUT' | 'PD_RETURN' | 'REPLENISH';

  interface FgSlotRespVO {
    activeTaskPhase?: ActiveTaskPhase | null;
    activeTaskType?: ActiveTaskType | null;
    col?: number;
    layer?: number;
    occupiedTaskNo?: string | null;
    qty?: number;
    skuCode?: string | null;
    slotCode?: string;
    status?: Status;
    updateTime?: string;
  }

  interface SlotListResponse {
    code?: number;
    data?: FgSlotRespVO[];
    msg?: string;
    requestID?: string;
  }
}
