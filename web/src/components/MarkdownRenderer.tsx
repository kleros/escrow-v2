import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import { isExternalLink } from "utils/linkUtils";
import { isValidUrl } from "utils/urlValidation";

import ExternalLinkWarning from "components/ExternalLinkWarning";
import MarkdownImage from "components/MarkdownImage";
import "styles/markdownRendererStyles.css";
import { cn } from "src/utils";

interface IMarkdownRenderer {
  content: string;
  className?: string;
}

const MarkdownRenderer: React.FC<IMarkdownRenderer> = ({ content, className }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [pendingUrl, setPendingUrl] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const handleExternalLink = useCallback((url: string) => {
    setPendingUrl(url);
    setIsWarningOpen(true);
  }, []);

  const handleConfirmNavigation = useCallback(() => {
    if (pendingUrl) {
      window.open(pendingUrl, "_blank", "noopener,noreferrer");
    }
    setIsWarningOpen(false);
    setPendingUrl("");
  }, [pendingUrl]);

  const handleCancelNavigation = useCallback(() => {
    setIsWarningOpen(false);
    setPendingUrl("");
  }, []);

  const components = useMemo<Components>(
    () => ({
      a: ({ href, children, ...props }) => {
        return (
          <a href={href} {...props}>
            {children}
          </a>
        );
      },
      img: ({ src, alt, title, width, height }) => (
        <MarkdownImage {...{ src, alt, title, width, height }} onOpenExternal={handleExternalLink} />
      ),
    }),
    [handleExternalLink]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleClick = (event: Event) => {
      const target = event.target as HTMLElement;

      if (!container.contains(target)) {
        return;
      }

      const linkElement = target.closest("a") as HTMLAnchorElement | null;

      if (linkElement) {
        const href = linkElement.getAttribute("href") || linkElement.href;
        if (href && isValidUrl(href) && isExternalLink(href)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          handleExternalLink(href);
        }
      }
    };

    // A middle click opens the link from auxclick, not click.
    const handleAuxClick = (event: MouseEvent) => {
      if (event.button === 1) handleClick(event);
    };

    container.addEventListener("click", handleClick, true);
    container.addEventListener("auxclick", handleAuxClick, true);

    return () => {
      container.removeEventListener("click", handleClick, true);
      container.removeEventListener("auxclick", handleAuxClick, true);
    };
    // content: the container only exists once there is content to render.
  }, [handleExternalLink, content]);

  if (typeof content !== "string" || content.trim() === "") {
    return null;
  }

  return (
    <>
      <div
        ref={containerRef}
        className={cn("markdown-renderer", className)}
        role="region"
        aria-label="Markdown content"
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[
            rehypeRaw,
            [
              rehypeSanitize,
              {
                ...defaultSchema,
                tagNames: [
                  "p",
                  "br",
                  "hr",
                  "h1",
                  "h2",
                  "h3",
                  "h4",
                  "h5",
                  "h6",
                  "ul",
                  "ol",
                  "li",
                  "strong",
                  "b",
                  "em",
                  "i",
                  "u",
                  "del",
                  "s",
                  "mark",
                  "small",
                  "sub",
                  "sup",
                  "code",
                  "pre",
                  "kbd",
                  "samp",
                  "var",
                  "a",
                  "img",
                  "table",
                  "thead",
                  "tbody",
                  "tfoot",
                  "tr",
                  "th",
                  "td",
                  "caption",
                  "blockquote",
                  "div",
                  "span",
                  "section",
                  "article",
                  "aside",
                  "nav",
                  "main",
                  "header",
                  "footer",
                  "details",
                  "summary",
                  "abbr",
                  "cite",
                  "dfn",
                  "time",
                  "address",
                ],
                protocols: {
                  ...(defaultSchema?.protocols ?? {}),
                  src: [...(defaultSchema?.protocols?.src ?? []), "ipfs"],
                },
                attributes: {
                  ...(defaultSchema?.attributes ?? {}),
                  // Size attributes on any tag can stretch the page past the browser's maximum height.
                  "*": (defaultSchema?.attributes?.["*"] ?? []).filter(
                    (attribute) => !["height", "width", "size"].includes(String(attribute))
                  ),
                  a: ["href", "title", "target", "rel"],
                  img: ["src", "alt", "title", "width", "height"],
                  th: ["scope", "colspan", "rowspan"],
                  td: ["colspan", "rowspan"],
                  details: ["open"],
                  time: ["dateTime"],
                  abbr: ["title"],
                },
              },
            ],
          ]}
          components={components}
        >
          {content}
        </ReactMarkdown>
      </div>
      <ExternalLinkWarning
        isOpen={isWarningOpen}
        url={pendingUrl}
        onConfirm={handleConfirmNavigation}
        onCancel={handleCancelNavigation}
      />
    </>
  );
};

export default MarkdownRenderer;
