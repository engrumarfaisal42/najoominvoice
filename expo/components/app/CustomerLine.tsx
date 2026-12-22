import { router } from "expo-router";

import { Text } from "@/components/ui/Text";
import type { ListCustomersOutput } from "@/lib/api.gen";

import { Avatar, LedgerLine, Money } from "./parts";

type Customer = ListCustomersOutput["customers"][number];

export function CustomerLine({ customer, last, onPress }: { customer: Customer; last: boolean; onPress?: () => void }) {
  const state =
    customer.due > 0
      ? `${customer.unpaidCount} unpaid`
      : customer.credit > 0
        ? "In credit"
        : "Settled";
  return (
    <LedgerLine
      leading={<Avatar name={customer.name} />}
      title={customer.name}
      subtitle={customer.nameAr ?? undefined}
      last={last}
      accessibilityLabel={`${customer.name}, ${state}`}
      onPress={onPress ?? (() => router.push({ pathname: "/customer/[id]", params: { id: customer.id } }))}
      trailing={
        <>
          {customer.due > 0 || customer.credit > 0 ? (
            <Money value={customer.due > 0 ? customer.due : customer.credit} tone={customer.due > 0 ? "ink" : "settled"} />
          ) : null}
          <Text variant="caption" className={customer.due > 0 ? "" : "text-primary"}>
            {state}
          </Text>
        </>
      }
    />
  );
}
