// The public surface of @weftly/components. Import from here, never from a component's own file.
export {
  WeftlyProvider,
  useKeyboardModality,
  DENSITIES,
  type Density,
  type WeftlyProviderProps,
} from "./lib/WeftlyProvider";
export { cx } from "./lib/cx";
export { useLayer, useAnyLayerOpen, onLayersChange, openLayerCount } from "./lib/layers";

export { ICONS, type IconName } from "./icons/index";
export { Icon, ElementIcon, type IconProps, type ElementIconProps } from "./components/Icon/Icon";
export { ELEMENT_ICONS, ELEMENT_TAGS, elementIcon, type ElementIconName } from "./icons/elements";
export { Text } from "./components/Text/Text";
export { PathText, tildePath, splitPath, type PathTextProps } from "./components/Text/PathText";
export { Mark } from "./components/Mark/Mark";

export { Button, type ButtonProps } from "./components/Button/Button";
export { IconButton, type IconButtonProps } from "./components/IconButton/IconButton";

export { Segmented, type SegmentedProps, type SegmentedOption } from "./components/Segmented/Segmented";
export { Tabs, type TabsProps } from "./components/Tabs/Tabs";
export { Breadcrumb, type BreadcrumbProps } from "./components/Breadcrumb/Breadcrumb";
export { Switch, type SwitchProps } from "./components/Switch/Switch";
export { Checkbox, type CheckboxProps } from "./components/Checkbox/Checkbox";
export { Separator, type SeparatorProps } from "./components/Separator/Separator";

export {
  Dot,
  Ring,
  Tag,
  Kbd,
  Shortcut,
  keyParts,
  keyLabel,
  type Tone,
  type TagProps,
} from "./components/Status/Status";

export { Slider, type SliderProps } from "./components/Slider/Slider";
export { Select, type SelectProps, type SelectOption, type SelectSection } from "./components/Select/Select";
export { Field, type FieldProps } from "./components/Field/Field";
export { Chip, ClassChip, ClassChips, type ChipProps } from "./components/Chips/Chips";
export { Avatar, Teammates, type AvatarProps, type Teammate } from "./components/Avatar/Avatar";

export {
  TitleBar,
  Toolbar,
  HOME,
  type TitleBarProps,
  type TitleBarMenuItem,
  type ToolbarProps,
} from "./components/TitleBar/TitleBar";
export {
  ClientTabs,
  LensSwitch,
  Rail,
  AccountMenu,
  type ClientTabsProps,
  type OpenClient,
  type Lens,
  type LensSwitchProps,
  type RailItem,
  type RailProps,
  type AccountMenuItem,
  type AccountMenuProps,
} from "./components/Bar/Bar";
export {
  tabShape,
  flarePath,
  type TabShape,
  type TabShapeInput,
  type TabShapeSide,
  type TabEdge,
} from "./components/Bar/tabShape";
export { Tree, type TreeProps, type TreeNode, type TreeDropPosition } from "./components/Tree/Tree";
export {
  List,
  ListLabel,
  FootRow,
  type FootRowProps,
  type ListProps,
  type ListItem,
  type ListGroup,
} from "./components/List/List";

export {
  Section,
  KeyValues,
  Swatch,
  SrcLink,
  LinkRow,
  BoxModel,
  type SectionProps,
  type KeyValueRow,
  type SrcLinkProps,
  type SwatchProps,
  type LinkRowProps,
  type BoxModelProps,
} from "./components/Inspector/Inspector";
export {
  PageControls,
  CanvasChip,
  EnvironmentChip,
  Breakpoints,
  splitAddress,
  SelectionMarks,
  cascade,
  environmentTone,
  minWidthCascade,
  WEBFLOW_BREAKPOINTS,
  TAILWIND_BREAKPOINTS,
  type Breakpoint,
  type BreakpointsProps,
  type PageControlsProps,
  type CanvasChipProps,
  type ChipOption,
  type EnvironmentChipProps,
  type Environment,
  type EnvironmentRelease,
  type SelectionMarksProps,
} from "./components/Canvas/Canvas";
export { initials, SettingsGroup, SettingItem, type SettingItemProps } from "./components/Surfaces/Surfaces";
export {
  Menu,
  MenuItem,
  MenuLabel,
  CommandPalette,
  Dialog,
  Notice,
  Tooltip,
  WithTooltip,
  type WithTooltipProps,
  type MenuProps,
  type MenuItemProps,
  type CommandPaletteProps,
  type PaletteGroup,
  type PaletteItem,
  type DialogProps,
  type NoticeProps,
} from "./components/Overlays/Overlays";
export {
  Step,
  ProgressBar,
  Spinner,
  Shimmer,
  Skeleton,
  type StepProps,
  type ProgressBarProps,
} from "./components/Feedback/Feedback";
export { ArtBeam, ArtLayers, ArtTabs } from "./components/Art/Art";

export {
  NumberField,
  TextArea,
  RadioGroup,
  Combobox,
  SuggestionList,
  Suggestion,
  suggestionId,
  normalizeHex,
  type NumberFieldProps,
  type TextAreaProps,
  type RadioGroupProps,
  type RadioOption,
  type ComboboxProps,
  type SuggestionListProps,
  type SuggestionProps,
} from "./components/Inputs/Inputs";
export { Disclosure, type DisclosureProps } from "./components/Disclosure/Disclosure";
export { InlineRename, type InlineRenameProps } from "./components/InlineRename/InlineRename";
export {
  SplitPane,
  Popover,
  ContextMenu,
  Modal,
  NoticeStack,
  useNotices,
  type SplitPaneProps,
  type PopoverProps,
  type ContextMenuProps,
  type ModalProps,
  type NoticeStackProps,
  type StackedNotice,
} from "./components/Shell/Shell";
export {
  FileTabs,
  CodeView,
  DiffView,
  LogView,
  diffLines,
  type FileTab,
  type FileTabsProps,
  type CodeViewProps,
  type DiffViewProps,
  type DiffLine,
  type LogLine,
  type LogViewProps,
} from "./components/Code/Code";
export {
  ProjectBadge,
  RouteList,
  DataTable,
  type ProjectKind,
  type RouteItem,
  type RouteListProps,
  type Column,
  type DataTableProps,
} from "./components/Project/Project";
export {
  Stack,
  Row,
  Cluster,
  Grid,
  Note,
  Label,
  CodeSnippet,
  Frame,
  Spacer,
  Panel,
  PanelHead,
  PanelBody,
  PanelFoot,
  Surface,
  EmptyState,
  CanvasArea,
  type StackProps,
  type RowProps,
  type ClusterProps,
  type GridProps,
  type NoteProps,
  type LabelProps,
  type CodeSnippetProps,
  type PanelProps,
  type PanelHeadProps,
  type EmptyStateProps,
  type CanvasAreaProps,
  type Space,
} from "./components/Layout/Layout";
export {
  FileTree,
  FileIcon,
  fileIcon,
  fileOps,
  findFile,
  checkName,
  type FileNode,
  type FileStatus,
  type FileTreeProps,
  type FileIconProps,
} from "./components/Files/FileTree";
export { useFileHistory, type FileHistory } from "./components/Files/fileHistory";
export { FilePreview, previewKind, type FilePreviewProps } from "./components/Files/FilePreview";
export { OpenEditors, type OpenEditor, type OpenEditorsProps } from "./components/Files/OpenEditors";
export { materialFileId, materialFolderId, type FileIconTheme } from "./lib/fileIcons";
export {
  VariableField,
  type VariableFieldProps,
  type Variable,
  type VariableType,
  variableGroups,
} from "./components/Variables/VariableField";
export { KeywordField, type KeywordFieldProps } from "./components/Variables/KeywordField";
export { VariablesPanel, type VariablesPanelProps } from "./components/Variables/VariablesPanel";
export {
  variableOps,
  checkVariableName,
  resolveValue,
  cssName,
  groupOf,
  type VariableDef,
  type Collection,
} from "./components/Variables/variableOps";
export { BindableField, type BindableFieldProps, type BindSource } from "./components/Variables/Binding";
export {
  AttributesEditor,
  checkAttribute,
  BOOLEAN_ATTRIBUTES,
  ATTRIBUTE_SUGGESTIONS,
  RESERVED_ATTRIBUTES,
  type Attribute,
  type AttributesEditorProps,
} from "./components/Variables/AttributesEditor";

export * from "./components/Controls";
export * from "./components/Settings";
export * from "./components/Hosting";
export * from "./components/Workflow";

// Effects: BorderBeam, ThinkingOrb, ScrollFade
export { BorderBeam, type BorderBeamProps } from "./components/Effects/BorderBeam";
export { ThinkingOrb, type ThinkingOrbProps, type OrbState } from "./components/Effects/ThinkingOrb";
export { ScrollFade, type ScrollFadeProps } from "./components/Effects/ScrollFade";

// Card, ButtonGroup, InputGroup, CodeBlock, Attachment, MessageScroller
export { Card, CardGroup, type CardProps, type CardGroupProps } from "./components/Card/Card";
export { ButtonGroup, type ButtonGroupProps } from "./components/ButtonGroup/ButtonGroup";
export { InputGroup, type InputGroupProps } from "./components/InputGroup/InputGroup";
export { CodeBlock, type CodeBlockProps } from "./components/CodeBlock/CodeBlock";
export { Attachment, formatFileSize, type AttachmentProps } from "./components/Attachment/Attachment";
export { MessageScroller, type MessageScrollerProps } from "./components/MessageScroller/MessageScroller";

// Checklist: a client's items, their kinds and states (Weftly's Checklist lens)
export {
  ChecklistRow,
  ChecklistGroup,
  KindMark,
  StateTag,
  CHECKLIST_KINDS,
  CHECKLIST_STATES,
  type ChecklistRowProps,
  type ChecklistGroupProps,
  type ChecklistKind,
  type ChecklistState,
} from "./components/Checklist/Checklist";
export { SiteList, type SiteListItem, type SiteListProps } from "./components/SiteList/SiteList";
