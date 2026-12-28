package app.travelplanner;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.*;
import android.widget.Toast;
import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** assets/web 폴더의 웹앱을 보여 주는 화면. 외부 링크와 파일 저장만 안드로이드 기능으로 넘긴다. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int SAVE = 1, OPEN = 2, AUTH = 3;
    private WebView web;
    private Uri camera;
    private ValueCallback<Uri[]> chooser;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return HOST.equals(r.getUrl().getHost()) ? asset(r.getUrl().getPath()) : null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                if ("https".equals(u.getScheme())) start(new Intent(Intent.ACTION_VIEW, u), 0);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                String[] types = p.getAcceptTypes();
                if (!pick(types.length > 0 && types[0].startsWith("image/"))) {
                    chooser = null;
                    return false;
                }
                return true;
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse asset(String path) {
        String type = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript"
            : path.endsWith(".css") ? "text/css" : path.endsWith(".png") ? "image/png" : "application/json";
        try {
            return new WebResourceResponse(type, type.equals("image/png") ? null : "utf-8", getAssets().open("web" + path));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private boolean start(Intent i, int code) {
        try {
            if (code == 0) startActivity(i); else startActivityForResult(i, code);
            return true;
        } catch (ActivityNotFoundException e) {
            toast("이 작업을 할 수 있는 앱이 없어요");
            return false;
        }
    }

    private void toast(String m) { Toast.makeText(this, m, Toast.LENGTH_LONG).show(); }

    private File temp() { return new File(getCacheDir(), "export.tmp"); }

    /** 큰 백업도 저장할 수 있도록 임시 파일에 나눠 쓴 뒤 저장 위치를 묻는다. */
    private class Bridge {
        @JavascriptInterface public void requestToken(boolean interactive) {
            runOnUiThread(() -> authorize(interactive));
        }
        @JavascriptInterface public void clearToken(String token) {
            try {
                GoogleAuthUtil.clearToken(getApplicationContext(), token);   // 이 메서드는 백그라운드 스레드에서 불린다
            } catch (Exception ignored) { }
        }
        @JavascriptInterface public boolean begin() { return append("", false); }
        @JavascriptInterface public boolean write(String part) { return append(part, true); }
        private boolean append(String part, boolean add) {
            try (OutputStream o = new FileOutputStream(temp(), add)) {
                o.write(part.getBytes(StandardCharsets.UTF_8));
                return true;
            } catch (IOException e) {
                return false;
            }
        }
        @JavascriptInterface public void finish(String name, String type) {
            runOnUiThread(() -> start(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE));
        }
    }

    /** 구글 드라이브 앱 전용 폴더 권한만 요청한다. 화면 없이 안 되면 "login"을 돌려준다. */
    private void authorize(boolean interactive) {
        AuthorizationRequest q = AuthorizationRequest.builder().setRequestedScopes(
            Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.appdata"))).build();
        Identity.getAuthorizationClient(this).authorize(q).addOnSuccessListener(this, a -> {
            if (!a.hasResolution()) { reply(a.getAccessToken(), "token"); return; }
            if (!interactive || a.getPendingIntent() == null) { reply(null, "login"); return; }
            try {
                startIntentSenderForResult(a.getPendingIntent().getIntentSender(), AUTH, null, 0, 0, 0);
            } catch (Exception e) {
                reply(null, "start");
            }
        }).addOnFailureListener(this, e -> reply(null, reason(e)));
    }

    private static String reason(Exception e) {
        if (!(e instanceof ApiException)) return e.getClass().getSimpleName();
        int c = ((ApiException) e).getStatusCode();
        return c == CommonStatusCodes.NETWORK_ERROR || c == CommonStatusCodes.TIMEOUT ? "offline"
            : c == CommonStatusCodes.CANCELED || c == CommonStatusCodes.SIGN_IN_REQUIRED ? "login" : "코드 " + c;
    }

    private void reply(String token, String error) {
        web.evaluateJavascript("Sync.onToken(" + (token == null ? "null" : org.json.JSONObject.quote(token)) + ","
            + org.json.JSONObject.quote(error) + ")", null);
    }

    private boolean pick(boolean image) {
        if (!image) return start(new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
        Intent c = Intent.createChooser(new Intent(Intent.ACTION_GET_CONTENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), "탑승권 사진");
        camera = null;
        if (Build.VERSION.SDK_INT >= 29) {   // 그 아래 버전은 저장소 권한이 필요해 앨범에서 고르기만 지원
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, "boarding-pass-" + System.currentTimeMillis() + ".jpg");
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/여행 플래너");
                camera = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            } catch (Exception e) {
                camera = null;
            }
            if (camera != null) {
                Intent shot = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, camera)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                shot.setClipData(ClipData.newRawUri("", camera));
                c.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{shot});
            }
        }
        return start(c, OPEN);
    }

    private boolean hasData(Uri u) {
        try (InputStream in = getContentResolver().openInputStream(u)) {
            return in != null && in.read() >= 0;
        } catch (Exception e) {
            return false;
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == AUTH) {
            try {
                AuthorizationResult a = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data);
                reply(a.getAccessToken(), "login");
            } catch (ApiException e) {
                reply(null, reason(e));
            }
        } else if (code == OPEN) {
            Uri shot = camera;
            camera = null;
            if (shot != null) {
                if (result == RESULT_OK && (uri == null || uri.equals(shot)) && hasData(shot)) uri = shot;
                else getContentResolver().delete(shot, null, null);   // 찍지 않고 남은 빈 항목 정리
            }
            if (chooser != null) chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        } else if (code == SAVE) {
            if (uri == null) { temp().delete(); return; }
            new Thread(() -> {
                String m = "파일로 저장했어요";
                try (InputStream in = new FileInputStream(temp()); OutputStream o = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    byte[] b = new byte[65536];
                    for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                } catch (Exception e) {
                    m = "저장하지 못했어요. 다른 위치를 골라 주세요";
                }
                temp().delete();
                String done = m;
                runOnUiThread(() -> toast(done));
            }).start();
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.appBack&&appBack())", r -> { if (!"true".equals(r)) finish(); });
    }

    @Override protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
