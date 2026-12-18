import type { ExtractedLink, ReplaceResult, ReplacementPair } from "@/types/link-tool";

/**
 * Matches http:// and https:// URLs including standard RFC 3986 ASCII characters
 * and Unicode letters (for browser-copied Vietnamese product slugs),
 * while naturally stopping at whitespace, emojis, quotes, and angle brackets.
 */
const URL_REGEX = /https?:\/\/(?:[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]|\p{L})+/giu;

const SIMPLE_TRAILING_PUNCTUATION = new Set([
  ".",
  ",",
  ";",
  ":",
  "!",
  "?",
  "'",
  '"',
  "”",
  "’",
  "»",
  "…",
  "•",
  "·",
  "—",
  "–",
]);

const PAIRED_CLOSING_DELIMITERS: Record<string, string> = {
  ")": "(",
  "]": "[",
  "}": "{",
};

function countChar(str: string, char: string): number {
  let count = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === char) count += 1;
  }
  return count;
}

/**
 * Strips trailing sentence punctuation and unmatched closing brackets
 * without breaking balanced brackets inside valid URLs.
 */
function trimTrailingPunctuation(rawUrl: string): string {
  let url = rawUrl;

  while (url.length > 0) {
    const lastChar = url[url.length - 1];

    if (SIMPLE_TRAILING_PUNCTUATION.has(lastChar)) {
      url = url.slice(0, -1);
      continue;
    }

    const openingChar = PAIRED_CLOSING_DELIMITERS[lastChar];
    if (openingChar) {
      const openCount = countChar(url, openingChar);
      const closeCount = countChar(url, lastChar);
      if (closeCount > openCount) {
        url = url.slice(0, -1);
        continue;
      }
    }

    break;
  }

  return url;
}

function hasValidHost(url: string): boolean {
  const withoutProtocol = url.replace(/^https?:\/\//i, "");
  if (!withoutProtocol) return false;
  const hostPart = withoutProtocol.split(/[/?#]/, 1)[0];
  if (!hostPart) return false;
  // Require at least one alphanumeric character in host (e.g., localhost, s.shopee.vn, 127.0.0.1)
  return /[A-Za-z0-9]/.test(hostPart);
}

/**
 * Extracts all HTTP/HTTPS URLs from text in exact order of appearance,
 * recording precise character offsets so replacement never touches surrounding content.
 */
export function extractUrlsWithSpans(text: string): ExtractedLink[] {
  if (!text) return [];

  const results: ExtractedLink[] = [];
  const regex = new RegExp(URL_REGEX.source, URL_REGEX.flags);
  let match: RegExpExecArray | null;
  let occurrence = 0;

  while ((match = regex.exec(text)) !== null) {
    const rawMatch = match[0];
    const start = match.index;
    const cleaned = trimTrailingPunctuation(rawMatch);

    if (!hasValidHost(cleaned)) {
      continue;
    }

    occurrence += 1;
    results.push({
      id: `link_${occurrence}_${start}`,
      url: cleaned,
      originalUrl: cleaned,
      start,
      end: start + cleaned.length,
    });
  }

  return results;
}

/**
 * Extracts plain URL strings in exact order of appearance.
 */
export function extractUrls(text: string): string[] {
  return extractUrlsWithSpans(text).map((item) => item.url);
}

/**
 * Parses new links from a multi-line textarea.
 * Preserves exact line order, trims leading/trailing whitespace on each line, and ignores blank lines.
 */
export function parseNewLinks(rawText: string): string[] {
  if (!rawText) return [];
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Checks whether a single line looks like an HTTP/HTTPS URL.
 */
export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return false;
  return hasValidHost(trimmed);
}

/**
 * Formats links for clipboard: joined by real newline (`\n`),
 * one URL per line, no numbering, no empty lines.
 */
export function formatLinksForClipboard(links: string[]): string {
  return links
    .map((link) => link.trim())
    .filter((link) => link.length > 0)
    .join("\n");
}

/**
 * Updates an individual extracted link in the old links list.
 * If the edited value is a substring of the original matched span, adjusts the exact span
 * so any trimmed characters remain intact in the original text during replacement.
 */
export function updateExtractedLink(
  originalContent: string,
  links: ExtractedLink[],
  id: string,
  nextUrl: string
): ExtractedLink[] {
  const trimmed = nextUrl.trim();

  return links.map((item) => {
    if (item.id !== id) return item;

    if (!trimmed) {
      return { ...item, url: "" };
    }

    const originalSlice = originalContent.slice(item.start, item.end);
    const subIndex = originalSlice.indexOf(trimmed);
    if (subIndex !== -1) {
      return {
        ...item,
        url: trimmed,
        start: item.start + subIndex,
        end: item.start + subIndex + trimmed.length,
      };
    }

    // Check if edited URL matches a slightly expanded slice starting at original start
    const candidateEnd = item.start + trimmed.length;
    if (
      candidateEnd <= originalContent.length &&
      originalContent.slice(item.start, candidateEnd) === trimmed
    ) {
      return {
        ...item,
        url: trimmed,
        end: candidateEnd,
      };
    }

    return {
      ...item,
      url: trimmed,
    };
  });
}

/**
 * Replaces extracted URLs sequentially 1-to-1 by order of appearance:
 * oldLinks[0] -> newLinks[0], oldLinks[1] -> newLinks[1], ...
 *
 * Uses recorded character spans so:
 * - No content outside the extracted URL spans is ever modified.
 * - Deleted links from oldLinks are strictly untouched in the output.
 * - Duplicate URLs are replaced independently in order of appearance.
 * - Replacement URLs containing `$&`, `$1`, or old URLs never cause double replacement.
 */
export function replaceLinksInOrder(
  originalContent: string,
  oldLinks: ExtractedLink[],
  newLinks: string[]
): ReplaceResult {
  if (oldLinks.length === 0) {
    throw new Error("Không tìm thấy link cũ nào để thay thế.");
  }

  if (oldLinks.length !== newLinks.length) {
    throw new Error(
      `Số lượng link không khớp: ${oldLinks.length} link cũ và ${newLinks.length} link mới.`
    );
  }

  const orderedLinks = [...oldLinks].sort((a, b) => a.start - b.start);

  let cursor = 0;
  let output = "";
  const replacements: ReplacementPair[] = [];

  for (let i = 0; i < orderedLinks.length; i += 1) {
    const oldItem = orderedLinks[i];
    const newUrl = newLinks[i];

    if (
      oldItem.start < cursor ||
      oldItem.end < oldItem.start ||
      oldItem.end > originalContent.length
    ) {
      throw new Error(
        "Nội dung gốc đã thay đổi so với danh sách link cũ. Vui lòng bấm Tách Link lại."
      );
    }

    output += originalContent.slice(cursor, oldItem.start);
    output += newUrl;
    cursor = oldItem.end;

    replacements.push({
      index: i,
      oldUrl: oldItem.url,
      newUrl,
    });
  }

  output += originalContent.slice(cursor);

  return {
    content: output,
    replacements,
  };
}
