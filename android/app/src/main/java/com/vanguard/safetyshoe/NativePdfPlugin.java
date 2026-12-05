package com.vanguard.safetyshoe;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "NativePdf")
public class NativePdfPlugin extends Plugin {

    private WebView activePrintWebView;

    @PluginMethod
    public void savePdfToDownloads(PluginCall call) {
        String rawFileName = call.getString("fileName", "Vanguard_Document.pdf");
        String base64Data = call.getString("base64Data");
        boolean openAfterSave = call.getBoolean("openAfterSave", true);

        if (base64Data == null || base64Data.trim().isEmpty()) {
            call.reject("Missing PDF data");
            return;
        }

        String safeFileName = sanitizeFileName(rawFileName);
        byte[] pdfBytes;
        try {
            pdfBytes = Base64.decode(base64Data, Base64.DEFAULT);
        } catch (IllegalArgumentException ex) {
            call.reject("Invalid base64 PDF payload", ex);
            return;
        }

        if (pdfBytes.length == 0) {
            call.reject("Empty PDF payload");
            return;
        }

        Context context = getContext();
        Uri savedUri = null;
        String savedPath;

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = context.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeFileName);
                values.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Vanguard");
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                savedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (savedUri == null) {
                    call.reject("Failed to create MediaStore entry");
                    return;
                }

                try (OutputStream out = resolver.openOutputStream(savedUri)) {
                    if (out == null) {
                        call.reject("Failed to open Downloads output stream");
                        return;
                    }
                    out.write(pdfBytes);
                    out.flush();
                }

                ContentValues readyValues = new ContentValues();
                readyValues.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(savedUri, readyValues, null, null);
                savedPath = "Downloads/Vanguard/" + safeFileName;
            } else {
                File downloadsDir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (downloadsDir == null) {
                    downloadsDir = context.getFilesDir();
                }
                if (!downloadsDir.exists() && !downloadsDir.mkdirs()) {
                    call.reject("Failed to create Downloads directory");
                    return;
                }
                File outFile = new File(downloadsDir, safeFileName);
                try (FileOutputStream out = new FileOutputStream(outFile)) {
                    out.write(pdfBytes);
                    out.flush();
                }
                savedUri = FileProvider.getUriForFile(
                    context,
                    context.getPackageName() + ".fileprovider",
                    outFile
                );
                savedPath = outFile.getAbsolutePath();
            }

            if (openAfterSave && savedUri != null && getActivity() != null) {
                final Uri viewUri = savedUri;
                getActivity().runOnUiThread(() -> {
                    try {
                        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                        viewIntent.setDataAndType(viewUri, "application/pdf");
                        viewIntent.addFlags(
                            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK
                        );
                        getContext().startActivity(viewIntent);
                    } catch (Exception ignored) {
                        // Device has no PDF viewer installed; file is still saved in Downloads
                    }
                });
            }

            JSObject result = new JSObject();
            result.put("saved", true);
            result.put("fileName", safeFileName);
            result.put("path", savedPath);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Failed to save PDF: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void printHtml(PluginCall call) {
        String html = call.getString("html");
        String jobName = call.getString("jobName", "Vanguard_Document");

        if (html == null || html.trim().isEmpty()) {
            call.reject("Missing HTML content");
            return;
        }

        if (getActivity() == null) {
            call.reject("Activity unavailable");
            return;
        }

        final String safeJobName = jobName.replaceAll("[^a-zA-Z0-9_.-]+", "_");

        getActivity().runOnUiThread(() -> {
            try {
                WebView printWebView = new WebView(getActivity());
                printWebView.getSettings().setJavaScriptEnabled(false);
                activePrintWebView = printWebView;

                final boolean[] printed = { false };
                printWebView.setWebViewClient(
                    new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            if (printed[0] || getActivity() == null) {
                                return;
                            }
                            printed[0] = true;
                            try {
                                PrintManager printManager =
                                    (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                                if (printManager == null) {
                                    call.reject("Print service unavailable");
                                    return;
                                }
                                PrintAttributes attrs = new PrintAttributes.Builder()
                                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                    .setResolution(
                                        new PrintAttributes.Resolution("pdf", "PDF", 300, 300)
                                    )
                                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                    .build();
                                printManager.print(
                                    safeJobName,
                                    view.createPrintDocumentAdapter(safeJobName),
                                    attrs
                                );
                                call.resolve();
                            } catch (Exception ex) {
                                call.reject("Print failed: " + ex.getMessage(), ex);
                            }
                        }
                    }
                );

                printWebView.loadDataWithBaseURL("about:blank", html, "text/html", "UTF-8", null);
            } catch (Exception ex) {
                call.reject("Failed to prepare print view: " + ex.getMessage(), ex);
            }
        });
    }

    private static String sanitizeFileName(String raw) {
        String cleaned = (raw == null ? "Vanguard_Document.pdf" : raw)
            .replaceAll("[/\\\\:*?\"<>|\\p{Cntrl}]+", "_")
            .trim();
        if (cleaned.isEmpty()) {
            cleaned = "Vanguard_Document.pdf";
        }
        if (!cleaned.toLowerCase().endsWith(".pdf")) {
            cleaned = cleaned + ".pdf";
        }
        return cleaned;
    }
}
