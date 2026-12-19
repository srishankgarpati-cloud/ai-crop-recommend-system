package com.cropai.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import java.io.File;
import java.io.InputStream;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.splashscreen.SplashScreen;

/**
 * MainActivity — hosts the CropAI web frontend inside a full-screen WebView.
 *
 * The app bundles the frontend HTML/CSS/JS under assets/www/ and loads it
 * locally so the UI works instantly without a network connection (API calls
 * still need the backend running).
 *
 * The backend URL is read from AndroidManifest meta-data so you can change
 * it without editing Java code.
 */
public class MainActivity extends AppCompatActivity {

    private WebView webView;
    private LinearLayout errorLayout;
    private String backendUrl;
    private boolean isLoaded = false;
    private ValueCallback<Uri[]> filePathCallback;
    private Uri cameraPhotoUri;
    private ActivityResultLauncher<Intent> fileChooserLauncher;
    private ActivityResultLauncher<String[]> locationPermLauncher;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle savedInstanceState) {
        // Splash screen (Android 12+)
        SplashScreen.installSplashScreen(this);

        super.onCreate(savedInstanceState);

        // Edge-to-edge dark status & nav bars
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.parseColor("#07180E"));
        window.setNavigationBarColor(Color.parseColor("#07180E"));
        window.getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        );

        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);
        errorLayout = findViewById(R.id.error_layout);
        Button retryBtn = findViewById(R.id.btn_retry);

        // Read backend URL from manifest meta-data
        backendUrl = "https://cropai-smart.netlify.app"; // default for production
        try {
            ApplicationInfo appInfo = getPackageManager()
                .getApplicationInfo(getPackageName(), PackageManager.GET_META_DATA);
            if (appInfo.metaData != null) {
                String url = appInfo.metaData.getString("com.cropai.BACKEND_URL");
                if (url != null && !url.isEmpty()) {
                    backendUrl = url;
                }
            }
        } catch (PackageManager.NameNotFoundException ignored) { }

        // Register file chooser & runtime location permission launchers
        fileChooserLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (filePathCallback == null) return;
                Uri[] results = null;
                if (result.getResultCode() == RESULT_OK) {
                    Intent data = result.getData();
                    if (data != null && data.getData() != null) {
                        results = new Uri[] { data.getData() };
                    } else if (data != null && data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    } else if (cameraPhotoUri != null) {
                        results = new Uri[] { cameraPhotoUri };
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
                cameraPhotoUri = null;
            }
        );

        locationPermLauncher = registerForActivityResult(
            new ActivityResultContracts.RequestMultiplePermissions(),
            perms -> { }
        );
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            locationPermLauncher.launch(new String[] {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            });
        }

        // ── Configure WebView ──
        if (0 != (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE)) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setGeolocationEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " CropAI-Android/1.0");

        // Enable viewport meta tag support
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        webView.setBackgroundColor(Color.parseColor("#07180E"));

        // WebViewClient — handle page loading, errors, API url rewriting
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                // Keep navigation within the app
                if (url.startsWith("https://cropai.local/") || url.startsWith("file://") || url.startsWith(backendUrl)) {
                    return false;
                }
                // Open external links in the browser
                return false;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                // Pre-inject backend URL early
                String earlyInject = "window.__CROPAI_BACKEND = '" + backendUrl + "';";
                view.evaluateJavascript(earlyInject, null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                isLoaded = true;
                showWebView();

                // Inject the backend URL into the page so API calls work
                String injectScript =
                    "window.__CROPAI_BACKEND = '" + backendUrl + "';\n" +
                    "window.API_BASE = '" + backendUrl + "';";
                view.evaluateJavascript(injectScript, null);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        WebResourceError error) {
                super.onReceivedError(view, request, error);
                // Only show error for main frame failures (ignore missing favicons, etc.)
                if (request.isForMainFrame() && (request.getUrl().toString().startsWith("file:///android_asset") || request.getUrl().toString().startsWith("https://cropai.local/"))) {
                    showError();
                }
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("https://cropai.local/")) {
                    String path = url.substring("https://cropai.local/".length());
                    if (path.isEmpty() || path.equals("/")) path = "index.html";
                    // strip query params or hash if any
                    int qIdx = path.indexOf('?');
                    if (qIdx != -1) path = path.substring(0, qIdx);
                    int hIdx = path.indexOf('#');
                    if (hIdx != -1) path = path.substring(0, hIdx);
                    
                    try {
                        InputStream is = getAssets().open("www/" + path);
                        String mime = "text/html";
                        if (path.endsWith(".css")) mime = "text/css";
                        else if (path.endsWith(".js")) mime = "application/javascript";
                        else if (path.endsWith(".png")) mime = "image/png";
                        else if (path.endsWith(".jpg") || path.endsWith(".jpeg")) mime = "image/jpeg";
                        else if (path.endsWith(".svg")) mime = "image/svg+xml";
                        
                        return new WebResourceResponse(mime, "UTF-8", is);
                    } catch (Exception e) {
                        return null;
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        // WebChromeClient — handle geolocation & file/image chooser (Pest Scan + CSV)
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin,
                    GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }

            @Override
            public boolean onShowFileChooser(WebView webView,
                    ValueCallback<Uri[]> filePathCallbackParam,
                    FileChooserParams fileChooserParams) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = filePathCallbackParam;

                String[] acceptTypes = fileChooserParams != null ? fileChooserParams.getAcceptTypes() : new String[0];
                boolean wantsImage = false;
                for (String t : acceptTypes) {
                    if (t != null && t.contains("image")) { wantsImage = true; break; }
                }

                Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
                contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
                contentIntent.setType(wantsImage ? "image/*" : "*/*");

                Intent chooserIntent = Intent.createChooser(contentIntent,
                    wantsImage ? "Select or Capture Leaf Photo" : "Choose File");

                if (wantsImage) {
                    try {
                        File photoFile = File.createTempFile("pest_leaf_", ".jpg", getCacheDir());
                        cameraPhotoUri = FileProvider.getUriForFile(
                            MainActivity.this,
                            getPackageName() + ".fileprovider",
                            photoFile
                        );
                        Intent captureIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        captureIntent.putExtra(MediaStore.EXTRA_OUTPUT, cameraPhotoUri);
                        captureIntent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        chooserIntent.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { captureIntent });
                    } catch (Exception ignored) {
                        cameraPhotoUri = null;
                    }
                }

                try {
                    fileChooserLauncher.launch(chooserIntent);
                    return true;
                } catch (Exception e) {
                    if (filePathCallback != null) {
                        filePathCallback.onReceiveValue(null);
                        filePathCallback = null;
                    }
                    return false;
                }
            }
        });

        // Disable WebView over-scroll glow/bounce effect (prevents "refreshing" appearance when scrolling up)
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(true);

        // Retry button on error screen
        retryBtn.setOnClickListener(v -> loadApp());

        // Handle back button — go back in WebView history first
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });

        // Load the app
        loadApp();
    }

    /**
     * Load the bundled frontend from assets/www/index.html.
     * Before loading, we inject a modified version of app.js that points
     * API_BASE to the configured backend URL.
     */
    private void loadApp() {
        showWebView();
        webView.loadUrl("https://cropai.local/index.html");
    }

    private void showWebView() {
        webView.setVisibility(View.VISIBLE);
        errorLayout.setVisibility(View.GONE);
    }

    private void showError() {
        webView.setVisibility(View.GONE);
        errorLayout.setVisibility(View.VISIBLE);
    }

    @SuppressWarnings("deprecation")
    private boolean isNetworkAvailable() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (cm == null) return false;
        NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return caps != null && (
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ||
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
        );
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }
}
