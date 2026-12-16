// Utility: hidden-videos.ts
// Lưu trữ & đồng bộ danh sách ID video người dùng đã bấm "Ẩn / Bỏ qua kèo" giữa localStorage và Supabase (bảng hidden_videos)

import { getSupabase, isSupabaseConfigured, parseEdgeFunctionError } from '@/services/supabase';
import {
  getStoredAccessKey,
  clearStoredAccessKey,
  AccessKeyRequiredError,
  INVALID_KEY_ERROR_MESSAGE,
} from '@/services/channel-service';

export const HIDDEN_VIDEOS_STORAGE_KEY = 'bbdt_hidden_video_ids_v1';

export function loadHiddenVideoIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(HIDDEN_VIDEOS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0));
  } catch {
    return new Set();
  }
}

export function saveHiddenVideoIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(ids);
    if (arr.length === 0) {
      window.localStorage.removeItem(HIDDEN_VIDEOS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(HIDDEN_VIDEOS_STORAGE_KEY, JSON.stringify(arr));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function toggleHiddenVideoId(current: Set<string>, videoId: string): {
  next: Set<string>;
  isHidden: boolean;
} {
  const next = new Set(current);
  let isHidden: boolean;
  if (next.has(videoId)) {
    next.delete(videoId);
    isHidden = false;
  } else {
    next.add(videoId);
    isHidden = true;
  }
  saveHiddenVideoIds(next);
  return { next, isHidden };
}

export function clearHiddenVideoIds(): Set<string> {
  const empty = new Set<string>();
  saveHiddenVideoIds(empty);
  return empty;
}

/**
 * Tải danh sách video đã ẩn từ Supabase (RLS SELECT public) để đồng bộ giữa PC và điện thoại.
 */
export async function fetchHiddenVideoIdsFromSupabase(): Promise<Set<string> | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('hidden_videos')
    .select('video_id')
    .limit(5000);

  if (error || !data) {
    return null;
  }

  const remoteSet = new Set<string>();
  for (const row of data) {
    if (row?.video_id && typeof row.video_id === 'string') {
      remoteSet.add(row.video_id);
    }
  }
  saveHiddenVideoIds(remoteSet);
  return remoteSet;
}

/**
 * Đồng bộ thao tác ẩn / bỏ ẩn / xóa tất cả lên bảng hidden_videos qua Edge Function (yêu cầu APP_WRITE_ACCESS_KEY).
 */
export async function syncHiddenVideoAction(
  op: 'hide' | 'unhide' | 'clear',
  videoId?: string,
  explicitKey?: string
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const accessKey = explicitKey || getStoredAccessKey();
  if (!accessKey) {
    throw new AccessKeyRequiredError('Vui lòng nhập Mã truy cập để đồng bộ danh sách video đã ẩn lên Supabase.');
  }

  const supabase = getSupabase();
  if (!supabase) return;

  const actionMap = {
    hide: 'hide_video',
    unhide: 'unhide_video',
    clear: 'clear_hidden_videos',
  } as const;

  const { data, error } = await supabase.functions.invoke('manage-production-items', {
    body: {
      accessKey,
      action: actionMap[op],
      payload: videoId ? { videoId } : {},
    },
  });

  if (error) {
    const { message, isAuthError } = await parseEdgeFunctionError(error, 'Không thể đồng bộ trạng thái ẩn video.');
    if (isAuthError) {
      clearStoredAccessKey();
      throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
    }
    throw new Error(message);
  }

  if (!data?.success) {
    const errMsg = data?.error || 'Không thể đồng bộ trạng thái ẩn video.';
    if (errMsg.includes('Mã truy cập') || errMsg.includes('truy cập')) {
      clearStoredAccessKey();
      throw new AccessKeyRequiredError(INVALID_KEY_ERROR_MESSAGE);
    }
    throw new Error(errMsg);
  }
}
