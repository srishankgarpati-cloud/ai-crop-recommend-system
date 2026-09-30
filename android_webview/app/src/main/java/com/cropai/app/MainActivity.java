package com.cropai.app;

import android.annotation.SuppressLint;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.splashscreen.SplashScreen;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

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
    private SwipeRefreshLayout swipeRefresh;
    private LinearLayout errorLayout;
    private String backendUrl;
    private boolean isLoaded = false;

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
        swipeRefresh = findViewById(R.id.swipe_refresh);
        errorLayout = findViewById(R.id.error_layout);
        Button retryBtn = findViewById(R.id.btn_retry);

        // Read backend URL from manifest meta-data
        backendUrl = "https://cropai-backend.onrender.com"; // default for production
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
                if (url.startsWith("file://") || url.startsWith(backendUrl)) {
                    return false;
                }
                // Open external links in the browser
                return false;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                swipeRefresh.setRefreshing(true);
                // Pre-inject backend URL early
                String earlyInject = "window.__CROPAI_BACKEND = '" + backendUrl + "';";
                view.evaluateJavascript(earlyInject, null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                swipeRefresh.setRefreshing(false);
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
                if (request.isForMainFrame() && request.getUrl().toString().startsWith("file:///android_asset")) {
                    showError();
                }
            }
        });

        // WebChromeClient — handle geolocation permissions
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin,
                    GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }
        });

        // Pull-to-refresh reloads the page
        swipeRefresh.setColorSchemeColors(
            Color.parseColor("#38B56B"),
            Color.parseColor("#2E7D32")
        );
        swipeRefresh.setProgressBackgroundColorSchemeColor(Color.parseColor("#0E2A1A"));
        swipeRefresh.setOnRefreshListener(() -> {
            if (isLoaded) {
                webView.reload();
            } else {
                loadApp();
            }
        });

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
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    private void showWebView() {
        webView.setVisibility(View.VISIBLE);
        errorLayout.setVisibility(View.GONE);
    }

    private void showError() {
        webView.setVisibility(View.GONE);
        errorLayout.setVisibility(View.VISIBLE);
        swipeRefresh.setRefreshing(false);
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
