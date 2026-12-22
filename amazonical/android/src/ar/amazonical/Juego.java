package ar.amazonical;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Pantalla única: un WebView que sirve el juego desde los assets de la app, sin red. */
public class Juego extends Activity {
  // Dominio reservado por Android para contenido local: da un origen https real, que los módulos y localStorage necesitan.
  private static final String HOST = "appassets.androidplatform.net";
  private WebView web;

  @Override protected void onCreate(Bundle estado) {
    super.onCreate(estado);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    web.setBackgroundColor(Color.rgb(11, 21, 16));
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100); // la letra grande del sistema rompería los carteles
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return servir(r.getUrl()); }
      @SuppressWarnings("deprecation")
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOST.equals(Uri.parse(url).getHost()); }
    });
    setContentView(web);
    web.loadUrl("https://" + HOST + "/index.html?app&apk");
  }

  private WebResourceResponse servir(Uri u) {
    String p = u.getPath();
    if (HOST.equals(u.getHost()) && p != null) {
      try { return new WebResourceResponse(tipo(p), p.endsWith(".js") || p.endsWith(".css") || p.endsWith(".html") ? "utf-8" : null, getAssets().open("www" + p)); }
      catch (IOException falta) { /* sigue abajo con el 404 */ }
    }
    return new WebResourceResponse("text/plain", "utf-8", 404, "No esta", null, new ByteArrayInputStream(new byte[0]));
  }

  private static String tipo(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".webp")) return "image/webp";
    if (p.endsWith(".woff2")) return "font/woff2";
    if (p.endsWith(".glb")) return "model/gltf-binary";
    if (p.endsWith(".mp3")) return "audio/mpeg";
    if (p.endsWith(".png")) return "image/png";
    return "application/octet-stream";
  }

  @SuppressWarnings("deprecation")
  @Override public void onWindowFocusChanged(boolean foco) {
    super.onWindowFocusChanged(foco);
    if (foco) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("window.atras ? atras() : false", new ValueCallback<String>() {
      @Override public void onReceiveValue(String manejado) { if (!"true".equals(manejado)) finish(); }
    });
  }

  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
