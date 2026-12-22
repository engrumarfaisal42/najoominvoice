import { router, Stack } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { LedgerLine, LedgerSkeleton, LoadError, Money } from "@/components/app/parts";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { SegmentedControl } from "@/components/native";
import { TabActionFab } from "@/components/tab-action";
import { Text } from "@/components/ui/Text";
import { listInvoices, listPayments, type ListInvoicesOutput, type ListPaymentsOutput } from "@/lib/api.gen";
import { formatDay } from "@/lib/format";
import { readable } from "@/lib/layout";
import { tabAction } from "@/lib/tabs";
import { useLoad } from "@/lib/useLoad";

type Invoice = ListInvoicesOutput["invoices"][number];
type Payment = ListPaymentsOutput["payments"][number];
type Row = { kind: "invoice"; item: Invoice } | { kind: "payment"; item: Payment };

const STATUS: Record<string, string> = { pending: "Not sent", sent: "Sent", paid: "Paid", objected: "Objected" };

export default function HistoryScreen() {
  const clearance = useTabBarClearance();
  const [show, setShow] = useState<"invoices" | "payments">("invoices");
  const { data, failed, refreshing, reload, retry } = useLoad(async () => {
    const [invoices, payments] = await Promise.all([listInvoices(), listPayments()]);
    return { invoices: invoices.invoices, payments: payments.payments };
  });

  const rows: Row[] = !data
    ? []
    : show === "invoices"
      ? data.invoices.map((item) => ({ kind: "invoice", item }))
      : data.payments.map((item) => ({ kind: "payment", item }));

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: "History" }} />
      <FlatList
        className="bg-background"
        data={rows}
        keyExtractor={(row) => row.item.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingBottom: clearance + 96 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} />}
        ListHeaderComponent={
          <View className="px-margin pb-item pt-inset">
            <SegmentedControl
              options={[
                { label: "Invoices", value: "invoices" },
                { label: "Payments", value: "payments" },
              ]}
              value={show}
              onChange={setShow}
            />
          </View>
        }
        renderItem={({ item: row, index }) => {
          const open = () => router.push({ pathname: "/customer/[id]", params: { id: row.item.customerId } });
          const last = index === rows.length - 1;
          if (row.kind === "invoice") {
            const paid = row.item.status === "paid";
            return (
              <LedgerLine
                title={row.item.customerName}
                subtitle={`No. ${row.item.invoiceNumber}  ${formatDay(row.item.invoiceDate)}`}
                last={last}
                onPress={open}
                trailing={
                  <>
                    <Money value={row.item.amount} />
                    <Text variant="caption" className={paid ? "text-primary" : ""}>
                      {STATUS[row.item.status] ?? "Other"}
                    </Text>
                  </>
                }
              />
            );
          }
          return (
            <LedgerLine
              title={row.item.customerName}
              subtitle={row.item.notes ? `${formatDay(row.item.paymentDate)}  ${row.item.notes}` : formatDay(row.item.paymentDate)}
              last={last}
              onPress={open}
              trailing={
                <>
                  <Money value={row.item.amount} tone="settled" />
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
            <LoadError what="The history could not be loaded." onRetry={retry} />
          ) : !data ? (
            <LedgerSkeleton />
          ) : (
            <Text className="px-margin py-pause text-center text-muted-foreground">
              {show === "invoices" ? "Invoices you post will be listed here." : "Payments you record will be listed here."}
            </Text>
          )
        }
      />
      <TabActionFab action={tabAction} />
    </View>
  );
}
