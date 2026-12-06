import type { MessageKey } from "@/lib/i18n";
import type { LabelColour } from "@/lib/schemas/labels";

// The names of the label colours, as the settings show them (WS-108), in the catalog
// (WS-186): what a screen asks for in its language.

export const COLOUR_KEYS: Record<LabelColour, MessageKey> = {
  gray: "labelColour.gray",
  red: "labelColour.red",
  orange: "labelColour.orange",
  amber: "labelColour.amber",
  green: "labelColour.green",
  teal: "labelColour.teal",
  blue: "labelColour.blue",
  indigo: "labelColour.indigo",
  purple: "labelColour.purple",
  pink: "labelColour.pink",
};
