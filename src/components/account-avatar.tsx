import { cn } from "@/lib/utils";

/** Six fills, white text. Index 0 is `bg-avatar-1` (WS-171). */
const AVATAR_COLOURS = [
  "bg-avatar-1 text-avatar-fg",
  "bg-avatar-2 text-avatar-fg",
  "bg-avatar-3 text-avatar-fg",
  "bg-avatar-4 text-avatar-fg",
  "bg-avatar-5 text-avatar-fg",
  "bg-avatar-6 text-avatar-fg",
] as const;

/** First letter of the first word, and of the last word when there is one (WS-171). */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  const first = words[0];
  if (first === undefined) return "";
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const letters = last === undefined ? first.charAt(0) : `${first.charAt(0)}${last.charAt(0)}`;
  return letters.toUpperCase();
}

/** The colour class for an account. The same id always returns the same class (WS-171). */
export function avatarColourClass(accountId: string): string {
  let sum = 0;
  for (const character of accountId) sum += character.codePointAt(0) ?? 0;
  return AVATAR_COLOURS[sum % AVATAR_COLOURS.length] ?? AVATAR_COLOURS[0];
}

/**
 * Initials on the account's colour. Hidden from assistive tech: the name is written
 * beside it (WS-171).
 */
export function AccountAvatar({ accountId, name }: Readonly<{ accountId: string; name: string }>) {
  return (
    <span
      data-avatar=""
      aria-hidden="true"
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] leading-none font-semibold",
        avatarColourClass(accountId),
      )}
    >
      {initials(name)}
    </span>
  );
}
