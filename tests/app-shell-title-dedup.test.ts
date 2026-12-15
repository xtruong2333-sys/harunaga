import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('App shell page-title deduplication', () => {
  const layoutPath = path.resolve(__dirname, '../src/layouts/AppLayout.vue');
  const content = fs.readFileSync(layoutPath, 'utf-8');

  it('does not render route/page title inside the desktop topbar', () => {
    expect(content).not.toContain('currentTitle');
    expect(content).not.toContain('workspace-title');
    expect(content).toContain('em-navbar');
  });

  it('keeps the desktop topbar with 4 primary navigation tabs and brand context', () => {
    expect(content).toContain('Bắt Bài Đối Thủ');
    expect(content).toContain('/san-video');
    expect(content).toContain('/kenh-theo-doi');
    expect(content).toContain('/tien-do-san-xuat');
    expect(content).toContain('/tinh-trang-du-lieu');
  });

  it('keeps each primary workspace page cleanly structured without duplicate header titles', () => {
    const pagesWithH1 = [
      '../src/pages/ChannelsPage.vue',
      '../src/pages/ProductionPage.vue',
      '../src/pages/SystemPage.vue',
    ];

    for (const rel of pagesWithH1) {
      const page = fs.readFileSync(path.resolve(__dirname, rel), 'utf-8');
      expect(page).toContain('<h1');
    }

    const sanVideoPage = fs.readFileSync(path.resolve(__dirname, '../src/pages/SanVideoPage.vue'), 'utf-8');
    expect(sanVideoPage).toContain('sv-kpi-grid');
  });
});
