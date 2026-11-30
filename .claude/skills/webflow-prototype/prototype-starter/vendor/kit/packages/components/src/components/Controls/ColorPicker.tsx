import { useCallback, useRef, useState, type CSSProperties } from "react";
import { cx } from "../../lib/cx";
import { useControllable } from "../../lib/useControllable";
import { Button } from "../Button/Button";
import { Field } from "../Field/Field";
import { NumberField, normalizeHex } from "../Inputs/Inputs";
import { IconButton } from "../IconButton/IconButton";
import { Segmented } from "../Segmented/Segmented";
import { WithTooltip } from "../Overlays/Overlays";
import { Popover } from "../Shell/Shell";
import { Dot, type Tone } from "../Status/Status";
import {
  contrastRatio,
  detectFormat,
  formatColor,
  formatHex,
  hslToRgb,
  hsvToRgb,
  oklchToRgb,
  parseColor,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch,
  formatP3,
  p3InSrgb,
  p3ToSrgb,
  parseP3,
  srgbToP3,
  wcagLevel,
  type ColorFormat,
  type P3,
  type Hsva,
  type Rgba,
  type WcagLevel,
} from "./color";
import { arrowStep, dragHandlers, insetGradient, Track } from "./parts";
import { useP3Status, type P3Status } from "./p3Support";

/** One colour in a swatch group. A colour with a name is a variable. */
export interface ColorSwatch {
  /** A CSS colour: "#007AFF". */
  value: string;
  /** The variable's name, for variable swatches: "brand/blue". */
  name?: string;
}

/** A row of swatches under a heading: "Variables", "On this page", "Recent". */
export interface ColorSwatchGroup {
  label: string;
  colors: readonly ColorSwatch[];
}

export interface ColorPickerProps {
  /** A CSS colour. Pass this to control it from outside. */
  value?: string;
  /** The colour at first when the picker manages itself. */
  defaultValue?: string;
  /** Called with the colour written in the chosen format. */
  onValueChange?: (value: string) => void;
  /** How the colour is written. Pass this to control it from outside. */
  format?: ColorFormat;
  /** The format at first. Defaults to the format of the starting value. */
  defaultFormat?: ColorFormat;
  onFormatChange?: (format: ColorFormat) => void;
  /** Swatch groups, shown in order. Put project variables first. */
  swatches?: readonly ColorSwatchGroup[];
  /** Called with a variable's name when its swatch is clicked. Without it, the swatch just sets the colour. */
  onBindVariable?: (name: string) => void;
  /** The variable the value is bound to, shown as bound in the list. */
  bound?: string | null;
  /** The colour the value sits on, for the contrast check. Leave it out to hide the check. */
  background?: string;
  /** Called by "Save as variable" with the name typed and the colour. Leave it out to hide the button. */
  onSaveVariable?: (name: string, value: string) => void;
  /**
   * Whether this display shows Display P3. Detected (and kept up to date as the window moves between
   * displays) unless given here, for tests and documentation.
   */
  p3Support?: "supported" | "unsupported";
  /** Its name for screen readers. */
  label?: string;
  className?: string;
}

const FORMATS: { value: ColorFormat; label: string }[] = [
  { value: "hex", label: "Hex" },
  { value: "rgb", label: "RGB" },
  { value: "hsl", label: "HSL" },
  { value: "oklch", label: "OKLCH" },
  { value: "p3", label: "P3" },
];
const P3_TONE: Record<P3Status, Tone> = { supported: "ok", "no-display": "warn", "no-browser": "warn" };
/** Said in the panel; P3_TEXT says why in its tooltip. */
const P3_SHORT: Record<P3Status, string> = {
  supported: "P3 shown",
  "no-display": "P3 clipped",
  "no-browser": "P3 clipped",
};
const P3_TEXT: Record<P3Status, string> = {
  supported: "This display shows P3",
  "no-display": "This display can't show P3: colours outside sRGB look clipped here",
  "no-browser": "This browser can't show P3: colours outside sRGB look clipped here",
};
const HUES = ["1 0 0", "1 1 0", "0 1 0", "0 1 1", "0 0 1", "1 0 1", "1 0 0"];

type Space = "srgb" | "p3";
const spaceOf = (f: ColorFormat): Space => (f === "p3" ? "p3" : "srgb");

/**
 * A colour as channels 0–255 in a space: sRGB, or Display P3 (scaled to 0–255 so the same HSV maths drives
 * the square and sliders). Null when the text isn't a colour.
 */
function channelsIn(text: string, space: Space): Rgba | null {
  if (space === "srgb") return parseColor(text);
  const srgb = parseColor(text);
  const p3 = parseP3(text) ?? (srgb && srgbToP3(srgb));
  return p3 && { r: p3.r * 255, g: p3.g * 255, b: p3.b * 255, a: p3.a };
}

/** What an HSV position means in a space: the sRGB colour (clipped), its P3 form, and if it fits sRGB. */
function decode(hsv: Hsva, space: Space): { srgb: Rgba; p3: P3; outside: boolean } {
  const ch = hsvToRgb(hsv);
  if (space === "srgb") return { srgb: ch, p3: srgbToP3(ch), outside: false };
  const p3 = { r: ch.r / 255, g: ch.g / 255, b: ch.b / 255, a: ch.a };
  return { srgb: p3ToSrgb(p3), p3, outside: !p3InSrgb(p3) };
}

const encode = (hsv: Hsva, f: ColorFormat) => {
  const d = decode(hsv, spaceOf(f));
  return f === "p3" ? formatP3(d.p3) : formatColor(d.srgb, f);
};

/** A chip's fill: an sRGB fallback, plus the P3 value itself where the browser can draw it. */
function chipVars(value: string): CSSProperties {
  const srgb = parseColor(value);
  return {
    "--w-cp-c": srgb ? formatColor(srgb, "rgb") : value,
    "--w-cp-c-p3": parseP3(value) ? value : undefined,
  } as CSSProperties;
}
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
const LEVEL_TONE: Record<WcagLevel, Tone> = { AAA: "ok", AA: "ok", "AA large": "warn", Fails: "err" };
/** What the level means, in its tooltip, where the level's name doesn't say it. */
const LEVEL_TEXT: Partial<Record<WcagLevel, string>> = { "AA large": "AA for large text only" };

interface EyeDropperLike {
  open: () => Promise<{ sRGBHex: string }>;
}
/** The browser's EyeDropper, where there is one (Chromium). */
function eyeDropper(): (new () => EyeDropperLike) | undefined {
  return typeof window === "undefined"
    ? undefined
    : (window as unknown as { EyeDropper?: new () => EyeDropperLike }).EyeDropper;
}

/**
 * A colour picker panel, Figma-like, to put inside a Popover: a saturation and brightness square, hue and
 * alpha sliders, an eyedropper, a field per channel in Hex, RGB, HSL, OKLCH or Display P3, swatch groups, a
 * contrast check against the background and "Save as variable". In P3 the square and sliders cover the P3
 * gamut, and the picker says when a colour falls outside sRGB and whether this display can show P3.
 */
export function ColorPicker({
  value,
  defaultValue = "#000000",
  onValueChange,
  format: formatProp,
  defaultFormat,
  onFormatChange,
  swatches = [],
  onBindVariable,
  bound,
  background,
  onSaveVariable,
  p3Support,
  label = "Colour",
  className,
}: ColorPickerProps) {
  const [text, setText] = useControllable(value, defaultValue, onValueChange);
  const [format, setFormat] = useControllable(
    formatProp,
    defaultFormat ?? detectFormat(text) ?? "hex",
    onFormatChange,
  );
  // The picker works in HSV so the hue survives greys and black. It is re-read only when the value
  // changes from outside, not when it is the value the picker itself just sent.
  // In P3 the HSV is over P3 channels, so the square reaches colours sRGB can't.
  const space = spaceOf(format);
  const [hsv, setHsv] = useState<Hsva>(() => rgbToHsv(channelsIn(text, space) ?? BLACK));
  const [seen, setSeen] = useState(text);
  if (text !== seen) {
    setSeen(text);
    const parsed = channelsIn(text, space);
    if (parsed) setHsv(rgbToHsv(parsed, hsv.h));
  }
  const p3Status = useP3Status(p3Support);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [hexDraft, setHexDraft] = useState<string | null>(null);

  const current = decode(hsv, space);
  const rgba = current.srgb;
  const emit = (next: Hsva, f: ColorFormat = format) => {
    const out = encode(next, f);
    setHsv(next);
    setSeen(out);
    setText(out);
  };
  /** Sets an sRGB colour; only the sRGB formats' fields call this. */
  const emitRgb = (next: Rgba, keepHue = hsv.h) => emit(rgbToHsv(next, keepHue));
  const emitP3 = (next: P3) =>
    emit(rgbToHsv({ r: next.r * 255, g: next.g * 255, b: next.b * 255, a: next.a }, hsv.h));
  const setFrom = (css: string) => {
    const parsed = channelsIn(css, space);
    if (parsed) emit(rgbToHsv(parsed, hsv.h));
  };
  const switchFormat = (f: ColorFormat) => {
    setFormat(f);
    setHexDraft(null);
    const to = spaceOf(f);
    if (to === space) return emit(hsv, f);
    // Carry the colour across: sRGB into P3 is exact; P3 into sRGB is clipped.
    const p = to === "p3" ? current.p3 : current.srgb;
    const ch = to === "p3" ? { r: p.r * 255, g: p.g * 255, b: p.b * 255, a: p.a } : p;
    emit(rgbToHsv(ch, hsv.h), f);
  };

  const hue = decode({ h: hsv.h, s: 100, v: 100, a: 1 }, space);
  const hueColor = formatHex(hue.srgb);
  const solid = formatHex({ ...rgba, a: 1 });
  const inP3 = space === "p3";
  const solidP3 = inP3 ? formatP3({ ...current.p3, a: 1 }) : undefined;
  const fills = {
    "--w-cp-hue": hueColor,
    "--w-cp-hue-p3": inP3 ? formatP3(hue.p3) : undefined,
    "--w-cp-solid": solid,
    "--w-cp-solid-p3": solidP3,
    "--w-cp-fill": formatColor(rgba, "rgb"),
    "--w-cp-fill-p3": inP3 ? formatP3(current.p3) : undefined,
  } as CSSProperties;
  const Dropper = eyeDropper();

  const bg = background ? parseColor(background) : null;
  const ratio = bg ? contrastRatio(rgba, bg) : null;
  const level = ratio === null ? null : wcagLevel(ratio);

  const saveVariable = () => {
    const n = name.trim();
    if (!n) return;
    onSaveVariable?.(n, encode(hsv, format));
    setNaming(false);
    setName("");
  };

  const hsl = rgbToHsl(rgba);
  const ok = rgbToOklch(rgba);

  return (
    <div className={cx("w-cp", className)} role="group" aria-label={label} style={fills}>
      <span
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s)}
        aria-valuetext={`Saturation ${Math.round(hsv.s)}%, brightness ${Math.round(hsv.v)}%`}
        className="w-cp-square"
        onKeyDown={(e) => {
          const step = arrowStep(e);
          if (!step) return;
          e.preventDefault();
          const fit = (n: number) => Math.max(0, Math.min(100, n));
          emit({ ...hsv, s: fit(hsv.s + step.dx), v: fit(hsv.v + step.dy) });
        }}
        {...dragHandlers(({ x, y }) => emit({ ...hsv, s: x * 100, v: (1 - y) * 100 }))}
      >
        <b style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%` }} />
      </span>

      <div className="w-cp-sliders">
        {Dropper && (
          <IconButton
            icon="pipette"
            label="Pick a colour from the screen"
            onClick={async () => {
              try {
                const { sRGBHex } = await new Dropper().open();
                setFrom(sRGBHex);
              } catch {
                // Cancelled with Escape: nothing to do.
              }
            }}
          />
        )}
        <div className="w-cp-tracks">
          <Track
            label="Hue"
            value={hsv.h}
            max={360}
            valueText={`${Math.round(hsv.h)} degrees`}
            background={insetGradient(["#f00", "#ff0", "#0f0", "#0ff", "#00f", "#f0f", "#f00"])}
            backgroundP3={inP3 ? insetGradient(HUES.map((c) => `color(display-p3 ${c})`)) : undefined}
            className="w-cp-huetrack"
            onChange={(h) => emit({ ...hsv, h })}
          />
          <Track
            label="Alpha"
            className="w-cp-alpha"
            value={hsv.a * 100}
            max={100}
            valueText={`${Math.round(hsv.a * 100)}%`}
            background={insetGradient(["transparent", solid])}
            backgroundP3={solidP3 && insetGradient(["transparent", solidP3])}
            onChange={(a) => emit({ ...hsv, a: a / 100 })}
          />
        </div>
        <span className="w-cp-preview" aria-hidden="true">
          <i />
        </span>
      </div>

      <Segmented
        label="Colour format"
        variant="full"
        options={FORMATS}
        value={format}
        onValueChange={switchFormat}
      />

      {inP3 && (
        <div className="w-cp-p3" aria-live="polite">
          <WithTooltip text={P3_TEXT[p3Status]} wide>
            <div className="ln">
              <Dot tone={P3_TONE[p3Status]} />
              <span aria-hidden>{P3_SHORT[p3Status]}</span>
              <span className="w-cp-sr">{P3_TEXT[p3Status]}</span>
            </div>
          </WithTooltip>
          {current.outside && (
            <div className="ln">
              <Dot tone="warn" />
              <span>
                Outside sRGB. Shown as <code>{solid}</code> in sRGB
              </span>
            </div>
          )}
        </div>
      )}

      <div className="w-cp-channels">
        {format === "hex" && (
          <Field
            bare
            mono
            className="w-cp-hex"
            aria-label="Hex"
            spellCheck={false}
            value={hexDraft ?? formatHex({ ...rgba, a: 1 })}
            onChange={(e) => setHexDraft(e.target.value)}
            onBlur={() => {
              if (hexDraft !== null) setFrom(hexDraft.trim().startsWith("#") ? hexDraft : `#${hexDraft}`);
              setHexDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              else if (e.key === "Escape" && hexDraft !== null) {
                e.stopPropagation();
                setHexDraft(null);
              }
            }}
          />
        )}
        {format === "rgb" &&
          (["r", "g", "b"] as const).map((ch) => (
            <NumberField
              key={ch}
              label={{ r: "Red", g: "Green", b: "Blue" }[ch]}
              prefix={ch.toUpperCase()}
              min={0}
              max={255}
              value={Math.round(rgba[ch])}
              onValueChange={(n) => emitRgb({ ...rgba, [ch]: n })}
            />
          ))}
        {format === "hsl" && (
          <>
            <NumberField
              label="Hue"
              prefix="H"
              min={0}
              max={360}
              value={Math.round(hsl.s === 0 ? hsv.h : hsl.h)}
              onValueChange={(h) => emitRgb(hslToRgb({ ...hsl, h }), h)}
            />
            <NumberField
              label="Saturation"
              prefix="S"
              min={0}
              max={100}
              value={Math.round(hsl.s)}
              onValueChange={(s) => emitRgb(hslToRgb({ ...hsl, h: hsv.h, s }))}
            />
            <NumberField
              label="Lightness"
              prefix="L"
              min={0}
              max={100}
              value={Math.round(hsl.l)}
              onValueChange={(l) => emitRgb(hslToRgb({ ...hsl, h: hsv.h, l }))}
            />
          </>
        )}
        {format === "p3" &&
          (["r", "g", "b"] as const).map((ch) => (
            <NumberField
              key={ch}
              label={{ r: "P3 red", g: "P3 green", b: "P3 blue" }[ch]}
              prefix={ch.toUpperCase()}
              min={0}
              max={1}
              step={0.001}
              value={Number(current.p3[ch].toFixed(3))}
              onValueChange={(n) => emitP3({ ...current.p3, [ch]: n })}
            />
          ))}
        {format === "oklch" && (
          <>
            <NumberField
              label="Lightness"
              prefix="L"
              min={0}
              max={100}
              step={0.1}
              value={Number((ok.l * 100).toFixed(1))}
              onValueChange={(l) => emitRgb(oklchToRgb({ ...ok, l: l / 100 }))}
            />
            <NumberField
              label="Chroma"
              prefix="C"
              min={0}
              max={0.4}
              step={0.001}
              value={Number(ok.c.toFixed(3))}
              onValueChange={(c) => emitRgb(oklchToRgb({ ...ok, c }))}
            />
            <NumberField
              label="Hue"
              prefix="H"
              min={0}
              max={360}
              step={0.1}
              value={Number(ok.h.toFixed(1))}
              onValueChange={(h) => emitRgb(oklchToRgb({ ...ok, h }))}
            />
          </>
        )}
        <NumberField
          label="Alpha"
          className="w-cp-a"
          unit="%"
          min={0}
          max={100}
          value={Math.round(hsv.a * 100)}
          onValueChange={(a) => emit({ ...hsv, a: a / 100 })}
        />
      </div>

      {ratio !== null && level && (
        <div className="w-cp-contrast" aria-live="polite">
          <Dot tone={LEVEL_TONE[level]} />
          {LEVEL_TEXT[level] ? (
            <WithTooltip text={LEVEL_TEXT[level]}>
              <span className="lv" aria-hidden>
                {level}
              </span>
              <span className="w-cp-sr">{LEVEL_TEXT[level]}</span>
            </WithTooltip>
          ) : (
            <span className="lv">{level}</span>
          )}
          <span className="ratio" title={`Contrast against ${background}`}>
            {ratio.toFixed(2)}:1<span className="w-cp-sr"> against {background}</span>
          </span>
        </div>
      )}

      {swatches.map((group) => {
        const named = group.colors.filter((c) => c.name);
        const plain = group.colors.filter((c) => !c.name);
        return (
          <div key={group.label} className="w-cp-group" role="group" aria-label={group.label}>
            <div className="w-cp-gl">{group.label}</div>
            {named.map((c) => (
              // eslint-disable-next-line no-restricted-syntax -- a ColorPicker swatch: a named colour (variable) chip, drawn with its alpha checkerboard
              <button
                data-w-part="swatch"
                key={c.name}
                type="button"
                className={cx("w-cp-var", c.name === bound && "on")}
                aria-current={c.name === bound ? "true" : undefined}
                aria-label={`${c.name}, ${c.value}${c.name === bound ? ", bound" : ""}`}
                onClick={() => (onBindVariable ? onBindVariable(c.name as string) : setFrom(c.value))}
              >
                <span className="w-cp-chip" style={chipVars(c.value)} />
                <span className="nm">{c.name}</span>
                <span className="val">{c.value}</span>
              </button>
            ))}
            {plain.length > 0 && (
              <div className="w-cp-swatches">
                {plain.map((c, i) => (
                  // eslint-disable-next-line no-restricted-syntax -- a ColorPicker swatch: a colour chip, drawn with its alpha checkerboard
                  <button
                    data-w-part="swatch"
                    key={`${c.value}-${i}`}
                    type="button"
                    className="w-cp-sw"
                    aria-label={c.value}
                    title={c.value}
                    onClick={() => setFrom(c.value)}
                  >
                    <span className="w-cp-chip" style={chipVars(c.value)} />
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {onSaveVariable &&
        (naming ? (
          <div className="w-cp-save">
            <Field
              bare
              // The field appears because the person asked for it, so it takes focus.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              aria-label="Variable name"
              placeholder="Variable name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveVariable();
                else if (e.key === "Escape") {
                  e.stopPropagation();
                  setNaming(false);
                }
              }}
            />
            <Button size="sm" variant="primary" disabled={!name.trim()} onClick={saveVariable}>
              Save
            </Button>
            <IconButton icon="close" size="sm" label="Cancel" onClick={() => setNaming(false)} />
          </div>
        ) : (
          <Button size="sm" variant="ghost" icon="plus" onClick={() => setNaming(true)}>
            Save as variable
          </Button>
        ))}
    </div>
  );
}

export interface ColorPickerFieldProps extends Omit<ColorPickerProps, "label" | "className"> {
  /** What the field sets, for screen readers and the popover: "Fill". */
  label: string;
  disabled?: boolean;
  className?: string;
}

/**
 * A colour field: a swatch that opens the colour picker in a popover, and the value as text you can type.
 * Typed text that isn't a colour is put back.
 */
export function ColorPickerField({
  label,
  value,
  defaultValue = "#000000",
  onValueChange,
  disabled,
  className,
  ...picker
}: ColorPickerFieldProps) {
  const [current, setCurrent] = useControllable(value, defaultValue, onValueChange);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const commit = () => {
    // A colour as typed; or hex without its "#" ("0af"), as the old ColorField took it.
    const next = draft === null ? null : parseColor(draft) ? draft.trim() : normalizeHex(draft);
    if (next) setCurrent(next);
    setDraft(null);
  };
  return (
    <>
      <Field
        bare
        className={cx("w-cp-field", className)}
        leading={
          // eslint-disable-next-line no-restricted-syntax -- the ColorPicker swatch that opens the picker, drawn with its alpha checkerboard; a Field has no part for it
          <button
            data-w-part="swatch"
            ref={chip}
            type="button"
            className="w-cp-sw"
            disabled={disabled}
            aria-label={`${label}: ${current}. Open the colour picker`}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <span className="w-cp-chip" style={chipVars(current)} />
          </button>
        }
        aria-label={label}
        spellCheck={false}
        disabled={disabled}
        value={draft ?? current}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          else if (e.key === "Escape") setDraft(null);
          else if (e.key === "ArrowDown" && e.altKey) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      />
      {open && (
        <Popover anchor={chip} label={`${label} colour`} onClose={close}>
          <ColorPicker {...picker} label={label} value={current} onValueChange={setCurrent} />
        </Popover>
      )}
    </>
  );
}
