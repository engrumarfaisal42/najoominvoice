import * as Linking from "expo-linking";

/** Opens WhatsApp on the customer's chat with the message typed in. False when it could not be opened. */
export async function openWhatsApp(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
