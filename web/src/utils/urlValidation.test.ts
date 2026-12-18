import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isContentAddressed } from "./ipfs";
import {
  getAllowedAttachmentUrl,
  getPreviewableAttachmentUrl,
  getSafeNavigationUrl,
  isValidUrl,
  sanitizeHref,
} from "./urlValidation";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

const CID = "QmT78zSuBmuS4z925WZfrqQ1qHaJ56DQaTfyMUF7F8ff5o";

describe("getAllowedAttachmentUrl", () => {
  it("allows a gateway IPFS path", () => {
    expect(getAllowedAttachmentUrl(`https://cdn.kleros.link/ipfs/${CID}/a.pdf`)).toBe(
      `https://cdn.kleros.link/ipfs/${CID}/a.pdf`
    );
  });

  it.each([
    `https://user@cdn.kleros.link/ipfs/${CID}/a.pdf`,
    `https://user:secret@cdn.kleros.link/ipfs/${CID}/a.pdf`,
    `https://:secret@cdn.kleros.link/ipfs/${CID}/a.pdf`,
  ])("blocks %s, which has a username or password", (url) => {
    expect(getAllowedAttachmentUrl(url)).toBeUndefined();
  });
});

describe("getPreviewableAttachmentUrl", () => {
  const GATEWAY_PATH = `https://cdn.kleros.link/ipfs/${CID}`;

  it.each([
    ["a plain file name", `${GATEWAY_PATH}/a.pdf`, `${GATEWAY_PATH}/a.pdf`],
    ["an encoded space", `${GATEWAY_PATH}/my%20file.pdf`, `${GATEWAY_PATH}/my%20file.pdf`],
    ["a bare CID", GATEWAY_PATH, GATEWAY_PATH],
    ["a percent sign in the query, which the preview drops", `${GATEWAY_PATH}/a.pdf?x=100%`, `${GATEWAY_PATH}/a.pdf`],
  ])("returns the preview URL for %s", (_name, url, expected) => {
    expect(getPreviewableAttachmentUrl(url)).toBe(expected);
  });

  // The file viewer runs decodeURI on the preview URL while rendering, and sanitize-url can turn %25 into a bare %.
  it.each([
    ["a bare percent sign", `${GATEWAY_PATH}/100%.pdf`],
    ["an escaped percent sign", `${GATEWAY_PATH}/a%25b.pdf`],
    ["a percent sign written as an HTML entity", `${GATEWAY_PATH}/a&#37;b.pdf`],
    ["a percent sign in a folder name", `${GATEWAY_PATH}/50%off/a.pdf`],
    ["a percent sign in a folder name with a trailing slash", `${GATEWAY_PATH}/50%off/`],
    ["an escape that is not UTF-8", `${GATEWAY_PATH}/a%FF.pdf`],
  ])("refuses %s, which the file viewer cannot decode", (_name, url) => {
    expect(getAllowedAttachmentUrl(url)).toBeDefined();
    expect(getPreviewableAttachmentUrl(url)).toBeNull();
  });

  it("refuses a URL that is not an allowed attachment", () => {
    expect(getPreviewableAttachmentUrl(`https://other.example/ipfs/${CID}/a.pdf`)).toBeNull();
  });
});

describe("sanitizeHref without URL.canParse", () => {
  const original = Object.getOwnPropertyDescriptor(URL, "canParse");

  beforeEach(() => {
    Object.defineProperty(URL, "canParse", { value: undefined, configurable: true });
  });

  afterEach(() => {
    delete (URL as { canParse?: unknown }).canParse;
    if (original) Object.defineProperty(URL, "canParse", original);
  });

  it("fails closed instead of throwing", () => {
    expect(sanitizeHref("https://other.example/a")).toBe("");
    expect(isValidUrl("https://other.example/a")).toBe(false);
    expect(getAllowedAttachmentUrl(`https://cdn.kleros.link/ipfs/${CID}/a.pdf`)).toBeUndefined();
  });
});

describe("sanitizeHref", () => {
  it("keeps a long https URL, since the length cap belongs to the navigation check", () => {
    const value = `https://other.example/${"a".repeat(3000)}`;
    expect(sanitizeHref(value)).toBe(value);
  });
});

describe("getSafeNavigationUrl", () => {
  it("returns an https URL of 2048 characters", () => {
    const value = `https://other.example/${"a".repeat(2048 - "https://other.example/".length)}`;
    expect(getSafeNavigationUrl(value)?.href).toBe(value);
  });

  it.each([
    ["over 2048 characters", `https://other.example/${"a".repeat(2048)}`],
    ["a username", "https://cdn.kleros.link@evil.example/x"],
    ["a username and password", "https://user:secret@other.example/x"],
    ["http", "http://other.example/x"],
    ["a script scheme", "javascript:alert(1)"],
    ["a non-string", 1],
  ])("refuses a value with %s", (_name, value) => {
    expect(getSafeNavigationUrl(value)).toBeUndefined();
  });
});

describe("isContentAddressed", () => {
  it("bounds a base32 CID to 200 characters", () => {
    expect(isContentAddressed(`ipfs://b${"a".repeat(199)}`)).toBe(true);
    expect(isContentAddressed(`ipfs://b${"a".repeat(200)}`)).toBe(false);
  });
});

describe("getAllowedAttachmentUrl on long input", () => {
  it("does not stall on a value made of nested entities", () => {
    const value = `https://cdn.kleros.link/ipfs/${CID}/&` + "#38;".repeat(20_000);
    const started = performance.now();
    expect(getAllowedAttachmentUrl(value)).toBeUndefined();
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("allows 2048 characters and refuses more", () => {
    const prefix = `https://cdn.kleros.link/ipfs/${CID}/`;
    const atCap = prefix + "a".repeat(2048 - prefix.length);
    expect(getAllowedAttachmentUrl(atCap)).toBe(atCap);
    expect(getAllowedAttachmentUrl(atCap + "a")).toBeUndefined();
  });
});
