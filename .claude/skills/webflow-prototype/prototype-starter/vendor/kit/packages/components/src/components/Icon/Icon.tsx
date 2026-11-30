import type { SVGAttributes } from "react";
import { cx } from "../../lib/cx";
import { ICONS, type IconName } from "../../icons";
import { ELEMENT_ICONS, elementIcon } from "../../icons/elements";

export interface IconProps extends Omit<SVGAttributes<SVGSVGElement>, "name"> {
  /** Which icon, from the Weftly set (Lucide, 1.5 stroke). */
  name: IconName;
  /** 16 in controls, 14 in rows and buttons, 12 in chips. */
  size?: 16 | 14 | 12;
}

/** A decorative icon. It is hidden from screen readers: the control around it carries the name. */
export function Icon({ name, size = 16, className, ...rest }: IconProps) {
  return (
    <svg
      className={cx("w-ic", size !== 16 && `s${size}`, className)}
      viewBox="0 0 24 24"
      aria-hidden="true"
      // The markup is a constant from icons.ts, never user input.
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
      {...rest}
    />
  );
}

export interface ElementIconProps {
  /** An HTML tag name: "section", "h1", "img". Unknown and custom elements get the generic box. */
  tag: string;
  size?: 16 | 14 | 12;
}

/** The Lucide icon for an HTML element, for the Layers tree. */
export function ElementIcon({ tag, size = 14 }: ElementIconProps) {
  return (
    <svg
      className={cx("w-ic", size !== 16 && `s${size}`)}
      viewBox="0 0 24 24"
      aria-hidden="true"
      // The markup is a constant generated from the lucide package, never user input.
      dangerouslySetInnerHTML={{ __html: ELEMENT_ICONS[elementIcon(tag)] }}
    />
  );
}
