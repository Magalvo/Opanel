"use client";

import { CircleHelp } from "lucide-react";
import { useRef } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

import { fieldHelpText, type HelpField } from "./texts";

/**
 * A field's help (WS-151 section 2): a question-mark button, put after the label's text and
 * outside the `<label>`, that opens a box saying what the field is for and its rule. The box
 * is a popover, not a tooltip, so it opens by click, tap, Enter and Space, and stays while it
 * is read. It is not modal; inside a dialog, Escape closes the box and not the dialog.
 */
export function FieldHelp({
  field,
  className,
}: Readonly<{ field: HelpField; className?: string }>) {
  const { language, t } = useInterfaceLanguage();
  const { name, text } = fieldHelpText(language, field);
  const label = t("fieldHelp.about", { name });
  const trigger = useRef<HTMLButtonElement>(null);
  // Beside the button where there is room, below it on a narrow screen.
  const narrow = useIsMobile();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          ref={trigger}
          type="button"
          data-slot="field-help"
          className={cn(
            "inline-flex size-[24px] shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:text-foreground",
            className,
          )}
        >
          <CircleHelp aria-hidden="true" className="size-4" />
          {/* Named by hidden text, not aria-label, so a lookup of the field by its label
              ("Story points") never finds the button too (WS-151 deviation 9). */}
          <span className="sr-only">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        side={narrow ? "bottom" : "right"}
        align={narrow ? "start" : "center"}
        onCloseAutoFocus={(event) => {
          // Back to the button after Escape, the button or a click on blank space; a click on
          // another field or control keeps its focus there (WS-151 deviation 2).
          event.preventDefault();
          const focused = document.activeElement;
          if (focused === null || focused === document.body) trigger.current?.focus();
        }}
      >
        <PopoverDescription>{text}</PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
