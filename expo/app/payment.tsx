import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, LanguageChoice, Money, PrimaryButton } from "@/components/app/parts";
import { DateField } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createPayment, type CreatePaymentOutput, getCustomer, markPaymentSent } from "@/lib/api.gen";
import { isSignInExpired, useAuth } from "@/lib/auth";
import { parseAmount, toDay } from "@/lib/format";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { type Language, paymentMessage, whatsappUrl } from "@/lib/messages";
import { keyboardScrollProps } from "@/lib/motion";
import { useLoad } from "@/lib/useLoad";
import { openWhatsApp } from "@/lib/whatsapp";

export default function PaymentScreen() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { expire } = useAuth();
  const { data } = useLoad(() => getCustomer({ id: customerId }));
  const customer = data?.customer;
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<CreatePaymentOutput | null>(null);
  const [language, setLanguage] = useState<Language>("english");

  const save = async () => {
    const value = parseAmount(amount);
    if (value === null) {
      setError("Enter the amount received.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await createPayment({
        customerId,
        amount: value,
        paymentDate: toDay(date),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      success();
      setSaved(result);
    } catch (e) {
      if (isSignInExpired(e)) expire();
      else setError("The payment could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!saved || !customer) return;
    const message = paymentMessage({
      language,
      name: customer.name,
      nameAr: customer.nameAr,
      amount: saved.payment.amount,
      paymentDate: saved.payment.paymentDate,
      remainingDue: saved.remainingDue,
    });
    if (await openWhatsApp(whatsappUrl(customer.phone, message))) {
      void markPaymentSent({ id: saved.payment.id, language }).catch(() => undefined);
    } else {
      toast.show({ message: "WhatsApp could not be opened", symbol: "exclamationmark.triangle" });
    }
  };

  const content = { ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 16 };

  if (saved) {
    return (
      <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={content}>
        <View className="py-inset">
          <Text variant="caption" className="font-medium text-primary">
            Payment received{customer ? ` from ${customer.name}` : ""}
          </Text>
          <Money value={saved.payment.amount} size={44} weight="700" tone="settled" />
          <View className="mt-item flex-row items-baseline gap-stack">
            <Text className="text-muted-foreground">{saved.credit > 0 ? "Now in credit" : "Still owes"}</Text>
            <Money value={saved.credit > 0 ? saved.credit : saved.remainingDue} />
          </View>
        </View>
        <Text variant="caption" className="font-medium">
          Receipt on WhatsApp
        </Text>
        <LanguageChoice value={language} onChange={setLanguage} />
        <PrimaryButton label="Send receipt" onPress={send} disabled={!customer} />
        <Button variant="ghost" onPress={() => router.back()}>
          Done
        </Button>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" {...keyboardScrollProps} contentContainerStyle={content}>
        {customer ? (
          <View className="flex-row items-baseline justify-between">
            <Text className="flex-1 font-semibold">{customer.name}</Text>
            <View className="flex-row items-baseline gap-stack">
              <Text variant="caption">{customer.due > 0 ? "owes" : "settled"}</Text>
              {customer.due > 0 ? <Money value={customer.due} /> : null}
            </View>
          </View>
        ) : (
          <View className="h-[22px] w-[50%] rounded-full bg-muted" />
        )}
        <Field label="Amount received (SAR)" error={error || undefined}>
          <Input
            value={amount}
            onChangeText={setAmount}
            autoFocus
            keyboardType="decimal-pad"
            placeholder="0.00"
            accessibilityLabel="Amount received"
            style={{ fontSize: 22, fontVariant: ["tabular-nums"] }}
          />
        </Field>
        <DateField label="Date" value={date} onChange={setDate} />
        <Field label="Note">
          <Input value={notes} onChangeText={setNotes} placeholder="Cash, transfer…" accessibilityLabel="Note" />
        </Field>
        <PrimaryButton label="Save payment" onPress={save} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
