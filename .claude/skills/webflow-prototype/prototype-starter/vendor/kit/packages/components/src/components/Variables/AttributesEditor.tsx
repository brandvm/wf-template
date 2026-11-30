import { useState } from "react";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { Field } from "../Field/Field";
import { IconButton } from "../IconButton/IconButton";
import { Combobox } from "../Inputs/Inputs";
import { Switch } from "../Switch/Switch";

export interface Attribute {
  name: string;
  /** Text, or true/false for an attribute that is only present or absent (hidden, defer). */
  value: string | boolean;
}

/** Attributes that are only present or absent. They get a switch instead of a text value. */
export const BOOLEAN_ATTRIBUTES = new Set([
  "hidden",
  "inert",
  "disabled",
  "required",
  "readonly",
  "checked",
  "selected",
  "multiple",
  "open",
  "async",
  "defer",
  "autoplay",
  "controls",
  "loop",
  "muted",
  "playsinline",
  "novalidate",
  "autofocus",
  "download",
  "itemscope",
]);

/** Common names offered as you type. */
export const ATTRIBUTE_SUGGESTIONS = [
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-hidden",
  "aria-expanded",
  "aria-controls",
  "aria-current",
  "aria-live",
  "role",
  "title",
  "tabindex",
  "lang",
  "dir",
  "data-",
  "target",
  "rel",
  "loading",
  "decoding",
  "fetchpriority",
  "alt",
  "width",
  "height",
  "sizes",
  "srcset",
  "hidden",
  "inert",
  "translate",
  "itemprop",
  "itemscope",
  "itemtype",
];

/** Names that have their own home elsewhere, with where to set them instead. */
export const RESERVED_ATTRIBUTES: Readonly<Record<string, string>> = {
  class: "Set classes in the Classes section",
  style: "Set styles in the Style panel",
  id: "Set the ID in Element settings",
};

/** Why an attribute name can't be used, or null. */
export function checkAttribute(
  list: readonly Attribute[],
  index: number,
  reserved: Readonly<Record<string, string>> = RESERVED_ATTRIBUTES,
): string | null {
  const name = (list[index]?.name ?? "").trim().toLowerCase();
  if (!name) return null;
  if (reserved[name]) return reserved[name];
  if (!/^[a-z_:][-a-z0-9_:.]*$/.test(name))
    return "Use letters, digits and - _ : . (and start with a letter)";
  if (name === "data-" || name.endsWith("-")) return "Finish the name";
  if (list.some((a, i) => i !== index && a.name.trim().toLowerCase() === name))
    return "This attribute is already set";
  return null;
}

export interface AttributesEditorProps {
  attributes: readonly Attribute[];
  onChange: (attributes: readonly Attribute[]) => void;
  /** Names to refuse, with the reason. */
  reserved?: Readonly<Record<string, string>>;
}

/**
 * Custom attributes on an element, as name and value rows. Names are suggested as you type (aria-*, data-*,
 * loading…); reserved names are refused with where to set them instead; on/off attributes get a switch.
 */
export function AttributesEditor({
  attributes,
  onChange,
  reserved = RESERVED_ATTRIBUTES,
}: AttributesEditorProps) {
  // The row just added gets focus.
  const [fresh, setFresh] = useState<number | null>(null);
  const set = (i: number, change: Partial<Attribute>) =>
    onChange(attributes.map((a, j) => (j === i ? { ...a, ...change } : a)));
  return (
    <div className="w-attrs">
      {attributes.length === 0 && <p className="none">No custom attributes</p>}
      {attributes.map((a, i) => {
        const error = checkAttribute(attributes, i, reserved);
        const isBool = BOOLEAN_ATTRIBUTES.has(a.name.trim().toLowerCase());
        return (
          <div key={i} className="w-attr-row">
            <div className="name" data-fresh={fresh === i ? "" : undefined}>
              <Combobox
                size="sm"
                label={`Attribute ${i + 1} name`}
                options={ATTRIBUTE_SUGGESTIONS}
                value={a.name}
                placeholder="name"
                onValueChange={(name) =>
                  set(i, {
                    name,
                    value: BOOLEAN_ATTRIBUTES.has(name.trim().toLowerCase())
                      ? a.value === "" || a.value === true
                      : typeof a.value === "boolean"
                        ? ""
                        : a.value,
                  })
                }
              />
            </div>
            <div className="value">
              {isBool ? (
                <Switch
                  label={`${a.name} on`}
                  checked={a.value === true}
                  onCheckedChange={(on) => set(i, { value: on })}
                />
              ) : (
                <Field
                  size="sm"
                  mono
                  aria-label={`${a.name || `Attribute ${i + 1}`} value`}
                  placeholder="value"
                  value={String(a.value)}
                  spellCheck={false}
                  onChange={(e) => set(i, { value: e.target.value })}
                />
              )}
            </div>
            <IconButton
              icon="trash-2"
              size="sm"
              label={`Remove ${a.name || `attribute ${i + 1}`}`}
              onClick={() => onChange(attributes.filter((_, j) => j !== i))}
            />
            {error && (
              <div className="err" role="alert">
                <Icon name="circle-alert" size={12} />
                {error}
              </div>
            )}
          </div>
        );
      })}
      <Button
        size="sm"
        variant="ghost"
        icon="plus"
        onClick={() => {
          setFresh(attributes.length);
          onChange([...attributes, { name: "", value: "" }]);
          requestAnimationFrame(() =>
            document.querySelector<HTMLInputElement>(".w-attr-row .name[data-fresh] input")?.focus(),
          );
        }}
      >
        Add attribute
      </Button>
    </div>
  );
}
