import { type ReactNode } from "react";
import { Pressable, Text as RNText, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { initials, sar } from "@/lib/format";
import type { Language } from "@/lib/messages";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** An amount with its unit set small on the same baseline. */
export function Money({
  value,
  size = 17,
  weight = "600",
  tone = "ink",
}: {
  value: number;
  size?: number;
  weight?: "400" | "600" | "700";
  tone?: "ink" | "settled" | "muted";
}) {
  const c = useThemeColors();
  const color = tone === "settled" ? c.primary : tone === "muted" ? c.mutedForeground : c.foreground;
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline" }} accessible accessibilityLabel={`${sar(value)} riyals`}>
      <RNText
        style={{
          fontSize: size,
          lineHeight: Math.round(size * 1.2),
          fontWeight: weight,
          color,
          fontVariant: ["tabular-nums"],
          letterSpacing: size >= 28 ? -0.6 : 0,
        }}
      >
        {sar(value)}
      </RNText>
      <RNText style={{ fontSize: Math.max(11, Math.round(size * 0.42)), fontWeight: "600", color: c.mutedForeground, marginLeft: 4 }}>
        SAR
      </RNText>
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View
      className="items-center justify-center bg-secondary"
      style={{ width: size, height: size, borderRadius: size / 2 }}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <RNText className="font-semibold text-foreground" style={{ fontSize: size * 0.38 }}>
        {initials(name)}
      </RNText>
    </View>
  );
}

/** Rows in the shape of a ledger line, shown while the list is on its way. */
export function LedgerSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Loading" className="px-margin">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="min-h-[64px] flex-row items-center gap-item">
          <View className="h-[40px] w-[40px] rounded-full bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[14px] rounded-full bg-muted" style={{ width: `${60 - (i % 3) * 12}%` }} />
            <View className="h-[10px] w-[30%] rounded-full bg-muted" />
          </View>
          <View className="h-[14px] w-[72px] rounded-full bg-muted" />
        </View>
      ))}
    </View>
  );
}

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item px-margin py-pause">
      <Text className="text-center text-muted-foreground">{what}</Text>
      <Button variant="tinted" onPress={onRetry}>
        Try again
      </Button>
    </View>
  );
}

export function LanguageChoice({ value, onChange }: { value: Language; onChange: (value: Language) => void }) {
  return (
    <SegmentedControl
      options={[
        { label: "English", value: "english" },
        { label: "عربي", value: "arabic" },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

export function Field({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  return (
    <View className="gap-inline">
      <Text variant="caption" className="font-medium">
        {label}
      </Text>
      {children}
      {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
    </View>
  );
}

/** One line of the ledger: who on the left, the figure on the right, its state in words beneath. */
export function LedgerLine({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  last,
}: {
  title: string;
  subtitle?: string | undefined;
  leading?: ReactNode;
  trailing: ReactNode;
  onPress?: (() => void) | undefined;
  accessibilityLabel?: string;
  last?: boolean;
}) {
  const body = (
    <>
      {leading}
      <View className={cn("min-h-[64px] flex-1 flex-row items-center gap-item py-item", !last && "border-b-hairline border-border")}>
        <View className="flex-1 gap-[2px]">
          <Text className="font-semibold">{title}</Text>
          {subtitle ? (
            // Arabic names keep to the leading edge, under the name they belong to.
            <Text variant="caption" style={{ textAlign: "left" }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View className="items-end gap-[2px]">{trailing}</View>
      </View>
    </>
  );
  if (!onPress) return <View className="flex-row items-center gap-item px-margin">{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="flex-row items-center gap-item px-margin active:bg-card"
    >
      {body}
    </Pressable>
  );
}

/** A full-width primary button with a busy state. */
export function PrimaryButton({
  label,
  onPress,
  busy,
  disabled,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityState={{ busy: Boolean(busy), disabled: Boolean(busy || disabled) }}
      className={cn("min-h-[52px]", (busy || disabled) && "opacity-60")}
    >
      {busy ? "Please wait…" : label}
    </Button>
  );
}
