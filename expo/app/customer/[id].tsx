import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LanguageChoice, LedgerLine, LedgerSkeleton, LoadError, Money } from "@/components/app/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getCustomer, type GetCustomerOutput } from "@/lib/api.gen";
import { formatDay } from "@/lib/format";
import { readable } from "@/lib/layout";
import { type Language, reminderMessage, whatsappUrl } from "@/lib/messages";
import { displayPhone } from "@/lib/phone";
import { useLoad } from "@/lib/useLoad";
import { openWhatsApp } from "@/lib/whatsapp";

type Entry =
  | { kind: "invoice"; at: string; item: GetCustomerOutput["invoices"][number] }
  | { kind: "payment"; at: string; item: GetCustomerOutput["payments"][number] };

const STATUS: Record<string, string> = { pending: "Not sent", sent: "Sent", paid: "Paid", objected: "Objected" };

export default function CustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [language, setLanguage] = useState<Language>("english");
  const { data, failed, refreshing, reload, retry } = useLoad(() => getCustomer({ id }));
  const customer = data?.customer;

  const entries = useMemo<Entry[]>(() => {
    if (!data) return [];
    const all: Entry[] = [
      ...data.invoices.map((item) => ({ kind: "invoice" as const, at: item.createdAt, item })),
      ...data.payments.map((item) => ({ kind: "payment" as const, at: item.createdAt, item })),
    ];
    return all.sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [data]);

  const remind = async () => {
    if (!customer) return;
    const message = reminderMessage({
      language,
      name: customer.name,
      nameAr: customer.nameAr,
      totalDue: customer.due,
      unpaidCount: customer.unpaidCount,
      oldestUnpaidDate: customer.oldestUnpaidDate,
    });
    if (!(await openWhatsApp(whatsappUrl(customer.phone, message)))) {
      toast.show({ message: "WhatsApp could not be opened", symbol: "exclamationmark.triangle" });
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: customer?.name ?? "" }} />
      <FlatList
        className="bg-background"
        data={entries}
        keyExtractor={(entry) => `${entry.kind}-${entry.item.id}`}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} />}
        ListHeaderComponent={
          customer ? (
            <View className="px-margin pb-item pt-inset">
              <Text variant="caption" className="font-medium">
                {customer.due > 0 ? "Owes" : customer.credit > 0 ? "In credit" : "Settled"}
              </Text>
              <Money
                value={customer.due > 0 ? customer.due : customer.credit}
                size={44}
                weight="700"
                tone={customer.due > 0 ? "ink" : "settled"}
              />
              {customer.nameAr ? (
                <Text variant="caption" className="mt-inline" style={{ textAlign: "left" }}>
                  {customer.nameAr}
                </Text>
              ) : null}
              <Text variant="caption" className="mt-inline" style={{ writingDirection: "ltr", textAlign: "left" }}>
                {displayPhone(customer.phone)}
              </Text>
              <View className="mt-margin flex-row gap-item">
                <Button
                  className="min-h-[52px] flex-1"
                  onPress={() => router.push({ pathname: "/capture", params: { customerId: customer.id } })}
                >
                  New invoice
                </Button>
                <Button
                  variant="tinted"
                  className="min-h-[52px] flex-1"
                  onPress={() => router.push({ pathname: "/payment", params: { customerId: customer.id } })}
                >
                  Record payment
                </Button>
              </View>
              {customer.due > 0 ? (
                <View className="mt-group gap-item">
                  <Text variant="caption" className="font-medium">
                    Reminder on WhatsApp
                  </Text>
                  <LanguageChoice value={language} onChange={setLanguage} />
                  <Button variant="tinted" onPress={remind}>
                    Send reminder
                  </Button>
                </View>
              ) : null}
              {entries.length > 0 ? (
                <Text variant="subtitle" className="mt-group">
                  Account
                </Text>
              ) : null}
            </View>
          ) : undefined
        }
        renderItem={({ item: entry, index }) => {
          const last = index === entries.length - 1;
          if (entry.kind === "invoice") {
            const paid = entry.item.status === "paid";
            return (
              <LedgerLine
                title={`Invoice ${entry.item.invoiceNumber}`}
                subtitle={formatDay(entry.item.invoiceDate)}
                last={last}
                trailing={
                  <>
                    <Money value={entry.item.amount} />
                    <Text variant="caption" className={paid ? "text-primary" : ""}>
                      {STATUS[entry.item.status] ?? "Other"}
                    </Text>
                  </>
                }
              />
            );
          }
          return (
            <LedgerLine
              title="Payment"
              subtitle={entry.item.notes ? `${formatDay(entry.item.paymentDate)}  ${entry.item.notes}` : formatDay(entry.item.paymentDate)}
              last={last}
              trailing={
                <>
                  <Money value={entry.item.amount} tone="settled" />
                  <Text variant="caption" className="text-primary">
                    Received
                  </Text>
                </>
              }
            />
          );
        }}
        ListEmptyComponent={
          failed ? (
            <LoadError what="This account could not be loaded." onRetry={retry} />
          ) : !data ? (
            <LedgerSkeleton />
          ) : (
            <Text className="px-margin py-group text-center text-muted-foreground">
              Invoices and payments for this customer will be listed here.
            </Text>
          )
        }
      />
    </View>
  );
}
