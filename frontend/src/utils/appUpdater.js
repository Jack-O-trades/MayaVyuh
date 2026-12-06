import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { CapacitorUpdater } from "@capgo/capacitor-updater";

const ApkUpdater = registerPlugin("ApkUpdater");

export const UPDATE_MANIFEST_URL =
  "https://raw.githubusercontent.com/Jack-O-trades/MayaVyuh/release-meta/version.json";

export function markAppReady() {
  if (!Capacitor.isNativePlatform()) return;
  CapacitorUpdater.notifyAppReady().catch(() => {});
}

export async function checkForAppUpdate() {
  if (!Capacitor.isNativePlatform()) return null;

  try {
    const res = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;

    const remote = await res.json();
    const appInfo = await App.getInfo();
    const currentBundle = await CapacitorUpdater.current();

    const currentNativeCode = Number(appInfo.build || 0);
    const activeWebVersion =
      currentBundle?.bundle?.version && currentBundle.bundle.version !== "builtin"
        ? currentBundle.bundle.version
        : appInfo.version;

    const minNativeCode = Number(remote.minNativeVersionCode || 0);
    if (remote.apkUrl && minNativeCode > currentNativeCode) {
      return {
        type: "apk",
        version: remote.nativeVersionName || remote.webVersion,
        url: remote.apkUrl,
        notes: remote.notes || "A native app update is available.",
      };
    }

    if (
      remote.distZipUrl &&
      remote.webVersion &&
      remote.webVersion !== activeWebVersion
    ) {
      return {
        type: "ota",
        version: remote.webVersion,
        url: remote.distZipUrl,
        notes: remote.notes || "A new app update is available.",
      };
    }

    return null;
  } catch (err) {
    console.warn("Update check failed:", err);
    return null;
  }
}

export async function applyAppUpdate(updateInfo, onProgress) {
  if (!updateInfo) return;

  if (updateInfo.type === "apk") {
    const listener = await ApkUpdater.addListener("apkDownloadProgress", (ev) => {
      if (onProgress && typeof ev?.progress === "number") {
        onProgress(ev.progress);
      }
    });
    try {
      await ApkUpdater.downloadAndInstall({ url: updateInfo.url });
    } finally {
      listener?.remove();
    }
    return;
  }

  const listener = await CapacitorUpdater.addListener("download", (ev) => {
    if (onProgress && typeof ev?.percent === "number") {
      onProgress(ev.percent);
    }
  });

  try {
    const bundle = await CapacitorUpdater.download({
      url: updateInfo.url,
      version: updateInfo.version,
    });
    await CapacitorUpdater.set({ id: bundle.id });
  } finally {
    listener?.remove();
  }
}
