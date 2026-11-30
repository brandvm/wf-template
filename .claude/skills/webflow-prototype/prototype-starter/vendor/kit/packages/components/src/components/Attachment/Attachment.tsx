import type { CSSProperties, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { ProgressBar } from "../Feedback/Feedback";
import { FileIcon } from "../Files/FileTree";
import { Icon } from "../Icon/Icon";
import { IconButton } from "../IconButton/IconButton";

/** A file's size in words, as the assistant's AttachmentChip writes it: "820 B", "48 KB", "2.4 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The file's type as a short label from its name: "PNG", "PDF". Empty when it has no extension. */
const kindOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toUpperCase() : "";
};

export interface AttachmentProps {
  /** The file's name: "hero-mobile.png". It ellipsizes; the whole name is its tooltip. */
  name: string;
  /** Its size in bytes. */
  size?: number;
  /** A picture of it, for an image: an object URL or a data URL. Without one it shows the file's icon. */
  thumbnail?: string;
  /** "done" (the default), "uploading" (with `progress`) or "failed" (with `error` and a retry). */
  status?: "done" | "uploading" | "failed";
  /** While uploading: 0 to 100. Leave it out when the upload can't say how far it is. */
  progress?: number;
  /** Why it failed, in plain words: "The file is over 20 MB". */
  error?: string;
  /** Tries the upload again. Shown when it failed. */
  onRetry?: () => void;
  /** Takes the file off the message or form. Shown as a close button at the end. */
  onRemove?: () => void;
  /** Something more about it, in place of the type: "From the clipboard". */
  meta?: ReactNode;
  className?: string;
  /** For sizing it in place: a width. */
  style?: CSSProperties;
}

/**
 * A file attached to a message or a form: a thumbnail for an image or the file's icon, its name and size, how its
 * upload is going (a progress bar, or why it failed and Retry), and Remove. The larger, general form of the
 * assistant's AttachmentChip.
 */
export function Attachment({
  name,
  size,
  thumbnail,
  status = "done",
  progress,
  error,
  onRetry,
  onRemove,
  meta,
  className,
  style,
}: AttachmentProps) {
  const kind = kindOf(name);
  const facts = [size !== undefined ? formatFileSize(size) : "", kind].filter(Boolean).join(" · ");
  const uploading = status === "uploading";
  const failed = status === "failed";
  const pct = progress === undefined ? undefined : Math.round(Math.max(0, Math.min(100, progress)));
  return (
    <div
      role="group"
      aria-label={name}
      aria-busy={uploading || undefined}
      className={cx("w-attach", uploading && "up", failed && "err", className)}
      style={style}
    >
      <span className={cx("th", thumbnail && "img")} aria-hidden="true">
        {thumbnail ? <img src={thumbnail} alt="" /> : <FileIcon name={name} size={16} />}
      </span>
      <span className="tx-col">
        <span className="nm" title={name}>
          {name}
        </span>
        {failed ? (
          <span className="why">
            <Icon name="alert" size={12} />
            <span>{error ?? "Couldn't upload"}</span>
          </span>
        ) : uploading ? (
          <span className="prog">
            {pct === undefined ? (
              <span className="sub">Uploading…</span>
            ) : (
              <>
                <ProgressBar value={pct} label={`Uploading ${name}`} />
                <span className="sub pct">{pct}%</span>
              </>
            )}
          </span>
        ) : (
          <span className="sub">{meta ?? facts}</span>
        )}
      </span>
      {failed && onRetry && (
        <IconButton size="sm" icon="rotate-ccw" label={`Try uploading ${name} again`} onClick={onRetry} />
      )}
      {onRemove && (
        <IconButton
          size="sm"
          icon="close"
          label={uploading ? `Stop uploading ${name}` : `Remove ${name}`}
          onClick={onRemove}
        />
      )}
    </div>
  );
}
