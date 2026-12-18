import { describe, expect, it } from "vitest";
import {
  extractUrls,
  extractUrlsWithSpans,
  formatLinksForClipboard,
  isValidHttpUrl,
  parseNewLinks,
  replaceLinksInOrder,
  updateExtractedLink,
} from "@/lib/url-processor";

describe("url-processor", () => {
  it("handles 1 URL without modifying surrounding Vietnamese text, emoji, or punctuation", () => {
    const content = "🔥 Deal cực sốc hôm nay: (https://s.shopee.vn/abc123). Mua ngay kẻo hết!";
    const oldLinks = extractUrlsWithSpans(content);

    expect(oldLinks).toHaveLength(1);
    expect(oldLinks[0].url).toBe("https://s.shopee.vn/abc123");

    const result = replaceLinksInOrder(content, oldLinks, ["https://s.shopee.vn/new999"]);
    expect(result.content).toBe(
      "🔥 Deal cực sốc hôm nay: (https://s.shopee.vn/new999). Mua ngay kẻo hết!"
    );
  });

  it("handles 3 URLs strictly in order of appearance (exact prompt example)", () => {
    const content = [
      "Mã giảm giá A: https://old1.com",
      "Mã giảm giá B: https://old2.com",
      "Mã giảm giá C: https://old3.com",
    ].join("\n");

    const oldLinks = extractUrlsWithSpans(content);
    const newLinks = parseNewLinks("https://new1.com\nhttps://new2.com\nhttps://new3.com");

    expect(oldLinks.map((l) => l.url)).toEqual([
      "https://old1.com",
      "https://old2.com",
      "https://old3.com",
    ]);

    const result = replaceLinksInOrder(content, oldLinks, newLinks);
    expect(result.content).toBe(
      [
        "Mã giảm giá A: https://new1.com",
        "Mã giảm giá B: https://new2.com",
        "Mã giảm giá C: https://new3.com",
      ].join("\n")
    );
  });

  it("handles 10 URLs with mixed HTTP/HTTPS, query strings, emojis, and trailing punctuation", () => {
    const lines = Array.from({ length: 10 }, (_, idx) => {
      const i = idx + 1;
      const proto = i % 2 === 0 ? "http" : "https";
      return `✨ Deal #${i}: ${proto}://s.shopee.vn/item_${i}?utm_source=fb&idx=${i}!`;
    });
    const content = lines.join("\n\n");

    const oldLinks = extractUrlsWithSpans(content);
    expect(oldLinks).toHaveLength(10);
    expect(oldLinks[0].url).toBe("https://s.shopee.vn/item_1?utm_source=fb&idx=1");
    expect(oldLinks[1].url).toBe("http://s.shopee.vn/item_2?utm_source=fb&idx=2");

    const newLinks = Array.from({ length: 10 }, (_, idx) => `https://new.vn/r/${idx + 1}`);
    const result = replaceLinksInOrder(content, oldLinks, newLinks);

    const expected = Array.from(
      { length: 10 },
      (_, idx) => `✨ Deal #${idx + 1}: https://new.vn/r/${idx + 1}!`
    ).join("\n\n");

    expect(result.content).toBe(expected);
  });

  it("handles 50+ URLs accurately and preserves exact order", () => {
    const count = 60;
    const content = Array.from(
      { length: count },
      (_, i) => `Dòng ${i + 1} -> https://old.shopee.vn/p/${i + 1} (còn hàng)`
    ).join("\n");

    const oldLinks = extractUrlsWithSpans(content);
    expect(oldLinks).toHaveLength(count);

    const newLinks = Array.from({ length: count }, (_, i) => `https://aff.shopee.vn/n/${i + 1}`);
    const result = replaceLinksInOrder(content, oldLinks, newLinks);

    const expected = Array.from(
      { length: count },
      (_, i) => `Dòng ${i + 1} -> https://aff.shopee.vn/n/${i + 1} (còn hàng)`
    ).join("\n");

    expect(result.content).toBe(expected);
  });

  it("does NOT replace URLs removed from the extracted old links list, even if duplicated", () => {
    const content = [
      "Link 1: https://s.shopee.vn/same",
      "Link 2 (giữ nguyên): https://s.shopee.vn/same",
      "Link 3: https://s.shopee.vn/third",
    ].join("\n");

    const extracted = extractUrlsWithSpans(content);
    expect(extracted).toHaveLength(3);

    // User deletes the 2nd extracted link so it stays untouched
    const keptOldLinks = [extracted[0], extracted[2]];
    const result = replaceLinksInOrder(content, keptOldLinks, [
      "https://new.vn/first",
      "https://new.vn/third",
    ]);

    expect(result.content).toBe(
      [
        "Link 1: https://new.vn/first",
        "Link 2 (giữ nguyên): https://s.shopee.vn/same",
        "Link 3: https://new.vn/third",
      ].join("\n")
    );
  });

  it("handles duplicate old URLs replaced sequentially and swap/special-$ replacement strings safely", () => {
    const content = "A: https://old1.com\nB: https://old2.com\nC: https://old1.com";
    const oldLinks = extractUrlsWithSpans(content);

    // Swapping old2 into slot 1 and using $&/$1 in slot 3 must never double-replace
    const newLinks = [
      "https://old2.com",
      "https://new2.com",
      "https://new3.com/?price=$&100&$1",
    ];

    const result = replaceLinksInOrder(content, oldLinks, newLinks);
    expect(result.content).toBe(
      "A: https://old2.com\nB: https://new2.com\nC: https://new3.com/?price=$&100&$1"
    );
  });

  it("strips trailing punctuation and emojis while keeping balanced parentheses inside URLs", () => {
    const content = [
      "Link có ngoặc: https://example.com/item_(v2)!",
      "Link trong ngoặc: (https://s.shopee.vn/abc123),",
      "Link dính emoji: https://shope.ee/xyz789🔥",
      'Link trong nháy: "https://shopee.vn/Áo-Thun-i.1.2";',
    ].join("\n");

    expect(extractUrls(content)).toEqual([
      "https://example.com/item_(v2)",
      "https://s.shopee.vn/abc123",
      "https://shope.ee/xyz789",
      "https://shopee.vn/Áo-Thun-i.1.2",
    ]);
  });

  it("adjusts span cleanly when user edits an extracted link", () => {
    const content = "Mua ngay https://s.shopee.vn/abc_EXTRA tại đây";
    const extracted = extractUrlsWithSpans(content);
    const updated = updateExtractedLink(
      content,
      extracted,
      extracted[0].id,
      "https://s.shopee.vn/abc"
    );

    const result = replaceLinksInOrder(content, updated, ["https://new.vn/ok"]);
    expect(result.content).toBe("Mua ngay https://new.vn/ok_EXTRA tại đây");
  });

  it("formats clipboard output with real newlines, no numbering, and no blank lines", () => {
    const output = formatLinksForClipboard([
      " https://old1.com ",
      "",
      "https://old2.com",
      "   ",
      "https://old3.com",
    ]);

    expect(output).toBe("https://old1.com\nhttps://old2.com\nhttps://old3.com");
    expect(/^\d+\./m.test(output)).toBe(false);
    expect(output.includes("\n\n")).toBe(false);
  });

  it("throws clear errors when no links found or counts do not match (too few / too many)", () => {
    expect(extractUrls("Bài viết không có liên kết nào cả 🎉")).toEqual([]);

    expect(() => replaceLinksInOrder("Không có link", [], [])).toThrow(
      /Không tìm thấy link cũ/
    );

    const content = "A: https://old1.com\nB: https://old2.com";
    const oldLinks = extractUrlsWithSpans(content);

    // Too few new links
    expect(() => replaceLinksInOrder(content, oldLinks, ["https://new1.com"])).toThrow(
      /không khớp/
    );

    // Too many new links
    expect(() =>
      replaceLinksInOrder(content, oldLinks, [
        "https://new1.com",
        "https://new2.com",
        "https://new3.com",
      ])
    ).toThrow(/không khớp/);
  });

  it("validates HTTP/HTTPS URLs cleanly", () => {
    expect(isValidHttpUrl("https://s.shopee.vn/abc")).toBe(true);
    expect(isValidHttpUrl("http://bit.ly/123")).toBe(true);
    expect(isValidHttpUrl("shopee.vn/abc")).toBe(false);
    expect(isValidHttpUrl("https://")).toBe(false);
  });
});
