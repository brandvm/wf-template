import type { IconName } from "../../icons";
import { RadioGroup } from "../Inputs/Inputs";
import { WithTooltip } from "../Overlays/Overlays";
import { Tag } from "../Status/Status";
import type { HostId } from "./types";

interface HostInfo {
  id: HostId;
  name: string;
  icon: IconName;
  text: string;
  fact: string;
}

export const HOSTS: readonly HostInfo[] = [
  {
    id: "cloudflare",
    name: "Cloudflare",
    icon: "cloudflare",
    text: "Static or on-demand pages, with a preview URL for every branch you push.",
    fact: "Branch previews",
  },
  {
    id: "github-pages",
    name: "GitHub Pages",
    icon: "github",
    text: "Free hosting from your repository. No on-demand pages and no branch previews.",
    fact: "Static only",
  },
];

export interface HostPickerProps {
  /** The chosen host. Pass this to control it from outside. */
  value?: HostId | null;
  /** The host chosen at first when the picker manages itself. */
  defaultValue?: HostId | null;
  onValueChange?: (host: HostId) => void;
  /** Hosts that can't take this project, with the reason shown on the card. */
  unavailable?: Partial<Record<HostId, string>>;
  /** The group's name for screen readers. */
  label?: string;
}

/**
 * Choose where the site is hosted: two cards, each the host's mark, its name and one fact. The sentence on what it
 * does and doesn't do is the fact's tooltip, and part of the card's description for screen readers.
 */
export function HostPicker({
  value,
  defaultValue = null,
  onValueChange,
  unavailable = {},
  label = "Host",
}: HostPickerProps) {
  return (
    <RadioGroup<HostId>
      variant="card"
      className="w-hostpick"
      label={label}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      options={HOSTS.map((h) => ({
        value: h.id,
        label: h.name,
        icon: h.icon,
        meta: (
          <>
            <WithTooltip text={h.text} wide>
              <Tag>{h.fact}</Tag>
            </WithTooltip>
            <span className="sr">{h.text}</span>
          </>
        ),
        disabled: unavailable[h.id],
      }))}
    />
  );
}
