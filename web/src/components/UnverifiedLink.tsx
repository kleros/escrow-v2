import React, { useState } from "react";

import { IPFS_GATEWAY } from "consts/index";
import { IMAGE_GATEWAY } from "utils/imageGuard";
import { getSafeNavigationUrl } from "utils/urlValidation";

import ExternalLinkWarning from "components/ExternalLinkWarning";

const GATEWAY_ORIGINS = [IMAGE_GATEWAY, IPFS_GATEWAY].flatMap((gateway) => {
  try {
    return [new URL(gateway).origin];
  } catch {
    return [];
  }
});

const PREVIEW_CHARS = 120;
const EXPANDED_CHARS = 10_000;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

const toExternalHttpsUrl = (value: string): string | null => {
  const url = getSafeNavigationUrl(value);
  return url && !GATEWAY_ORIGINS.includes(url.origin) ? url.href : null;
};

const controlStyle =
  "ml-2 p-0 border-0 bg-transparent cursor-pointer text-sm text-klerosUIComponentsPrimaryBlue hover:underline";

interface IUnverifiedLink {
  value?: unknown;
  /** Names the document in the text shown when the link cannot be verified. */
  label?: string;
}

const UnverifiedLink: React.FC<IUnverifiedLink> = ({ value, label }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [expandedValue, setExpandedValue] = useState<string | null>(null);
  if (typeof value !== "string" || !/\S/.test(value)) return null;

  const externalUrl = toExternalHttpsUrl(value);
  if (!externalUrl) {
    const text = value.trim();
    const isExpanded = expandedValue === value;
    return (
      <span className="text-sm text-klerosUIComponentsSecondaryText">
        {label ? `${label} (link could not be verified: ` : "Link could not be verified: "}
        <span className="font-mono break-all select-text text-klerosUIComponentsPrimaryText">
          {clip(text, isExpanded ? EXPANDED_CHARS : PREVIEW_CHARS)}
        </span>
        {label ? ")" : null}
        {!isExpanded && text.length > PREVIEW_CHARS ? (
          <button type="button" className={controlStyle} onClick={() => setExpandedValue(value)}>
            Show full link
          </button>
        ) : null}
        <button
          type="button"
          className={controlStyle}
          onClick={() => navigator.clipboard?.writeText(value).catch(() => undefined)}
        >
          Copy link
        </button>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className="p-0 border-0 bg-transparent cursor-pointer text-left break-all text-klerosUIComponentsPrimaryBlue hover:underline"
        onClick={() => setIsWarningOpen(true)}
      >
        {externalUrl}
      </button>
      <ExternalLinkWarning
        isOpen={isWarningOpen}
        url={externalUrl}
        onConfirm={() => {
          window.open(externalUrl, "_blank", "noopener,noreferrer");
          setIsWarningOpen(false);
        }}
        onCancel={() => setIsWarningOpen(false)}
      />
    </>
  );
};

export default UnverifiedLink;
