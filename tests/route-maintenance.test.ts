import { describe, it, expect } from 'vitest';
import router from '../src/router';

describe('Bắt Bài Đối Thủ — Giai Đoạn 11: Route Maintenance & Lazy Loading', () => {
  const EXPECTED_ROUTES = [
    { path: '/', redirect: '/san-video' },
    { path: '/san-video', name: 'SanVideo', title: 'Săn Video — Bắt Bài Đối Thủ' },
    { path: '/kenh-theo-doi', name: 'KenhTheoDoi', title: 'Kênh Đối Thủ — Bắt Bài Đối Thủ' },
    { path: '/kenh-theo-doi/:id', name: 'ChannelDetail', title: 'Phân Tích Kênh — Bắt Bài Đối Thủ' },
    { path: '/tien-do-san-xuat', name: 'Production', title: 'Sản Xuất — Bắt Bài Đối Thủ' },
    { path: '/tinh-trang-du-lieu', name: 'System', title: 'Hệ Thống — Bắt Bài Đối Thủ' },
    { path: '/tong-quan', redirect: '/san-video' },
    { path: '/bao-cao', redirect: '/san-video' },
    { path: '/video-moi-dang', redirect: '/san-video?tab=newest' },
    { path: '/video-tiem-nang', redirect: '/san-video?tab=potential' },
    { path: '/videos', redirect: '/san-video?tab=velocity' },
    { path: '/so-sanh-kenh', redirect: '/kenh-theo-doi?subtab=compare' },
    { path: '/lich-dang-doi-thu', redirect: '/kenh-theo-doi?subtab=schedule' },
    { path: '/lich-su-canh-bao', redirect: '/tinh-trang-du-lieu?subtab=alerts' },
    { path: '/tro-ly-noi-dung', redirect: '/san-video' },
  ];

  it('Tất cả 15 routes chính và routes chuyển hướng đều được đăng ký đầy đủ', () => {
    const registeredRoutes = router.getRoutes();
    for (const expected of EXPECTED_ROUTES) {
      const found = registeredRoutes.find(r => r.path === expected.path);
      expect(found, `Route ${expected.path} phải tồn tại`).toBeDefined();
      if (expected.name) {
        expect(found?.name).toBe(expected.name);
      }
      if (expected.title) {
        expect(found?.meta?.title).toBe(expected.title);
      }
    }
  });

  it('Root route / chuyển hướng chính xác về /san-video', () => {
    const rootRoute = router.getRoutes().find(r => r.path === '/');
    expect(rootRoute).toBeDefined();
    expect(rootRoute?.redirect).toBe('/san-video');
  });

  it('Catch-all route /:pathMatch(.*)* chuyển hướng an toàn về /san-video', () => {
    const catchAll = router.getRoutes().find(r => r.path.includes(':pathMatch'));
    expect(catchAll).toBeDefined();
    expect(catchAll?.redirect).toBe('/san-video');
  });

  it('Tất cả các Page component đều sử dụng lazy loading (dynamic import functions)', async () => {
    const registeredRoutes = router.getRoutes();
    const pageRoutes = registeredRoutes.filter(r => r.components?.default);

    expect(pageRoutes.length).toBe(5);

    for (const route of pageRoutes) {
      const comp = route.components?.default;
      expect(typeof comp, `Component của route ${route.path} phải là dynamic import function`).toBe('function');
      
      // Thực thi dynamic import để xác nhận module nạp thành công
      const module = await (comp as () => Promise<any>)();
      expect(module, `Module của route ${route.path} phải tồn tại`).toBeDefined();
      expect(module.default, `Module của route ${route.path} phải có default export`).toBeDefined();
    }
  });
});
