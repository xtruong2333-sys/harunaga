// src/services/ai-content-service.ts
// Service xử lý nghiệp vụ cho Trợ Lý Nội Dung AI
// Tuyệt đối không gọi OpenAI trực tiếp từ browser
// Chỉ giao tiếp qua Supabase Edge Function: analyze-video-content
// Sử dụng dữ liệu thật từ Supabase database

import { getSupabase, isSupabaseConfigured, parseEdgeFunctionError } from './supabase';
import {
  getStoredAccessKey,
  setStoredAccessKey,
  clearStoredAccessKey,
  AccessKeyRequiredError,
  INVALID_KEY_ERROR_MESSAGE,
} from './channel-service';
import type {
  AiAnalysisMeta,
  AiContentAnalysis,
  AiVideoOption,
  CommentInsights,
  CommunityPollEn,
  StoredAiAnalysisRecord,
  ThumbnailVisualAudit,
} from '@/types/ai-content';

export { getStoredAccessKey, setStoredAccessKey, clearStoredAccessKey, AccessKeyRequiredError };

const AI_ANALYSES_CACHE_KEY = 'bbdt_ai_analyses_cache_v1';
const MAX_CACHED_AI_ANALYSES = 50;

export function buildSrtFilename(videoTitle: string | null | undefined): string {
  const base = (videoTitle || 'subtitles')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return `${base || 'subtitles'}.srt`;
}

export function formatCommunityPollText(poll: CommunityPollEn | null | undefined): string {
  if (!poll || !poll.question) return '';
  const lines = [`Poll: ${poll.question}`];
  (poll.options || []).forEach((opt, idx) => {
    lines.push(`${idx + 1}. ${opt}`);
  });
  return lines.join('\n');
}

export function stripMarkdownFromAiText(raw: unknown, allowHashtags = false): string {
  if (typeof raw !== 'string') return '';
  let text = raw
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/\*+/g, '')
    .replace(/`+/g, '');

  text = allowHashtags
    ? text.replace(/(^|\n)\s*#{1,6}\s+/g, '$1')
    : text.replace(/(^|\n)\s*#{1,6}\s*/g, '$1').replace(/(^|\s)#+(?=\s|$)/g, '$1');

  return text
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n')
    .trim();
}

export function normalizeAiContentAnalysis(raw: any): AiContentAnalysis {
  const rawPoll = raw?.community_poll_en;
  const normalizedPoll: CommunityPollEn | null =
    rawPoll && typeof rawPoll.question === 'string' && stripMarkdownFromAiText(rawPoll.question)
      ? {
          question: stripMarkdownFromAiText(rawPoll.question),
          options: Array.isArray(rawPoll.options)
            ? rawPoll.options.map((o: any) => stripMarkdownFromAiText(String(o || ''))).filter(Boolean).slice(0, 4)
            : [],
        }
      : null;

  const rawMeta = raw?.analysis_meta;
  const normalizedMeta: AiAnalysisMeta | null =
    rawMeta && typeof rawMeta === 'object'
      ? {
          vision_used: Boolean(rawMeta.vision_used),
          comments_analyzed: Number.isFinite(Number(rawMeta.comments_analyzed))
            ? Math.max(0, Number(rawMeta.comments_analyzed))
            : 0,
        }
      : null;

  const rawAudit = raw?.thumbnail_visual_audit;
  const normalizedAudit: ThumbnailVisualAudit | null =
    rawAudit &&
    (typeof rawAudit.visual_elements_vi === 'string' ||
      typeof rawAudit.why_it_clicks_vi === 'string' ||
      typeof rawAudit.how_to_beat_it_vi === 'string')
      ? {
          visual_elements_vi: stripMarkdownFromAiText(String(rawAudit.visual_elements_vi || '')),
          why_it_clicks_vi: stripMarkdownFromAiText(String(rawAudit.why_it_clicks_vi || '')),
          how_to_beat_it_vi: stripMarkdownFromAiText(String(rawAudit.how_to_beat_it_vi || '')),
        }
      : null;

  const rawComments = raw?.comment_insights;
  const normalizedComments: CommentInsights | null =
    rawComments && typeof rawComments === 'object'
      ? {
          viewer_pain_points_vi: Array.isArray(rawComments.viewer_pain_points_vi)
            ? rawComments.viewer_pain_points_vi.map((s: any) => stripMarkdownFromAiText(String(s || ''))).filter(Boolean)
            : [],
          golden_upgrade_ideas_vi: Array.isArray(rawComments.golden_upgrade_ideas_vi)
            ? rawComments.golden_upgrade_ideas_vi.map((s: any) => stripMarkdownFromAiText(String(s || ''))).filter(Boolean)
            : [],
          pinned_comment_en: typeof rawComments.pinned_comment_en === 'string'
            ? stripMarkdownFromAiText(rawComments.pinned_comment_en)
            : '',
        }
      : null;

  return {
    analysis_meta: normalizedMeta,
    summary: stripMarkdownFromAiText(raw?.summary),
    content_angle: stripMarkdownFromAiText(raw?.content_angle),
    why_it_may_attract_attention: Array.isArray(raw?.why_it_may_attract_attention)
      ? raw.why_it_may_attract_attention.map((s: any) => stripMarkdownFromAiText(String(s || ''))).filter(Boolean)
      : [],
    thumbnail_visual_audit: normalizedAudit,
    comment_insights: normalizedComments,
    title_ideas: Array.isArray(raw?.title_ideas)
      ? raw.title_ideas.map((s: any) => stripMarkdownFromAiText(String(s || ''))).filter(Boolean)
      : [],
    thumbnail_concepts: Array.isArray(raw?.thumbnail_concepts)
      ? raw.thumbnail_concepts.map((t: any) => ({
          concept: stripMarkdownFromAiText(String(t?.concept || '')),
          visual_focus: stripMarkdownFromAiText(String(t?.visual_focus || '')),
          text_overlay: stripMarkdownFromAiText(String(t?.text_overlay || '')),
        }))
      : [],
    english_titles: Array.isArray(raw?.english_titles)
      ? raw.english_titles.map((s: any) => stripMarkdownFromAiText(String(s || ''))).filter(Boolean)
      : [],
    english_thumbnail_concepts: Array.isArray(raw?.english_thumbnail_concepts)
      ? raw.english_thumbnail_concepts.map((t: any) => ({
          title_en: stripMarkdownFromAiText(String(t?.title_en || '')),
          overlay_text_en: stripMarkdownFromAiText(String(t?.overlay_text_en || '')),
          image_prompt_en: stripMarkdownFromAiText(String(t?.image_prompt_en || '')),
        }))
      : [],
    seo_description_en: stripMarkdownFromAiText(raw?.seo_description_en, true),
    seo_tags_en: stripMarkdownFromAiText(raw?.seo_tags_en),
    intro_script_en: stripMarkdownFromAiText(raw?.intro_script_en),
    srt_template_en: typeof raw?.srt_template_en === 'string' ? raw.srt_template_en.replace(/\*+/g, '').trim() : '',
    community_poll_en: normalizedPoll,
    hook_ideas: Array.isArray(raw?.hook_ideas)
      ? raw.hook_ideas.map((s: any) => stripMarkdownFromAiText(String(s || ''))).filter(Boolean)
      : [],
    originality_note: stripMarkdownFromAiText(raw?.originality_note),
  };
}

function readLocalAiAnalysesMap(): Record<string, StoredAiAnalysisRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AI_ANALYSES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getCachedAiAnalysisFromLocalStorage(videoId: string): StoredAiAnalysisRecord | null {
  if (!videoId) return null;
  const map = readLocalAiAnalysesMap();
  const entry = map[videoId];
  if (!entry || !entry.analysis_data) return null;
  return {
    video_id: videoId,
    analysis_data: normalizeAiContentAnalysis(entry.analysis_data),
    model_name: entry.model_name || 'openai/gpt-oss-120b',
    updated_at: entry.updated_at || new Date().toISOString(),
  };
}

export function saveAiAnalysisToLocalStorage(record: StoredAiAnalysisRecord): void {
  if (typeof window === 'undefined' || !record?.video_id) return;
  try {
    const map = readLocalAiAnalysesMap();
    map[record.video_id] = record;

    // Giới hạn số bản cache localStorage tránh đầy dung lượng
    const entries = Object.entries(map).sort(
      (a, b) => new Date(b[1].updated_at || 0).getTime() - new Date(a[1].updated_at || 0).getTime()
    );
    const trimmed = Object.fromEntries(entries.slice(0, MAX_CACHED_AI_ANALYSES));
    window.localStorage.setItem(AI_ANALYSES_CACHE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Suy ra URL thumbnail từ thumbnail_url hoặc youtube_video_id.
 * Tuyệt đối không tạo URL chứa /null/ hoặc /undefined/.
 */
export function deriveThumbnailUrl(
  thumbnailUrl: string | null | undefined,
  youtubeVideoId: string | null | undefined
): string | null {
  if (thumbnailUrl && typeof thumbnailUrl === 'string' && thumbnailUrl.trim().length > 0) {
    return thumbnailUrl.trim();
  }
  if (youtubeVideoId && typeof youtubeVideoId === 'string' && youtubeVideoId.trim().length > 0) {
    const cleanId = youtubeVideoId.trim();
    if (cleanId !== 'null' && cleanId !== 'undefined') {
      return `https://i.ytimg.com/vi/${cleanId}/mqdefault.jpg`;
    }
  }
  return null;
}

/**
 * Định dạng số nullable.
 * null/undefined/NaN -> fallback ('—')
 * 0 -> '0'
 */
export function formatNullableNumber(val: number | null | undefined, fallback = '—'): string {
  if (val === null || val === undefined || isNaN(Number(val))) return fallback;
  return Number(val).toLocaleString('vi-VN');
}

/**
 * Định dạng VPH.
 * null/undefined/NaN -> 'Chưa đủ dữ liệu'
 * 0 -> '0 VPH'
 */
export function formatVph(vph: number | null | undefined): string {
  if (vph === null || vph === undefined || isNaN(Number(vph))) return 'Chưa đủ dữ liệu';
  return `${Number(vph).toLocaleString('vi-VN')} VPH`;
}

/**
 * Định dạng chênh lệch lượt xem giữa 2 lần quét.
 * null/undefined/NaN -> 'Chưa đủ dữ liệu'
 * 0 -> '0 view'
 * > 0 -> '+X view'
 * < 0 -> '-X view'
 */
export function formatViewDelta(delta: number | null | undefined): string {
  if (delta === null || delta === undefined || isNaN(Number(delta))) return 'Chưa đủ dữ liệu';
  if (delta === 0) return '0 view';
  if (delta > 0) return `+${delta.toLocaleString('vi-VN')} view`;
  return `-${Math.abs(delta).toLocaleString('vi-VN')} view`;
}

/**
 * Tính chênh lệch view giữa 2 lần snapshot gần nhất.
 * snapshots[0] là snapshot mới nhất, snapshots[1] là snapshot liền kề trước đó.
 * Cần cả 2 đều có số view hợp lệ.
 */
export function computeViewDeltaFromSnapshots(
  snapshots: Array<{ view_count: number | null | undefined }> | null | undefined
): number | null {
  if (!snapshots || snapshots.length < 2) return null;
  const s0 = snapshots[0]?.view_count;
  const s1 = snapshots[1]?.view_count;
  if (typeof s0 === 'number' && !isNaN(s0) && typeof s1 === 'number' && !isNaN(s1)) {
    return s0 - s1;
  }
  return null;
}

export const aiContentService = {
  /**
   * Lấy danh sách video từ database để người dùng chọn phân tích.
   * Ưu tiên video có VPH cao nhất và video mới nhất.
   */
  async fetchAiVideoOptions(): Promise<AiVideoOption[]> {
    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const supabase = getSupabase();
    if (!supabase) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const { data, error } = await supabase
      .from('videos')
      .select('id, youtube_video_id, title, channel_id, published_at, latest_view_count, latest_measured_vph, thumbnail_url, channels ( id, name, alert_vph_threshold )')
      .order('latest_measured_vph', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Lỗi truy vấn video options cho AI:', error);
      throw new Error(error.message || 'Không thể tải danh sách video.');
    }

    if (!data) return [];

    return data.map((row: any) => {
      const channel = row.channels as any;
      const rawYtId = row.youtube_video_id && typeof row.youtube_video_id === 'string' ? row.youtube_video_id.trim() : null;
      const validYtId = rawYtId && rawYtId !== 'null' && rawYtId !== 'undefined' ? rawYtId : null;

      return {
        id: row.id,
        youtube_video_id: validYtId,
        title: row.title,
        channel_id: row.channel_id,
        channel_name: channel?.name || 'Kênh đối thủ',
        published_at: row.published_at,
        latest_view_count: row.latest_view_count,
        latest_measured_vph: row.latest_measured_vph,
        alert_vph_threshold: channel?.alert_vph_threshold !== null && channel?.alert_vph_threshold !== undefined && !isNaN(Number(channel.alert_vph_threshold)) ? Number(channel.alert_vph_threshold) : null,
        thumbnail_url: deriveThumbnailUrl(row.thumbnail_url, validYtId),
      };
    });
  },

  /**
   * Lấy chi tiết 1 video cùng thông tin 2 snapshot gần nhất để hiển thị video context card
   */
  async fetchVideoContext(videoId: string): Promise<AiVideoOption | null> {
    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }
    const supabase = getSupabase();
    if (!supabase) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const { data: video, error: vErr } = await supabase
      .from('videos')
      .select('id, youtube_video_id, title, channel_id, published_at, latest_view_count, latest_measured_vph, thumbnail_url, channels ( id, name, alert_vph_threshold )')
      .eq('id', videoId)
      .single();

    if (vErr) {
      if (vErr.code === 'PGRST116' || vErr.message?.includes('0 rows')) {
        return null;
      }
      console.error('Lỗi truy vấn video context:', vErr);
      throw new Error(vErr.message || 'Lỗi khi tải thông tin video.');
    }

    if (!video) return null;

    // Lấy 2 snapshot gần nhất
    const { data: snapshots, error: sErr } = await supabase
      .from('video_snapshots')
      .select('view_count, checked_at')
      .eq('video_id', videoId)
      .order('checked_at', { ascending: false })
      .limit(2);

    if (sErr) {
      console.error('Lỗi truy vấn snapshots:', sErr);
      throw new Error(sErr.message || 'Lỗi khi tải lịch sử snapshot.');
    }

    const viewDelta = computeViewDeltaFromSnapshots(snapshots);

    const channel = video.channels as any;
    const rawYtId = video.youtube_video_id && typeof video.youtube_video_id === 'string' ? video.youtube_video_id.trim() : null;
    const validYtId = rawYtId && rawYtId !== 'null' && rawYtId !== 'undefined' ? rawYtId : null;

    return {
      id: video.id,
      youtube_video_id: validYtId,
      title: video.title,
      channel_id: video.channel_id,
      channel_name: channel?.name || 'Kênh đối thủ',
      published_at: video.published_at,
      latest_view_count: video.latest_view_count,
      latest_measured_vph: video.latest_measured_vph,
      alert_vph_threshold: channel?.alert_vph_threshold !== null && channel?.alert_vph_threshold !== undefined && !isNaN(Number(channel.alert_vph_threshold)) ? Number(channel.alert_vph_threshold) : null,
      thumbnail_url: deriveThumbnailUrl(video.thumbnail_url, validYtId),
      view_delta: viewDelta,
    };
  },

  getCachedAiAnalysisFromLocalStorage(videoId: string): StoredAiAnalysisRecord | null {
    return getCachedAiAnalysisFromLocalStorage(videoId);
  },

  /**
   * Lấy kết quả Trợ Lý AI đã lưu vĩnh viễn trong bảng video_ai_analyses (read-only)
   */
  async fetchSavedVideoAnalysis(videoId: string): Promise<StoredAiAnalysisRecord | null> {
    if (!videoId) return null;

    if (!isSupabaseConfigured()) {
      return getCachedAiAnalysisFromLocalStorage(videoId);
    }

    const supabase = getSupabase();
    if (!supabase) {
      return getCachedAiAnalysisFromLocalStorage(videoId);
    }

    const { data, error } = await supabase
      .from('video_ai_analyses')
      .select('video_id, analysis_data, model_name, updated_at')
      .eq('video_id', videoId)
      .maybeSingle();

    if (error) {
      console.error('Lỗi đọc video_ai_analyses:', error);
      return getCachedAiAnalysisFromLocalStorage(videoId);
    }

    if (!data || !data.analysis_data) {
      return null;
    }

    const record: StoredAiAnalysisRecord = {
      video_id: data.video_id,
      analysis_data: normalizeAiContentAnalysis(data.analysis_data),
      model_name: data.model_name || 'openai/gpt-oss-120b',
      updated_at: data.updated_at || new Date().toISOString(),
    };

    saveAiAnalysisToLocalStorage(record);
    return record;
  },

  /**
   * Lấy tập ID các video đã có phân tích AI để gắn badge ngoài danh sách
   */
  async fetchAnalyzedVideoIds(): Promise<Set<string>> {
    if (!isSupabaseConfigured()) return new Set();
    const supabase = getSupabase();
    if (!supabase) return new Set();

    const { data, error } = await supabase
      .from('video_ai_analyses')
      .select('video_id')
      .limit(5000);

    if (error || !data) return new Set();

    const ids = new Set<string>();
    for (const row of data) {
      if (row?.video_id) ids.add(row.video_id);
    }
    return ids;
  },

  /**
   * Gọi Edge Function analyze-video-content với Mã Truy Cập
   */
  async analyzeVideoContent(videoId: string, explicitKey?: string): Promise<AiContentAnalysis> {
    const accessKey = explicitKey || getStoredAccessKey();
    if (!accessKey) {
      throw new AccessKeyRequiredError();
    }

    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const supabase = getSupabase()!;
    const { data, error } = await supabase.functions.invoke('analyze-video-content', {
      body: {
        accessKey,
        videoId,
      },
    });

    if (error) {
      const { message, isAuthError } = await parseEdgeFunctionError(error, 'Lỗi kết nối máy chủ phân tích AI.');
      if (isAuthError) {
        clearStoredAccessKey();
        throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
      }
      throw new Error(message);
    }

    if (!data?.success || !data?.data) {
      const errMsg = data?.error || 'Không thể phân tích video.';
      if (errMsg.includes('Mã truy cập') || errMsg.includes('truy cập')) {
        clearStoredAccessKey();
        throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
      }
      throw new Error(errMsg);
    }

    const normalized = normalizeAiContentAnalysis(data.data);
    const modelName = data?.meta?.model_name || (normalized.analysis_meta?.vision_used ? 'qwen/qwen3.8-27b' : 'openai/gpt-oss-120b');
    saveAiAnalysisToLocalStorage({
      video_id: videoId,
      analysis_data: normalized,
      model_name: modelName,
      updated_at: data?.meta?.updated_at || new Date().toISOString(),
    });

    return normalized;
  },

  /**
   * Định dạng toàn bộ kết quả phân tích sang dạng văn bản tiếng Việt dễ đọc để sao chép
   */
  formatAnalysisToPlainText(
    analysis: AiContentAnalysis,
    videoTitle: string,
    channelName: string
  ): string {
    const lines: string[] = [];
    lines.push('========================================');
    lines.push('BẮT BÀI ĐỐI THỦ — TRỢ LÝ NỘI DUNG AI');
    lines.push('========================================');
    lines.push(`Video gốc: ${videoTitle}`);
    lines.push(`Kênh đối thủ: ${channelName}`);
    lines.push('');

    lines.push('1. TÓM TẮT & GÓC NỘI DUNG:');
    lines.push(`- Tóm tắt chủ đề: ${analysis.summary}`);
    lines.push(`- Góc tiếp cận đối thủ: ${analysis.content_angle}`);
    lines.push('');

    lines.push('2. YẾU TỐ THU HÚT NGƯỜI XEM:');
    (analysis.why_it_may_attract_attention ?? []).forEach((reason, idx) => {
      lines.push(`- [${idx + 1}] ${reason}`);
    });
    lines.push('');

    if (analysis.thumbnail_visual_audit) {
      lines.push('2B. SOI THỊ GIÁC ẢNH BÌA GỐC (VISION):');
      if (analysis.thumbnail_visual_audit.visual_elements_vi) {
        lines.push(`• Bố cục thực tế: ${analysis.thumbnail_visual_audit.visual_elements_vi}`);
      }
      if (analysis.thumbnail_visual_audit.why_it_clicks_vi) {
        lines.push(`• Điểm hút click: ${analysis.thumbnail_visual_audit.why_it_clicks_vi}`);
      }
      if (analysis.thumbnail_visual_audit.how_to_beat_it_vi) {
        lines.push(`• Cách làm nổi bật hơn: ${analysis.thumbnail_visual_audit.how_to_beat_it_vi}`);
      }
      lines.push('');
    }

    if (analysis.comment_insights) {
      lines.push('2C. MỎ VÀNG TỪ BÌNH LUẬN ĐỐI THỦ:');
      (analysis.comment_insights.viewer_pain_points_vi ?? []).forEach((p, idx) => {
        lines.push(`- [Nỗi đau/Thắc mắc ${idx + 1}] ${p}`);
      });
      (analysis.comment_insights.golden_upgrade_ideas_vi ?? []).forEach((g, idx) => {
        lines.push(`+ [Cải tiến ${idx + 1}] ${g}`);
      });
      if (analysis.comment_insights.pinned_comment_en) {
        lines.push(`• Gợi ý Pinned Comment (EN): "${analysis.comment_insights.pinned_comment_en}"`);
      }
      lines.push('');
    }

    lines.push('3. 5 ĐỀ XUẤT TIÊU ĐỀ MỚI:');
    (analysis.title_ideas ?? []).forEach((title, idx) => {
      lines.push(`${idx + 1}. ${title}`);
    });
    const enTitles = analysis.english_titles ?? [];
    if (enTitles.length > 0) {
      lines.push('');
      lines.push('3B. TIÊU ĐỀ TIẾNG ANH (ENGLISH TITLES):');
      enTitles.forEach((title, idx) => {
        lines.push(`${idx + 1}. ${title}`);
      });
    }
    lines.push('');

    lines.push('4. 3 CONCEPT THUMBNAIL GỢI Ý:');
    (analysis.thumbnail_concepts ?? []).forEach((concept, idx) => {
      lines.push(`• Concept ${idx + 1}: ${concept.concept}`);
      lines.push(`  + Trọng tâm hình ảnh: ${concept.visual_focus}`);
      lines.push(`  + Chữ trên ảnh (Overlay): "${concept.text_overlay}"`);
    });
    const enThumbs = analysis.english_thumbnail_concepts ?? [];
    if (enThumbs.length > 0) {
      lines.push('');
      lines.push('4B. CONCEPT THUMBNAIL & PROMPT TẠO ẢNH (TIẾNG ANH):');
      enThumbs.forEach((concept, idx) => {
        lines.push(`• Concept EN ${idx + 1}: ${concept.title_en}`);
        lines.push(`  + Chữ overlay (EN): "${concept.overlay_text_en}"`);
        lines.push(`  + Prompt tạo ảnh (EN): ${concept.image_prompt_en}`);
      });
    }
    lines.push('');

    lines.push('5. 3 HOOK MỞ ĐẦU (0-5 GIÂY ĐẦU):');
    (analysis.hook_ideas ?? []).forEach((hook, idx) => {
      lines.push(`• Hook ${idx + 1}: "${hook}"`);
    });
    lines.push('');

    lines.push('6. LƯU Ý TÍNH NGUYÊN BẢN (ORIGINALITY):');
    lines.push(analysis.originality_note);

    if (
      analysis.seo_description_en ||
      analysis.seo_tags_en ||
      analysis.intro_script_en ||
      analysis.srt_template_en ||
      analysis.community_poll_en
    ) {
      lines.push('');
      lines.push('7. GÓI YOUTUBE STUDIO & KỊCH BẢN MỞ ĐẦU (EN):');
      if (analysis.seo_description_en) {
        lines.push('• Mô tả SEO (EN):');
        lines.push(analysis.seo_description_en);
      }
      if (analysis.seo_tags_en) {
        lines.push(`• Tags YouTube Studio (${analysis.seo_tags_en.length}/480 ký tự):`);
        lines.push(analysis.seo_tags_en);
      }
      if (analysis.intro_script_en) {
        lines.push('• Kịch bản mở đầu (Intro Script EN):');
        lines.push(analysis.intro_script_en);
      }
      if (analysis.community_poll_en?.question) {
        lines.push('• Community Poll (EN):');
        lines.push(formatCommunityPollText(analysis.community_poll_en));
      }
      if (analysis.srt_template_en) {
        lines.push('• Khung phụ đề .SRT (EN):');
        lines.push(analysis.srt_template_en);
      }
    }

    lines.push('');
    lines.push('----------------------------------------');
    lines.push('Được tạo bởi: Bắt Bài Đối Thủ (batbaidoithu.click)');

    return lines.join('\n');
  },

  /**
   * Định dạng Gói Xuất Bản YouTube Studio & Whisk sạch sẽ để dán thẳng vào Notepad
   */
  formatStudioPackageToPlainText(
    analysis: AiContentAnalysis,
    videoTitle: string,
    channelName: string
  ): string {
    const lines: string[] = [];
    lines.push('GOI XUAT BAN YOUTUBE STUDIO & WHISK');
    lines.push('===================================');
    if (videoTitle) lines.push(`Video tham khao: ${videoTitle}`);
    if (channelName) lines.push(`Kenh doi thu: ${channelName}`);
    lines.push('');

    const enTitles = analysis.english_titles ?? [];
    if (enTitles.length > 0) {
      lines.push('[1] TIEU DE TIENG ANH (CTR):');
      enTitles.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
      lines.push('');
    }

    const viTitles = analysis.title_ideas ?? [];
    if (viTitles.length > 0) {
      lines.push('[2] TIEU DE TIENG VIET (THAM KHAO):');
      viTitles.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
      lines.push('');
    }

    if (analysis.seo_description_en) {
      lines.push('[3] MO TA YOUTUBE STUDIO (SEO EN):');
      lines.push(analysis.seo_description_en);
      lines.push('');
    }

    if (analysis.seo_tags_en) {
      lines.push(`[4] TAGS YOUTUBE STUDIO (${analysis.seo_tags_en.length}/480 ky tu):`);
      lines.push(analysis.seo_tags_en);
      lines.push('');
    }

    if (analysis.intro_script_en) {
      lines.push('[5] KICH BAN MO DAU (INTRO SCRIPT EN):');
      lines.push(analysis.intro_script_en);
      lines.push('');
    }

    if (analysis.comment_insights) {
      const upgrades = analysis.comment_insights.golden_upgrade_ideas_vi ?? [];
      if (upgrades.length > 0) {
        lines.push('[5A] GOC CAI TIEN TU BINH LUAN KHAN GIA:');
        upgrades.forEach((g, i) => lines.push(`${i + 1}. ${g}`));
        lines.push('');
      }
      if (analysis.comment_insights.pinned_comment_en) {
        lines.push('[5A-PIN] PINNED COMMENT GOI Y (EN):');
        lines.push(analysis.comment_insights.pinned_comment_en);
        lines.push('');
      }
    }

    if (analysis.thumbnail_visual_audit?.how_to_beat_it_vi) {
      lines.push('[5A-THUMB] CACH LAM THUMBNAIL NOI BAT HON DOI THU:');
      lines.push(analysis.thumbnail_visual_audit.how_to_beat_it_vi);
      lines.push('');
    }

    if (analysis.community_poll_en?.question) {
      lines.push('[5B] COMMUNITY POLL (EN):');
      lines.push(formatCommunityPollText(analysis.community_poll_en));
      lines.push('');
    }

    if (analysis.srt_template_en) {
      lines.push('[5C] KHUNG PHU DE .SRT (EN):');
      lines.push(analysis.srt_template_en);
      lines.push('');
    }

    const enThumbs = analysis.english_thumbnail_concepts ?? [];
    if (enThumbs.length > 0) {
      lines.push('[6] THUMBNAIL CONCEPT & WHISK IMAGE PROMPTS (16:9):');
      enThumbs.forEach((c, i) => {
        lines.push(`Concept ${i + 1}: ${c.title_en}`);
        lines.push(`Overlay Text: ${c.overlay_text_en}`);
        lines.push(`Whisk Prompt: ${c.image_prompt_en}`);
        lines.push('');
      });
    }

    return lines.join('\n').trim();
  },
};
