import { getUserInfo, login, logout } from '@/services/user/userAPI';
import { getToken, removeToken, setToken } from '@/utils/storage';

export interface UserToken {
  tokenType: string;
  accessToken: string;
}

class UserInfo {
  private _token: UserToken | null;

  private _username = '';
  private _userId = -1;
  public roleId?: number;
  public roleName = '';
  public permissions: string[] = [];

  constructor() {
    this._token = getToken();
  }

  get username(): string {
    return this._username;
  }

  set username(value: string) {
    this._username = value;
  }

  get userId(): number {
    return this._userId;
  }

  set userId(value: number) {
    this._userId = value;
  }

  get token(): UserToken | null {
    return this._token;
  }

  set token(value: UserToken | null) {
    this._token = value;
  }

  private updateProfile(profile: UserAPI.LoginVO) {
    this.userId = profile.userId ?? -1;
    this.username = profile.username ?? '';
    this.roleId = profile.roleId;
    this.roleName = profile.roleName ?? '';
    this.permissions = profile.permissions ?? [];
  }

  public async Login(userInfo: { username: string; password: string }) {
    let { username, password } = userInfo;
    username = username.trim();
    const res = await login({ username, password });
    if (res?.code === 200) {
      if (!res.data?.token?.trim()) {
        throw new Error('登录响应缺少访问令牌，请重新登录');
      }
      const tokenModel: UserToken = {
        accessToken: res.data.token,
        tokenType: 'Bearer',
      };
      setToken(tokenModel);
      this.token = tokenModel;
      this.updateProfile(res.data);
    }
    return res;
  }
  public async GetUserInfo() {
    if (!this.token) {
      throw Error('GetUserInfo: token is undefined!');
    }

    const res = await getUserInfo();
    if (res.code === 200 && res.data) {
      this.updateProfile(res.data);
      return this;
    }
    throw new Error(res.msg || '获取用户信息失败，请重新登录');
  }

  public async resetToken() {
    removeToken();
    this.token = null;
    this.updateProfile({});
  }

  public async LogOut() {
    await logout();
    await this.resetToken();
  }
}

export const UserModule = new UserInfo();
