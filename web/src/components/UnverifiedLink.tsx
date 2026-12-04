import React, { useState } from "react";

import { IPFS_GATEWAY } from "consts/index";
import { IMAGE_GATEWAY } from "utils/imageGuard";
import { sanitizeHref } from "utils/urlValidation";

import ExternalLinkWarning from "components/ExternalLinkWarning";

const GATEWAY_ORIGINS = [IMAGE_GATEWAY, IPFS_GATEWAY].flatMap((gateway) => {
  try {
    return [new URL(gateway).origin];
  } catch {
    return [];
  }
});

const toExternalHttpsUrl = (value: string): string | null => {
  const safe = sanitizeHref(value);
  if (!safe) return null;
  try {
    const url = new URL(safe);
    return url.protocol === "https:" && !GATEWAY_ORIGINS.includes(url.origin) ? url.href : null;
  } catch {
    return null;
  }
};

interface IUnverifiedLink {
  value?: string | null;
  /** Names the document in the text shown when the link cannot be verified. */
  label?: string;
}

const UnverifiedLink: React.FC<IUnverifiedLink> = ({ value, label }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const trimmed = value?.trim();
  if (!trimmed) return null;

  const externalUrl = toExternalHttpsUrl(trimmed);
  if (!externalUrl) {
    return (
      <span className="text-sm text-klerosUIComponentsSecondaryText">
        {label ? `${label} (link could not be verified: ` : "Link could not be verified: "}
        <span className="font-mono break-all select-text text-klerosUIComponentsPrimaryText">{trimmed}</span>
        {label ? ")" : null}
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
