import {
  BindableField,
  BoxModel,
  ColorPickerField,
  Combobox,
  Field,
  List,
  NumberField,
  Segmented,
  Select,
  Slider,
  Swatch,
  Switch,
  TextArea,
  type BindSource,
  cx,
} from "@weftly/components";

/* ---------- Spacing ---------- */

export interface Sides {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface Spacing {
  margin: Sides;
  padding: Sides;
}

export interface SpacingEditorProps {
  value: Spacing;
  onChange: (value: Spacing) => void;
  /** The content size, shown in the middle: "1200 × 508". */
  size?: string;
}

/** Margin and padding as an editable box model. Type a number, or use the arrow keys (Shift for 10). */
export function SpacingEditor({ value, onChange, size = "" }: SpacingEditorProps) {
  const tuple = (s: Sides) => [s.top, s.right, s.bottom, s.left] as const;
  const sides = (t: readonly number[]): Sides => ({
    top: t[0] ?? 0,
    right: t[1] ?? 0,
    bottom: t[2] ?? 0,
    left: t[3] ?? 0,
  });
  return (
    <BoxModel
      editable
      label="Spacing"
      margin={tuple(value.margin)}
      padding={tuple(value.padding)}
      size={size}
      onChange={(next) => onChange({ margin: sides(next.margin), padding: sides(next.padding) })}
    />
  );
}

/* ---------- Layout ---------- */

export interface Layout {
  display: "block" | "flex" | "grid";
  direction: "row" | "column";
  align: "start" | "center" | "end" | "stretch";
  justify: "start" | "center" | "end" | "between";
  gap: number;
  /** Grid only. */
  columns: number;
}

export interface LayoutEditorProps {
  value: Layout;
  onChange: (value: Layout) => void;
}

/** How an element lays out its children: block, flex or grid, with the controls that apply to each. */
export function LayoutEditor({ value, onChange }: LayoutEditorProps) {
  const set = <K extends keyof Layout>(key: K, v: Layout[K]) => onChange({ ...value, [key]: v });
  const row = value.direction === "row";
  return (
    <div className="we-props">
      <span>Display</span>
      <Segmented
        label="Display"
        variant="full"
        value={value.display}
        onValueChange={(v) => set("display", v)}
        options={[
          { value: "block", label: "Block" },
          { value: "flex", label: "Flex" },
          { value: "grid", label: "Grid" },
        ]}
      />
      {value.display === "flex" && (
        <>
          <span>Direction</span>
          <Segmented
            label="Direction"
            variant="full"
            value={value.direction}
            onValueChange={(v) => set("direction", v)}
            options={[
              { value: "row", label: "Row", icon: "arrow-right" },
              { value: "column", label: "Column", icon: "arrow-down" },
            ]}
          />
          <span>Align</span>
          <Segmented
            label={row ? "Align vertically" : "Align horizontally"}
            variant="icons"
            value={value.align}
            onValueChange={(v) => set("align", v)}
            options={[
              { value: "start", icon: "align-start-vertical", title: "Start" },
              { value: "center", icon: "align-center-vertical", title: "Center" },
              { value: "end", icon: "align-end-vertical", title: "End" },
              { value: "stretch", icon: "stretch-vertical", title: "Stretch" },
            ]}
          />
          <span>Justify</span>
          <Segmented
            label={row ? "Justify horizontally" : "Justify vertically"}
            variant="icons"
            value={value.justify}
            onValueChange={(v) => set("justify", v)}
            options={[
              { value: "start", icon: "align-horizontal-justify-start", title: "Start" },
              { value: "center", icon: "align-horizontal-justify-center", title: "Center" },
              { value: "end", icon: "align-horizontal-justify-end", title: "End" },
              { value: "between", icon: "align-horizontal-space-between", title: "Space between" },
            ]}
          />
        </>
      )}
      {value.display === "grid" && (
        <>
          <span>Columns</span>
          <NumberField
            label="Columns"
            value={value.columns}
            onValueChange={(v) => set("columns", v)}
            min={1}
            max={12}
          />
        </>
      )}
      {value.display !== "block" && (
        <>
          <span>Gap</span>
          <NumberField label="Gap" value={value.gap} onValueChange={(v) => set("gap", v)} min={0} unit="px" />
        </>
      )}
    </div>
  );
}

/* ---------- Tokens ---------- */

export interface DesignToken {
  /** The token's name: "brand/blue". */
  name: string;
  /** Its value: a hex colour. */
  value: string;
}

export interface TokenFillProps {
  /** A hex colour, or a token's name. */
  value: string;
  onChange: (value: string) => void;
  tokens: readonly DesignToken[];
  /** What the colour is for: "Text colour". */
  label: string;
}

/**
 * A colour that is either one of the project's tokens or a one-off value. Picking a token keeps the element
 * in step with the design system; "Custom" detaches it.
 */
export function TokenFill({ value, onChange, tokens, label }: TokenFillProps) {
  const token = tokens.find((t) => t.name === value);
  const CUSTOM = "Custom";
  return (
    <div className="we-fill">
      <Select
        label={`${label} token`}
        options={[...tokens.map((t) => t.name), CUSTOM]}
        value={token ? token.name : CUSTOM}
        onValueChange={(name) => {
          const picked = tokens.find((t) => t.name === name);
          // Going custom starts from the token's own colour, so nothing jumps.
          onChange(picked ? picked.name : (token?.value ?? value));
        }}
      />
      {token ? (
        <span className="chip" title={token.value}>
          <Swatch color={token.value} />
          {token.value}
        </span>
      ) : (
        <ColorPickerField label={label} value={value} onValueChange={onChange} />
      )}
    </div>
  );
}

/* ---------- Typography ---------- */

export interface Typography {
  family: string;
  weight: "400" | "500" | "600" | "700";
  size: number;
  lineHeight: number;
  align: "left" | "center" | "right" | "justify";
  /** A hex colour, or a token's name. */
  color: string;
}

export interface TypographyEditorProps {
  value: Typography;
  onChange: (value: Typography) => void;
  /** The font families the project has. */
  families: readonly string[];
  tokens: readonly DesignToken[];
}

const WEIGHTS = { "400": "Regular", "500": "Medium", "600": "Semibold", "700": "Bold" } as const;

/** Font, weight, size, line height, alignment and colour. */
export function TypographyEditor({ value, onChange, families, tokens }: TypographyEditorProps) {
  const set = <K extends keyof Typography>(key: K, v: Typography[K]) => onChange({ ...value, [key]: v });
  return (
    <div className="we-props">
      <span>Font</span>
      <Combobox
        label="Font family"
        options={families}
        value={value.family}
        onValueChange={(v) => set("family", v)}
      />
      <span>Weight</span>
      <Select
        label="Weight"
        options={Object.values(WEIGHTS)}
        value={WEIGHTS[value.weight]}
        onValueChange={(name) => {
          const hit = (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).find((k) => WEIGHTS[k] === name);
          if (hit) set("weight", hit);
        }}
      />
      <span>Size</span>
      <div className="pair">
        <NumberField
          label="Font size"
          prefix="Size"
          value={value.size}
          onValueChange={(v) => set("size", v)}
          min={1}
          unit="px"
        />
        <NumberField
          label="Line height"
          prefix="Line"
          value={value.lineHeight}
          onValueChange={(v) => set("lineHeight", v)}
          min={0.5}
          max={4}
          step={0.05}
        />
      </div>
      <span>Align</span>
      <Segmented
        label="Text align"
        variant="icons"
        value={value.align}
        onValueChange={(v) => set("align", v)}
        options={[
          { value: "left", icon: "align-left", title: "Left" },
          { value: "center", icon: "align-center", title: "Center" },
          { value: "right", icon: "align-right", title: "Right" },
          { value: "justify", icon: "align-justify", title: "Justify" },
        ]}
      />
      <span>Colour</span>
      <TokenFill label="Text colour" value={value.color} onChange={(v) => set("color", v)} tokens={tokens} />
    </div>
  );
}

/* ---------- Border and effects ---------- */

export interface Border {
  width: number;
  radius: number;
  /** A hex colour, or a token's name. */
  color: string;
}

/** Border width, corner radius and colour. */
export function BorderEditor({
  value,
  onChange,
  tokens,
}: {
  value: Border;
  onChange: (value: Border) => void;
  tokens: readonly DesignToken[];
}) {
  return (
    <div className="we-props">
      <span>Border</span>
      <div className="pair">
        <NumberField
          label="Border width"
          prefix="W"
          value={value.width}
          onValueChange={(width) => onChange({ ...value, width })}
          min={0}
          unit="px"
        />
        <NumberField
          label="Corner radius"
          prefix="R"
          value={value.radius}
          onValueChange={(radius) => onChange({ ...value, radius })}
          min={0}
          unit="px"
        />
      </div>
      {value.width > 0 && (
        <>
          <span>Colour</span>
          <TokenFill
            label="Border colour"
            value={value.color}
            onChange={(color) => onChange({ ...value, color })}
            tokens={tokens}
          />
        </>
      )}
    </div>
  );
}

export interface Effects {
  /** 0 to 100. */
  opacity: number;
  shadow: "None" | "Small" | "Medium" | "Large";
}

/** Opacity and shadow. */
export function EffectsEditor({ value, onChange }: { value: Effects; onChange: (value: Effects) => void }) {
  return (
    <div className="we-props">
      <span>Opacity</span>
      <div className="pair">
        <Slider
          label="Opacity"
          value={value.opacity}
          onValueChange={(opacity) => onChange({ ...value, opacity })}
        />
        <span className="pct">{value.opacity}%</span>
      </div>
      <span>Shadow</span>
      <Select
        label="Shadow"
        options={["None", "Small", "Medium", "Large"] as const}
        value={value.shadow}
        onValueChange={(shadow) => onChange({ ...value, shadow })}
      />
    </div>
  );
}

/* ---------- Props form ---------- */

/** One prop of a component, as the form needs to know it. */
export type PropSchema =
  | { name: string; type: "string"; label?: string; description?: string; multiline?: boolean }
  | {
      name: string;
      type: "number";
      label?: string;
      description?: string;
      min?: number;
      max?: number;
      unit?: string;
    }
  | { name: string; type: "boolean"; label?: string; description?: string }
  | { name: string; type: "enum"; label?: string; description?: string; options: readonly string[] }
  | { name: string; type: "color"; label?: string; description?: string };

export type PropValue = string | number | boolean;

export interface PropsFormProps {
  schema: readonly PropSchema[];
  values: Readonly<Record<string, PropValue>>;
  onChange: (name: string, value: PropValue) => void;
  /** Variables, content fields and page fields a prop can be bound to. Adds a binding dot to every row. */
  sources?: readonly BindSource[];
  /** Which prop is bound to which source: prop name → source id. */
  bindings?: Readonly<Record<string, string>>;
  /** Called when a prop is bound (a source id) or detached (null). */
  onBind?: (name: string, source: string | null) => void;
}

const BIND_TYPE: Record<PropSchema["type"], BindSource["type"]> = {
  string: "string",
  number: "number",
  boolean: "boolean",
  enum: "string",
  color: "color",
};

/**
 * A form built from a component's props: text for strings, a number field for numbers, a switch for
 * booleans, a segmented control or select for a fixed set, a colour field for colours. Given `sources`,
 * each row can also be bound to a variable, a content field or a page field, and then shows it in purple.
 */
export function PropsForm({ schema, values, onChange, sources, bindings = {}, onBind }: PropsFormProps) {
  return (
    <div className="we-props">
      {schema.flatMap((p) => {
        const label = p.label ?? p.name;
        const v = values[p.name];
        const control =
          p.type === "string" ? (
            p.multiline ? (
              <TextArea
                aria-label={label}
                value={String(v ?? "")}
                onChange={(e) => onChange(p.name, e.target.value)}
              />
            ) : (
              <Field
                aria-label={label}
                value={String(v ?? "")}
                onChange={(e) => onChange(p.name, e.target.value)}
              />
            )
          ) : p.type === "number" ? (
            <NumberField
              label={label}
              value={Number(v ?? 0)}
              onValueChange={(n) => onChange(p.name, n)}
              min={p.min}
              max={p.max}
              unit={p.unit}
            />
          ) : p.type === "boolean" ? (
            <Switch label={label} checked={Boolean(v)} onCheckedChange={(on) => onChange(p.name, on)} />
          ) : p.type === "color" ? (
            <ColorPickerField
              label={label}
              value={String(v ?? "#000000")}
              onValueChange={(c) => onChange(p.name, c)}
            />
          ) : p.options.length <= 3 ? (
            <Segmented
              label={label}
              variant="full"
              value={String(v ?? p.options[0])}
              onValueChange={(o) => onChange(p.name, o)}
              options={p.options.map((o) => ({ value: o, label: o }))}
            />
          ) : (
            <Select
              label={label}
              options={p.options}
              value={String(v ?? p.options[0])}
              onValueChange={(o) => onChange(p.name, o)}
            />
          );
        return [
          <span key={`${p.name}-k`} title={p.description}>
            {label}
          </span>,
          <div key={`${p.name}-v`} className={cx(p.type === "boolean" && !sources && "end")}>
            {sources ? (
              <BindableField
                label={label}
                type={BIND_TYPE[p.type]}
                bound={bindings[p.name] ?? null}
                onBind={(id) => onBind?.(p.name, id)}
                sources={sources}
              >
                {control}
              </BindableField>
            ) : (
              control
            )}
          </div>,
        ];
      })}
    </div>
  );
}

/* ---------- History ---------- */

export interface HistoryEntry {
  id: string;
  /** What was done: "Changed padding". */
  label: string;
  /** When: "2 min ago". */
  time?: string;
}

export interface HistoryListProps {
  /** Oldest first. */
  entries: readonly HistoryEntry[];
  /** The index of the state the page is in now. Entries after it have been undone. */
  current: number;
  /** Called with the index to go back or forward to. */
  onJump: (index: number) => void;
}

/** The undo list. Click any step to go back to it; the steps after it are dimmed until you redo. */
export function HistoryList({ entries, current, onJump }: HistoryListProps) {
  return (
    <List
      label="History"
      className="we-history"
      selectOn="activate"
      value={entries[current]?.id ?? ""}
      onActivate={(id) => onJump(entries.findIndex((e) => e.id === id))}
      items={entries.map((entry, i) => ({
        id: entry.id,
        name: entry.label,
        icon: i > current ? "redo-2" : i === current ? "circle-dot" : "undo-2",
        hint: entry.time,
        className: i > current ? "undone" : undefined,
      }))}
    />
  );
}
