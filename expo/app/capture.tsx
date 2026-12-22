import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CustomerLine } from "@/components/app/CustomerLine";
import { Field, LanguageChoice, LedgerSkeleton, LoadError, Money, PrimaryButton } from "@/components/app/parts";
import { QrScan } from "@/components/app/QrScan";
import { DateField, EmptyState } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  createInvoice,
  type CreateInvoiceOutput,
  listCustomers,
  type ListCustomersOutput,
  markInvoiceSent,
  scanInvoicePhoto,
} from "@/lib/api.gen";
import { isSignInExpired, useAuth } from "@/lib/auth";
import { type Photo, photosAvailable, qrInPhoto, takePhoto } from "@/lib/camera";
import { fromDay, parseAmount, toDay } from "@/lib/format";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { invoiceMessage, type Language, whatsappUrl } from "@/lib/messages";
import { keyboardScrollProps } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/useLoad";
import { openWhatsApp } from "@/lib/whatsapp";
import { parseZatcaQr, zatcaWhen } from "@/lib/zatca";

type Customer = ListCustomersOutput["customers"][number];
type Step = "customer" | "method" | "scan" | "form" | "done";

const PHOTO_PROBLEMS = {
  denied: "The camera is turned off for this app in the phone's settings",
  unavailable: "Photos need the latest version of the app",
  failed: "The photo could not be read",
} as const;

export default function CaptureScreen() {
  const params = useLocalSearchParams<{ customerId?: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { expire } = useAuth();
  const { data, failed, retry } = useLoad(listCustomers);

  const [pickedId, setPickedId] = useState<string | null>(params.customerId ?? null);
  const [step, setStep] = useState<Step>(params.customerId ? "method" : "customer");
  const [query, setQuery] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(() => new Date());
  const [time, setTime] = useState("");
  const [amount, setAmount] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [reading, setReading] = useState<"" | "invoice" | "number">("");
  const [errors, setErrors] = useState<{ number?: string; amount?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);
  const [posted, setPosted] = useState<CreateInvoiceOutput | null>(null);
  const [language, setLanguage] = useState<Language>("english");

  const customer = data?.customers.find((c) => c.id === pickedId) ?? null;
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const all = data?.customers ?? [];
    return q
      ? all.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.nameAr ?? "").includes(query.trim()) ||
            (digits.length > 2 && c.phone.replace(/\D/g, "").includes(digits)),
        )
      : all;
  }, [data, query]);

  const content = { ...readable, padding: 20, paddingBottom: insets.bottom + 32, gap: 16 };

  const startOver = (keepCustomer: boolean) => {
    setNumber("");
    setDate(new Date());
    setTime("");
    setAmount("");
    setPhoto(null);
    setErrors({});
    setPosted(null);
    if (!keepCustomer) setPickedId(null);
    setStep(keepCustomer ? "method" : "customer");
  };

  const fillFromQr = (text: string): boolean => {
    const qr = parseZatcaQr(text);
    if (!qr) return false;
    const when = zatcaWhen(qr.timestamp);
    setAmount(Number.parseFloat(qr.total).toFixed(2));
    if (when.day) setDate(fromDay(when.day));
    setTime(when.time);
    return true;
  };

  const onCode = (text: string) => {
    if (fillFromQr(text)) {
      success();
      setStep("form");
      toast.show({ message: "Amount, date and time filled from the code", symbol: "checkmark.circle" });
    } else {
      toast.show({ message: "That code has no invoice total", symbol: "exclamationmark.triangle" });
    }
  };

  const explain = (problem: "cancelled" | "denied" | "unavailable" | "failed") => {
    if (problem !== "cancelled") toast.show({ message: PHOTO_PROBLEMS[problem], symbol: "exclamationmark.triangle" });
  };

  // A photo of the whole invoice: the QR code, when it has one, gives the amount, date and time; the reading of
  // the paper gives the invoice number, and the rest when there is no code.
  const photographInvoice = async () => {
    const shot = await takePhoto("camera");
    if ("problem" in shot) return explain(shot.problem);
    setPhoto(shot.photo);
    setStep("form");
    setReading("invoice");
    try {
      const [code, read] = await Promise.all([
        qrInPhoto(shot.photo.uri),
        scanInvoicePhoto({ imageBase64: shot.photo.base64 }).catch((e: unknown) => {
          if (isSignInExpired(e)) expire();
          return null;
        }),
      ]);
      const fromCode = code ? fillFromQr(code) : false;
      if (read?.invoiceNumber) setNumber(read.invoiceNumber);
      if (!fromCode && read) {
        const value = parseAmount(read.amount);
        if (value !== null) setAmount(value.toFixed(2));
        if (/^\d{4}-\d{2}-\d{2}$/.test(read.invoiceDate)) setDate(fromDay(read.invoiceDate));
      }
      toast.show(
        fromCode
          ? { message: "Amount, date and time filled from the code", symbol: "checkmark.circle" }
          : read
            ? { message: "Filled from the photo. Check the amount", symbol: "checkmark.circle" }
            : { message: "The photo could not be read. Type the details in", symbol: "exclamationmark.triangle" },
      );
    } finally {
      setReading("");
    }
  };

  const readNumber = async () => {
    let source = photo;
    if (!source) {
      const shot = await takePhoto("camera");
      if ("problem" in shot) return explain(shot.problem);
      source = shot.photo;
      setPhoto(source);
    }
    setReading("number");
    try {
      const read = await scanInvoicePhoto({ imageBase64: source.base64 });
      if (read.invoiceNumber) {
        setNumber(read.invoiceNumber);
        setErrors((e) => ({ ...e, number: undefined }));
        tick();
      } else {
        toast.show({ message: "No invoice number found in the photo", symbol: "exclamationmark.triangle" });
      }
    } catch (e) {
      if (isSignInExpired(e)) expire();
      else toast.show({ message: "The photo could not be read", symbol: "exclamationmark.triangle" });
    } finally {
      setReading("");
    }
  };

  const attach = async (source: "camera" | "library") => {
    const shot = await takePhoto(source);
    if ("problem" in shot) return explain(shot.problem);
    setPhoto(shot.photo);
  };

  const save = async () => {
    if (!customer) return;
    const value = parseAmount(amount);
    const next: typeof errors = {};
    if (!number.trim()) next.number = "Enter the invoice number.";
    if (value === null) next.amount = "Enter the invoice total.";
    setErrors(next);
    if (value === null || next.number) return;
    setSaving(true);
    try {
      const result = await createInvoice({
        customerId: customer.id,
        invoiceNumber: number.trim(),
        invoiceDate: toDay(date),
        amount: value,
        ...(photo ? { imageBase64: photo.base64 } : {}),
      });
      success();
      setPosted(result);
      setStep("done");
    } catch (e) {
      if (isSignInExpired(e)) expire();
      else setErrors({ save: "The invoice could not be saved. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const send = async () => {
    if (!posted || !customer) return;
    const message = invoiceMessage({
      language,
      name: customer.name,
      nameAr: customer.nameAr,
      invoiceDate: posted.invoice.invoiceDate,
      invoiceTime: time,
      invoiceNumber: posted.invoice.invoiceNumber,
      amount: posted.invoice.amount,
      totalDue: posted.totalDue,
      imageUrl: posted.invoice.imageUrl,
    });
    if (await openWhatsApp(whatsappUrl(customer.phone, message))) {
      void markInvoiceSent({ id: posted.invoice.id, language }).catch(() => undefined);
    } else {
      toast.show({ message: "WhatsApp could not be opened", symbol: "exclamationmark.triangle" });
    }
  };

  if (step === "customer") {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <FlatList
          className="bg-background"
          data={data ? matches : []}
          keyExtractor={(c) => c.id}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ ...readable, paddingBottom: insets.bottom + 32 }}
          ListHeaderComponent={
            <View className="gap-item px-margin pb-item pt-inset">
              <Text variant="subtitle">Whose invoice is it?</Text>
              <Input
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
          renderItem={({ item, index }) => (
            <CustomerLine
              customer={item}
              last={index === matches.length - 1}
              onPress={() => {
                tick();
                setPickedId(item.id);
                setStep("method");
              }}
            />
          )}
          ListEmptyComponent={
            failed ? (
              <LoadError what="The customers could not be loaded." onRetry={retry} />
            ) : !data ? (
              <LedgerSkeleton />
            ) : query.trim() ? (
              <Text className="px-margin py-group text-center text-muted-foreground">No customer matches “{query.trim()}”.</Text>
            ) : (
              <View className="py-pause">
                <EmptyState
                  title="No customers yet"
                  description="Add a customer first, then post their invoice."
                  action={{ label: "New customer", onPress: () => router.push("/customer/new") }}
                />
              </View>
            )
          }
        />
      </KeyboardAvoidingView>
    );
  }

  const who = (
    <View className="flex-row items-baseline justify-between gap-item">
      {customer ? (
        <>
          <Text className="flex-1 font-semibold">{customer.name}</Text>
          <View className="flex-row items-baseline gap-stack">
            <Text variant="caption">{customer.due > 0 ? "owes" : "settled"}</Text>
            {customer.due > 0 ? <Money value={customer.due} /> : null}
          </View>
        </>
      ) : (
        <View className="h-[22px] w-[50%] rounded-full bg-muted" />
      )}
    </View>
  );

  if (step === "done" && posted) {
    const paidFromCredit = posted.invoice.status === "paid";
    return (
      <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={content}>
        <View className="py-inset">
          <Text variant="caption" className="font-medium text-primary">
            Posted to {customer?.name ?? posted.invoice.customerName}
          </Text>
          <Money value={posted.invoice.amount} size={44} weight="700" />
          <View className="mt-item flex-row items-baseline gap-stack">
            <Text className="text-muted-foreground">
              {posted.totalDue > 0 ? "Now owes" : paidFromCredit ? "Paid from their credit" : "Account settled"}
            </Text>
            {posted.totalDue > 0 ? <Money value={posted.totalDue} /> : null}
          </View>
        </View>
        <Text variant="caption" className="font-medium">
          Invoice on WhatsApp
        </Text>
        <LanguageChoice value={language} onChange={setLanguage} />
        <PrimaryButton label="Send on WhatsApp" onPress={send} disabled={!customer} />
        <Button variant="tinted" onPress={() => startOver(false)}>
          Another invoice
        </Button>
        <Button variant="ghost" onPress={() => router.back()}>
          Done
        </Button>
      </ScrollView>
    );
  }

  if (step === "method" || step === "scan") {
    return (
      <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={content}>
        {who}
        {step === "scan" ? (
          <>
            <QrScan onCode={onCode} />
            <Button variant="ghost" onPress={() => setStep("method")}>
              Another way
            </Button>
          </>
        ) : (
          <>
            <View>
              <Way
                icon="qrcode"
                android="qr_code_scanner"
                title="Scan the QR code"
                detail="Exact amount, date and time"
                onPress={() => setStep("scan")}
                tint={colors.primary}
              />
              <Way
                icon="camera"
                android="photo_camera"
                title="Photograph the invoice"
                detail="The number and total are read off the photo"
                onPress={() => void photographInvoice()}
                tint={colors.primary}
              />
              <Way
                icon="keyboard"
                android="keyboard"
                title="Type it in"
                detail="When there is no code and no print"
                onPress={() => setStep("form")}
                tint={colors.primary}
                last
              />
            </View>
            {params.customerId ? null : (
              <Button variant="ghost" onPress={() => startOver(false)}>
                Change customer
              </Button>
            )}
          </>
        )}
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView className="bg-background" contentInsetAdjustmentBehavior="automatic" {...keyboardScrollProps} contentContainerStyle={content}>
        {who}
        {reading === "invoice" ? (
          <Text variant="caption" className="font-medium text-primary" accessibilityLiveRegion="polite">
            Reading the invoice…
          </Text>
        ) : null}
        <Field label="Total (SAR)" error={errors.amount}>
          <Input
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            accessibilityLabel="Invoice total"
            style={{ fontSize: 22, fontVariant: ["tabular-nums"] }}
          />
        </Field>
        <Field label="Invoice number" error={errors.number}>
          <Input value={number} onChangeText={setNumber} autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Invoice number" />
        </Field>
        {photosAvailable ? (
          <Button variant="tinted" onPress={() => void readNumber()} disabled={reading !== ""}>
            {reading === "number" ? "Reading the number…" : photo ? "Read the number from the photo" : "Read the number with the camera"}
          </Button>
        ) : null}
        <DateField label="Date" value={date} onChange={setDate} />
        <Field label="Time on the invoice">
          <Input
            value={time}
            onChangeText={setTime}
            placeholder="14:30"
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Time on the invoice"
          />
        </Field>
        <View className="gap-stack">
          <Text variant="caption" className="font-medium">
            Photo of the invoice
          </Text>
          {photo ? (
            <View className="flex-row items-center gap-item">
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                transition={200}
                accessibilityLabel="Photo of the invoice"
                style={{ width: 72, height: 96, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}
              />
              <View className="flex-1 gap-stack">
                <Text variant="caption">The customer gets a link to this photo.</Text>
                <Button variant="ghost" className="self-start" onPress={() => setPhoto(null)}>
                  Remove photo
                </Button>
              </View>
            </View>
          ) : photosAvailable ? (
            <View className="flex-row gap-item">
              <Button variant="tinted" className="flex-1" onPress={() => void attach("camera")}>
                Take photo
              </Button>
              <Button variant="tinted" className="flex-1" onPress={() => void attach("library")}>
                Choose photo
              </Button>
            </View>
          ) : (
            <Text variant="caption">Photos need the latest version of the app.</Text>
          )}
        </View>
        {errors.save ? <Text className="text-destructive">{errors.save}</Text> : null}
        <PrimaryButton label="Post invoice" onPress={save} busy={saving} disabled={!customer || reading !== ""} />
        <Button variant="ghost" onPress={() => startOver(true)}>
          Start again
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Way({
  icon,
  android,
  title,
  detail,
  onPress,
  tint,
  last,
}: {
  icon: Parameters<typeof symbolProps>[0];
  android: string;
  title: string;
  detail: string;
  onPress: () => void;
  tint: string;
  last?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="flex-row items-center gap-inset active:bg-card">
      <SymbolView {...symbolProps(icon, { android: android as never })} size={28} tintColor={tint} />
      <View className={`min-h-[72px] flex-1 justify-center gap-[2px] py-item ${last ? "" : "border-b-hairline border-border"}`}>
        <Text className="font-semibold">{title}</Text>
        <Text variant="caption">{detail}</Text>
      </View>
    </Pressable>
  );
}
