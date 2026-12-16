// Utility: hidden-videos.ts
// Lưu trữ danh sách ID video người dùng đã bấm "Ẩn / Bỏ qua kèo" vào localStorage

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
