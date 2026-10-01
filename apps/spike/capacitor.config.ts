import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.minikada.spike",
  appName: "Minik Spike",
  webDir: "dist",
  ios: { contentInset: "never" },
  android: { webContentsDebuggingEnabled: false },
};

export default config;
