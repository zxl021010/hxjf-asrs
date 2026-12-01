import logoPng from '@/assets/logo.png';
import ExceptionBadge from '@/components/exception-badge';
import WarehouseHeader from '@/components/warehouse-header';
import { OrderHeldGuide } from '@/features/orders/held-guide';
import { DemoRuntime } from '@/features/wms-demo/store';
import { UserModule } from '@/store/modules/user';
import requestConfig from '@/utils/request';
import { history, Link, RunTimeLayoutConfig } from '@umijs/max';
import { App, Tooltip } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import defaultSettings from '../config/defaultSettings';

export const request = requestConfig;

const settings = {
  ...defaultSettings,
  logo: <img src={logoPng} alt="logo" style={{ width: 36, height: 36, marginLeft: 8, marginRight: 10 }} />,
};
const siteTitle = typeof settings.title === 'string' ? settings.title : '海峡金成品立体库';

export async function getInitialState() {
  const { pathname } = window.location;
  const isLoginPage = pathname === '/login';

  if (!isLoginPage) {
    try {
      const currentUser = await UserModule.GetUserInfo();
      return { currentUser, settings };
    } catch {
      UserModule.resetToken();
      history.replace('/login');
      return { settings };
    }
  }
  return { settings };
}

const LogoutButton: React.FC = () => {
  const { modal } = App.useApp();

  const handleLogout = () => {
    modal.confirm({
      icon: null,
      title: <div className="text-[18px] font-semibold text-[#262626]">确认退出</div>,
      content: <div className="text-[16px] leading-normal text-[#000000]">退出后需要重新登录，确定退出吗？</div>,
      okText: '确定',
      cancelText: '取消',
      centered: true,
      maskClosable: true,
      classNames: {
        content: '!p-[32px] !rounded-[18px]',
      },
      okButtonProps: { block: true, size: 'large', className: 'h-[45px]' },
      cancelButtonProps: {
        block: true,
        size: 'large',
        color: 'default',
        variant: 'filled',
        className: 'h-[45px]',
      },
      footer: (_, { CancelBtn, OkBtn }) => (
        <div className="flex gap-[12px] w-full mt-[24px]">
          <div className="flex-1">
            <CancelBtn />
          </div>
          <div className="flex-1">
            <OkBtn />
          </div>
        </div>
      ),
      onOk: async () => {
        await UserModule.LogOut();
        if (window.location.pathname !== '/login') {
          history.replace({
            pathname: '/login',
          });
        }
      },
    });
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="warehouse-status-chip warehouse-header-user"
      title="点击退出登录"
    >
      <span aria-hidden="true">👤</span> {UserModule?.username || '未登录'} · 退出
    </button>
  );
};

export const layout: RunTimeLayoutConfig = ({ initialState }) => {
  return {
    ...initialState?.settings,
    siderWidth: 200,
    headerTitleRender: () => (
      <Tooltip
        placement="right"
        title={
          <>
            <span>{`Version: ${process.env.REACT_APP_VERSION ?? '-'}`}</span>
            <br />
            <span>{`Time: ${dayjs(process.env.REACT_APP_TIME).format('YYYY-MM-DD HH:mm:ss')}`}</span>
          </>
        }
        color="blue"
      >
        <span className="warehouse-header-title">
          {siteTitle.endsWith('立体库') ? (
            <>
              {siteTitle.slice(0, -3)}
              <b>立体库</b>
            </>
          ) : (
            siteTitle
          )}
        </span>
      </Tooltip>
    ),
    menuItemRender: (item, defaultDom) => {
      if (!item.path) return defaultDom;
      const isException = item.path === '/exceptions';
      return (
        <Link to={item.path} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {defaultDom}
          {isException && <ExceptionBadge />}
        </Link>
      );
    },
    actionsRender: () => <WarehouseHeader user={<LogoutButton />} />,
    waterMarkProps:
      process.env.REACT_APP_ENV === 'dev'
        ? { content: '开发环境', gapX: 100, gapY: 100 }
        : process.env.REACT_APP_ENV === 'test'
        ? { content: '测试环境', gapX: 100, gapY: 100 }
        : {},
  };
};

export function rootContainer(container: React.ReactNode): React.ReactNode {
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(DemoRuntime),
    React.createElement(OrderHeldGuide),
    container,
  );
}
