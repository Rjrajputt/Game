package com.velvetarcade.demo;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.content.pm.ActivityInfo;
import android.widget.*;
import java.net.URL;
import java.net.HttpURLConnection;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import org.json.JSONObject;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import android.util.Base64;

public final class MainActivity extends Activity {
    private WebView web;
    private FrameLayout root;
    private View splash;
    private TextView splashText;
    private String origin = "";
    /* The tunnel address changes on every server restart, so the app asks the server's fixed address for the current,
       digitally signed address. Only an answer signed with the administrator's key is trusted.
       v7 (faster start): the last working address is opened IMMEDIATELY while the signed address is checked in parallel;
       the page is only switched if the signed address is different (server was restarted). */
    private static final String POINTER_URL = "https://sitararoyale.tech/server.json";
    private static final String DEFAULT_ORIGIN = "https://sitararoyale.tech";
    private static final String POINTER_KEY = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE+1OBqTvo9V88iRNXfhZfmChmfrge3njLCvMOzsm8TLgtmKRZWcuj7O0ouHH98b0MISJtNtpmxjULErQzDK6uXg==";
    private static final String VERSION_LABEL = "v26 · Sitara Royale";
    private static final int PICK = 77;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> pendingChooser;
    private int attempt = 0;
    private boolean setup = true, pointerDone = false, mainError = false;
    private final int BG=Color.rgb(19,14,32), GOLD=Color.rgb(237,206,145), MUTED=Color.rgb(176,156,190);
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if(Build.VERSION.SDK_INT>=28){android.view.WindowManager.LayoutParams lp=getWindow().getAttributes();lp.layoutInDisplayCutoutMode=Build.VERSION.SDK_INT>=30?3:1;getWindow().setAttributes(lp);}
        root=new FrameLayout(this);root.setBackgroundColor(BG);
        if(Build.VERSION.SDK_INT>=30){getWindow().setDecorFitsSystemWindows(false);root.setOnApplyWindowInsetsListener((v,insets)->{android.graphics.Insets ime=insets.getInsets(android.view.WindowInsets.Type.ime());v.setPadding(0,0,0,ime.bottom);return insets;});}
        goImmersive();
        setContentView(root);
        origin=getPreferences(MODE_PRIVATE).getString("server2","");
        start();
    }
    private String fetchSignedAddress(){
        HttpURLConnection c=null;
        try{
            c=(HttpURLConnection)new URL(POINTER_URL).openConnection();c.setConnectTimeout(3000);c.setReadTimeout(3000);c.setInstanceFollowRedirects(false);
            if(c.getResponseCode()!=200)return null;
            InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[1024];int n;
            while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>4096)return null;}
            JSONObject box=new JSONObject(out.toString("UTF-8"));String payload=box.getString("payload");byte[] sig=Base64.decode(box.getString("sig"),Base64.DEFAULT);
            Signature v=Signature.getInstance("SHA256withECDSA");v.initVerify(KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(POINTER_KEY,Base64.DEFAULT))));
            v.update(payload.getBytes("UTF-8"));if(!v.verify(sig))return null;
            JSONObject p=new JSONObject(payload);String url=p.getString("url");long ts=p.getLong("ts");
            if(Math.abs(System.currentTimeMillis()-ts)>86400000L)return null;
            if(!url.matches("^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?$"))return null;
            return url;
        }catch(Exception e){return null;}finally{if(c!=null)c.disconnect();}
    }
    private boolean healthy(String base){
        HttpURLConnection c=null;
        try{
            c=(HttpURLConnection)new URL(base+"/api/health").openConnection();c.setConnectTimeout(6000);c.setReadTimeout(6000);c.setInstanceFollowRedirects(false);c.setRequestProperty("Accept","application/json");
            if(c.getResponseCode()!=200)return false;
            InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[1024];int n;
            while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>16000)return false;}
            return new JSONObject(out.toString("UTF-8")).optBoolean("ok",false);
        }catch(Exception e){return false;}finally{if(c!=null)c.disconnect();}
    }
    /* Fast start: show the splash at once, open the remembered address straight away, check the signed address in parallel. */
    private void start(){
        final int mine=++attempt;pointerDone=false;mainError=false;
        buildWeb();
        showSplash(origin.isEmpty()?"Finding the arcade…":"Opening the arcade…");
        if(!origin.isEmpty())web.loadUrl(origin+"/");
        new Thread(()->{
            final String signed=fetchSignedAddress();
            boolean good=signed!=null&&!signed.equals(origin)&&healthy(signed);
            final boolean useSigned=good;
            boolean fallbackOk=false;
            if(!good&&origin.isEmpty()){fallbackOk=healthy(DEFAULT_ORIGIN);}
            final boolean useDefault=fallbackOk;
            ui.post(()->{
                if(mine!=attempt||isFinishing()||isDestroyed())return;
                pointerDone=true;
                if(useSigned){origin=signed;getPreferences(MODE_PRIVATE).edit().putString("server2",origin).apply();mainError=false;if(web!=null)web.loadUrl(origin+"/");}
                else if(useDefault){origin=DEFAULT_ORIGIN;mainError=false;if(web!=null)web.loadUrl(origin+"/");}
                else if(mainError||origin.isEmpty())showOffline();
            });
        }).start();
        ui.postDelayed(()->{if(mine==attempt&&splash!=null)hideSplash();},20000);
    }
    private void showSplash(String message){
        hideSplash();
        FrameLayout f=new FrameLayout(this);f.setBackgroundColor(BG);
        try{ImageView art=new ImageView(this);InputStream in=getAssets().open("splash.jpg");BitmapFactory.Options o=new BitmapFactory.Options();o.inSampleSize=1;o.inPreferredConfig=Bitmap.Config.RGB_565;Bitmap bmp=BitmapFactory.decodeStream(in,null,o);in.close();art.setImageBitmap(bmp);art.setScaleType(ImageView.ScaleType.CENTER_CROP);f.addView(art,new FrameLayout.LayoutParams(-1,-1));}catch(Exception ignored){}
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER_HORIZONTAL);
        ProgressBar bar=new ProgressBar(this);box.addView(bar,new LinearLayout.LayoutParams(dp(34),dp(34)));
        splashText=text(message,13,GOLD);splashText.setGravity(Gravity.CENTER);splashText.setPadding(0,dp(10),0,0);box.addView(splashText);
        FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM);lp.bottomMargin=dp(46);f.addView(box,lp);
        splash=f;root.addView(f,new FrameLayout.LayoutParams(-1,-1));
    }
    private void hideSplash(){if(splash!=null){root.removeView(splash);splash=null;}}
    private void buildWeb(){
        setup=false;
        if(web!=null){web.destroy();web=null;}
        root.removeAllViews();splash=null;
        web=new WebView(this);web.setBackgroundColor(BG);root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        WebSettings s=web.getSettings();try{s.setUserAgentString(s.getUserAgentString()+" VelvetRoyaleApp/@@APPKEY@@");}catch(Exception ignored){}s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setMediaPlaybackRequiresUserGesture(true);s.setSupportZoom(false);s.setTextZoom(100);s.setCacheMode(WebSettings.LOAD_DEFAULT);CookieManager.getInstance().setAcceptCookie(true);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.addJavascriptInterface(new NativeBridge(),"VelvetNative");
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView view,int p){/* the splash stays until the page says it is painted (VelvetNative.ready) */}
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(pendingChooser!=null)pendingChooser.onReceiveValue(null);pendingChooser=cb;
                try{Intent i=new Intent(Intent.ACTION_GET_CONTENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("image/*");startActivityForResult(Intent.createChooser(i,"Choose a photo"),PICK);}
                catch(Exception e){pendingChooser=null;cb.onReceiveValue(null);return false;}
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return !sameOrigin(request.getUrl());}
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url){return !sameOrigin(Uri.parse(url));}
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){if(request.isForMainFrame())mainFrameFailed();}
            @Override public void onReceivedHttpError(WebView view,WebResourceRequest request,WebResourceResponse response){if(request.isForMainFrame()&&response.getStatusCode()>=400)mainFrameFailed();}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                try{Uri u=req.getUrl();String path=u.getPath();if(!"GET".equals(req.getMethod())||origin.isEmpty()||path==null||!path.startsWith("/art/"))return null;
                    Uri b=Uri.parse(origin);if(u.getHost()==null||!u.getHost().equalsIgnoreCase(b.getHost()))return null;
                    String p=path+(u.getQuery()!=null?"?"+u.getQuery():"");java.io.File f=new java.io.File(dlDir(),dlKey(p));if(!f.exists())return null;
                    WebResourceResponse r=new WebResourceResponse(path.endsWith(".png")?"image/png":"image/jpeg",null,new java.io.FileInputStream(f));
                    java.util.HashMap<String,String> h=new java.util.HashMap<>();h.put("Cache-Control","max-age=86400");h.put("Access-Control-Allow-Origin","*");r.setResponseHeaders(h);return r;
                }catch(Exception e){return null;}
            }
            @Override public void onPageFinished(WebView view,String url){CookieManager.getInstance().flush();ui.postDelayed(()->{if(!mainError)hideSplash();},8000);}
        });
    }
    /* The remembered address did not answer (server restarted?). Wait for the signed address; if there is none, say so. */
    private void mainFrameFailed(){
        ui.post(()->{mainError=true;if(pointerDone)showOffline();else if(splashText!=null)splashText.setText("Looking for the server…");});
    }
    @Override protected void onActivityResult(int req,int res,Intent data){
        if(req==PICK){Uri[] r=null;if(res==RESULT_OK&&data!=null&&data.getData()!=null)r=new Uri[]{data.getData()};if(pendingChooser!=null){pendingChooser.onReceiveValue(r);pendingChooser=null;}return;}
        super.onActivityResult(req,res,data);
    }
    private void showOffline(){
        setup=true;splash=null;if(web!=null){web.destroy();web=null;}root.removeAllViews();
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);box.setPadding(dp(30),dp(30),dp(30),dp(30));root.addView(box,new FrameLayout.LayoutParams(-1,-1));
        TextView logo=text("SITARA  ROYALE  ✦",22,GOLD);logo.setTypeface(Typeface.SERIF);logo.setLetterSpacing(.12f);logo.setGravity(Gravity.CENTER);box.addView(logo);
        TextView title=text("The arcade is resting",24,GOLD);title.setTypeface(Typeface.SERIF);title.setGravity(Gravity.CENTER);title.setPadding(0,dp(26),0,dp(10));box.addView(title);
        TextView body=text("We can't reach the game server right now. It may be restarting or your internet may be off. Your coins and unfinished rounds are safe on the server.",13,MUTED);body.setGravity(Gravity.CENTER);box.addView(body);
        Button retry=new Button(this);retry.setText("TRY AGAIN");retry.setTextSize(13);retry.setTextColor(Color.rgb(55,38,19));retry.setBackground(background(GOLD,GOLD));LinearLayout.LayoutParams rp=new LinearLayout.LayoutParams(dp(240),dp(52));rp.topMargin=dp(26);box.addView(retry,rp);
        retry.setOnClickListener(v->start());
        TextView ver=text(VERSION_LABEL,10,Color.rgb(120,100,140));ver.setGravity(Gravity.CENTER);ver.setPadding(0,dp(30),0,dp(10));box.addView(ver);
        /* Administrator-only: press and hold the logo to open the manual address screen. Players never see an address prompt. */
        logo.setOnLongClickListener(v->{showSetup("");return true;});
    }
    private int dp(int n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
    private TextView text(String value,int size,int color){TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);t.setLineSpacing(dp(4),1);return t;}
    private GradientDrawable background(int fill,int stroke){GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(10));d.setStroke(dp(1),stroke);return d;}
    private void showSetup(String error){
        setup=true;splash=null;if(web!=null){web.destroy();web=null;}root.removeAllViews();
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);root.addView(scroll,new FrameLayout.LayoutParams(-1,-1));
        LinearLayout column=new LinearLayout(this);column.setOrientation(LinearLayout.VERTICAL);column.setPadding(dp(25),dp(26),dp(25),dp(30));scroll.addView(column,new ScrollView.LayoutParams(-1,-2));
        TextView logo=text("SITARA  ROYALE  ✦",21,GOLD);logo.setTypeface(Typeface.SERIF);logo.setLetterSpacing(.12f);column.addView(logo);
        TextView edition=text("ADVANCED · SERVER ADDRESS · VERSION 4",9,MUTED);edition.setPadding(0,dp(8),0,dp(22));edition.setLetterSpacing(.15f);column.addView(edition);
        try{ImageView art=new ImageView(this);InputStream in=getAssets().open("dragon.jpg");art.setImageDrawable(Drawable.createFromStream(in,null));in.close();art.setScaleType(ImageView.ScaleType.CENTER_CROP);column.addView(art,new LinearLayout.LayoutParams(-1,dp(170)));}catch(Exception ignored){}
        TextView title=text("Your adventure awaits.",30,GOLD);title.setTypeface(Typeface.SERIF);title.setPadding(0,dp(24),0,dp(12));column.addView(title);
        TextView body=text("Enter the game server address supplied by your administrator. This online edition saves accounts, coins and rounds on the server.",13,MUTED);column.addView(body);
        TextView label=text("GAME SERVER · HTTPS ADDRESS",10,GOLD);label.setPadding(0,dp(24),0,dp(10));column.addView(label);
        EditText address=new EditText(this);address.setSingleLine(true);address.setTextSize(14);address.setTextColor(Color.WHITE);address.setHintTextColor(Color.rgb(115,95,132));address.setHint("https://your-game-domain.com");address.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_URI);address.setText(origin.equals(DEFAULT_ORIGIN)?"":origin);address.setPadding(dp(14),dp(14),dp(14),dp(14));address.setBackground(background(Color.rgb(34,24,45),Color.rgb(91,69,104)));column.addView(address,new LinearLayout.LayoutParams(-1,-2));
        TextView status=text(error,12,Color.rgb(243,170,173));status.setPadding(0,dp(14),0,dp(12));column.addView(status);
        Button connect=new Button(this);connect.setText("CONNECT TO THE ARCADE  →");connect.setTextSize(12);connect.setTextColor(Color.rgb(55,38,19));connect.setBackground(background(GOLD,GOLD));column.addView(connect,new LinearLayout.LayoutParams(-1,dp(51)));
        TextView note=text("NEW ACCOUNTS RECEIVE 2,000 VIRTUAL COINS\n\nNo purchases. No withdrawals. No real-money prizes.\nOnly your administrator can grant extra coins.\n\nThis is a connected pilot: it needs a deployed server and an internet connection. A localhost address or game-server IP alone will not work. Ask your administrator for the HTTPS address.\n\nOnly connect to an address you trust. Do not enter account passwords on an unfamiliar server.",11,MUTED);note.setPadding(0,dp(24),0,0);column.addView(note);
        connect.setOnClickListener(v->{
            String input=address.getText().toString().trim();while(input.endsWith("/"))input=input.substring(0,input.length()-1);
            Uri uri=Uri.parse(input);String host=uri.getHost();
            if(!"https".equalsIgnoreCase(uri.getScheme())||host==null||host.equals("localhost")||host.equals("127.0.0.1")||uri.getUserInfo()!=null||(uri.getPath()!=null&&!uri.getPath().isEmpty())||uri.getQuery()!=null||uri.getFragment()!=null){status.setText("Use the HTTPS domain root supplied by your administrator, without a path, password, or query.");return;}
            final String candidate=input;connect.setEnabled(false);status.setText("Checking the game server…");
            new Thread(()->{String failure=null;HttpURLConnection connection=null;try{connection=(HttpURLConnection)new URL(candidate+"/api/health").openConnection();connection.setConnectTimeout(10000);connection.setReadTimeout(10000);connection.setInstanceFollowRedirects(false);connection.setRequestProperty("Accept","application/json");if(connection.getResponseCode()!=200)throw new Exception("The server did not allow access. Ask the administrator to check its public HTTPS setup.");InputStream in=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] bytes=new byte[1024];int n;while((n=in.read(bytes))!=-1){out.write(bytes,0,n);if(out.size()>16000)throw new Exception("Unexpected server response.");}in.close();JSONObject data=new JSONObject(out.toString("UTF-8"));if(!data.optBoolean("ok")||!"virtual-coins".equals(data.optString("currency")))throw new Exception("This address is not a compatible Sitara game server.");}catch(Exception ex){failure=ex.getMessage();if(failure==null)failure="Cannot reach the server. Check the address and internet connection.";}finally{if(connection!=null)connection.disconnect();}final String message=failure;runOnUiThread(()->{if(isFinishing()||isDestroyed())return;connect.setEnabled(true);if(message!=null){status.setText(message);return;}origin=candidate;getPreferences(MODE_PRIVATE).edit().putString("server2",origin).apply();start();});}).start();
        });
    }
    private final class NativeBridge{
        @JavascriptInterface public void orientation(final String mode){
            runOnUiThread(()->{
                boolean land="landscape".equals(mode);
                boolean sideways=land||"free".equals(mode);
                setRequestedOrientation(sideways?ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE:"portrait".equals(mode)?ActivityInfo.SCREEN_ORIENTATION_PORTRAIT:ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                goImmersive();
            });
        }
        @JavascriptInterface public void ready(){ui.post(()->hideSplash());}
        @JavascriptInterface public String deviceId(){
            try{String a=android.provider.Settings.Secure.getString(getContentResolver(),android.provider.Settings.Secure.ANDROID_ID);if(a==null||a.isEmpty())return "";
                byte[] h=java.security.MessageDigest.getInstance("SHA-256").digest(("velvet-royale:"+a).getBytes("UTF-8"));StringBuilder sb=new StringBuilder();for(int i=0;i<16;i++)sb.append(String.format("%02x",h[i]));return sb.toString();}catch(Exception e){return "";}
        }
        @JavascriptInterface public String kvGet(String k){try{return getSharedPreferences("kv",MODE_PRIVATE).getString(k,"");}catch(Exception e){return "";}}
        @JavascriptInterface public void kvSet(String k,String v){try{android.content.SharedPreferences.Editor e=getSharedPreferences("kv",MODE_PRIVATE).edit();if(v==null||v.isEmpty())e.remove(k);else e.putString(k,v);e.apply();}catch(Exception ignored){}}
        @JavascriptInterface public boolean openUrl(final String url){
            try{
                final Uri u=Uri.parse(url);String sc=u.getScheme()==null?"":u.getScheme().toLowerCase();
                if(!(sc.equals("https")||sc.equals("http")||sc.equals("whatsapp")||sc.equals("tg")))return false;
                runOnUiThread(()->{
                    try{
                        String host=u.getHost()==null?"":u.getHost().toLowerCase();Intent i;
                        if(sc.startsWith("http")&&(host.equals("wa.me")||host.equals("api.whatsapp.com"))){
                            String phone=u.getPath()==null?"":u.getPath().replace("/","");if(phone.isEmpty()&&u.getQueryParameter("phone")!=null)phone=u.getQueryParameter("phone");
                            phone=phone.replaceAll("[^0-9]","");String text=u.getQueryParameter("text");
                            Uri.Builder b=new Uri.Builder().scheme("whatsapp").authority("send");if(!phone.isEmpty())b.appendQueryParameter("phone",phone);if(text!=null)b.appendQueryParameter("text",text);
                            i=new Intent(Intent.ACTION_VIEW,b.build());
                        }else i=new Intent(Intent.ACTION_VIEW,u);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try{startActivity(i);}
                        catch(android.content.ActivityNotFoundException e1){Intent j=new Intent(Intent.ACTION_VIEW,u);j.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);startActivity(j);}
                    }catch(Exception ex){try{android.widget.Toast.makeText(MainActivity.this,"Could not open the link. Is the app installed?",android.widget.Toast.LENGTH_LONG).show();}catch(Exception ignored){}}
                });
                return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public void share(final String text){runOnUiThread(()->{try{Intent i=new Intent(Intent.ACTION_SEND);i.setType("text/plain");i.putExtra(Intent.EXTRA_TEXT,text);startActivity(Intent.createChooser(i,"Share"));}catch(Exception ignored){}});}
        /* download-once: list of [path,version] pairs in, the ones not yet stored on the phone out */
        @JavascriptInterface public String missing(String json){
            try{org.json.JSONArray in=new org.json.JSONArray(json),out=new org.json.JSONArray();android.content.SharedPreferences pr=getSharedPreferences("dlv",MODE_PRIVATE);
                for(int i=0;i<in.length();i++){org.json.JSONArray it=in.getJSONArray(i);String k=dlKey(it.getString(0));if(!(new java.io.File(dlDir(),k).exists()&&it.getString(1).equals(pr.getString(k,""))))out.put(it);}
                return out.toString();}catch(Exception e){return "[]";}
        }
        @JavascriptInterface public void download(final String job,final String json){
            new Thread(()->{
                boolean ok=true;
                try{
                    final org.json.JSONArray in=new org.json.JSONArray(json);final int total=in.length();
                    final java.util.concurrent.atomic.AtomicInteger next=new java.util.concurrent.atomic.AtomicInteger(0),done=new java.util.concurrent.atomic.AtomicInteger(0),fail=new java.util.concurrent.atomic.AtomicInteger(0);
                    final android.content.SharedPreferences pr=getSharedPreferences("dlv",MODE_PRIVATE);final String base=origin;
                    Thread[] ws=new Thread[4];
                    for(int w=0;w<ws.length;w++){ws[w]=new Thread(()->{
                        int i;while((i=next.getAndIncrement())<total){
                            try{org.json.JSONArray it=in.getJSONArray(i);String p=it.getString(0),v=it.getString(1);
                                HttpURLConnection c=(HttpURLConnection)new URL(base+p).openConnection();c.setConnectTimeout(15000);c.setReadTimeout(30000);
                                if(c.getResponseCode()!=200){fail.incrementAndGet();c.disconnect();}
                                else{String k=dlKey(p);java.io.File tmp=new java.io.File(dlDir(),k+".tmp"),dst=new java.io.File(dlDir(),k);
                                    InputStream is=c.getInputStream();java.io.FileOutputStream os=new java.io.FileOutputStream(tmp);byte[] buf=new byte[16384];int n;while((n=is.read(buf))>0)os.write(buf,0,n);os.close();is.close();c.disconnect();
                                    if(dst.exists())dst.delete();if(tmp.renameTo(dst))pr.edit().putString(k,v).apply();else fail.incrementAndGet();}
                            }catch(Exception e){fail.incrementAndGet();}
                            final int d=done.incrementAndGet();
                            ui.post(()->{if(web!=null)web.evaluateJavascript("window.__dlProgress&&window.__dlProgress('"+job+"',"+d+","+total+")",null);});
                        }});ws[w].start();}
                    for(Thread t:ws)t.join();
                    ok=fail.get()==0;
                }catch(Exception e){ok=false;}
                final boolean res=ok;
                ui.post(()->{if(web!=null)web.evaluateJavascript("window.__dlDone&&window.__dlDone('"+job+"',"+res+")",null);});
            }).start();
        }
        @JavascriptInterface public String version(){return VERSION_LABEL;}
    }
    private boolean sameOrigin(Uri uri){Uri base=Uri.parse(origin);return "https".equalsIgnoreCase(uri.getScheme())&&base.getHost().equalsIgnoreCase(uri.getHost()==null?"":uri.getHost())&&base.getPort()==uri.getPort();}
    @Override public void onBackPressed(){
        if(setup||web==null){finish();return;}
        try{String u=web.getUrl();if(u!=null&&Uri.parse(u).getPath()!=null&&Uri.parse(u).getPath().startsWith("/admin")&&web.canGoBack()){web.goBack();return;}}catch(Exception ignored){}
        web.evaluateJavascript("(function(){var m=document.querySelector('#modal');if(m&&!m.classList.contains('hidden')){document.querySelector('#close-modal').click();return 'handled';}if(typeof closePage==='function'&&closePage())return 'handled';if(typeof current!=='undefined'&&current){leaveGame();return 'handled';}return 'exit';})()",result->{if(!"\"handled\"".equals(result)){new AlertDialog.Builder(this).setTitle("Sitara Royale").setMessage("Accounts and rounds are saved on your game server. Flight time continues while you are away.").setPositiveButton("Keep playing",null).setNegativeButton("Close app",(d,w)->finish()).setNeutralButton("Reconnect",(d,w)->start()).show();}});
    }
    @Override protected void onPause(){if(web!=null){web.evaluateJavascript("if(typeof audio!=='undefined'&&audio)audio.suspend().catch(()=>{});",null);web.onPause();CookieManager.getInstance().flush();}super.onPause();}
    private java.io.File dlDir(){java.io.File d=new java.io.File(getFilesDir(),"dl");d.mkdirs();return d;}
    private String dlKey(String p){try{byte[] h=java.security.MessageDigest.getInstance("SHA-256").digest(p.getBytes("UTF-8"));StringBuilder sb=new StringBuilder();for(int i=0;i<12;i++)sb.append(String.format("%02x",h[i]));return sb.toString();}catch(Exception e){return Integer.toHexString(p.hashCode());}}
    private void goImmersive(){
        try{
            View d=getWindow().getDecorView();
            if(Build.VERSION.SDK_INT>=30){android.view.WindowInsetsController c=getWindow().getInsetsController();if(c!=null){c.hide(android.view.WindowInsets.Type.systemBars());c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);}}
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }catch(Exception ignored){}
    }
    @Override public void onWindowFocusChanged(boolean hasFocus){super.onWindowFocusChanged(hasFocus);if(hasFocus)goImmersive();}
    @Override protected void onResume(){super.onResume();goImmersive();if(web!=null){web.onResume();web.evaluateJavascript("if(typeof audio!=='undefined'&&audio&&sound)audio.resume().catch(()=>{});",null);}}
    @Override protected void onDestroy(){if(web!=null){web.destroy();web=null;}super.onDestroy();}
}
