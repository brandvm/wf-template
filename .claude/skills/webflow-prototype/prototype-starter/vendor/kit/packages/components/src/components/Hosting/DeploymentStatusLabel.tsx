import { cx } from "../../lib/cx";
import type { IconName } from "../../icons";
import { Spinner } from "../Feedback/Feedback";
import { Icon } from "../Icon/Icon";
import type { DeploymentStatus } from "./types";

export const STATUS: Record<DeploymentStatus, { word: string; icon: IconName | null }> = {
  queued: { word: "Queued", icon: "hourglass" },
  building: { word: "Building", icon: null },
  ready: { word: "Ready", icon: "circle-check" },
  failed: { word: "Failed", icon: "circle-x" },
  cancelled: { word: "Cancelled", icon: "ban" },
};

export interface DeploymentStatusLabelProps {
  status: DeploymentStatus;
}

/** A deployment's state as an icon and a word, in its status colour. Building shows a spinner. */
export function DeploymentStatusLabel({ status }: DeploymentStatusLabelProps) {
  const { word, icon } = STATUS[status];
  return (
    <span className={cx("w-depst", status)}>
      {icon ? <Icon name={icon} size={14} /> : <Spinner />}
      <span>{word}</span>
    </span>
  );
}
