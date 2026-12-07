// Behaviour checked against Base UI's Avatar (@base-ui/react 1.9.0): the picture shows once it has loaded, the
// initial stands in while it loads and when it is missing or fails.
import { useState } from "react";
import { cx } from "../../lib/cx";

export interface AvatarProps {
  /** The first letter is shown when there is no picture, or until it loads. */
  name: string;
  /** A picture: a GitHub avatar's address. Falls back to the initial when it is missing or fails to load. */
  src?: string;
  /** The picture's text for screen readers. Defaults to the name. */
  alt?: string;
  /** 16, 22 or 36 px. */
  size?: "xs" | "md" | "lg";
  round?: boolean;
  title?: string;
}

/** A picture, or a single initial on a tile, for accounts and clients. */
export function Avatar({ name, src, alt, size = "md", round = false, title }: AvatarProps) {
  // How the picture is doing, for the address it was for: a new address starts loading again.
  const [load, setLoad] = useState<{ src?: string; status: "loading" | "loaded" | "error" }>({
    status: "loading",
  });
  const status = load.src === src ? load.status : "loading";
  const picture = src && status !== "error";
  return (
    <span className={cx("w-av", size !== "md" && size, round && "round", picture && "pic")} title={title}>
      {status !== "loaded" && (
        <span className="tx" aria-hidden={picture ? true : undefined}>
          {(name.trim().charAt(0) || "?").toUpperCase()}
        </span>
      )}
      {picture && (
        <img
          src={src}
          alt={alt ?? name}
          className={cx(status === "loading" && "loading")}
          onLoad={() => setLoad({ src, status: "loaded" })}
          onError={() => setLoad({ src, status: "error" })}
        />
      )}
    </span>
  );
}

export interface Teammate {
  name: string;
  /** Saving in the last 15 minutes. */
  live?: boolean;
}

/**
 * Who is saving into this client link: saving now is spaced apart with a neutral ring; idle is stacked and
 * dimmed. Active people are listed first. No colour: colour is for selection and status, and purple only ever
 * means a bound variable.
 */
export function Teammates({ people }: { people: readonly Teammate[] }) {
  const ordered = [...people].sort((a, b) => Number(!!b.live) - Number(!!a.live));
  return (
    <div className="w-avs" role="list" aria-label="Saving into this client link">
      {ordered.map((p) => (
        <span
          key={p.name}
          role="listitem"
          className={cx("w-av round", p.live ? "live" : "idle")}
          title={`${p.name} · ${p.live ? "saving now" : "idle"}`}
        >
          <span className="tx">{(p.name.trim().charAt(0) || "?").toUpperCase()}</span>
        </span>
      ))}
    </div>
  );
}
