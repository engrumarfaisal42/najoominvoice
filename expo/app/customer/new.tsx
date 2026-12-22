import { router } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, PrimaryButton } from "@/components/app/parts";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { ApiError, createCustomer } from "@/lib/api.gen";
import { isSignInExpired, useAuth } from "@/lib/auth";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { validateSaudiPhone } from "@/lib/phone";
import { transliterateToArabic } from "@/lib/transliterate";

export default function NewCustomerScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { expire } = useAuth();
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [arEdited, setArEdited] = useState(false);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [busy, setBusy] = useState(false);
  const phoneRef = useRef<TextInputInstance>(null);

  const changeName = (text: string) => {
    setName(text);
    // The Arabic name follows the English one until it is typed by hand.
    if (!arEdited) setNameAr(transliterateToArabic(text));
  };

  const save = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Enter the customer's name.";
    if (!validateSaudiPhone(phone)) next.phone = "Enter a Saudi mobile number, like 05X XXX XXXX.";
    setErrors(next);
    if (next.name || next.phone) return;
    setBusy(true);
    try {
      const customer = await createCustomer({
        name: name.trim(),
        phone: phone.trim(),
        ...(nameAr.trim() ? { nameAr: nameAr.trim() } : {}),
      });
      success();
      toast.show({ message: `${customer.name} added`, symbol: "checkmark.circle" });
      router.replace({ pathname: "/customer/[id]", params: { id: customer.id } });
    } catch (e) {
      if (isSignInExpired(e)) expire();
      else
        setErrors({
          phone:
            e instanceof ApiError && e.status === 409
              ? "A customer with this number already exists."
              : "The customer could not be saved. Try again.",
        });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="bg-background"
        contentInsetAdjustmentBehavior="automatic"
        {...keyboardScrollProps}
        contentContainerStyle={{ ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 16 }}
      >
        <Field label="Name" error={errors.name}>
          <Input
            value={name}
            onChangeText={changeName}
            autoFocus
            autoCapitalize="words"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            accessibilityLabel="Name"
          />
        </Field>
        <Field label="Name in Arabic">
          <Input
            value={nameAr}
            onChangeText={(text) => {
              setArEdited(true);
              setNameAr(text);
            }}
            style={{ textAlign: "right" }}
            accessibilityLabel="Name in Arabic"
          />
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          <Input
            ref={phoneRef}
            value={phone}
            onChangeText={setPhone}
            placeholder="05X XXX XXXX"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            accessibilityLabel="Mobile number"
          />
        </Field>
        <PrimaryButton label="Add customer" onPress={save} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
