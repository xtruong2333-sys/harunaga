-- BẮT BÀI ĐỐI THỦ — Đồng bộ Video đã ẩn & Nhật ký Bản tin Tổng kết Tuần Discord
-- RLS: Cho phép đọc công khai (anon, authenticated); mọi thao tác GHI đi qua Edge Function xác thực APP_WRITE_ACCESS_KEY (service_role).

-- 1. Bảng hidden_videos: Đồng bộ danh sách video đã ẩn / bỏ qua kèo giữa PC và điện thoại
CREATE TABLE IF NOT EXISTS public.hidden_videos (
  video_id UUID PRIMARY KEY REFERENCES public.videos(id) ON DELETE CASCADE,
  hidden_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hidden_videos_hidden_at
ON public.hidden_videos (hidden_at DESC);

ALTER TABLE public.hidden_videos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phép đọc hidden_videos công khai" ON public.hidden_videos;
CREATE POLICY "Cho phép đọc hidden_videos công khai"
ON public.hidden_videos FOR SELECT
TO anon, authenticated
USING (true);

GRANT SELECT ON TABLE public.hidden_videos TO anon, authenticated;

-- 2. Bảng weekly_digest_logs: Lưu nhật ký gửi Bản tin tổng kết tuần Discord (Chủ Nhật 20:00 VN) để chống gửi trùng trong ngày
CREATE TABLE IF NOT EXISTS public.weekly_digest_logs (
  digest_date DATE PRIMARY KEY,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  discord_message_id TEXT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  summary JSONB NULL
);

CREATE INDEX IF NOT EXISTS idx_weekly_digest_logs_sent_at
ON public.weekly_digest_logs (sent_at DESC);

ALTER TABLE public.weekly_digest_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phép đọc weekly_digest_logs công khai" ON public.weekly_digest_logs;
CREATE POLICY "Cho phép đọc weekly_digest_logs công khai"
ON public.weekly_digest_logs FOR SELECT
TO anon, authenticated
USING (true);

GRANT SELECT ON TABLE public.weekly_digest_logs TO anon, authenticated;
