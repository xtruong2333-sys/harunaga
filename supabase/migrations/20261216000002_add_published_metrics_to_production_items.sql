-- BẮT BÀI ĐỐI THỦ — Bổ sung các cột lưu liên kết và chỉ số hiệu quả thực tế cho video đã xuất bản
ALTER TABLE public.production_items
  ADD COLUMN IF NOT EXISTS published_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS published_youtube_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS published_title TEXT NULL,
  ADD COLUMN IF NOT EXISTS published_views BIGINT NULL,
  ADD COLUMN IF NOT EXISTS published_vph NUMERIC NULL,
  ADD COLUMN IF NOT EXISTS published_synced_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_production_items_published_youtube_id
ON public.production_items (published_youtube_id)
WHERE published_youtube_id IS NOT NULL;
