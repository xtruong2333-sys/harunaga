// Supabase Edge Function: collect-youtube-data
// Bộ thu thập dữ liệu video đối thủ, lưu mốc lịch sử lượt xem và tính toán VPH đo được
// Hỗ trợ triggerSource: 'manual' | 'schedule'. Chống chạy chồng & phục hồi phiên treo (stale run).

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

interface CollectRequest {
  accessKey: string;
  triggerSource?: 'manual' | 'schedule';
  action?: 'collect' | 'test_discord' | 'sync_published' | 'weekly_digest';
  videoId?: string;
  itemId?: string;
  force?: boolean;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/**
 * Tính toán Measured VPH thuần túy
 */
function calculateVph(
  currentViews: number,
  currentCheckedAt: Date,
  previousViews: number | null,
  previousCheckedAt: Date | null
): { viewDelta: number | null; elapsedSeconds: number | null; measuredVph: number | null } {
  if (previousViews === null || !previousCheckedAt) {
    return { viewDelta: null, elapsedSeconds: null, measuredVph: null };
  }

  const elapsedMs = currentCheckedAt.getTime() - previousCheckedAt.getTime();
  const elapsedSeconds = Math.round(elapsedMs / 1000);

  if (elapsedSeconds <= 0) {
    return { viewDelta: Math.max(0, currentViews - previousViews), elapsedSeconds: 0, measuredVph: null };
  }

  if (currentViews < previousViews) {
    return { viewDelta: 0, elapsedSeconds, measuredVph: 0 };
  }

  const delta = currentViews - previousViews;
  const elapsedHours = elapsedSeconds / 3600;
  const measuredVph = Math.round((delta / elapsedHours) * 100) / 100;

  return { viewDelta: delta, elapsedSeconds, measuredVph };
}

/**
 * Định dạng số nguyên sang chuẩn Việt Nam (ngăn cách hàng nghìn bằng dấu chấm)
 */
function formatViNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || isNaN(num)) return "0";
  return Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Định dạng số giây sang phút/giờ dễ đọc
 */
function formatDurationVi(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return "0 giây";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} phút`;
  const hours = (minutes / 60).toFixed(1);
  return `${hours} giờ (${minutes} phút)`;
}

/**
 * Định dạng ngày giờ xuất bản sang Tiếng Việt
 */
function formatDateTimeVi(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

function formatRelativeAgeVi(dateStr: string, nowMs = Date.now()): string {
  const pubMs = new Date(dateStr).getTime();
  if (isNaN(pubMs)) return "Mới đăng";
  const diffMs = Math.max(0, nowMs - pubMs);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `Đăng ${Math.max(1, mins)} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Đăng ${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `Đăng ${days} ngày trước`;
}

/**
 * Tạo Discord Rich Embed Object chuẩn (Không @everyone, không @here)
 */
function buildDiscordEmbed(input: {
  videoId?: string;
  youtubeVideoId?: string | null;
  channelName: string;
  channelAvatarUrl?: string | null;
  videoTitle: string;
  videoUrl: string;
  thumbnailUrl?: string | null;
  publishedAt: string;
  measuredVph: number;
  currentViews: number;
  viewDelta?: number | null;
  elapsedSeconds?: number | null;
  thresholdVph: number;
  aiReady?: boolean;
}) {
  const nowMs = Date.now();
  const pubMs = new Date(input.publishedAt).getTime();
  const isYoungVideo = !isNaN(pubMs) && nowMs - pubMs <= 14 * 24 * 3600 * 1000;
  const percent = input.thresholdVph > 0
    ? Math.round((input.measuredVph / input.thresholdVph) * 100)
    : 0;

  let color = 0x10B981;
  let signalBadge = "📈 VƯỢT NGƯỠNG KÊNH";
  if (isYoungVideo) {
    color = 0xF43F5E;
    signalBadge = "🔥 KÈO TRẺ BÙNG NỔ";
  } else if (percent >= 200) {
    color = 0xF59E0B;
    signalBadge = "⚡ TĂNG TỐC MẠNH";
  }

  const relativeAge = formatRelativeAgeVi(input.publishedAt, nowMs);
  const baseAppUrl = "https://batbaidoithu.click/san-video";
  const aiDeepLink = input.videoId ? `${baseAppUrl}?video=${input.videoId}&ai=1` : baseAppUrl;
  const chartDeepLink = input.videoId ? `${baseAppUrl}?video=${input.videoId}` : baseAppUrl;
  const aiLabel = input.aiReady ? "Xem Phân Tích AI (Đã Sẵn Sàng)" : "Phân Tích AI & Lấy Prompt";

  const description = `🤖 **[${aiLabel}](${aiDeepLink})**  •  📊 **[Biểu Đồ VPH](${chartDeepLink})**  •  ▶️ **[Mở YouTube](${input.videoUrl})**`;

  const resolvedThumb =
    input.thumbnailUrl ||
    (input.youtubeVideoId ? `https://i.ytimg.com/vi/${input.youtubeVideoId}/hqdefault.jpg` : null);

  const author: Record<string, string> = {
    name: `${signalBadge}  •  ${input.channelName} • ${relativeAge}`,
  };
  if (input.channelAvatarUrl && input.channelAvatarUrl.startsWith("http")) {
    author.icon_url = input.channelAvatarUrl;
  }

  const embed: Record<string, unknown> = {
    author,
    title: input.videoTitle.slice(0, 250),
    url: input.videoUrl,
    description,
    color,
    fields: [
      { name: "🚀 Tốc độ (VPH)", value: `**${formatViNumber(input.measuredVph)}** / giờ`, inline: true },
      { name: "🎯 Vượt ngưỡng", value: `**+${formatViNumber(percent)}%** (Ngưỡng ${formatViNumber(input.thresholdVph)})`, inline: true },
      { name: "👁️ Lượt xem", value: `**${formatViNumber(input.currentViews)}**`, inline: true },
    ],
    footer: {
      text: "Bắt Bài Đối Thủ • Solo Radar",
    },
    timestamp: new Date(nowMs).toISOString(),
  };

  if (resolvedThumb) {
    embed.image = { url: resolvedThumb };
  }

  return {
    embeds: [embed],
  };
}

/**
 * Gửi payload Embed tới Discord Webhook và trả về messageId hoặc lỗi an toàn (đã che URL)
 */
async function postDiscordWebhook(
  discordWebhookUrl: string,
  embedPayload: Record<string, unknown>
): Promise<{ ok: true; messageId: string | null } | { ok: false; error: string }> {
  const normalizedWebhookUrl = discordWebhookUrl.replace("discordapp.com", "discord.com");
  const discordRes = await fetch(`${normalizedWebhookUrl}?wait=true`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "BatBaiDoiThu/1.0 (+https://batbaidoithu.click)",
    },
    body: JSON.stringify(embedPayload),
  });

  if (discordRes.ok) {
    const resBody = await discordRes.json().catch(() => ({}));
    const messageId = resBody?.id ? String(resBody.id) : null;
    return { ok: true, messageId };
  }

  const errText = await discordRes.text().catch(() => "");
  const safeError = `Discord HTTP ${discordRes.status}: ${errText.slice(0, 300)}`.replace(discordWebhookUrl, "REDACTED");
  return { ok: false, error: safeError };
}

/**
 * Đồng bộ chỉ số lượt xem, tiêu đề & VPH trung bình từ lúc xuất bản cho các video đã đăng trong production_items
 */
async function syncPublishedProductionMetrics(
  supabase: any,
  youtubeApiKey: string,
  targetItemId?: string
): Promise<{ syncedCount: number; items: any[] }> {
  let query = supabase
    .from("production_items")
    .select("id, published_youtube_id, published_at, created_at")
    .not("published_youtube_id", "is", null);

  if (targetItemId && targetItemId.trim()) {
    query = query.eq("id", targetItemId.trim());
  } else {
    query = query.neq("status", "archived");
  }

  const { data: rows, error: rowsErr } = await query;
  if (rowsErr || !rows || rows.length === 0) {
    return { syncedCount: 0, items: [] };
  }

  const uniqueYtIds = Array.from(
    new Set(
      rows
        .map((r: any) => (typeof r.published_youtube_id === "string" ? r.published_youtube_id.trim() : ""))
        .filter(Boolean)
    )
  );
  if (uniqueYtIds.length === 0) {
    return { syncedCount: 0, items: [] };
  }

  const ytMetaMap = new Map<string, { title: string | null; views: number; publishedAt: string | null }>();
  for (let i = 0; i < uniqueYtIds.length; i += 50) {
    const batch = uniqueYtIds.slice(i, i + 50);
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(batch.join(","))}&key=${youtubeApiKey}`
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(
        `YouTube API HTTP ${res.status}: ${(errJson.error?.message || res.statusText).replace(youtubeApiKey, "REDACTED")}`
      );
    }
    const data = await res.json();
    for (const item of data.items || []) {
      ytMetaMap.set(item.id, {
        title: item.snippet?.title || null,
        views: Number(item.statistics?.viewCount) || 0,
        publishedAt: item.snippet?.publishedAt || null,
      });
    }
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const updatedItems: any[] = [];

  for (const row of rows) {
    const ytId = typeof row.published_youtube_id === "string" ? row.published_youtube_id.trim() : "";
    const meta = ytMetaMap.get(ytId);
    if (!meta) continue;

    const anchorIso = meta.publishedAt || row.published_at || row.created_at || nowIso;
    const anchorMs = new Date(anchorIso).getTime();
    const elapsedHours = isNaN(anchorMs) ? 1 : Math.max(1 / 60, (nowMs - anchorMs) / 3600000);
    const avgVph = Math.round((meta.views / elapsedHours) * 100) / 100;

    const updatePayload: Record<string, unknown> = {
      published_title: meta.title,
      published_views: meta.views,
      published_vph: avgVph,
      published_synced_at: nowIso,
      updated_at: nowIso,
    };
    if (!row.published_at && meta.publishedAt) {
      updatePayload.published_at = meta.publishedAt;
    }

    const { data: updatedRow, error: updErr } = await supabase
      .from("production_items")
      .update(updatePayload)
      .eq("id", row.id)
      .select("*, videos(id, title, youtube_video_id, url, thumbnail_url, latest_view_count, latest_measured_vph, channels(name, handle, avatar_url))")
      .single();

    if (!updErr && updatedRow) {
      updatedItems.push(updatedRow);
    }
  }

  return { syncedCount: updatedItems.length, items: updatedItems };
}

function decodeBasicHtmlEntities(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

function getVietnamClockParts(now = new Date()): { dateStr: string; weekday: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }

  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    weekday: map.weekday || "",
    hour: Number(map.hour ?? -1),
  };
}

/**
 * Gửi Bản tin Tổng kết Tuần lên Discord vào 20:00 tối Chủ Nhật (giờ Việt Nam)
 * Kiểm tra bảng weekly_digest_logs theo digest_date (Asia/Ho_Chi_Minh) để tránh gửi trùng trong ngày.
 */
async function maybeSendWeeklyDiscordDigest(
  supabase: any,
  options: { force?: boolean } = {}
): Promise<{ sent: boolean; skippedReason?: string; digestDate: string; messageId?: string | null; error?: string }> {
  const { force = false } = options;
  const now = new Date();
  const vn = getVietnamClockParts(now);

  if (!force) {
    if (vn.weekday !== "Sun" || vn.hour < 20) {
      return {
        sent: false,
        skippedReason: `Chưa đến khung giờ gửi tổng kết tuần (${vn.weekday} ${vn.hour}h VN)`,
        digestDate: vn.dateStr,
      };
    }
  }

  const { data: existingLog } = await supabase
    .from("weekly_digest_logs")
    .select("digest_date, status, discord_message_id")
    .eq("digest_date", vn.dateStr)
    .maybeSingle();

  if (existingLog && !force) {
    return {
      sent: false,
      skippedReason: `Đã gửi bản tin tổng kết tuần cho ngày ${vn.dateStr}`,
      digestDate: vn.dateStr,
      messageId: existingLog.discord_message_id || null,
    };
  }

  const discordWebhookUrl = Deno.env.get("DISCORD_WEBHOOK_URL");
  if (!discordWebhookUrl || !discordWebhookUrl.trim()) {
    return {
      sent: false,
      skippedReason: "Chưa cấu hình DISCORD_WEBHOOK_URL",
      digestDate: vn.dateStr,
    };
  }

  const sevenDaysAgoIso = new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString();

  // 1. Lấy các video trong 7 ngày gần nhất hoặc được quét gần đây để xếp hạng Top 3 vượt ngưỡng
  const { data: recentVideos } = await supabase
    .from("videos")
    .select(`
      id,
      youtube_video_id,
      title,
      url,
      thumbnail_url,
      published_at,
      latest_view_count,
      latest_measured_vph,
      channels:channel_id (
        name,
        alert_vph_threshold
      )
    `)
    .gte("published_at", sevenDaysAgoIso)
    .not("latest_measured_vph", "is", null)
    .order("latest_measured_vph", { ascending: false })
    .limit(300);

  const rankedCompetitors = (recentVideos || [])
    .map((v: any) => {
      const ch = Array.isArray(v.channels) ? v.channels[0] : v.channels;
      const threshold = Number(ch?.alert_vph_threshold) || 0;
      const vph = Number(v.latest_measured_vph) || 0;
      const percent = threshold > 0 ? Math.round((vph / threshold) * 100) : 0;
      return {
        id: v.id,
        youtubeVideoId: v.youtube_video_id,
        title: decodeBasicHtmlEntities(v.title) || "Video đối thủ",
        channelName: decodeBasicHtmlEntities(ch?.name) || "Kênh đối thủ",
        url: v.url || (v.youtube_video_id ? `https://www.youtube.com/watch?v=${v.youtube_video_id}` : "https://batbaidoithu.click/san-video"),
        thumbnailUrl: v.thumbnail_url || null,
        views: Number(v.latest_view_count) || 0,
        vph,
        threshold,
        percent,
      };
    })
    .filter((v: any) => v.threshold > 0 && v.vph >= v.threshold)
    .sort((a: any, b: any) => (b.percent !== a.percent ? b.percent - a.percent : b.vph - a.vph))
    .slice(0, 3);

  // 2. Lấy tình hình sản xuất & video của bạn trong bảng production_items
  const { data: prodItems } = await supabase
    .from("production_items")
    .select(`
      id,
      status,
      working_title,
      published_url,
      published_youtube_id,
      published_title,
      published_views,
      published_vph,
      published_synced_at,
      updated_at,
      videos:source_video_id (
        latest_view_count,
        latest_measured_vph
      )
    `)
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(200);

  const activeProd = (prodItems || []).filter((i: any) => i.status !== "published");
  const publishedProd = (prodItems || [])
    .filter((i: any) => i.status === "published" || Boolean(i.published_youtube_id))
    .sort((a: any, b: any) => (Number(b.published_views) || 0) - (Number(a.published_views) || 0));

  const totalYourViews = publishedProd.reduce((sum: number, i: any) => sum + (Number(i.published_views) || 0), 0);

  const medals = ["🥇", "🥈", "🥉"];
  const topCompetitorText = rankedCompetitors.length > 0
    ? rankedCompetitors
        .map((v: any, idx: number) => {
          const shortTitle = v.title.length > 68 ? `${v.title.slice(0, 65)}...` : v.title;
          const aiLink = `https://batbaidoithu.click/san-video?video=${v.id}&ai=1`;
          return `${medals[idx]} **[${shortTitle}](${v.url})**\n` +
            `└ ${v.channelName} • **+${formatViNumber(v.percent)}%** (${formatViNumber(v.vph)} VPH) • ${formatViNumber(v.views)} views • [🤖 Xem AI](${aiLink})`;
        })
        .join("\n\n")
    : "Tuần này chưa có video đối thủ mới nào vượt ngưỡng kênh.";

  const trackedPublished = publishedProd.slice(0, 5);
  const yourVideosText = trackedPublished.length > 0
    ? trackedPublished
        .map((item: any) => {
          const rawName = decodeBasicHtmlEntities(item.published_title || item.working_title) || "Video của bạn";
          const shortName = rawName.length > 56 ? `${rawName.slice(0, 53)}...` : rawName;
          const link = item.published_url || (item.published_youtube_id ? `https://www.youtube.com/watch?v=${item.published_youtube_id}` : null);
          const titlePart = link ? `[${shortName}](${link})` : shortName;
          const viewsTxt = item.published_views !== null && item.published_views !== undefined ? `${formatViNumber(Number(item.published_views))} views` : "Chưa đồng bộ";
          const vphTxt = item.published_vph !== null && item.published_vph !== undefined ? `${formatViNumber(Number(item.published_vph))} VPH` : "—";
          return `• **${titlePart}** — **${viewsTxt}** • **${vphTxt}**`;
        })
        .join("\n")
    : "Chưa có video nào gắn link YouTube trong cột Đã xuất bản.";

  const summaryHeader =
    `📊 **Tổng quan tuần (${vn.dateStr})**\n` +
    `• Video đối thủ vượt ngưỡng tuần: **${formatViNumber(rankedCompetitors.length > 0 ? (recentVideos || []).filter((v: any) => { const ch = Array.isArray(v.channels) ? v.channels[0] : v.channels; const thr = Number(ch?.alert_vph_threshold) || 0; return thr > 0 && (Number(v.latest_measured_vph) || 0) >= thr; }).length : 0)}**\n` +
    `• Kèo đang sản xuất: **${formatViNumber(activeProd.length)}**  |  Đã xuất bản: **${formatViNumber(publishedProd.length)}**  |  Tổng view kênh bạn: **${formatViNumber(totalYourViews)}**`;

  const embedPayload: Record<string, unknown> = {
    embeds: [
      {
        author: {
          name: "📅 BẢN TIN TỔNG KẾT TUẦN • 20:00 CHỦ NHẬT",
        },
        title: "Radar Đối Thủ & Hiệu Quả Sản Xuất Tuần Qua",
        url: "https://batbaidoithu.click/san-video",
        description: `${summaryHeader}\n\n🔗 **[Mở Săn Video](https://batbaidoithu.click/san-video)**  •  📋 **[Bảng Sản Xuất](https://batbaidoithu.click/tien-do-san-xuat)**`,
        color: 0x8B5CF6,
        fields: [
          {
            name: "🏆 Top 3 Video Đối Thủ Vượt Ngưỡng Cao Nhất Tuần",
            value: topCompetitorText.slice(0, 1020),
            inline: false,
          },
          {
            name: "🎬 Tình Hình Video Của Bạn (Đã Xuất Bản)",
            value: yourVideosText.slice(0, 1020),
            inline: false,
          },
        ],
        footer: {
          text: `Bắt Bài Đối Thủ • Weekly Digest (${vn.dateStr})`,
        },
        timestamp: now.toISOString(),
      },
    ],
  };

  const sendRes = await postDiscordWebhook(discordWebhookUrl, embedPayload);
  if (!sendRes.ok) {
    return {
      sent: false,
      digestDate: vn.dateStr,
      error: sendRes.error,
    };
  }

  await supabase
    .from("weekly_digest_logs")
    .upsert(
      {
        digest_date: vn.dateStr,
        sent_at: now.toISOString(),
        discord_message_id: sendRes.messageId,
        status: "sent",
        summary: {
          top_competitors: rankedCompetitors.length,
          active_production: activeProd.length,
          published_count: publishedProd.length,
          total_your_views: totalYourViews,
        },
      },
      { onConflict: "digest_date" }
    );

  return {
    sent: true,
    digestDate: vn.dateStr,
    messageId: sendRes.messageId,
  };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as CollectRequest;
    const { accessKey } = body;
    const triggerSource: 'manual' | 'schedule' = body.triggerSource === 'schedule' ? 'schedule' : 'manual';

    // 1. Xác thực Mã Truy Cập Quản Trị (Áp dụng bắt buộc cho cả manual lẫn schedule)
    const configuredAccessKey = Deno.env.get("APP_WRITE_ACCESS_KEY");
    if (!configuredAccessKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Hệ thống máy chủ chưa cấu hình APP_WRITE_ACCESS_KEY.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!accessKey || accessKey.trim() !== configuredAccessKey.trim()) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Mã truy cập không chính xác. Thao tác bị từ chối.",
        }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Khởi tạo Supabase Server Client
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    let secretKey: string | null = null;
    try {
      const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
      secretKey = secretKeys["default"] || null;
    } catch {
      secretKey = null;
    }
    if (!secretKey) {
      secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || null;
    }

    if (!supabaseUrl || !secretKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Thiếu cấu hình SUPABASE_URL hoặc Secret Key trên máy chủ.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, secretKey);

    // Chế độ gửi tin nhắn mẫu kiểm tra Discord Rich Embed (không ghi scan_runs/video_alerts)
    if (body.action === "test_discord") {
      const discordWebhookUrl = Deno.env.get("DISCORD_WEBHOOK_URL");
      if (!discordWebhookUrl || !discordWebhookUrl.trim()) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Chưa cấu hình DISCORD_WEBHOOK_URL trên máy chủ.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let sampleQuery = supabase
        .from("videos")
        .select(`
          id,
          youtube_video_id,
          title,
          url,
          thumbnail_url,
          published_at,
          latest_measured_vph,
          latest_view_count,
          latest_view_delta,
          channels:channel_id (
            name,
            avatar_url,
            alert_vph_threshold
          )
        `);

      if (body.videoId && body.videoId.trim()) {
        sampleQuery = sampleQuery.eq("id", body.videoId.trim());
      } else {
        sampleQuery = sampleQuery
          .not("latest_measured_vph", "is", null)
          .order("published_at", { ascending: false })
          .limit(1);
      }

      const { data: sampleRow, error: sampleErr } = await sampleQuery.maybeSingle();
      if (sampleErr || !sampleRow) {
        return new Response(
          JSON.stringify({
            success: false,
            error: sampleErr?.message || "Không tìm thấy video mẫu để gửi thử Discord Embed.",
          }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const chData: any = Array.isArray(sampleRow.channels) ? sampleRow.channels[0] : sampleRow.channels;
      const thresholdVph = Number(chData?.alert_vph_threshold) || 5000;
      const measuredVph = Math.max(Number(sampleRow.latest_measured_vph) || 0, thresholdVph);
      const embedPayload = buildDiscordEmbed({
        videoId: sampleRow.id,
        youtubeVideoId: sampleRow.youtube_video_id,
        channelName: chData?.name || "Kênh đối thủ",
        channelAvatarUrl: chData?.avatar_url || null,
        videoTitle: `[TEST MẪU] ${sampleRow.title || "Video mẫu"}`,
        videoUrl: sampleRow.url || `https://www.youtube.com/watch?v=${sampleRow.youtube_video_id}`,
        thumbnailUrl: sampleRow.thumbnail_url || null,
        publishedAt: sampleRow.published_at || new Date().toISOString(),
        measuredVph,
        currentViews: Number(sampleRow.latest_view_count) || 0,
        viewDelta: sampleRow.latest_view_delta !== null ? Number(sampleRow.latest_view_delta) : null,
        thresholdVph,
      });

      const sendResult = await postDiscordWebhook(discordWebhookUrl, embedPayload);
      if (!sendResult.ok) {
        return new Response(
          JSON.stringify({ success: false, error: sendResult.error }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          testSent: true,
          videoId: sampleRow.id,
          videoTitle: sampleRow.title,
          discordMessageId: sendResult.messageId,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Kiểm tra YouTube API Key (Server-side secret)
    const youtubeApiKey = Deno.env.get("YOUTUBE_API_KEY");
    if (!youtubeApiKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Hệ thống máy chủ chưa cấu hình YOUTUBE_API_KEY. Vui lòng cài đặt secret trên Supabase.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Chế độ đồng bộ thủ công chỉ số video đã đăng trong Tiến Độ Sản Xuất
    if (body.action === "sync_published") {
      const syncResult = await syncPublishedProductionMetrics(supabase, youtubeApiKey, body.itemId);
      return new Response(
        JSON.stringify({
          success: true,
          syncedCount: syncResult.syncedCount,
          items: syncResult.items,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Chế độ gửi hoặc kiểm tra Bản tin tổng kết tuần Discord (Chủ Nhật 20:00 VN)
    if (body.action === "weekly_digest") {
      const digestRes = await maybeSendWeeklyDiscordDigest(supabase, { force: Boolean(body.force) });
      return new Response(
        JSON.stringify({
          success: digestRes.error ? false : true,
          ...digestRes,
        }),
        {
          status: digestRes.error ? 502 : 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 4. Kiểm tra chống chạy chồng (Concurrency & Stale Run Protection)
    const nowUtc = new Date();
    const staleThresholdMs = 30 * 60 * 1000; // 30 phút

    const { data: runningRuns } = await supabase
      .from("scan_runs")
      .select("id, started_at")
      .eq("status", "running")
      .order("started_at", { ascending: false });

    if (runningRuns && runningRuns.length > 0) {
      let hasActiveRunning = false;

      for (const r of runningRuns) {
        const started = new Date(r.started_at);
        const elapsed = nowUtc.getTime() - started.getTime();

        if (elapsed > staleThresholdMs) {
          // Stale run: Treo quá 30 phút -> Đánh dấu failed để phục hồi
          await supabase
            .from("scan_runs")
            .update({
              status: "failed",
              finished_at: nowUtc.toISOString(),
              error_summary: "Phiên kiểm tra trước bị treo quá thời gian cho phép.",
            })
            .eq("id", r.id);
        } else {
          hasActiveRunning = true;
        }
      }

      // Nếu vẫn còn run đang chạy chưa quá 30 phút -> Bỏ qua (Skipped)
      if (hasActiveRunning) {
        return new Response(
          JSON.stringify({
            success: true,
            skipped: true,
            reason: "Đang có phiên kiểm tra khác hoạt động.",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 5. Tạo bản ghi scan_runs (trạng thái ban đầu: running)
    const runStartTime = new Date();
    const { data: runRecord, error: runErr } = await supabase
      .from("scan_runs")
      .insert({
        status: "running",
        started_at: runStartTime.toISOString(),
        trigger_source: triggerSource,
      })
      .select()
      .single();

    if (runErr || !runRecord) {
      // Chặn chạy chồng nếu vi phạm unique constraint
      if (runErr?.message?.includes("running") || runErr?.code === "23505") {
        return new Response(
          JSON.stringify({
            success: true,
            skipped: true,
            reason: "Đang có phiên kiểm tra khác hoạt động.",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ success: false, error: `Không thể khởi tạo phiên kiểm tra: ${runErr?.message}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const runId = runRecord.id;

    // Khởi tạo các biến theo dõi kết quả
    let channelsTotal = 0;
    let channelsSuccess = 0;
    let channelsFailed = 0;
    let videosFound = 0;
    let snapshotsCreated = 0;
    let alertCandidates = 0;
    let alertsSent = 0;
    let alertsFailed = 0;
    let finalStatus: 'success' | 'partial' | 'failed' = 'failed';
    let finalErrorSummary: string | null = null;
    const errors: string[] = [];

    try {
      // 6. Đọc danh sách kênh đang theo dõi (CHỈ KÊNH ACTIVE)
      const { data: channels, error: chanErr } = await supabase
        .from("channels")
        .select("*")
        .eq("status", "active");

      if (chanErr) {
        throw new Error(`Lỗi đọc danh sách kênh: ${chanErr.message}`);
      }

      channelsTotal = channels ? channels.length : 0;
      const channelThresholdMap = new Map<string, number>();
      if (channels) {
        for (const ch of channels) {
          const thresh = Number(ch.alert_vph_threshold);
          channelThresholdMap.set(ch.id, isNaN(thresh) || thresh <= 0 ? 5000 : thresh);
        }
      }

      if (!channels || channels.length === 0) {
        finalStatus = "success";
        return new Response(
          JSON.stringify({
            success: true,
            run: {
              id: runId,
              channelsTotal: 0,
              channelsSuccess: 0,
              channelsFailed: 0,
              videosFound: 0,
              snapshotsCreated: 0,
              alertCandidates: 0,
              alertsSent: 0,
              alertsFailed: 0,
              status: "success",
              triggerSource,
            },
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      interface VideoItemToFetch {
        channelDbId: string;
        youtubeVideoId: string;
        title: string;
        publishedAt: string;
        thumbnailUrl: string | null;
      }

      const allVideoItems: VideoItemToFetch[] = [];

      // 7. Xử lý từng kênh active để lấy playlist uploads và danh sách video mới nhất
      for (const ch of channels) {
        try {
          let uploadsPlaylistId = ch.uploads_playlist_id;

          if (!uploadsPlaylistId) {
            const chRes = await fetch(
              `https://www.googleapis.com/youtube/v3/channels?part=contentDetails&id=${encodeURIComponent(ch.youtube_channel_id)}&key=${youtubeApiKey}`
            );

            if (!chRes.ok) {
              const errJson = await chRes.json().catch(() => ({}));
              throw new Error(`channels.list HTTP ${chRes.status}: ${errJson.error?.message || chRes.statusText}`);
            }

            const chData = await chRes.json();
            if (!chData.items || chData.items.length === 0) {
              throw new Error(`Không tìm thấy kênh ${ch.youtube_channel_id} trên YouTube.`);
            }

            uploadsPlaylistId = chData.items[0]?.contentDetails?.relatedPlaylists?.uploads;
            if (!uploadsPlaylistId) {
              throw new Error(`Kênh ${ch.youtube_channel_id} không có playlist tải lên.`);
            }

            await supabase
              .from("channels")
              .update({ uploads_playlist_id: uploadsPlaylistId, youtube_checked_at: new Date().toISOString() })
              .eq("id", ch.id);
          }

          const scanLimit = Math.max(1, Math.min(50, Number(ch.scan_limit) || 15));
          const plRes = await fetch(
            `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails,snippet&playlistId=${encodeURIComponent(uploadsPlaylistId)}&maxResults=${scanLimit}&key=${youtubeApiKey}`
          );

          if (!plRes.ok) {
            const errJson = await plRes.json().catch(() => ({}));
            throw new Error(`playlistItems.list HTTP ${plRes.status}: ${errJson.error?.message || plRes.statusText}`);
          }

          const plData = await plRes.json();
          const items = plData.items || [];

          for (const item of items) {
            const vId = item.contentDetails?.videoId;
            if (vId) {
              const snippet = item.snippet || {};
              const thumbs = snippet.thumbnails || {};
              const thumbUrl = thumbs.maxres?.url || thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || null;

              allVideoItems.push({
                channelDbId: ch.id,
                youtubeVideoId: vId,
                title: snippet.title || "Không có tiêu đề",
                publishedAt: snippet.publishedAt || item.contentDetails?.videoPublishedAt || new Date().toISOString(),
                thumbnailUrl: thumbUrl,
              });
            }
          }

          channelsSuccess++;
          await supabase
            .from("channels")
            .update({ last_scan_at: new Date().toISOString() })
            .eq("id", ch.id);

        } catch (err: any) {
          channelsFailed++;
          const safeErrMsg = (err.message || String(err)).replace(youtubeApiKey, "REDACTED");
          errors.push(`Kênh ${ch.name || ch.youtube_channel_id}: ${safeErrMsg}`);
        }
      }

      videosFound = allVideoItems.length;

      // 8. Tối ưu Quota: Gom nhóm (batch) tối đa 50 video IDs mỗi request videos.list
      const videoStatsMap = new Map<string, { viewCount: number; duration: string | null }>();
      const chunkSize = 50;

      for (let i = 0; i < allVideoItems.length; i += chunkSize) {
        const chunk = allVideoItems.slice(i, i + chunkSize);
        const ids = chunk.map((v) => v.youtubeVideoId).join(",");

        try {
          const vRes = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails&id=${encodeURIComponent(ids)}&key=${youtubeApiKey}`
          );

          if (vRes.ok) {
            const vData = await vRes.json();
            for (const item of vData.items || []) {
              const views = Number(item.statistics?.viewCount) || 0;
              const duration = item.contentDetails?.duration || null;
              videoStatsMap.set(item.id, { viewCount: views, duration });
            }
          } else {
            const errJson = await vRes.json().catch(() => ({}));
            const safeMsg = (errJson.error?.message || vRes.statusText).replace(youtubeApiKey, "REDACTED");
            errors.push(`videos.list batch HTTP ${vRes.status}: ${safeMsg}`);
          }
        } catch (err: any) {
          const safeMsg = (err.message || String(err)).replace(youtubeApiKey, "REDACTED");
          errors.push(`videos.list error: ${safeMsg}`);
        }
      }

      // 9. Upsert Videos & Tạo Snapshots & Tính Measured VPH
      const checkTime = new Date();

      // Batch existing videos lookup (Chunk <= 200 để tránh URL quá dài)
      const uniqueYtIds = Array.from(new Set(allVideoItems.map((v) => v.youtubeVideoId)));
      const existingVideosMap = new Map<
        string,
        {
          id: string;
          youtube_video_id: string;
          channel_id: string;
          latest_view_count: number | null;
          latest_measured_vph: number | null;
          latest_view_delta: number | null;
          latest_snapshot_checked_at: string | null;
          first_snapshot_checked_at: string | null;
          first_seen_at: string;
        }
      >();

      const lookupChunkSize = 200;
      for (let i = 0; i < uniqueYtIds.length; i += lookupChunkSize) {
        const chunk = uniqueYtIds.slice(i, i + lookupChunkSize);
        const { data: batchVideos, error: batchErr } = await supabase
          .from("videos")
          .select(
            "id, youtube_video_id, channel_id, latest_view_count, latest_measured_vph, latest_view_delta, latest_snapshot_checked_at, first_snapshot_checked_at, first_seen_at"
          )
          .in("youtube_video_id", chunk);

        if (!batchErr && batchVideos) {
          for (const bv of batchVideos) {
            existingVideosMap.set(bv.youtube_video_id, bv);
          }
        }
      }

      for (const vItem of allVideoItems) {
        const stats = videoStatsMap.get(vItem.youtubeVideoId);
        if (!stats) continue;

        const currentViews = stats.viewCount;
        const existingVideo = existingVideosMap.get(vItem.youtubeVideoId);

        let videoDbId: string;
        let previousViews: number | null = null;
        let previousCheckedAt: Date | null = null;

        if (existingVideo) {
          videoDbId = existingVideo.id;
          // QUAN TRỌNG: Chỉ coi là quan sát tiếp theo khi có latest_snapshot_checked_at.
          // Nếu latest_snapshot_checked_at là null -> coi là First Observation (VPH = null).
          if (existingVideo.latest_snapshot_checked_at) {
            previousCheckedAt = new Date(existingVideo.latest_snapshot_checked_at);
            previousViews =
              existingVideo.latest_view_count !== null && existingVideo.latest_view_count !== undefined
                ? Number(existingVideo.latest_view_count)
                : null;
          }
        } else {
          // Thêm video mới vào cơ sở dữ liệu
          const { data: insertedVideo, error: insErr } = await supabase
            .from("videos")
            .insert({
              youtube_video_id: vItem.youtubeVideoId,
              channel_id: vItem.channelDbId,
              title: vItem.title,
              url: `https://www.youtube.com/watch?v=${vItem.youtubeVideoId}`,
              thumbnail_url: vItem.thumbnailUrl,
              published_at: vItem.publishedAt,
              duration: stats.duration,
              first_seen_at: checkTime.toISOString(),
              last_seen_at: checkTime.toISOString(),
              latest_view_count: currentViews,
              latest_measured_vph: null,
              latest_view_delta: null,
              latest_snapshot_checked_at: null,
              first_snapshot_checked_at: null,
            })
            .select(
              "id, youtube_video_id, channel_id, latest_view_count, latest_measured_vph, latest_view_delta, latest_snapshot_checked_at, first_snapshot_checked_at, first_seen_at"
            )
            .single();

          if (insErr || !insertedVideo) continue;
          videoDbId = insertedVideo.id;
          existingVideosMap.set(vItem.youtubeVideoId, insertedVideo);
        }

        // Tính toán VPH đo được (First observation -> measuredVph = null)
        const vphResult = calculateVph(currentViews, checkTime, previousViews, previousCheckedAt);

        // 1. Thao tác INSERT snapshot trước
        const { data: insertedSnap, error: snapErr } = await supabase
          .from("video_snapshots")
          .insert({
            video_id: videoDbId,
            view_count: currentViews,
            checked_at: checkTime.toISOString(),
            measured_vph: vphResult.measuredVph,
            view_delta: vphResult.viewDelta,
            elapsed_seconds: vphResult.elapsedSeconds,
          })
          .select("id")
          .maybeSingle();

        // 2. CHỈ KHI snapshot insert THÀNH CÔNG mới cập nhật cache measurement trên videos
        if (!snapErr) {
          snapshotsCreated++;

          const videoUpdatePayload: Record<string, any> = {
            title: vItem.title,
            thumbnail_url: vItem.thumbnailUrl,
            duration: stats.duration,
            last_seen_at: checkTime.toISOString(),
            latest_view_count: currentViews,
            latest_measured_vph: vphResult.measuredVph,
            latest_view_delta: vphResult.viewDelta,
            latest_snapshot_checked_at: checkTime.toISOString(),
          };

          if (!existingVideo?.first_snapshot_checked_at) {
            videoUpdatePayload.first_snapshot_checked_at = checkTime.toISOString();
          }

          await supabase
            .from("videos")
            .update(videoUpdatePayload)
            .eq("id", videoDbId);

          // Cập nhật map để giữ state nhất quán
          const cur = existingVideosMap.get(vItem.youtubeVideoId);
          if (cur) {
            cur.latest_view_count = currentViews;
            cur.latest_measured_vph = vphResult.measuredVph;
            cur.latest_view_delta = vphResult.viewDelta;
            cur.latest_snapshot_checked_at = checkTime.toISOString();
            if (!cur.first_snapshot_checked_at) {
              cur.first_snapshot_checked_at = checkTime.toISOString();
            }
          }

          if (vphResult.measuredVph !== null) {
            const channelThreshold = channelThresholdMap.get(vItem.channelDbId) ?? 5000;
            if (vphResult.measuredVph >= channelThreshold) {
              alertCandidates++;

              // Đăng ký ứng viên cảnh báo vào hàng đợi.
              // UNIQUE(video_id) bảo đảm mỗi video chỉ được cảnh báo một lần duy nhất trong toàn bộ vòng đời.
              await supabase
                .from("video_alerts")
                .upsert(
                  {
                    video_id: videoDbId,
                    snapshot_id: insertedSnap?.id || null,
                    threshold_vph: channelThreshold,
                    measured_vph: vphResult.measuredVph,
                    view_count: currentViews,
                    view_delta: vphResult.viewDelta,
                    elapsed_seconds: vphResult.elapsedSeconds,
                    status: "pending",
                  },
                  { onConflict: "video_id", ignoreDuplicates: true }
                );
            }
          }
        }
      }

      // 10. Phục hồi các cảnh báo bị kẹt ở trạng thái 'sending' quá 15 phút (chuyển thành failed để retry)
      try {
        const staleAlertThreshold = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        await supabase
          .from("video_alerts")
          .update({
            status: "failed",
            last_error: "Quá trình gửi trước đó bị treo quá 15 phút.",
            updated_at: new Date().toISOString(),
          })
          .eq("status", "sending")
          .lt("updated_at", staleAlertThreshold);
      } catch (recoverErr: any) {
        console.error("Lỗi phục hồi alert treo:", recoverErr);
      }

      // 11. Xử lý gửi cảnh báo Discord (Nếu có webhook)
      const discordWebhookUrl = Deno.env.get("DISCORD_WEBHOOK_URL");

      try {
        const { data: alertsToProcess, error: alertsQueryErr } = await supabase
          .from("video_alerts")
          .select(`
            id,
            video_id,
            snapshot_id,
            threshold_vph,
            measured_vph,
            view_count,
            view_delta,
            elapsed_seconds,
            attempts,
            status,
            videos:video_id (
              id,
              youtube_video_id,
              title,
              url,
              thumbnail_url,
              published_at,
              channels:channel_id (
                name,
                avatar_url
              )
            )
          `)
          .in("status", ["pending", "failed"])
          .lt("attempts", 5)
          .order("created_at", { ascending: true });

        if (!alertsQueryErr && alertsToProcess && alertsToProcess.length > 0) {
          // 11a. Tự động chạy ngầm Trợ Lý AI cho tối đa 3 "Siêu kèo trẻ" (<= 14 ngày & >= 200% ngưỡng kênh) chưa có trong video_ai_analyses
          const aiReadyVideoIds = new Set<string>();
          try {
            const alertVideoIds = Array.from(new Set(alertsToProcess.map((a: any) => a.video_id).filter(Boolean)));
            if (alertVideoIds.length > 0) {
              const { data: existingAiRows } = await supabase
                .from("video_ai_analyses")
                .select("video_id")
                .in("video_id", alertVideoIds);

              for (const r of existingAiRows || []) {
                if (r.video_id) aiReadyVideoIds.add(r.video_id);
              }
            }

            const nowMs = Date.now();
            const fourteenDaysMs = 14 * 24 * 3600 * 1000;
            const superYoungCandidates = alertsToProcess
              .filter((alert: any) => {
                if (!alert.video_id || aiReadyVideoIds.has(alert.video_id)) return false;
                const pubIso = alert.videos?.published_at;
                const pubMs = pubIso ? new Date(pubIso).getTime() : NaN;
                const isYoung = !isNaN(pubMs) && nowMs - pubMs <= fourteenDaysMs;
                const thr = Number(alert.threshold_vph) || 0;
                const vph = Number(alert.measured_vph) || 0;
                const isSuperVelocity = thr > 0 && vph >= thr * 2;
                return isYoung && isSuperVelocity;
              })
              .slice(0, 3);

            for (const candidate of superYoungCandidates) {
              try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 25000);
                try {
                  const aiRes = await fetch(`${supabaseUrl}/functions/v1/analyze-video-content`, {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      "apikey": secretKey,
                      "Authorization": `Bearer ${secretKey}`,
                      "x-app-access-key": configuredAccessKey,
                    },
                    body: JSON.stringify({
                      accessKey: configuredAccessKey,
                      videoId: candidate.video_id,
                    }),
                    signal: controller.signal,
                  });
                  if (aiRes.ok) {
                    const aiJson = await aiRes.json().catch(() => ({}));
                    if (aiJson?.success) {
                      aiReadyVideoIds.add(candidate.video_id);
                    }
                  }
                } finally {
                  clearTimeout(timeoutId);
                }
              } catch (aiItemErr: any) {
                console.error(`Lỗi auto AI cho video ${candidate.video_id}:`, aiItemErr?.message || aiItemErr);
              }
            }
          } catch (preAiErr: any) {
            console.error("Lỗi trong bước tự động phân tích AI Siêu kèo trẻ:", preAiErr);
          }

          // 11b. Gửi từng thẻ Discord Rich Embed
          for (const alert of alertsToProcess) {
            const currentAttempts = (Number(alert.attempts) || 0) + 1;

            // Chuyển trạng thái sang sending
            await supabase
              .from("video_alerts")
              .update({
                status: "sending",
                attempts: currentAttempts,
                updated_at: new Date().toISOString(),
              })
              .eq("id", alert.id);

            if (!discordWebhookUrl || !discordWebhookUrl.trim()) {
              alertsFailed++;
              await supabase
                .from("video_alerts")
                .update({
                  status: "failed",
                  last_error: "Chưa cấu hình DISCORD_WEBHOOK_URL trên máy chủ.",
                  updated_at: new Date().toISOString(),
                })
                .eq("id", alert.id);
              continue;
            }

            try {
              const videoData: any = alert.videos;
              const channelName = videoData?.channels?.name || "Kênh đối thủ";
              const channelAvatarUrl = videoData?.channels?.avatar_url || null;
              const youtubeVideoId = videoData?.youtube_video_id || null;
              const videoTitle = videoData?.title || "Video không rõ tiêu đề";
              const videoUrl = videoData?.url || (youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : "https://batbaidoithu.click/san-video");
              const thumbnailUrl = videoData?.thumbnail_url || null;
              const publishedAt = videoData?.published_at || new Date().toISOString();

              const embedPayload = buildDiscordEmbed({
                videoId: alert.video_id,
                youtubeVideoId,
                channelName,
                channelAvatarUrl,
                videoTitle,
                videoUrl,
                thumbnailUrl,
                publishedAt,
                measuredVph: Number(alert.measured_vph),
                currentViews: Number(alert.view_count),
                viewDelta: alert.view_delta !== null ? Number(alert.view_delta) : null,
                elapsedSeconds: alert.elapsed_seconds !== null ? Number(alert.elapsed_seconds) : null,
                thresholdVph: Number(alert.threshold_vph),
                aiReady: aiReadyVideoIds.has(alert.video_id),
              });

              const sendResult = await postDiscordWebhook(discordWebhookUrl, embedPayload);

              if (sendResult.ok) {
                await supabase
                  .from("video_alerts")
                  .update({
                    status: "sent",
                    sent_at: new Date().toISOString(),
                    discord_message_id: sendResult.messageId,
                    last_error: null,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", alert.id);

                alertsSent++;
              } else {
                alertsFailed++;
                await supabase
                  .from("video_alerts")
                  .update({
                    status: "failed",
                    last_error: sendResult.error,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", alert.id);
              }
            } catch (sendErr: any) {
              alertsFailed++;
              const safeError = (sendErr.message || String(sendErr)).replace(discordWebhookUrl, "REDACTED");
              await supabase
                .from("video_alerts")
                .update({
                  status: "failed",
                  last_error: safeError,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", alert.id);
            }
          }
        }
      } catch (alertProcessErr: any) {
        console.error("Lỗi trong vòng lặp gửi cảnh báo Discord:", alertProcessErr);
      }

      // 12. Tự động đồng bộ lượt xem & VPH cho các video đã xuất bản trong bảng production_items (1 batch request)
      try {
        await syncPublishedProductionMetrics(supabase, youtubeApiKey);
      } catch (syncPubErr: any) {
        console.error("Lỗi đồng bộ chỉ số video đã xuất bản:", syncPubErr);
      }

      // 13. Bản tin tổng kết tuần Discord vào 20:00 tối Chủ Nhật giờ Việt Nam (tránh gửi trùng trong ngày)
      try {
        await maybeSendWeeklyDiscordDigest(supabase);
      } catch (weeklyErr: any) {
        console.error("Lỗi gửi bản tin tổng kết tuần Discord:", weeklyErr);
      }

      finalStatus = channelsFailed === 0 ? "success" : channelsSuccess > 0 ? "partial" : "failed";
      finalErrorSummary = errors.length > 0 ? errors.slice(0, 10).join("; ") : null;

      return new Response(
        JSON.stringify({
          success: true,
          run: {
            id: runId,
            channelsTotal,
            channelsSuccess,
            channelsFailed,
            videosFound,
            snapshotsCreated,
            alertCandidates,
            alertsSent,
            alertsFailed,
            status: finalStatus,
            triggerSource,
            errorSummary: finalErrorSummary,
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } catch (runException: any) {
      finalStatus = "failed";
      finalErrorSummary = (runException.message || String(runException)).replace(youtubeApiKey, "REDACTED");
      return new Response(
        JSON.stringify({ success: false, error: finalErrorSummary }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } finally {
      // LUÔN LUÔN CẬP NHẬT TRẠNG THÁI KẾT THÚC CHO SCAN_RUNS (Không bao giờ bỏ quên running)
      await supabase
        .from("scan_runs")
        .update({
          finished_at: new Date().toISOString(),
          status: finalStatus,
          channels_total: channelsTotal,
          channels_success: channelsSuccess,
          channels_failed: channelsFailed,
          videos_found: videosFound,
          snapshots_created: snapshotsCreated,
          alert_candidates: alertCandidates,
          alerts_sent: alertsSent,
          alerts_failed: alertsFailed,
          error_summary: finalErrorSummary,
        })
        .eq("id", runId);
    }

  } catch (err: any) {
    return new Response(
      JSON.stringify({
        success: false,
        error: err.message || "Lỗi máy chủ thu thập dữ liệu video.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
