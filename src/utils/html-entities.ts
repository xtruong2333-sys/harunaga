// Utility: html-entities.ts
// Giải mã an toàn các HTML entities phổ biến trả về từ YouTube API (như &amp;, &#39;, &quot;, &#x27;)
// Thực hiện single-pass không dùng innerHTML để an toàn tuyệt đối (chống XSS & tương thích SSR/test).

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  bull: '•',
  middot: '·',
  times: '×',
  divide: '÷',
};

const HTML_ENTITY_REGEX = /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g;

export function decodeHtmlEntities(input: string | null | undefined): string {
  if (!input || typeof input !== 'string') return '';
  if (!input.includes('&')) return input;

  return input.replace(HTML_ENTITY_REGEX, (match, token: string) => {
    if (token.startsWith('#x') || token.startsWith('#X')) {
      const code = parseInt(token.slice(2), 16);
      if (!Number.isNaN(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }

    if (token.startsWith('#')) {
      const code = parseInt(token.slice(1), 10);
      if (!Number.isNaN(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      }
      return match;
    }

    const mapped = NAMED_HTML_ENTITIES[token.toLowerCase()];
    return mapped !== undefined ? mapped : match;
  });
}

export function decodeOptionalHtmlEntities(input: string | null | undefined): string | null {
  if (input === null || input === undefined) return null;
  return decodeHtmlEntities(input);
}
