"use client";

import { Columns3Icon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { callApi } from "@/lib/api-client";
import type { Column } from "@/lib/schemas/columns";
import {
  getHiddenColumnsContract,
  replaceHiddenColumnsContract,
} from "@/lib/schemas/hidden-columns";

// A person's own hidden columns of a board (WT-30, WS-227): kept on the server, read once
// when the board opens, and never sent to anyone else (decision 6).

const NONE: ReadonlySet<string> = new Set();

/**
 * The columns the board draws, in shared board order: every column the person does not
 * hide. If the choice would leave none, every column shows (WT-30 decision 5).
 */
export function shownColumns(
  columns: readonly Column[],
  hidden: ReadonlySet<string>,
): readonly Column[] {
  const shown = columns.filter((column) => !hidden.has(column.id));
  return shown.length === 0 ? columns : shown;
}

/**
 * The person's hidden columns of the project's board, and a change to them: shown at once
 * and saved; a failed save puts the last saved choice back and calls `onSaveFailed`. Until
 * the first read answers, and if it fails, nothing is hidden. Saves are sent one after
 * another, in the order the changes were made. Everything is per board: another
 * `projectKey` starts from nothing hidden and ignores the answers for the one before.
 */
export function useHiddenColumns(projectKey: string, onSaveFailed: () => void) {
  const [state, setState] = useState<{ projectKey: string; hidden: ReadonlySet<string> }>({
    projectKey,
    hidden: NONE,
  });
  const hidden = state.projectKey === projectKey ? state.hidden : NONE;
  const board = useRef({ projectKey, saved: NONE, latest: 0, queue: Promise.resolve() });

  useEffect(() => {
    const current = { projectKey, saved: NONE, latest: 0, queue: Promise.resolve() };
    board.current = current;
    callApi(getHiddenColumnsContract, { params: { projectId: projectKey } }).then(
      ({ columnIds }) => {
        if (board.current !== current || current.latest > 0) return;
        current.saved = new Set(columnIds);
        setState({ projectKey, hidden: current.saved });
      },
      () => undefined,
    );
  }, [projectKey]);

  const setHidden = useCallback(
    (columnIds: readonly string[]) => {
      const current = board.current;
      if (current.projectKey !== projectKey) return;
      const request = ++current.latest;
      setState({ projectKey, hidden: new Set(columnIds) });
      const apply = (next: ReadonlySet<string>) => {
        if (board.current === current && request === current.latest) {
          setState({ projectKey, hidden: next });
        }
      };
      current.queue = current.queue.then(() =>
        callApi(replaceHiddenColumnsContract, {
          params: { projectId: projectKey },
          body: { columnIds: [...columnIds] },
        }).then(
          (answer) => {
            current.saved = new Set(answer.columnIds);
            apply(current.saved);
          },
          () => {
            if (board.current !== current || request !== current.latest) return;
            apply(current.saved);
            onSaveFailed();
          },
        ),
      );
    },
    [projectKey, onSaveFailed],
  );

  return { hidden, setHidden };
}

/**
 * "Columns" above the board (WS-227 section 6): every column in shared board order, checked
 * when shown. The last shown column cannot be hidden. The menu stays open between changes,
 * so several columns can be hidden or shown in a row.
 */
export function ColumnsMenu({
  columns,
  hidden,
  onChange,
}: Readonly<{
  columns: readonly Column[];
  hidden: ReadonlySet<string>;
  onChange: (hidden: readonly string[]) => void;
}>) {
  const { t } = useInterfaceLanguage();
  const shown = shownColumns(columns, hidden);
  const hiddenCount = columns.length - shown.length;
  const shownIds = new Set(shown.map((column) => column.id));
  const isShown = (column: Column) => shownIds.has(column.id);

  /** Hides a shown column or shows a hidden one; the rest keep their state. */
  function toggle(column: Column) {
    const nextHidden = new Set(columns.filter((item) => !isShown(item)).map((item) => item.id));
    if (isShown(column)) nextHidden.add(column.id);
    else nextHidden.delete(column.id);
    onChange(columns.filter((item) => nextHidden.has(item.id)).map((item) => item.id));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Columns3Icon aria-hidden="true" />
          {hiddenCount === 0
            ? t("board.columns.menu")
            : t("board.columns.menuHidden", { count: hiddenCount })}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("board.columns.label")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((column) => {
          const checked = isShown(column);
          return (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={checked}
              disabled={checked && shown.length === 1}
              onSelect={(event) => {
                event.preventDefault();
              }}
              onCheckedChange={() => {
                toggle(column);
              }}
            >
              {column.name}
            </DropdownMenuCheckboxItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
