import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// The shop's sign-in token. On a phone it lives in the system's secure storage; in the browser preview, which has
// none, in web storage. A phone whose installed app predates secure storage keeps it for the open session only.
const KEY = "najoom_session";

type SecureStore = typeof import("expo-secure-store");
const secure: SecureStore | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoSecureStore")
    ? (require("expo-secure-store") as SecureStore)
    : null;

let memory: string | null = null;
let loaded = false;

export async function readSession(): Promise<string | null> {
  if (loaded) return memory;
  try {
    if (secure) memory = await secure.getItemAsync(KEY);
    else if (Platform.OS === "web") memory = await AsyncStorage.getItem(KEY);
  } catch {
    memory = null;
  }
  loaded = true;
  return memory;
}

export async function writeSession(token: string | null): Promise<void> {
  memory = token;
  loaded = true;
  try {
    if (secure) await (token ? secure.setItemAsync(KEY, token) : secure.deleteItemAsync(KEY));
    else if (Platform.OS === "web") await (token ? AsyncStorage.setItem(KEY, token) : AsyncStorage.removeItem(KEY));
  } catch {
    // The token still holds for this session.
  }
}
