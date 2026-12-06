import React, { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { checkForAppUpdate, applyAppUpdate } from "./utils/appUpdater.js";

export const UpdatePromptModal = () => {
  const [updateInfo, setUpdateInfo] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    checkForAppUpdate().then((info) => {
      if (active && info) setUpdateInfo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!updateInfo) return null;

  const handleConfirm = async () => {
    setError("");
    setDownloading(true);
    setProgress(0);
    try {
      await applyAppUpdate(updateInfo, (pct) => setProgress(pct));
      if (updateInfo.type === "apk") {
        setDownloading(false);
        setUpdateInfo(null);
      }
    } catch (err) {
      setError(err?.message || "Update failed. Please try again.");
      setDownloading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999999,
        background: "rgba(4, 5, 10, 0.86)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        className="glass-panel"
        style={{
          width: "100%",
          maxWidth: 420,
          padding: 28,
          border: "1px solid rgba(212, 175, 55, 0.6)",
          boxShadow: "0 0 40px rgba(212, 175, 55, 0.2)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontFamily: "'Orbitron', sans-serif",
            fontSize: 18,
            color: "#D4AF37",
            letterSpacing: 2,
            marginBottom: 10,
          }}
        >
          ORACLE UPDATE AVAILABLE
        </div>
        <div
          style={{
            fontFamily: "'Share Tech Mono', monospace",
            fontSize: 13,
            color: "var(--neon-cyan)",
            marginBottom: 12,
          }}
        >
          VERSION {updateInfo.version} ({updateInfo.type === "apk" ? "FULL APK" : "INSTANT PATCH"})
        </div>
        <div
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: 14,
            color: "rgba(255,255,255,0.85)",
            lineHeight: 1.5,
            marginBottom: 20,
          }}
        >
          {updateInfo.notes}
        </div>

        {downloading && (
          <div style={{ marginBottom: 18 }}>
            <div
              style={{
                width: "100%",
                height: 8,
                background: "rgba(255,255,255,0.1)",
                borderRadius: 4,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${progress}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #00ffff, #D4AF37)",
                  transition: "width 0.2s ease",
                }}
              />
            </div>
            <div
              style={{
                marginTop: 8,
                fontSize: 12,
                fontFamily: "'Share Tech Mono', monospace",
                color: "#D4AF37",
              }}
            >
              DOWNLOADING... {progress}%
            </div>
          </div>
        )}

        {error && (
          <div
            style={{
              color: "#ff4d4d",
              fontSize: 12,
              fontFamily: "'Share Tech Mono', monospace",
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 12 }}>
          <button
            type="button"
            className="btn-imperial-danger"
            disabled={downloading}
            onClick={() => setUpdateInfo(null)}
            style={{ flex: 1, padding: "12px 10px", fontSize: 12 }}
          >
            LATER
          </button>
          <button
            type="button"
            className="btn-imperial"
            disabled={downloading}
            onClick={handleConfirm}
            style={{
              flex: 2,
              padding: "12px 10px",
              fontSize: 12,
              borderColor: "var(--neon-green)",
              color: "var(--neon-green)",
            }}
          >
            {downloading ? "UPDATING..." : "YES, UPDATE NOW"}
          </button>
        </div>
      </div>
    </div>
  );
};
