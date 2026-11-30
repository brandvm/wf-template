import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "../../lib/cx";
import { CodeView } from "../Code/Code";
import { FileIcon } from "../Files/FileTree";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";

export interface CodeBlockProps {
  /** The code to show. */
  code: string;
  /** The file it comes from, shown in the header with its file icon: "src/nav.ts". */
  title?: string;
  /** What language it is, said quietly in the header: "TypeScript". Shown alone when there is no title. */
  language?: string;
  /** Line numbers to mark: the lines a change or a message is about. */
  highlight?: readonly number[];
  /** Show the line numbers. On by default. */
  lineNumbers?: boolean;
  /** The number of the first line, for an excerpt from the middle of a file. */
  startLine?: number;
  /** Wrap long lines instead of scrolling sideways. */
  wrap?: boolean;
  /** The code's greatest height in px; longer code scrolls inside it. */
  maxHeight?: number;
  /** Called after the code is copied. Copy writes it to the clipboard either way. */
  onCopy?: (code: string) => void;
  className?: string;
  /** For sizing it in place: a width. */
  style?: CSSProperties;
}

/** How long the Copy button says "Copied". */
const COPIED_MS = 1500;

/**
 * A titled block of read-only code: the file name or language in its header, a Copy button, and the code under it
 * in a CodeView, with line numbers and marked lines. Not an editor.
 */
export function CodeBlock({
  code,
  title,
  language,
  highlight,
  lineNumbers = true,
  startLine,
  wrap = false,
  maxHeight,
  onCopy,
  className,
  style,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
    } catch {
      // The clipboard can refuse (no permission, page not focused); the caller can still act on onCopy.
    }
    onCopy?.(code);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };
  const name = title ?? language ?? "Code";
  return (
    <figure className={cx("w-codeblock", className)} style={style} aria-label={name}>
      <figcaption className="hd">
        {title ? (
          <>
            <FileIcon name={title} size={14} />
            <span className="nm" title={title}>
              {title}
            </span>
          </>
        ) : (
          <span className="lang-only">
            <Icon name="code" size={14} />
          </span>
        )}
        {language && <span className="lang">{language}</span>}
        <IconButton
          size="sm"
          icon={copied ? "check" : "copy"}
          label={copied ? "Copied" : "Copy code"}
          className={cx("cp", copied && "done")}
          onClick={copy}
        />
        <span className="sr" role="status">
          {copied ? "Copied" : ""}
        </span>
      </figcaption>
      {/* The height bound is the caller's, so it is set here, as a variable the CodeView inside takes on. */}
      <div
        className="bd"
        style={maxHeight ? ({ "--w-codeblock-max": `${maxHeight}px` } as CSSProperties) : undefined}
      >
        <CodeView
          code={code}
          label={title ?? language}
          highlight={highlight}
          lineNumbers={lineNumbers}
          startLine={startLine}
          wrap={wrap}
        />
      </div>
    </figure>
  );
}
