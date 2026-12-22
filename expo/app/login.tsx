import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text as RNText, type TextInputInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, PrimaryButton } from "@/components/app/parts";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError } from "@/lib/api.gen";
import { useAuth } from "@/lib/auth";
import { readable } from "@/lib/layout";
import { isBackendAvailable } from "@/lib/lovable-api";
import { keyboardScrollProps } from "@/lib/motion";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 401
          ? "That username or password is not right."
          : isBackendAvailable()
            ? "Could not sign in. Check your connection and try again."
            : "Sign-in is not available here.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="bg-background"
        {...keyboardScrollProps}
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          justifyContent: "center",
          paddingTop: insets.top + 32,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 20,
        }}
      >
        <View className="mb-pause">
          <RNText accessibilityRole="header" className="text-foreground" style={{ fontSize: 34, lineHeight: 41, fontWeight: "800", letterSpacing: -0.8 }}>
            Najoom Market
          </RNText>
          <RNText className="text-primary" style={{ fontSize: 22, lineHeight: 30, fontWeight: "600", textAlign: "left" }}>
            سوق نجوم
          </RNText>
          <Text className="mt-item text-muted-foreground">Sign in to open the shop's ledger.</Text>
        </View>
        <View className="gap-inset">
          <Field label="Username">
            <Input
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="username"
              autoComplete="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              accessibilityLabel="Username"
            />
          </Field>
          <Field label="Password" error={error || undefined}>
            <Input
              ref={passwordRef}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="password"
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={submit}
              accessibilityLabel="Password"
            />
          </Field>
          <PrimaryButton label="Sign in" onPress={submit} busy={busy} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
