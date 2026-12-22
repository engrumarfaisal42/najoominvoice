import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// The app's idea: the shop's credit ledger in the pocket: a name on the left, what is owed on the right, and a
// green stamp when it is settled. Motion stamps: quick, settles, no bounce.
// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#ffffff",
    foreground: "#0f172a",
    card: "#f3f5f7",
    cardForeground: "#0f172a",
    primary: "#15803d",
    primaryForeground: "#ffffff",
    secondary: "#e9ecf0",
    secondaryForeground: "#0f172a",
    muted: "#e9ecf0",
    mutedForeground: "#55607a",
    destructive: "#c81e1e",
    destructiveForeground: "#ffffff",
    border: "#e3e6eb",
    input: "#eef0f3",
  },
  dark: {
    background: "#0b0f17",
    foreground: "#f5f7fa",
    card: "#151b26",
    cardForeground: "#f5f7fa",
    primary: "#4ade80",
    primaryForeground: "#052e16",
    secondary: "#1e2633",
    secondaryForeground: "#f5f7fa",
    muted: "#1e2633",
    mutedForeground: "#a3adbd",
    destructive: "#f87171",
    destructiveForeground: "#1a0000",
    border: "#283142",
    input: "#1e2633",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
