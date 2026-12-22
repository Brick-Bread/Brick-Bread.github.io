// Material 3 dynamic colour, shared by the build (default scheme baked into the
// page) and the browser (re-theming when a wallpaper, or colour changes).
import {
  Hct,
  MaterialDynamicColors as C,
  SchemeTonalSpot,
  argbFromHex,
  hexFromArgb,
  type DynamicColor,
  type DynamicScheme,
} from "../scripts/mcu.gen.mjs";

const ROLES: [string, DynamicColor][] = [
  ["primary", C.primary],
  ["on-primary", C.onPrimary],
  ["primary-container", C.primaryContainer],
  ["on-primary-container", C.onPrimaryContainer],
  ["secondary", C.secondary],
  ["on-secondary", C.onSecondary],
  ["secondary-container", C.secondaryContainer],
  ["on-secondary-container", C.onSecondaryContainer],
  ["tertiary", C.tertiary],
  ["on-tertiary", C.onTertiary],
  ["tertiary-container", C.tertiaryContainer],
  ["on-tertiary-container", C.onTertiaryContainer],
  ["surface", C.surface],
  ["surface-dim", C.surfaceDim],
  ["surface-bright", C.surfaceBright],
  ["surface-container-lowest", C.surfaceContainerLowest],
  ["surface-container-low", C.surfaceContainerLow],
  ["surface-container", C.surfaceContainer],
  ["surface-container-high", C.surfaceContainerHigh],
  ["surface-container-highest", C.surfaceContainerHighest],
  ["on-surface", C.onSurface],
  ["on-surface-variant", C.onSurfaceVariant],
  ["outline", C.outline],
  ["outline-variant", C.outlineVariant],
  ["inverse-surface", C.inverseSurface],
  ["inverse-on-surface", C.inverseOnSurface],
  ["inverse-primary", C.inversePrimary],
  ["scrim", C.scrim],
];

function scheme(seed: string, dark: boolean): DynamicScheme {
  return new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0, "2025");
}

function vars(s: DynamicScheme): string {
  return ROLES.map(([name, role]) => `--md-${name}:${hexFromArgb(role.getArgb(s))}`).join(";");
}

/** The whole stylesheet for one seed: light, dark, and the system switch. */
export function schemeCss(seed: string): string {
  const light = vars(scheme(seed, false));
  const dark = vars(scheme(seed, true));
  return (
    `:root{${light};color-scheme:light}` +
    `@media (prefers-color-scheme:dark){:root:not([data-mode=light]){${dark};color-scheme:dark}}` +
    `:root[data-mode=dark]{${dark};color-scheme:dark}`
  );
}

/** Three tones for a swatch, the way Android previews a colour option. */
export function swatch(seed: string): [string, string, string] {
  const s = scheme(seed, false);
  return [C.primary, C.secondaryContainer, C.tertiaryContainer].map((r) => hexFromArgb(r.getArgb(s))) as [
    string,
    string,
    string,
  ];
}
