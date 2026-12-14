package cn.wanling.xiantu;

import android.app.Activity;
import android.app.AlertDialog;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.InputType;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ArrayAdapter;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

public final class MainActivity extends Activity {
    private static final String LOCAL = "https://appassets.androidplatform.net";
    private static final String HOME = LOCAL + "/index.html";
    private static final String DISCOVER = LOCAL + "/discover";
    private static final String INVITE = LOCAL + "/invite";
    private static final int BACKGROUND = 0xff181934;
    private WebView web;
    private volatile String server;
    private final ExecutorService discoveryWorker = Executors.newSingleThreadExecutor();
    private AlertDialog discoveryDialog;
    private List<LanDiscovery.Choice> discovered = Collections.emptyList();
    private boolean searching;
    private long lastSearch = -5000;
    private WebView roomEngine;
    private LanRoomServer roomServer;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BACKGROUND);
        getWindow().setNavigationBarColor(BACKGROUND);
        web = new WebView(this);
        web.setBackgroundColor(BACKGROUND);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (request.isForMainFrame() && server == null && DISCOVER.equals(url)) {
                    showDiscovery();
                    return true;
                }
                if (request.isForMainFrame() && server == null && INVITE.equals(url)) {
                    showInvite();
                    return true;
                }
                return !atOrigin(request.getUrl(), server == null ? LOCAL : server);
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String activeServer = server;
                if (activeServer != null && atOrigin(url, activeServer)) return null;
                if (!atOrigin(url, LOCAL)) return emptyResponse(403, "Forbidden");

                String file = url.getPath();
                if (file == null || !file.matches("/(?:assets/)?[A-Za-z0-9_./-]+")
                        || file.contains("..") || file.endsWith("/")) return emptyResponse(404, "Not Found");
                return gameAsset(file);
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame() || server == null || !atOrigin(request.getUrl(), server)) return;
                boolean nearby = server.startsWith("http://");
                openOffline();
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle("未能连接游戏服务器")
                    .setMessage("请确认电脑上的联机服务器已启动，手机和电脑能访问同一个地址。")
                    .setPositiveButton(nearby ? "重新搜索" : "重输邀请链接", (dialog, which) -> {
                        if (nearby) {
                            scanLan();
                            showDiscovery();
                        } else showInvite();
                    })
                    .setNegativeButton("离线游玩", null)
                    .show();
            }
        });
        setContentView(web);
        openOffline();
        scanLan();
    }

    private void showDiscovery() {
        discoveryDialog = new AlertDialog.Builder(this)
            .setTitle("局域网联机")
            .setItems(new String[0], null)
            .setNegativeButton("取消", null)
            .setNeutralButton("创建房间", (dialog, which) -> openHost())
            .setPositiveButton("重新搜索", null)
            .create();
        discoveryDialog.setOnDismissListener(dialog -> discoveryDialog = null);
        discoveryDialog.show();
        discoveryDialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> scanLan());
        discoveryDialog.getListView().setOnItemClickListener((parent, row, index, id) -> {
            if (searching || index >= discovered.size()) return;
            String url = discovered.get(index).url;
            discoveryDialog.dismiss();
            connect(URI.create(url));
        });
        renderDiscovery();
        if (SystemClock.elapsedRealtime() - lastSearch >= 5000) scanLan();
    }

    private void scanLan() {
        if (searching) return;
        searching = true;
        renderDiscovery();
        discoveryWorker.execute(() -> {
            List<LanDiscovery.Choice> found = LanDiscovery.search();
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                searching = false;
                lastSearch = SystemClock.elapsedRealtime();
                discovered = found;
                renderDiscovery();
            });
        });
    }

    private void renderDiscovery() {
        if (discoveryDialog == null) return;
        String[] items;
        if (searching) items = new String[]{"正在搜索同一局域网内的游戏…"};
        else if (discovered.isEmpty()) {
            items = new String[]{"未找到游戏。可在这部手机创建房间，或确认两台设备在同一 Wi-Fi 后重新搜索。"};
        } else {
            items = new String[discovered.size()];
            for (int i = 0; i < items.length; i++) items[i] = discovered.get(i).title;
        }
        discoveryDialog.getListView().setAdapter(new ArrayAdapter<>(this,
            android.R.layout.simple_list_item_1, items));
        discoveryDialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(!searching);
    }

    private void openHost() {
        if (roomServer != null) {
            connect(URI.create("http://127.0.0.1:" + roomServer.port() + "/?hostLan=1"));
            return;
        }
        if (roomEngine != null) return;
        roomEngine = new WebView(this);
        roomEngine.getSettings().setJavaScriptEnabled(true);
        roomEngine.getSettings().setAllowFileAccess(false);
        roomEngine.getSettings().setAllowContentAccess(false);
        roomEngine.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.equals(LOCAL + "/host-engine.html") || url.equals(LOCAL + "/engine.js") ||
                        url.equals(LOCAL + "/room-service.js")) return gameAsset(request.getUrl().getPath());
                return emptyResponse(403, "Forbidden");
            }

            @Override public void onPageFinished(WebView view, String url) {
                view.evaluateJavascript("typeof xiantuHost === 'function'", value -> {
                    if (isDestroyed()) return;
                    if (!"true".equals(value)) {
                        hostFailed();
                        return;
                    }
                    discoveryWorker.execute(() -> {
                        try {
                            LanRoomServer started = new LanRoomServer(file -> getAssets().open("game/" + file),
                                MainActivity.this::roomRequest);
                            runOnUiThread(() -> {
                                if (isDestroyed()) {
                                    started.close();
                                    return;
                                }
                                roomServer = started;
                                openHost();
                            });
                        } catch (IOException unavailable) {
                            runOnUiThread(() -> { if (!isDestroyed()) hostFailed(); });
                        }
                    });
                });
            }
        });
        roomEngine.loadUrl(LOCAL + "/host-engine.html");
    }

    private JSONObject roomRequest(JSONObject request) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        runOnUiThread(() -> {
            if (roomEngine == null || isDestroyed()) {
                result.completeExceptionally(new IOException("Room host closed"));
                return;
            }
            roomEngine.evaluateJavascript("xiantuHost(" + request + ")", result::complete);
        });
        return new JSONObject(result.get(4, TimeUnit.SECONDS));
    }

    private void hostFailed() {
        roomEngine.destroy();
        roomEngine = null;
        new AlertDialog.Builder(this).setTitle("无法创建房间")
            .setMessage("请重新打开局域网联机后再试。")
            .setPositiveButton("确定", null).show();
    }

    private void showInvite() {
        EditText address = new EditText(this);
        address.setSingleLine();
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        address.setHint("https://…/?room=…");
        address.setText(getPreferences(MODE_PRIVATE).getString("invite", ""));
        address.setSelectAllOnFocus(true);

        FrameLayout input = new FrameLayout(this);
        int margin = (int) (24 * getResources().getDisplayMetrics().density);
        input.setPadding(margin, 0, margin, 0);
        input.addView(address);
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("互联网联机")
            .setMessage("粘贴互联网联机邀请链接。")
            .setView(input)
            .setNegativeButton("取消", null)
            .setPositiveButton("连接", null)
            .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            URI url = connectionUrl(address.getText().toString());
            if (url == null) {
                address.setError("请粘贴 HTTPS 邀请链接");
                return;
            }
            getPreferences(MODE_PRIVATE).edit().putString("invite", url.toString()).apply();
            dialog.dismiss();
            connect(url);
        }));
        dialog.show();
    }

    private void connect(URI url) {
        if (roomServer != null && "127.0.0.1".equals(url.getHost()) && url.getPort() == roomServer.port()) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        server = url.getScheme() + "://" + url.getRawAuthority();
        web.loadUrl(url.toASCIIString());
    }

    private void openOffline() {
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        server = null;
        web.loadUrl(HOME);
    }

    @Override public void onBackPressed() {
        if (server != null) openOffline();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        discoveryWorker.shutdownNow();
        if (roomServer != null) roomServer.close();
        if (roomEngine != null) roomEngine.destroy();
        web.stopLoading();
        web.destroy();
        super.onDestroy();
    }

    static URI connectionUrl(String input) {
        String text = input.trim();
        if (!text.contains("://")) text = "https://" + text;
        try {
            URI url = new URI(text);
            String scheme = url.getScheme().toLowerCase(Locale.ROOT);
            String host = url.getHost();
            if (host == null || url.getRawUserInfo() != null || url.getPort() == 0
                    || url.getPort() > 65535 || "appassets.androidplatform.net".equalsIgnoreCase(host)) return null;
            if (!"https".equals(scheme)) return null;
            return new URI(scheme + text.substring(text.indexOf(':')));
        } catch (URISyntaxException error) {
            return null;
        }
    }

    private static boolean atOrigin(Uri uri, String origin) {
        if (origin == null) return false;
        Uri expected = Uri.parse(origin);
        return expected.getScheme().equalsIgnoreCase(uri.getScheme())
            && expected.getHost() != null && expected.getHost().equalsIgnoreCase(uri.getHost())
            && uri.getUserInfo() == null && port(uri) == port(expected);
    }

    private static int port(Uri uri) {
        return uri.getPort() != -1 ? uri.getPort() : ("https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80);
    }

    private WebResourceResponse gameAsset(String file) {
        String extension = file.substring(file.lastIndexOf('.') + 1);
        String mime = "js".equals(extension) ? "text/javascript" :
            MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
        try {
            return new WebResourceResponse(mime == null ? "application/octet-stream" : mime,
                mime != null && mime.startsWith("text/") ? "UTF-8" : null, getAssets().open("game" + file));
        } catch (IOException error) {
            return emptyResponse(404, "Not Found");
        }
    }

    private static WebResourceResponse emptyResponse(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason,
            java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
}
