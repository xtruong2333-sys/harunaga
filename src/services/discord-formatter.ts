// Discord Embed Formatter: Định dạng nội dung cảnh báo video tăng nhanh
// 100% Tiếng Việt, định dạng số hàng nghìn chuẩn Việt Nam (dấu chấm).

export interface DiscordAlertPayloadInput {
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
}

/**
 * Định dạng số nguyên sang chuẩn Việt Nam (ngăn cách hàng nghìn bằng dấu chấm)
 * Ví dụ: 5000 -> "5.000", 78400 -> "78.400"
 */
export function formatViNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || isNaN(num)) return '0';
  return Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Định dạng số giây sang phút/giờ dễ đọc
 */
export function formatDurationVi(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '0 giây';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} phút`;
  const hours = (minutes / 60).toFixed(1);
  return `${hours} giờ (${minutes} phút)`;
}

/**
 * Định dạng ngày giờ xuất bản sang Tiếng Việt
 */
export function formatDateTimeVi(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

export function formatRelativeAgeVi(dateStr: string, nowMs = Date.now()): string {
  const pubMs = new Date(dateStr).getTime();
  if (isNaN(pubMs)) return 'Mới đăng';
  const diffMs = Math.max(0, nowMs - pubMs);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `Đăng ${Math.max(1, mins)} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Đăng ${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `Đăng ${days} ngày trước`;
}

/**
 * Tạo Discord Rich Embed Object chuẩn
 */
export function buildDiscordEmbed(input: DiscordAlertPayloadInput) {
  const nowMs = Date.now();
  const pubMs = new Date(input.publishedAt).getTime();
  const isYoungVideo = !isNaN(pubMs) && nowMs - pubMs <= 14 * 24 * 3600 * 1000;
  const percent = input.thresholdVph > 0
    ? Math.round((input.measuredVph / input.thresholdVph) * 100)
    : 0;

  let color = 0x10B981;
  let signalBadge = '📈 VƯỢT NGƯỠNG KÊNH';
  if (isYoungVideo) {
    color = 0xF43F5E;
    signalBadge = '🔥 KÈO TRẺ BÙNG NỔ';
  } else if (percent >= 200) {
    color = 0xF59E0B;
    signalBadge = '⚡ TĂNG TỐC MẠNH';
  }

  const relativeAge = formatRelativeAgeVi(input.publishedAt, nowMs);
  const baseAppUrl = 'https://batbaidoithu.click/san-video';
  const aiDeepLink = input.videoId ? `${baseAppUrl}?video=${input.videoId}&ai=1` : baseAppUrl;
  const chartDeepLink = input.videoId ? `${baseAppUrl}?video=${input.videoId}` : baseAppUrl;
  const aiLabel = input.aiReady ? 'Xem Phân Tích AI (Đã Sẵn Sàng)' : 'Phân Tích AI & Lấy Prompt';
  const description = `🤖 **[${aiLabel}](${aiDeepLink})**  •  📊 **[Biểu Đồ VPH](${chartDeepLink})**  •  ▶️ **[Mở YouTube](${input.videoUrl})**`;

  const resolvedThumb =
    input.thumbnailUrl ||
    (input.youtubeVideoId ? `https://i.ytimg.com/vi/${input.youtubeVideoId}/hqdefault.jpg` : null);

  const author: { name: string; icon_url?: string } = {
    name: `${signalBadge}  •  ${input.channelName} • ${relativeAge}`,
  };
  if (input.channelAvatarUrl && input.channelAvatarUrl.startsWith('http')) {
    author.icon_url = input.channelAvatarUrl;
  }

  const embed: any = {
    author,
    title: input.videoTitle.slice(0, 250),
    url: input.videoUrl,
    description,
    color,
    fields: [
      { name: '🚀 Tốc độ (VPH)', value: `**${formatViNumber(input.measuredVph)}** / giờ`, inline: true },
      { name: '🎯 Vượt ngưỡng', value: `**+${formatViNumber(percent)}%** (Ngưỡng ${formatViNumber(input.thresholdVph)})`, inline: true },
      { name: '👁️ Lượt xem', value: `**${formatViNumber(input.currentViews)}**`, inline: true },
    ],
    footer: {
      text: 'Bắt Bài Đối Thủ • Solo Radar',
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
