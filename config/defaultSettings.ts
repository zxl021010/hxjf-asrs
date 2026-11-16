import { Settings } from '@ant-design/pro-layout';

export default {
  navTheme: 'light',
  layout: 'mix',
  contentWidth: 'Fluid',
  fixSiderbar: true,
  splitMenus: false,
  colorWeak: false,
  title: `${process.env.SITE_NAME}`,
  token: {
    layout: {
      bgLayout: '#F0F2F5',
    },
    header: {
      colorBgHeader: '#ffffff',
      colorHeaderTitle: '#22334a',
      colorTextMenu: '#7a8aa0',
      colorTextMenuActive: '#2f7cf6',
      heightLayoutHeader: 60,
    },
    sider: {
      colorBgMenuItemSelected: '#E6F4FF',
      colorTextMenuSelected: '#1677FF',
      colorTextMenu: '#595959',
      colorBgMenuItemHover: '#F5F5F5',
    },
    pageContainer: {
      paddingBlockPageContainerContent: 16,
      paddingInlinePageContainerContent: 24,
    },
  },
} as Settings;
