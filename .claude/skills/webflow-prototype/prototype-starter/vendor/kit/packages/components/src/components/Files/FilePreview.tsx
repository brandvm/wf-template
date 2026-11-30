import { useEffect, useId, useState } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../Icon/Icon";
import { FileIcon } from "./FileTree";

const IMAGE = ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "ico", "bmp"];
const FONT = ["woff", "woff2", "ttf", "otf"];
const SPECIMEN = "The quick brown fox jumps over the lazy dog";

const ext = (name: string) => (name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "");
const bytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/** What kind of preview a file gets: an image, a font specimen, or none. */
export function previewKind(name: string): "image" | "font" | null {
  const e = ext(name);
  return IMAGE.includes(e) ? "image" : FONT.includes(e) ? "font" : null;
}

export interface FilePreviewProps {
  /** The file's path, for its name and type. */
  path: string;
  /** Where to load it from: a file:// or blob: URL. */
  src?: string;
  /** For a font without `src`, a family that is already loaded, to draw the specimen in. */
  family?: string;
  /** The file's size in bytes. */
  size?: number;
  className?: string;
}

/**
 * A file that isn't text, shown in the editor's place: an image on a checkerboard with its pixel size, or a
 * font as a specimen at several sizes. Anything else says it has no preview.
 */
export function FilePreview({ path, src, family, size, className }: FilePreviewProps) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const kind = previewKind(name);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  // A loaded font file wins; otherwise the family given, which can change.
  const [loaded, setLoaded] = useState<string | null>(null);
  const fontFamily = src ? loaded : (family ?? null);
  const [failed, setFailed] = useState(false);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  // A font file is loaded under a name of its own, so it never replaces a font the page uses.
  useEffect(() => {
    if (kind !== "font" || !src) return;
    let gone = false;
    const face = new FontFace(`weftly-preview-${id}`, `url("${src}")`);
    face
      .load()
      .then((loaded) => {
        if (gone) return;
        document.fonts.add(loaded);
        setLoaded(loaded.family);
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      document.fonts.delete(face);
    };
  }, [kind, src, id]);

  const facts = [
    kind === "image" && dims ? `${dims.w} × ${dims.h} px` : null,
    size !== undefined ? bytes(size) : null,
    ext(name).toUpperCase() || null,
  ].filter(Boolean);

  return (
    <figure className={cx("w-preview", className)} aria-label={`Preview of ${name}`}>
      <div className={cx("w-preview-stage", kind === "image" && "checker")}>
        {kind === "image" && src && !failed && (
          <img
            src={src}
            alt={name}
            onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
          />
        )}
        {kind === "font" && fontFamily && !failed && (
          <div className="w-preview-font" style={{ fontFamily: `"${fontFamily}", var(--w-font)` }}>
            <div className="aa">Aa</div>
            <div className="abc">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789</div>
            {[13, 18, 28].map((px) => (
              <p key={px} style={{ fontSize: px }}>
                <span className="px">{px}</span>
                {SPECIMEN}
              </p>
            ))}
          </div>
        )}
        {(!kind || failed || (kind === "image" && !src) || (kind === "font" && !fontFamily)) && (
          <div className="w-preview-none">
            {failed ? <Icon name="alert" size={16} /> : <FileIcon name={name} size={16} />}
            <span>{failed ? `${name} couldn't be read` : `No preview for ${name}`}</span>
          </div>
        )}
      </div>
      <figcaption>
        <FileIcon name={name} size={14} />
        <span className="nm">{path}</span>
        {facts.length > 0 && <span className="facts">{facts.join(" · ")}</span>}
      </figcaption>
    </figure>
  );
}
