declare namespace UserAPI {
  /** 登录请求 */
  interface LoginReqVO {
    /** 用户名 */
    username: string;
    /** 密码 */
    password: string;
  }

  /** 登录响应数据 */
  interface LoginVO {
    /** 访问令牌 */
    token?: string;
    /** 用户ID */
    userId?: number;
    /** 用户名 */
    username?: string;
    /** 角色ID */
    roleId?: number;
    /** 角色名称 */
    roleName?: string;
    /** 权限码列表 */
    permissions?: string[];
  }
}
