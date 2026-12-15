import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';

const SanVideoPage = () => import('@/pages/SanVideoPage.vue');
const ChannelsPage = () => import('@/pages/ChannelsPage.vue');
const ChannelDetailPage = () => import('@/pages/ChannelDetailPage.vue');
const ProductionPage = () => import('@/pages/ProductionPage.vue');
const SystemPage = () => import('@/pages/SystemPage.vue');

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    redirect: '/san-video',
  },
  {
    path: '/san-video',
    name: 'SanVideo',
    component: SanVideoPage,
    meta: {
      title: 'Săn Video — Bắt Bài Đối Thủ',
      navTab: 'videos',
    },
  },
  {
    path: '/tong-quan',
    redirect: '/san-video',
  },
  {
    path: '/bao-cao',
    redirect: '/san-video',
  },
  {
    path: '/video-tiem-nang',
    redirect: '/san-video?tab=potential',
  },
  {
    path: '/videos',
    redirect: '/san-video?tab=velocity',
  },
  {
    path: '/video-moi-dang',
    redirect: '/san-video?tab=newest',
  },
  {
    path: '/videos/:id',
    redirect: (to) => `/san-video?video=${String(to.params.id)}&drawer=vph`,
  },
  {
    path: '/tro-ly-noi-dung',
    redirect: '/san-video',
  },
  {
    path: '/kenh-theo-doi',
    name: 'KenhTheoDoi',
    component: ChannelsPage,
    meta: {
      title: 'Kênh Đối Thủ — Bắt Bài Đối Thủ',
      navTab: 'channels',
    },
  },
  {
    path: '/kenh-theo-doi/:id',
    name: 'ChannelDetail',
    component: ChannelDetailPage,
    meta: {
      title: 'Phân Tích Kênh — Bắt Bài Đối Thủ',
      navTab: 'channels',
    },
  },
  {
    path: '/so-sanh-kenh',
    redirect: '/kenh-theo-doi?subtab=compare',
  },
  {
    path: '/lich-dang-doi-thu',
    redirect: '/kenh-theo-doi?subtab=schedule',
  },
  {
    path: '/lich-su-canh-bao',
    redirect: '/tinh-trang-du-lieu?subtab=alerts',
  },
  {
    path: '/tien-do-san-xuat',
    name: 'Production',
    component: ProductionPage,
    meta: {
      title: 'Sản Xuất — Bắt Bài Đối Thủ',
      navTab: 'production',
    },
  },
  {
    path: '/tinh-trang-du-lieu',
    name: 'System',
    component: SystemPage,
    meta: {
      title: 'Hệ Thống — Bắt Bài Đối Thủ',
      navTab: 'system',
    },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/san-video',
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, _from, next) => {
  if (to.meta.title) {
    document.title = to.meta.title as string;
  }
  next();
});

export default router;
