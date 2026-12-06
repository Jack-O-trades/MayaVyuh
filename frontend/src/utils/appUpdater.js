import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { CapacitorUpdater } from "@capgo/capacitor-updater";

const ApkUpdater = registerPlugin("ApkUpdater");

export const UPDATE_MANIFEST_URL =
  "https://raw.githubusercontent.com/Jack-O-trades/MayaVyuh/release-meta/version.json";

function isVersionNewer(remoteVer, localVer) {
  if (!remoteVer || !localVer) return false;
  const rParts = String(remoteVer).replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const lParts = String(localVer).replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(rParts.length, lParts.length);
  for (let i = 0; i < len; i++) {
    const r = rParts[i] || 0;
    const l = lParts[i] || 0;
    if (r > l) return true;
    if (r < l) return false;
  }
  return false;
}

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
      remote.distSha256 &&
      remote.webVersion &&
      isVersionNewer(remote.webVersion, activeWebVersion)
    ) {
      return {
        type: "ota",
        version: remote.webVersion,
        url: remote.distZipUrl,
        checksum: remote.distSha256,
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
      checksum: updateInfo.checksum,
    });
    await CapacitorUpdater.set({ id: bundle.id });
  } finally {
    listener?.remove();
  }
}
