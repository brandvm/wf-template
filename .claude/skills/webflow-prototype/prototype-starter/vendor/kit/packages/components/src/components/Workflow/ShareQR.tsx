import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { WithTooltip } from "../Overlays/Overlays";
import { Dot } from "../Status/Status";
import { encodeQR } from "./qr";

const LIVE = "Every save shows up on this link a few seconds later, for anyone who has it open.";

export interface QRCodeProps {
  /** The text to encode, usually a link. Up to 213 bytes. */
  value: string;
  /** Drawn size in px, quiet zone included. */
  size?: number;
  /** What a screen reader hears. Defaults to "QR code for" and the value. */
  label?: string;
}

/** A QR code drawn as SVG, dark on light whatever the theme, with the quiet zone phones need around it. */
export function QRCode({ value, size = 128, label }: QRCodeProps) {
  const qr = useMemo(() => {
    try {
      return encodeQR(value);
    } catch {
      return null;
    }
  }, [value]);
  if (!qr)
    return (
      <div className="w-wf-qr none" style={{ width: size, height: size }} role="img" aria-label="No QR code">
        <span>This link is too long for a QR code.</span>
      </div>
    );
  const quiet = 4;
  const full = qr.size + quiet * 2;
  let d = "";
  qr.modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }),
  );
  return (
    <svg
      className="w-wf-qr"
      viewBox={`0 0 ${full} ${full}`}
      width={size}
      height={size}
      role="img"
      aria-label={label ?? `QR code for ${value}`}
      shapeRendering="crispEdges"
    >
      <rect className="bg" width={full} height={full} />
      <path className="fg" d={d} />
    </svg>
  );
}

export interface ShareQRProps {
  /** The client link. */
  url: string;
  /** The heading. */
  title?: string;
  /** One line under the heading, when the link needs more than Live beside the heading says. */
  note?: ReactNode;
  /** Copies the link. The clipboard by default. A rejection shows that it failed. */
  onCopy?: (url: string) => void | Promise<void>;
  /** Opens the link. A new browser window by default. */
  onOpen?: (url: string) => void;
}

/**
 * The inside of the Share popover: the client link with Copy link and Open, and a QR code of the same link
 * for checking the page on a phone.
 */
export function ShareQR({ url, title = "Client link", note, onCopy, onOpen }: ShareQRProps) {
  // What the last copy did, for the link it copied; a new link starts fresh.
  const [last, setLast] = useState<{ url: string; result: "yes" | "failed" } | null>(null);
  const copied = last?.url === url ? last.result : null;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const titleId = useId();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      if (onCopy) await onCopy(url);
      else await navigator.clipboard.writeText(url);
      setLast({ url, result: "yes" });
    } catch {
      setLast({ url, result: "failed" });
    }
    timer.current = setTimeout(() => setLast(null), 1600);
  };
  const open = () => (onOpen ? onOpen(url) : window.open(url, "_blank", "noopener,noreferrer"));

  return (
    <div className="w-wf-share" aria-labelledby={titleId} role="group">
      <div className="hd">
        {/* Open sits at the end of the heading's row, so it never stands alone in a row of its own. */}
        <div className="top">
          <span className="ttl">
            <span id={titleId} className="w-t-head">
              {title}
            </span>
            <WithTooltip wide text={LIVE}>
              <span className="live">
                <Dot tone="ok" />
                <span>Live</span>
                <span className="w-sr">{`: ${LIVE}`}</span>
              </span>
            </WithTooltip>
          </span>
          <span className="sp" />
          <Button size="sm" variant="ghost" iconRight="external" onClick={open}>
            Open
          </Button>
        </div>
        {note && <p>{note}</p>}
      </div>
      <div className="link">
        <span className="url" title={url}>
          <Icon name="link" size={14} />
          <span className="tx">{url.replace(/^https?:\/\//, "")}</span>
        </span>
        <Button variant="primary" size="sm" icon={copied === "yes" ? "check" : "copy"} onClick={copy}>
          {copied === "yes" ? "Copied" : "Copy link"}
        </Button>
      </div>
      {/* The button says Copied; this line shows only when copying failed, and is read out either way. */}
      <span className={cx("w-wf-share-msg", copied !== "failed" && "w-sr")} role="status">
        {copied === "yes"
          ? "Link copied"
          : copied === "failed"
            ? "Couldn't copy. Select the link and copy it."
            : ""}
      </span>
      <div className="qr-row">
        <QRCode value={url} size={112} label="QR code for the client link" />
        <span className="txt">
          <Icon name="phone" size={14} />
          <span>Open on a phone</span>
        </span>
      </div>
    </div>
  );
}
