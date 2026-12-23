import { sanitizeUrl } from "@braintree/sanitize-url";

import { IPFS_GATEWAY } from "consts/index";

import { toGatewayUrl } from "./imageGuard";

const BLANK_URL = "about:blank";
const MAX_NAVIGATION_URL_CHARS = 2048;

const getGatewayOrigin = () => new URL(IPFS_GATEWAY).origin;

export const sanitizeHref = (url: string) => {
  if (!url || typeof url !== "string") {
    return "";
  }

  // sanitize-url calls URL.canParse, missing before Chrome 120 and Safari 17:
  // https://developer.mozilla.org/en-US/docs/Web/API/URL/canParse_static#browser_compatibility
  try {
    const sanitized = sanitizeUrl(url.trim());
    return sanitized === BLANK_URL ? "" : sanitized;
  } catch {
    return "";
  }
};

export const isValidUrl = (url: string) => sanitizeHref(url) !== "";

export const getSafeNavigationUrl = (url: unknown): URL | undefined => {
  if (typeof url !== "string" || url.length > MAX_NAVIGATION_URL_CHARS) return undefined;
  const safe = sanitizeHref(url);
  if (!safe) return undefined;
  try {
    const parsed = new URL(safe);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed : undefined;
  } catch {
    return undefined;
  }
};

export const getAllowedAttachmentUrl = (url: string) => {
  if (typeof url !== "string" || url.length > MAX_NAVIGATION_URL_CHARS) return undefined;
  const safe = sanitizeHref(url);
  if (!safe) {
    return undefined;
  }

  try {
    const parsed = new URL(safe);
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.origin !== getGatewayOrigin() ||
      !parsed.pathname.startsWith("/ipfs/")
    ) {
      return undefined;
    }

    return parsed.href;
  } catch {
    return undefined;
  }
};

/**
 * Returns the gateway URL the attachment page previews, or null when the value must not be previewed.
 *
 * FileViewer's bundled document viewer calls decodeURI on this URL while rendering, with no error handling, so a
 * URL it cannot decode would unmount the whole app. sanitize-url can produce such a URL from a valid one, for
 * example by turning %25 into a bare %, so the check runs on the final string.
 */
export const getPreviewableAttachmentUrl = (url: string): string | null => {
  const gatewayUrl = toGatewayUrl(getAllowedAttachmentUrl(url));
  if (!gatewayUrl) return null;

  try {
    decodeURI(gatewayUrl);
  } catch {
    return null;
  }
  return gatewayUrl;
};
