import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

type CameraModule = typeof import("expo-camera");
type PickerModule = typeof import("expo-image-picker");

// Both are part of the installed app only after its next update, so each is loaded only where it exists.
export const cameraModule: CameraModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoCamera") ? (require("expo-camera") as CameraModule) : null;
const pickerModule: PickerModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExponentImagePicker")
    ? (require("expo-image-picker") as PickerModule)
    : null;

export const photosAvailable = pickerModule !== null;

export type Photo = { base64: string; uri: string };
export type PhotoResult = { photo: Photo } | { problem: "cancelled" | "denied" | "unavailable" | "failed" };

/** A JPEG small enough to send: the phone's photo at reduced quality. */
export async function takePhoto(source: "camera" | "library"): Promise<PhotoResult> {
  if (!pickerModule) return { problem: "unavailable" };
  try {
    if (source === "camera" && Platform.OS !== "web") {
      const permission = await pickerModule.requestCameraPermissionsAsync();
      if (!permission.granted) return { problem: "denied" };
    }
    const options = { mediaTypes: ["images" as const], quality: 0.35, base64: true, exif: false };
    const result =
      source === "camera" && Platform.OS !== "web"
        ? await pickerModule.launchCameraAsync(options)
        : await pickerModule.launchImageLibraryAsync(options);
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return { problem: "cancelled" };
    let base64 = asset.base64 ?? "";
    // The browser hands back a data: address instead of the bare base64.
    if (!base64 && asset.uri.startsWith("data:")) base64 = asset.uri.slice(asset.uri.indexOf(",") + 1);
    if (!base64) return { problem: "failed" };
    return { photo: { base64, uri: asset.uri } };
  } catch {
    return { problem: "failed" };
  }
}

/** The text of a QR code found in a saved photo, or null. */
export async function qrInPhoto(uri: string): Promise<string | null> {
  if (!cameraModule || Platform.OS === "web") return null;
  try {
    const found = await cameraModule.Camera.scanFromURLAsync(uri, ["qr"]);
    return found[0]?.data ?? null;
  } catch {
    return null;
  }
}
