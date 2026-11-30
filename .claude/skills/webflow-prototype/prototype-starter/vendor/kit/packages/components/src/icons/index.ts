// Every icon Icon can draw: the hand-picked set (icons.ts), more taken straight from Lucide (more.ts), and the brand
// marks of the services Weftly works with (brands.ts). When a name is in both Lucide sets, the hand-picked one wins.
import { BRAND_ICONS } from "./brands";
import { ICONS as BASE } from "./icons";
import { MORE_ICONS } from "./more";

export const ICONS = { ...MORE_ICONS, ...BASE, ...BRAND_ICONS };
/** The brand marks: filled glyphs, not strokes. */
export type BrandIconName = keyof typeof BRAND_ICONS;
export type IconName = keyof typeof ICONS;
