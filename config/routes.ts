export default [
  {
    path: '/login',
    component: '@/pages/login/index',
    layout: false,
  },
  {
    path: '/',
    redirect: '/warehouse',
  },
  {
    path: '/warehouse',
    name: '库存总览',
    icon: 'AppstoreOutlined',
    component: '@/pages/warehouse',
  },
  {
    path: '/task',
    redirect: '/records',
  },
  {
    path: '/records',
    name: '出入库记录',
    icon: 'SwapOutlined',
    component: '@/pages/records',
  },
  {
    path: '/stocktake',
    name: '库存盘点',
    icon: 'AuditOutlined',
    component: '@/pages/stocktake',
  },
  {
    path: '/skus/trays',
    name: '关联货盘',
    hideInMenu: true,
    parentKeys: ['/skus'],
    component: '@/pages/skus/sku-trays',
  },
  {
    path: '/skus',
    name: '产品规格',
    icon: 'TagsOutlined',
    component: '@/pages/skus',
  },
  {
    path: '/orders',
    name: '订单管理',
    icon: 'ProfileOutlined',
    component: '@/pages/orders',
  },
  {
    path: '/order-detail',
    name: '订单详情',
    hideInMenu: true,
    parentKeys: ['/orders'],
    component: '@/pages/orders/order-detail',
  },
  {
    path: '/exception',
    redirect: '/exceptions',
  },
  {
    path: '/exceptions',
    name: '异常',
    icon: 'WarningOutlined',
    component: '@/pages/exceptions',
  },
  {
    path: '/log',
    redirect: '/logs',
  },
  {
    path: '/logs',
    name: '操作日志',
    icon: 'FileTextOutlined',
    component: '@/pages/logs',
  },
  {
    path: '/overview',
    redirect: '/warehouse',
  },
];
