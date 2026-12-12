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
 * the first read answers, and if it fails, nothing is hidden.
 */
export function useHiddenColumns(projectKey: string, onSaveFailed: () => void) {
  const [hidden, setHiddenState] = useState<ReadonlySet<string>>(NONE);
  const saved = useRef<ReadonlySet<string>>(NONE);
  // Only the latest change's answer is applied.
  const latest = useRef(0);

  useEffect(() => {
    let current = true;
    callApi(getHiddenColumnsContract, { params: { projectId: projectKey } }).then(
      ({ columnIds }) => {
        if (!current || latest.current > 0) return;
        saved.current = new Set(columnIds);
        setHiddenState(saved.current);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [projectKey]);

  const setHidden = useCallback(
    (columnIds: readonly string[]) => {
      const request = ++latest.current;
      setHiddenState(new Set(columnIds));
      callApi(replaceHiddenColumnsContract, {
        params: { projectId: projectKey },
        body: { columnIds: [...columnIds] },
      }).then(
        (answer) => {
          saved.current = new Set(answer.columnIds);
          if (request === latest.current) setHiddenState(saved.current);
        },
        () => {
          if (request !== latest.current) return;
          setHiddenState(saved.current);
          onSaveFailed();
        },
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
  const isShown = (column: Column) => shown.some((item) => item.id === column.id);

  function toggle(column: Column) {
    const nextHidden = columns.filter((item) =>
      item.id === column.id ? isShown(item) : !isShown(item),
    );
    onChange(nextHidden.map((item) => item.id));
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
