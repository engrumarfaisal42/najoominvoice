import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, View } from "react-native";

import { CustomerLine } from "@/components/app/CustomerLine";
import { LedgerSkeleton, LoadError, Money } from "@/components/app/parts";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState, HeaderActions } from "@/components/native";
import { TabActionFab } from "@/components/tab-action";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { listCustomers } from "@/lib/api.gen";
import { useAuth } from "@/lib/auth";
import { readable } from "@/lib/layout";
import { tabAction } from "@/lib/tabs";
import { useLoad } from "@/lib/useLoad";

export default function LedgerScreen() {
  const { signOut } = useAuth();
  const clearance = useTabBarClearance();
  const { data, failed, refreshing, reload, retry } = useLoad(listCustomers);
  const [query, setQuery] = useState("");

  const customers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const all = data?.customers ?? [];
    const found = q
      ? all.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.nameAr ?? "").includes(query.trim()) ||
            (digits.length > 2 && c.phone.replace(/\D/g, "").includes(digits)),
        )
      : all;
    // Who owes most comes first; settled accounts follow by name.
    return [...found].sort((a, b) => b.due - a.due || a.name.localeCompare(b.name));
  }, [data, query]);

  const owing = data?.customers.filter((c) => c.due > 0).length ?? 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: "Ledger" }} />
      <HeaderActions
        actions={[
          { icon: "person.badge.plus", label: "New customer", onPress: () => router.push("/customer/new") },
          {
            icon: "ellipsis.circle",
            label: "More",
            menu: [{ label: "Sign out", icon: "rectangle.portrait.and.arrow.right", onPress: () => void signOut() }],
          },
        ]}
      />
      <FlatList
        className="bg-background"
        data={data ? customers : []}
        keyExtractor={(c) => c.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ ...readable, paddingBottom: clearance + 96 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} />}
        ListHeaderComponent={
          <View className="px-margin pb-item pt-inset">
            <Text variant="caption" className="font-medium">
              Owed to the shop
            </Text>
            {data ? (
              <Money value={data.totalOutstanding} size={44} weight="700" />
            ) : (
              <View className="my-stack h-[40px] w-[60%] rounded-control bg-muted" />
            )}
            <Text variant="caption" className="mt-inline">
              {data ? (owing === 0 ? "Every account is settled" : `${owing} ${owing === 1 ? "customer owes" : "customers owe"}`) : " "}
            </Text>
            <Input
              className="mt-margin"
              value={query}
              onChangeText={setQuery}
              placeholder="Find a customer"
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel="Find a customer"
            />
          </View>
        }
        renderItem={({ item, index }) => <CustomerLine customer={item} last={index === customers.length - 1} />}
        ListEmptyComponent={
          failed ? (
            <LoadError what="The ledger could not be loaded." onRetry={retry} />
          ) : !data ? (
            <LedgerSkeleton />
          ) : query.trim() ? (
            <Text className="px-margin py-group text-center text-muted-foreground">No customer matches “{query.trim()}”.</Text>
          ) : (
            <View className="py-pause">
              <EmptyState
                title="No customers yet"
                description="Add the first customer to start their account."
                action={{ label: "New customer", onPress: () => router.push("/customer/new") }}
              />
            </View>
          )
        }
      />
      <TabActionFab action={tabAction} />
    </KeyboardAvoidingView>
  );
}
