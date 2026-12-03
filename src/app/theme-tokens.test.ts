import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// The theme tokens of `globals.css` (WS-155 tests 1 and 2).

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

interface Oklch {
  l: number;
  c: number;
  h: number;
  alpha: number;
}

/** The custom properties declared in the first block that opens with `selector {`. */
function block(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`no ${selector} block in globals.css`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const tokens = new Map<string, string>();
  for (const match of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    tokens.set(match[1] ?? "", (match[2] ?? "").trim());
  }
  return tokens;
}

function parse(value: string): Oklch {
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)$/.exec(value);
  if (match === null) throw new Error(`not an oklch() colour: ${value}`);
  return {
    l: Number(match[1]),
    c: Number(match[2]),
    h: Number(match[3]),
    alpha: match[4] === undefined ? 1 : Number(match[4]) / 100,
  };
}

const themes = { light: block(":root"), dark: block(".dark") } as const;

function token(theme: keyof typeof themes, name: string): Oklch {
  const value = themes[theme].get(name);
  if (value === undefined) throw new Error(`--${name} is missing in ${theme} mode`);
  return parse(value);
}

// OKLCH to sRGB (Björn Ottosson's OKLab matrices), then WCAG 2 relative luminance.

type Rgb = readonly [number, number, number];

function toSrgb({ l, c, h }: Oklch): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
    -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
    -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
  ];
  const gamma = linear.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  });
  return [gamma[0] ?? 0, gamma[1] ?? 0, gamma[2] ?? 0];
}

/** `top` at `alpha` over `bottom`, blended in sRGB as browsers do. */
function over(top: Rgb, alpha: number, bottom: Rgb): Rgb {
  const mix = (i: 0 | 1 | 2) => top[i] * alpha + bottom[i] * (1 - alpha);
  return [mix(0), mix(1), mix(2)];
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** The WS-008 lightness of each neutral, which the tint keeps within 0.01. */
const WS_008_LIGHTNESS = {
  light: {
    foreground: 0.145,
    "card-foreground": 0.145,
    "popover-foreground": 0.145,
    secondary: 0.97,
    "secondary-foreground": 0.205,
    muted: 0.97,
    "muted-foreground": 0.47,
    accent: 0.97,
    "accent-foreground": 0.205,
    border: 0.922,
    input: 0.922,
    sidebar: 0.985,
    "sidebar-foreground": 0.145,
    "sidebar-accent": 0.955,
    "sidebar-accent-foreground": 0.205,
    "sidebar-border": 0.922,
  },
  dark: {
    background: 0.145,
    foreground: 0.985,
    card: 0.205,
    "card-foreground": 0.985,
    popover: 0.205,
    "popover-foreground": 0.985,
    secondary: 0.269,
    "secondary-foreground": 0.985,
    muted: 0.269,
    "muted-foreground": 0.708,
    accent: 0.269,
    "accent-foreground": 0.985,
    sidebar: 0.185,
    "sidebar-foreground": 0.985,
    "sidebar-accent": 0.269,
    "sidebar-accent-foreground": 0.985,
  },
} as const;

describe("the neutral tokens (WS-155 test 1)", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const [name, lightness] of Object.entries(WS_008_LIGHTNESS[theme])) {
      it(`--${name} is tinted and keeps its lightness in ${theme} mode`, () => {
        const colour = token(theme, name);
        expect(colour.c).toBeGreaterThan(0);
        expect(Math.abs(colour.l - lightness)).toBeLessThanOrEqual(0.01);
      });
    }
  }

  it("keeps the light background, card and popover pure white", () => {
    for (const name of ["background", "card", "popover"]) {
      expect(themes.light.get(name)).toBe("oklch(1 0 0)");
    }
  });
});

const STATUSES = ["success", "warning", "info"] as const;

describe("the status tokens (WS-155 test 2)", () => {
  it("are mapped for Tailwind in @theme inline", () => {
    for (const status of STATUSES) {
      expect(css).toContain(`--color-${status}: var(--${status});`);
      expect(css).toContain(`--color-${status}-strong: var(--${status}-strong);`);
    }
  });

  for (const theme of ["light", "dark"] as const) {
    for (const status of STATUSES) {
      it(`--${status}-strong reads at 4.5:1 on the card and on its tint in ${theme} mode`, () => {
        const card = toSrgb(token(theme, "card"));
        const strong = toSrgb(token(theme, `${status}-strong`));
        const tint = over(toSrgb(token(theme, status)), 0.1, card);

        expect(contrast(strong, card)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(strong, tint)).toBeGreaterThanOrEqual(4.5);
      });
    }

    it(`--destructive-strong reads at 4.5:1 on the card in ${theme} mode`, () => {
      const card = toSrgb(token(theme, "card"));
      expect(contrast(toSrgb(token(theme, "destructive-strong")), card)).toBeGreaterThanOrEqual(
        4.5,
      );
    });
  }
});
