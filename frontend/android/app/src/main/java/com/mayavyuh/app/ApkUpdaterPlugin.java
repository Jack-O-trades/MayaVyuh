package com.mayavyuh.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String apkUrl = call.getString("url");
        if (apkUrl == null || !apkUrl.startsWith("https://")) {
            call.reject("A valid HTTPS APK URL is required.");
            return;
        }

        getBridge().execute(() -> {
            HttpURLConnection conn = null;
            try {
                File updatesDir = new File(getContext().getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    call.reject("Could not create cache directory for update.");
                    return;
                }
                File apkFile = new File(updatesDir, "mayavyuh-update.apk");
                if (apkFile.exists()) {
                    apkFile.delete();
                }

                // Follow HTTPS redirects manually (e.g. GitHub Releases -> CDN)
                String currentUrl = apkUrl;
                int redirects = 0;
                while (redirects < 6) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "MayaVyuh-Android");
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                            || code == HttpURLConnection.HTTP_MOVED_PERM
                            || code == HttpURLConnection.HTTP_SEE_OTHER
                            || code == 307
                            || code == 308) {
                        String nextLocation = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (nextLocation == null || !nextLocation.startsWith("https://")) {
                            call.reject("Invalid redirect URL while downloading APK.");
                            return;
                        }
                        currentUrl = nextLocation;
                        redirects++;
                        continue;
                    }
                    break;
                }

                if (conn == null) {
                    call.reject("Failed to open connection.");
                    return;
                }

                int status = conn.getResponseCode();
                if (status != HttpURLConnection.HTTP_OK) {
                    call.reject("Download failed with HTTP " + status);
                    return;
                }

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0;
                int lastPercent = -1;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(apkFile)) {
                    byte[] buffer = new byte[8192];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int percent = (int) ((downloaded * 100L) / totalBytes);
                            if (percent != lastPercent) {
                                lastPercent = percent;
                                JSObject progress = new JSObject();
                                progress.put("progress", percent);
                                notifyListeners("apkDownloadProgress", progress);
                            }
                        }
                    }
                    out.flush();
                }

                Uri apkUri = FileProvider.getUriForFile(
                        getContext(),
                        getContext().getPackageName() + ".fileprovider",
                        apkFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                getActivity().runOnUiThread(() -> {
                    getActivity().startActivity(installIntent);
                    JSObject res = new JSObject();
                    res.put("started", true);
                    res.put("canRequestPackageInstalls",
                            Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                                    || getContext().getPackageManager().canRequestPackageInstalls());
                    call.resolve(res);
                });
            } catch (Exception e) {
                call.reject("Failed to download/install APK: " + e.getMessage(), e);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }
}
