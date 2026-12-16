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
  syncHiddenVideoAction,
} from '@/utils/hidden-videos';
import {
  buildSrtFilename,
  formatCommunityPollText,
  normalizeAiContentAnalysis,
  aiContentService,
} from '@/services/ai-content-service';
import VideoDetailDrawer from '@/components/videos/VideoDetailDrawer.vue';
import { videoService } from '@/services/video-service';
import { productionService } from '@/services/production-service';
import { AccessKeyRequiredError, setStoredAccessKey } from '@/services/channel-service';

describe('UI Polish, Hidden Videos, Esc Shortcut, SRT, Community Poll & PWA', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.clear === 'function') {
      window.localStorage.clear();
    }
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

  describe('2. Hidden / Ignored videos persistence & AccessKey gating', () => {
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
      expect(step3.next.has('vid-2')).toBe(true);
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

    it('handles syncing hidden state cleanly when unconfigured or without access key', async () => {
      try {
        await syncHiddenVideoAction('hide', '00000000-0000-0000-0000-000000000001');
      } catch (err) {
        expect(err).toBeInstanceOf(AccessKeyRequiredError);
      }
      setStoredAccessKey('demo-key');
    });
  });

  describe('3. AI SRT Template & Community Poll helpers + VideoDetailDrawer UI', () => {
    it('builds safe .srt filenames and formats Community Poll cleanly', () => {
      expect(buildSrtFilename('Mẹo Sửa Ống Nước & Vòi Sen!')).toBe('meo-sua-ong-nuoc-voi-sen.srt');
      expect(buildSrtFilename('')).toBe('subtitles.srt');

      const pollText = formatCommunityPollText({
        question: 'Which tool saves you the most time in workshop repairs?',
        options: ['Cordless impact', 'Laser level', 'Pipe wrench'],
      });
      expect(pollText).toContain('Poll: Which tool saves you the most time in workshop repairs?');
      expect(pollText).toContain('1. Cordless impact');
      expect(pollText).toContain('3. Pipe wrench');
    });

    it('normalizes srt_template_en and community_poll_en safely for old and new records', () => {
      const legacy = normalizeAiContentAnalysis({ summary: 'Test' });
      expect(legacy.srt_template_en).toBe('');
      expect(legacy.community_poll_en).toBeNull();

      const modern = normalizeAiContentAnalysis({
        summary: 'Test',
        srt_template_en: '1\n00:00:01,000 --> 00:00:04,000\nWelcome back!',
        community_poll_en: {
          question: '  Favorite tip? ',
          options: [' Tip A ', '', 'Tip B', 'Tip C', 'Tip D', 'Tip E'],
        },
      });
      expect(modern.srt_template_en).toContain('00:00:01,000 --> 00:00:04,000');
      expect(modern.community_poll_en).toEqual({
        question: 'Favorite tip?',
        options: ['Tip A', 'Tip B', 'Tip C', 'Tip D'],
      });
    });

    it('closes modal when Escape is pressed, decodes HTML entities, and renders SRT + Poll blocks', async () => {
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
      vi.spyOn(aiContentService, 'fetchSavedVideoAnalysis').mockResolvedValue({
        video_id: 'vid-esc-1',
        model_name: 'openai/gpt-oss-120b',
        updated_at: new Date().toISOString(),
        analysis_data: {
          summary: 'Tóm tắt video DIY',
          content_angle: 'Thử thách sửa đồ',
          why_it_may_attract_attention: ['Lý do 1', 'Lý do 2', 'Lý do 3'],
          title_ideas: ['T1', 'T2', 'T3', 'T4', 'T5'],
          thumbnail_concepts: [{ concept: 'C1', visual_focus: 'V1', text_overlay: 'O1' }],
          english_titles: ['How to Fix Leaks in 60s'],
          seo_description_en: 'Fix leaks fast.\nNo plumber needed.\n#DIY',
          seo_tags_en: 'diy plumbing, fix leak, home repair',
          intro_script_en: 'Hey everyone, welcome back! Hit Like and Subscribe!',
          srt_template_en: '1\n00:00:01,000 --> 00:00:04,500\nHey everyone, hit Like and Subscribe!',
          community_poll_en: {
            question: 'Which leak fix works best for you?',
            options: ['PTFE tape', 'Silicone seal', 'Pipe clamp'],
          },
          hook_ideas: ['Hook 1', 'Hook 2', 'Hook 3'],
          originality_note: 'Tự quay quy trình thật.',
        },
      });
      vi.spyOn(productionService, 'checkVideoInProduction').mockResolvedValue(null);

      const wrapper = mount(VideoDetailDrawer, {
        props: {
          videoId: 'vid-esc-1',
          initialTab: 'ai',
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
      expect(wrapper.text()).toContain('Tải .SRT');
      expect(wrapper.text()).toContain('00:00:01,000 --> 00:00:04,500');
      expect(wrapper.text()).toContain('Community Poll (EN)');
      expect(wrapper.text()).toContain('Which leak fix works best for you?');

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
