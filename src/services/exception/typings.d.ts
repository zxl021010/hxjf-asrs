declare namespace ExceptionAPI {
  type Category = 'PLC' | 'BIZ' | 'PD';
  type Action = 'RETRY' | 'RESEND';
  interface Exception {
    id: number;
    taskNo: string | null;
    category: string;
    code: string | null;
    stage: string | null;
    message: string | null;
    status: string;
    handleAction: string | null;
    handledBy: string | null;
    handleRemark: string | null;
    createTime: string | null;
    handleTime: string | null;
  }
  interface PageQuery {
    page: number;
    size: number;
    category?: Category;
    status?: string;
  }
}
