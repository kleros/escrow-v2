import React, { useState } from "react";

import { useCheckedImage } from "hooks/useCheckedImage";
import { toGatewayUrl } from "utils/imageGuard";

const noticeStyle = "text-sm text-klerosUIComponentsSecondaryText";

interface IMarkdownImage {
  src?: string;
  alt?: string;
  title?: string;
  width?: string | number;
  height?: string | number;
  onOpenExternal: (url: string) => void;
}

const externalHost = (src: string | undefined): string | null => {
  if (!src) return null;
  try {
    const url = new URL(src);
    return url.protocol === "https:" || url.protocol === "http:" ? url.host : null;
  } catch {
    return null;
  }
};

// The original src reaches an <img> only after loadCheckedImage has size-checked it.
const MarkdownImage: React.FC<IMarkdownImage> = ({ src, alt, title, width, height, onOpenExternal }) => {
  const gatewayUrl = toGatewayUrl(src);
  const host = gatewayUrl ? null : externalHost(src);
  const image = useCheckedImage(gatewayUrl ?? (host ? src : null));
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);

  let content: React.ReactNode = alt ? <span className={noticeStyle}>{alt}</span> : null;
  if (image.status === "ready" && image.src !== brokenSrc) {
    const shownSrc = image.src;
    content = (
      <img
        className="max-w-full"
        src={shownSrc}
        alt={alt}
        title={title}
        width={width}
        height={height}
        onError={() => setBrokenSrc(shownSrc)}
      />
    );
  } else if (image.status === "loading") {
    content = <span className={noticeStyle}>Loading image…</span>;
  } else if (gatewayUrl) {
    content = (
      <span className={noticeStyle}>
        Image could not be shown.{" "}
        <a href={gatewayUrl} target="_blank" rel="noopener noreferrer">
          Open the file
        </a>
      </span>
    );
  } else if (host && src) {
    content = (
      <button
        type="button"
        className="cursor-pointer border border-klerosUIComponentsStroke rounded-sm px-2 py-1 bg-transparent text-sm text-klerosUIComponentsPrimaryBlue"
        title={alt || undefined}
        onClick={() => onOpenExternal(src)}
      >
        Image from {host}
      </button>
    );
  }

  return <span ref={image.ref}>{content}</span>;
};

export default MarkdownImage;
