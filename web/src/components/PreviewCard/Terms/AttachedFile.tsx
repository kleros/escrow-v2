import React from "react";
import { Link } from "react-router-dom";
import AttachmentIcon from "svgs/icons/attachment.svg";
import { toHttpUrl } from "utils/ipfs";
import { getPreviewableAttachmentUrl } from "utils/urlValidation";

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

  if (!getPreviewableAttachmentUrl(url)) {
    return (
      <span className="flex items-center gap-fluid-5-6">
        <AttachmentIcon className="w-4 shrink-0 fill-klerosUIComponentsPrimaryBlue" />
        <UnverifiedLink value={extraDescriptionUri} label="Attached file" />
      </span>
    );
  }

  return (
    <Link className="flex gap-fluid-5-6" to={`/attachment/?${new URLSearchParams({ url })}`}>
      {attachmentContent}
    </Link>
  );
};

export default AttachedFile;
