-- BẮT BÀI ĐỐI THỦ — Lưu vĩnh viễn kết quả Trợ Lý AI theo video_id
-- Cho phép đọc công khai qua RLS SELECT; chỉ Edge Function 'analyze-video-content' (xác thực APP_WRITE_ACCESS_KEY) mới được ghi/upsert.

CREATE TABLE IF NOT EXISTS public.video_ai_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  analysis_data JSONB NOT NULL,
  model_name TEXT NOT NULL DEFAULT 'openai/gpt-oss-120b',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_video_ai_analyses_video_id UNIQUE (video_id)
);

CREATE INDEX IF NOT EXISTS idx_video_ai_analyses_updated_at
ON public.video_ai_analyses (updated_at DESC);

DROP TRIGGER IF EXISTS trigger_video_ai_analyses_set_updated_at ON public.video_ai_analyses;
CREATE TRIGGER trigger_video_ai_analyses_set_updated_at
BEFORE UPDATE ON public.video_ai_analyses
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

ALTER TABLE public.video_ai_analyses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phép đọc video_ai_analyses công khai" ON public.video_ai_analyses;
CREATE POLICY "Cho phép đọc video_ai_analyses công khai"
ON public.video_ai_analyses FOR SELECT
USING (true);

GRANT SELECT ON TABLE public.video_ai_analyses TO anon, authenticated;
