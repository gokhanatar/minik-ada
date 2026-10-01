import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.minikada.game",
  appName: "Minik Ada",
  webDir: "dist",
  ios: { contentInset: "never" },
  android: { webContentsDebuggingEnabled: false },
};

export default config;
