import React from "react";
import { Link } from "react-router-dom";
import AttachmentIcon from "svgs/icons/attachment.svg";
import { toGatewayUrl } from "utils/imageGuard";
import { toHttpUrl } from "utils/ipfs";
import { getAllowedAttachmentUrl } from "utils/urlValidation";

import UnverifiedLink from "components/UnverifiedLink";

interface IAttachedFile {
  extraDescriptionUri: string;
}

const attachmentContent = (
  <>
    <AttachmentIcon className="w-4 fill-klerosUIComponentsPrimaryBlue" />
    View Attached File
  </>
);

const AttachedFile: React.FC<IAttachedFile> = ({ extraDescriptionUri }) => {
  const url = toHttpUrl(extraDescriptionUri);

  if (!url) return null;

  const allowedUrl = getAllowedAttachmentUrl(url);
  if (!allowedUrl || !toGatewayUrl(allowedUrl)) {
    return (
      <span className="flex items-center gap-fluid-5-6">
        <AttachmentIcon className="w-4 shrink-0 fill-klerosUIComponentsPrimaryBlue" />
        <UnverifiedLink value={extraDescriptionUri} label="Attached file" />
      </span>
    );
  }

  return (
    <Link className="flex gap-fluid-5-6" to={`/attachment/?url=${encodeURIComponent(allowedUrl)}`}>
      {attachmentContent}
    </Link>
  );
};

export default AttachedFile;
