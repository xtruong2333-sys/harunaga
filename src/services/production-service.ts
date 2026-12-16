// src/services/production-service.ts
// Nguồn dữ liệu duy nhất cho Tiến Độ Sản Xuất
// Thao tác SELECT đọc trực tiếp từ Supabase RLS public
// Mọi thao tác GHI (create, update, change_status, archive, restore, delete)
// đi qua Edge Function 'manage-production-items' với APP_WRITE_ACCESS_KEY.

import { getSupabase, isSupabaseConfigured, parseEdgeFunctionError } from './supabase';
import { decodeHtmlEntities, decodeOptionalHtmlEntities } from '@/utils/html-entities';
import {
  getStoredAccessKey,
  setStoredAccessKey,
  clearStoredAccessKey,
  AccessKeyRequiredError,
  INVALID_KEY_ERROR_MESSAGE,
} from './channel-service';
import type {
  ProductionItem,
  ProductionCreateInput,
  ProductionUpdateInput,
  ProductionStatus,
  ProductionPriority,
  ProductionFilterState,
  ProductionStats,
} from '@/types/production';

export { getStoredAccessKey, setStoredAccessKey, clearStoredAccessKey, AccessKeyRequiredError };

/**
 * Tách YouTube Video ID từ các định dạng link phổ biến:
 * youtube.com/watch?v=..., m.youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/...
 */
export function extractYoutubeVideoId(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    let candidate: string | null = null;

    if (host === 'youtu.be') {
      candidate = u.pathname.split('/').filter(Boolean)[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (u.pathname === '/watch' || u.pathname.startsWith('/watch')) {
        candidate = u.searchParams.get('v');
      } else {
        const parts = u.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
          candidate = parts[1];
        }
      }
    }

    if (candidate && /^[a-zA-Z0-9_-]{6,20}$/.test(candidate)) {
      return candidate;
    }
  } catch {
    // Ignore invalid URL
  }
  return null;
}

/**
 * Chuẩn hóa URL video nguồn.
 * Nếu có dbUrl hợp lệ -> dùng dbUrl.
 * Nếu dbUrl null nhưng youtubeVideoId hợp lệ -> tạo URL youtube.
 * Không có cả hai -> null.
 * Tuyệt đối không tạo URL chứa chuỗi 'null' hay 'undefined'.
 */
export function normalizeSourceVideoUrl(
  dbUrl: string | null | undefined,
  youtubeVideoId: string | null | undefined
): string | null {
  if (dbUrl && typeof dbUrl === 'string' && dbUrl.trim().length > 0) {
    const trimmed = dbUrl.trim();
    if (trimmed !== 'null' && trimmed !== 'undefined') {
      return trimmed;
    }
  }
  if (youtubeVideoId && typeof youtubeVideoId === 'string' && youtubeVideoId.trim().length > 0) {
    const cleanId = youtubeVideoId.trim();
    if (cleanId !== 'null' && cleanId !== 'undefined') {
      return `https://www.youtube.com/watch?v=${cleanId}`;
    }
  }
  return null;
}

/**
 * Suy ra URL thumbnail của video nguồn.
 * Ưu tiên dbThumbnailUrl, nếu không có thì suy ra từ youtubeVideoId hợp lệ.
 * Tuyệt đối không dùng Unsplash, stock image hoặc URL chứa 'null'/'undefined'.
 */
export function deriveProductionThumbnailUrl(
  dbThumbnailUrl: string | null | undefined,
  youtubeVideoId: string | null | undefined
): string | null {
  if (dbThumbnailUrl && typeof dbThumbnailUrl === 'string' && dbThumbnailUrl.trim().length > 0) {
    const trimmed = dbThumbnailUrl.trim();
    if (trimmed !== 'null' && trimmed !== 'undefined') {
      return trimmed;
    }
  }
  if (youtubeVideoId && typeof youtubeVideoId === 'string' && youtubeVideoId.trim().length > 0) {
    const cleanId = youtubeVideoId.trim();
    if (cleanId !== 'null' && cleanId !== 'undefined') {
      return `https://i.ytimg.com/vi/${cleanId}/mqdefault.jpg`;
    }
  }
  return null;
}

function mapDbRowToItem(row: any): ProductionItem {
  const video = row.videos;
  const channel = video?.channels;

  const rawYtId = video?.youtube_video_id && typeof video.youtube_video_id === 'string'
    ? video.youtube_video_id.trim()
    : null;
  const validYtId = rawYtId && rawYtId !== 'null' && rawYtId !== 'undefined' ? rawYtId : null;

  return {
    id: row.id,
    sourceVideoId: row.source_video_id,
    workingTitle: decodeHtmlEntities(row.working_title),
    notes: row.notes,
    status: row.status as ProductionStatus,
    priority: row.priority as ProductionPriority,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedUrl: row.published_url,
    publishedAt: row.published_at,
    publishedYoutubeId: row.published_youtube_id ?? null,
    publishedTitle: decodeOptionalHtmlEntities(row.published_title),
    publishedViews:
      row.published_views !== null && row.published_views !== undefined
        ? Number(row.published_views)
        : null,
    publishedVph:
      row.published_vph !== null && row.published_vph !== undefined
        ? Number(row.published_vph)
        : null,
    publishedSyncedAt: row.published_synced_at ?? null,
    sourceVideo: video
      ? {
          id: video.id,
          title: decodeHtmlEntities(video.title) || 'Video đối thủ',
          url: normalizeSourceVideoUrl(video.url, validYtId),
          youtubeVideoId: validYtId,
          thumbnailUrl: deriveProductionThumbnailUrl(video.thumbnail_url, validYtId),
          latestViewCount:
            video.latest_view_count !== null && video.latest_view_count !== undefined
              ? Number(video.latest_view_count)
              : null,
          latestMeasuredVph:
            video.latest_measured_vph !== null && video.latest_measured_vph !== undefined
              ? Number(video.latest_measured_vph)
              : null,
          channelName: decodeHtmlEntities(channel?.name) || 'Kênh đối thủ',
          channelHandle: channel?.handle || null,
          channelAvatarUrl: channel?.avatar_url || null,
        }
      : null,
  };
}

export const productionService = {
  /**
   * Lấy danh sách toàn bộ các mục sản xuất từ Supabase database
   */
  async fetchProductionItems(): Promise<ProductionItem[]> {
    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const supabase = getSupabase();
    if (!supabase) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const { data, error } = await supabase
      .from('production_items')
      .select('*, videos(id, title, youtube_video_id, url, thumbnail_url, latest_view_count, latest_measured_vph, channel_id, channels(name, handle, avatar_url))')
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Lỗi khi tải production_items:', error);
      throw new Error(error.message || 'Không thể tải Tiến Độ Sản Xuất.');
    }

    if (!data) return [];

    return data.map(mapDbRowToItem);
  },

  /**
   * Kiểm tra xem videoId đã có mục trong production_items chưa
   */
  async checkVideoInProduction(videoId: string): Promise<string | null> {
    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }
    const supabase = getSupabase();
    if (!supabase) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const { data, error } = await supabase
      .from('production_items')
      .select('id')
      .eq('source_video_id', videoId)
      .maybeSingle();

    if (error) {
      console.error('Lỗi khi kiểm tra video trong production:', error);
      throw new Error(error.message || 'Lỗi khi kiểm tra video trong Tiến Độ Sản Xuất.');
    }

    return data?.id || null;
  },

  /**
   * Gọi Edge Function manage-production-items
   */
  async _invokeProductionEdge(action: string, payload: any, explicitKey?: string): Promise<any> {
    const accessKey = explicitKey || getStoredAccessKey();
    if (!accessKey) {
      throw new AccessKeyRequiredError();
    }

    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const supabase = getSupabase()!;
    const { data, error } = await supabase.functions.invoke('manage-production-items', {
      body: {
        accessKey,
        action,
        payload,
      },
    });

    if (error) {
      const { message, isAuthError } = await parseEdgeFunctionError(error, 'Lỗi kết nối máy chủ sản xuất.');
      if (isAuthError) {
        clearStoredAccessKey();
        throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
      }
      throw new Error(message);
    }

    if (!data?.success) {
      const errMsg = data?.error || 'Thao tác không thành công.';
      if (errMsg.includes('Mã truy cập') || errMsg.includes('truy cập')) {
        clearStoredAccessKey();
        throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
      }
      throw new Error(errMsg);
    }

    return data;
  },

  /**
   * Đưa video đối thủ vào danh sách sản xuất
   */
  async createProductionItem(input: ProductionCreateInput, explicitKey?: string): Promise<ProductionItem> {
    const res = await this._invokeProductionEdge('create', input, explicitKey);
    return mapDbRowToItem(res.item);
  },

  /**
   * Cập nhật thông tin mục sản xuất
   */
  async updateProductionItem(input: ProductionUpdateInput, explicitKey?: string): Promise<ProductionItem> {
    const res = await this._invokeProductionEdge('update', input, explicitKey);
    return mapDbRowToItem(res.item);
  },

  /**
   * Đổi trạng thái mục sản xuất
   */
  async changeProductionStatus(
    id: string,
    status: ProductionStatus,
    explicitKey?: string
  ): Promise<ProductionItem> {
    const res = await this._invokeProductionEdge('change_status', { id, status }, explicitKey);
    return mapDbRowToItem(res.item);
  },

  /**
   * Lưu trữ mục sản xuất (status = 'archived')
   */
  async archiveProductionItem(id: string, explicitKey?: string): Promise<ProductionItem> {
    const res = await this._invokeProductionEdge('archive', { id }, explicitKey);
    return mapDbRowToItem(res.item);
  },

  /**
   * Khôi phục mục đã lưu trữ về Ý tưởng (status = 'idea')
   */
  async restoreProductionItem(id: string, explicitKey?: string): Promise<ProductionItem> {
    const res = await this._invokeProductionEdge('restore', { id }, explicitKey);
    return mapDbRowToItem(res.item);
  },

  /**
   * Xóa vĩnh viễn mục sản xuất khỏi bảng production_items
   */
  async deleteProductionItem(id: string, explicitKey?: string): Promise<string> {
    const res = await this._invokeProductionEdge('delete', { id }, explicitKey);
    return res.deletedId;
  },

  /**
   * Đồng bộ lượt xem & VPH hiện tại cho video YouTube đã xuất bản từ YouTube Data API
   */
  async syncPublishedMetrics(
    itemId?: string,
    explicitKey?: string
  ): Promise<{ syncedCount: number; items: ProductionItem[] }> {
    const accessKey = explicitKey || getStoredAccessKey();
    if (!accessKey) {
      throw new AccessKeyRequiredError();
    }
    if (!isSupabaseConfigured()) {
      throw new Error('Chưa kết nối cơ sở dữ liệu Supabase.');
    }

    const supabase = getSupabase()!;
    const { data, error } = await supabase.functions.invoke('collect-youtube-data', {
      body: {
        accessKey,
        action: 'sync_published',
        itemId,
      },
    });

    if (error) {
      const { message, isAuthError } = await parseEdgeFunctionError(
        error,
        'Không thể cập nhật chỉ số video đã xuất bản.'
      );
      if (isAuthError) {
        clearStoredAccessKey();
        throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
      }
      throw new Error(message);
    }

    if (!data?.success) {
      const errMsg = data?.error || 'Không thể cập nhật chỉ số video đã xuất bản.';
      if (errMsg.includes('Mã truy cập') || errMsg.includes('truy cập')) {
        clearStoredAccessKey();
        throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
      }
      throw new Error(errMsg);
    }

    const syncedRows = Array.isArray(data.items) ? data.items : [];
    return {
      syncedCount: Number(data.syncedCount) || syncedRows.length,
      items: syncedRows.map(mapDbRowToItem),
    };
  },

  /**
   * Tính toán 4 chỉ số thống kê tóm tắt
   */
  computeSummaryStats(items: ProductionItem[]): ProductionStats {
    let activeCount = 0;
    let ideaCount = 0;
    let inProductionCount = 0;
    let publishedCount = 0;

    for (const item of items) {
      if (item.status !== 'published' && item.status !== 'archived') {
        activeCount++;
      }
      if (item.status === 'idea') {
        ideaCount++;
      }
      if (item.status === 'production' || item.status === 'editing') {
        inProductionCount++;
      }
      if (item.status === 'published') {
        publishedCount++;
      }
    }

    const nonArchivedCount = items.filter(item => item.status !== 'archived').length;

    return {
      activeCount,
      nonArchivedCount,
      totalActive: activeCount,
      ideaCount,
      inProductionCount,
      publishedCount,
    };
  },

  /**
   * Lọc và sắp xếp các mục sản xuất theo filter state
   */
  filterAndSortItems(items: ProductionItem[], filter: ProductionFilterState): ProductionItem[] {
    let result = [...items];

    // 1. Lọc theo trạng thái
    if (filter.status !== 'all') {
      result = result.filter(item => item.status === filter.status);
    } else {
      // Mặc định tab 'Tất cả' hoặc Kanban board không hiển thị archived
      result = result.filter(item => item.status !== 'archived');
    }

    // 2. Lọc theo mức ưu tiên
    if (filter.priority !== 'all') {
      result = result.filter(item => item.priority === filter.priority);
    }

    // 3. Tìm kiếm theo tiêu đề dự kiến, tiêu đề video gốc hoặc tên kênh
    if (filter.searchQuery.trim()) {
      const q = filter.searchQuery.trim().toLowerCase();
      result = result.filter(item => {
        const wt = (item.workingTitle || '').toLowerCase();
        const st = (item.sourceVideo?.title || '').toLowerCase();
        const ch = (item.sourceVideo?.channelName || '').toLowerCase();
        return wt.includes(q) || st.includes(q) || ch.includes(q);
      });
    }

    // 4. Sắp xếp
    const priorityWeight: Record<ProductionPriority, number> = {
      high: 3,
      normal: 2,
      low: 1,
    };

    result.sort((a, b) => {
      if (filter.sortBy === 'priority_desc') {
        const diff = priorityWeight[b.priority] - priorityWeight[a.priority];
        if (diff !== 0) return diff;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (filter.sortBy === 'created_desc') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      // default: updated_desc
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return result;
  },

  /**
   * Định dạng thời gian tương đối
   */
  formatRelativeTime(isoDate: string | null): string {
    if (!isoDate) return '—';
    try {
      const date = new Date(isoDate);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMinutes / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMinutes < 1) return 'Vừa xong';
      if (diffMinutes < 60) return `${diffMinutes} phút trước`;
      if (diffHours < 24) return `${diffHours} giờ trước`;
      if (diffDays < 30) return `${diffDays} ngày trước`;
      return date.toLocaleDateString('vi-VN');
    } catch {
      return isoDate;
    }
  },
};
