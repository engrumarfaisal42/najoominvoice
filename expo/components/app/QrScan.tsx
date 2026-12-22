import { useRef } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { cameraModule } from "@/lib/camera";

type CameraModule = NonNullable<typeof cameraModule>;

/** The live camera, reading the QR code printed on the invoice. Asks for the camera only when this opens. */
export function QrScan({ onCode }: { onCode: (text: string) => void }) {
  if (!cameraModule) {
    return (
      <View className="items-center gap-item rounded-card bg-card p-margin">
        <Text className="text-center">Scanning needs the latest version of the app.</Text>
        <Text variant="caption" className="text-center">
          Update the app, or take a photo or type the invoice in.
        </Text>
      </View>
    );
  }
  return <LiveScan camera={cameraModule} onCode={onCode} />;
}

function LiveScan({ camera, onCode }: { camera: CameraModule; onCode: (text: string) => void }) {
  const [permission, request] = camera.useCameraPermissions();
  const lastAt = useRef(0);

  if (!permission?.granted) {
    const blocked = permission ? !permission.canAskAgain : false;
    return (
      <View className="items-center gap-item rounded-card bg-card p-margin">
        <Text className="text-center font-semibold">Point the camera at the invoice's QR code</Text>
        <Text variant="caption" className="text-center">
          {blocked
            ? "The camera is turned off for this app. Turn it on in the phone's settings, or take another way below."
            : "The amount, date and time are read from the code, so nothing is typed."}
        </Text>
        {blocked ? null : (
          <Button className="self-stretch" onPress={() => void request()}>
            Continue
          </Button>
        )}
      </View>
    );
  }

  return (
    <View className="overflow-hidden rounded-card bg-card" style={{ aspectRatio: 1 }}>
      <camera.CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={(result) => {
          // One reading at a time: the camera reports the same code many times a second.
          const now = Date.now();
          if (now - lastAt.current < 1500) return;
          lastAt.current = now;
          onCode(result.data);
        }}
        accessibilityLabel="Camera, looking for the invoice's QR code"
      />
    </View>
  );
}
