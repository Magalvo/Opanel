import type { LabelColour } from "@/lib/schemas/labels";

// The names of the label colours, as the settings and the picker show them (WS-108).

export const COLOUR_NAMES: Record<LabelColour, string> = {
  gray: "Gray",
  red: "Red",
  orange: "Orange",
  amber: "Amber",
  green: "Green",
  teal: "Teal",
  blue: "Blue",
  indigo: "Indigo",
  purple: "Purple",
  pink: "Pink",
};
