import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import fs from 'fs';
import path from 'path';

import { decodeHtmlEntities, decodeOptionalHtmlEntities } from '@/utils/html-entities';
import {
  HIDDEN_VIDEOS_STORAGE_KEY,
  loadHiddenVideoIds,
  saveHiddenVideoIds,
  toggleHiddenVideoId,
  clearHiddenVideoIds,
} from '@/utils/hidden-videos';
import VideoDetailDrawer from '@/components/videos/VideoDetailDrawer.vue';
import { videoService } from '@/services/video-service';
import { aiContentService } from '@/services/ai-content-service';
import { productionService } from '@/services/production-service';

describe('UI Polish, Hidden Videos, Esc Shortcut & PWA', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. decodeHtmlEntities', () => {
    it('decodes named, decimal, and hex HTML entities cleanly', () => {
      expect(decodeHtmlEntities('hack &amp; Craft')).toBe('hack & Craft');
      expect(decodeHtmlEntities('Don&#39;t Miss &quot;This&quot;')).toBe('Don\'t Miss "This"');
      expect(decodeHtmlEntities('Wood &#x27;DIY&#x27; &mdash; Pro &amp; Easy')).toBe(
        "Wood 'DIY' — Pro & Easy"
      );
      expect(decodeHtmlEntities('5 &lt; 10 &gt; 2&nbsp;ok')).toBe('5 < 10 > 2 ok');
    });

    it('performs single-pass decoding without double-unescaping', () => {
      expect(decodeHtmlEntities('&amp;lt;script&amp;gt;')).toBe('&lt;script&gt;');
      expect(decodeHtmlEntities('&unknownEntity;')).toBe('&unknownEntity;');
    });

    it('handles null, undefined, and plain strings safely', () => {
      expect(decodeHtmlEntities(null)).toBe('');
      expect(decodeHtmlEntities(undefined)).toBe('');
      expect(decodeHtmlEntities('Normal Title 123')).toBe('Normal Title 123');
      expect(decodeOptionalHtmlEntities(null)).toBeNull();
      expect(decodeOptionalHtmlEntities('A &amp; B')).toBe('A & B');
    });
  });

  describe('2. Hidden / Ignored videos persistence', () => {
    it('saves, toggles, reloads, and clears hidden video IDs in localStorage', () => {
      expect(loadHiddenVideoIds().size).toBe(0);

      const step1 = toggleHiddenVideoId(new Set(), 'vid-1');
      expect(step1.isHidden).toBe(true);
      expect(step1.next.has('vid-1')).toBe(true);
      expect(loadHiddenVideoIds().has('vid-1')).toBe(true);

      const step2 = toggleHiddenVideoId(step1.next, 'vid-2');
      expect(step2.next.size).toBe(2);

      const step3 = toggleHiddenVideoId(step2.next, 'vid-1');
      expect(step3.isHidden).toBe(false);
      expect(step3.next.has('vid-1')).toBe(false);
      expect(loadHiddenVideoIds().has('vid-2')).toBe(true);

      const cleared = clearHiddenVideoIds();
      expect(cleared.size).toBe(0);
      expect(window.localStorage.getItem(HIDDEN_VIDEOS_STORAGE_KEY)).toBeNull();
    });

    it('recovers gracefully from malformed JSON in localStorage', () => {
      window.localStorage.setItem(HIDDEN_VIDEOS_STORAGE_KEY, '{invalid-json');
      expect(loadHiddenVideoIds().size).toBe(0);
      saveHiddenVideoIds(new Set(['vid-ok']));
      expect(Array.from(loadHiddenVideoIds())).toEqual(['vid-ok']);
    });
  });

  describe('3. VideoDetailDrawer Esc shortcut & decoded title/channel', () => {
    it('closes modal when Escape is pressed and decodes HTML entities in title & channel', async () => {
      vi.spyOn(videoService, 'fetchVideoDetail').mockResolvedValue({
        id: 'vid-esc-1',
        youtubeVideoId: 'abc123xyz99',
        channelId: 'ch-1',
        title: 'Build &amp; Craft &#39;Mini&#39; Studio',
        url: 'https://www.youtube.com/watch?v=abc123xyz99',
        thumbnailUrl: null,
        publishedAt: new Date().toISOString(),
        duration: null,
        latestViewCount: 15000,
        latestMeasuredVph: 1200,
        channel: {
          id: 'ch-1',
          name: 'hack &amp; Craft',
          handle: '@hackcraft',
          avatarUrl: null,
          alertVphThreshold: 500,
          scanLimit: 15,
          status: 'active',
          url: 'https://www.youtube.com/@hackcraft',
        },
        alert: null,
        snapshots: [],
        latestSnapshot: null,
        isOverThreshold: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      vi.spyOn(aiContentService, 'getCachedAiAnalysisFromLocalStorage').mockReturnValue(null);
      vi.spyOn(aiContentService, 'fetchSavedVideoAnalysis').mockResolvedValue(null);
      vi.spyOn(productionService, 'checkVideoInProduction').mockResolvedValue(null);

      const wrapper = mount(VideoDetailDrawer, {
        props: {
          videoId: 'vid-esc-1',
          initialTab: 'vph',
        },
        global: {
          stubs: {
            teleport: true,
            transition: false,
          },
        },
      });

      await flushPromises();

      expect(wrapper.find('#em-video-modal-title').text()).toBe("Build & Craft 'Mini' Studio");
      expect(wrapper.find('.em-drawer__channel').text()).toBe('hack & Craft');

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
      await flushPromises();

      expect(wrapper.emitted('close')).toBeTruthy();
      expect(wrapper.emitted('close')?.length).toBe(1);

      wrapper.unmount();
    });
  });

  describe('4. PWA Manifest, Icons & HTML Metadata', () => {
    const rootDir = path.resolve(__dirname, '..');

    it('provides valid manifest.webmanifest with standalone mode and existing icon assets', () => {
      const manifestPath = path.join(rootDir, 'public', 'manifest.webmanifest');
      expect(fs.existsSync(manifestPath)).toBe(true);

      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      expect(manifest.display).toBe('standalone');
      expect(manifest.start_url).toBe('/san-video');
      expect(Array.isArray(manifest.icons)).toBe(true);

      const sizes = manifest.icons.map((i: any) => `${i.sizes}:${i.purpose}`);
      expect(sizes).toContain('192x192:any');
      expect(sizes).toContain('512x512:any');
      expect(sizes).toContain('512x512:maskable');

      for (const icon of manifest.icons) {
        const iconFile = path.join(rootDir, 'public', icon.src.replace(/^\//, ''));
        expect(fs.existsSync(iconFile)).toBe(true);
        expect(fs.statSync(iconFile).size).toBeGreaterThan(500);
      }

      expect(fs.existsSync(path.join(rootDir, 'public', 'icons', 'apple-touch-icon.png'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'public', 'favicon.svg'))).toBe(true);
      expect(fs.existsSync(path.join(rootDir, 'public', 'sw.js'))).toBe(true);
    });

    it('links manifest, icons, and theme-color in index.html', () => {
      const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
      expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
      expect(html).toContain('rel="apple-touch-icon"');
      expect(html).toContain('name="theme-color"');
      expect(html).toContain('href="/favicon.svg"');
    });
  });
});
