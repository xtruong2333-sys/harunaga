// src/types/ai-content.ts
// Các kiểu dữ liệu dành cho tính năng Trợ Lý Nội Dung AI

export interface ThumbnailConcept {
  concept: string;
  visual_focus: string;
  text_overlay: string;
}

export interface EnglishThumbnailConcept {
  title_en: string;
  overlay_text_en: string;
  image_prompt_en: string;
}

export interface CommunityPollEn {
  question: string;
  options: string[];
}

export interface AiContentAnalysis {
  summary: string;
  content_angle: string;
  why_it_may_attract_attention: string[];
  title_ideas: string[];
  thumbnail_concepts: ThumbnailConcept[];
  english_titles?: string[];
  english_thumbnail_concepts?: EnglishThumbnailConcept[];
  seo_description_en?: string;
  seo_tags_en?: string;
  intro_script_en?: string;
  srt_template_en?: string;
  community_poll_en?: CommunityPollEn | null;
  hook_ideas: string[];
  originality_note: string;
}

export interface AiAnalysisRequest {
  accessKey: string;
  videoId: string;
}

export interface AiAnalysisResponse {
  success: boolean;
  data?: AiContentAnalysis;
  meta?: {
    video_id?: string;
    model_name?: string;
    updated_at?: string;
    persisted?: boolean;
  };
  error?: string;
}

export interface StoredAiAnalysisRecord {
  video_id: string;
  analysis_data: AiContentAnalysis;
  model_name: string;
  updated_at: string;
}

export interface AiVideoOption {
  id: string;
  youtube_video_id: string | null;
  title: string;
  channel_id: string;
  channel_name: string;
  published_at: string | null;
  latest_view_count: number | null;
  latest_measured_vph: number | null;
  alert_vph_threshold: number | null;
  thumbnail_url: string | null;
  view_delta?: number | null;
}

export type AiOutputMode = 'titles' | 'thumbnails' | 'hooks';

export const AI_OUTPUT_MODES: { id: AiOutputMode; label: string }[] = [
  { id: 'titles', label: 'Tiêu đề' },
  { id: 'thumbnails', label: 'Thumbnail' },
  { id: 'hooks', label: 'Hook mở đầu' },
];

export const AI_CONTENT_OUTPUT_MODE_STORAGE_KEY = 'bbdt_ai_content_output_mode';
