package com.lotuscloud.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.net.InetSocketAddress;
import java.net.Proxy;
import java.util.Iterator;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import okhttp3.*;

final class MusicNetwork {
    private static final ExecutorService pool=Executors.newFixedThreadPool(5);
    private static final OkHttpClient system=new OkHttpClient.Builder()
        .connectTimeout(10,TimeUnit.SECONDS).readTimeout(25,TimeUnit.SECONDS)
        .followSslRedirects(false).build();
    static final OkHttpClient embedded=system.newBuilder()
        .addInterceptor(chain->{
            if(LotusProxy.INSTANCE.port()<=0)throw new java.io.IOException("Lotus proxy unavailable");
            return chain.proceed(chain.request());
        })
        .proxySelector(LotusProxy.INSTANCE).connectionPool(new ConnectionPool())
        .connectTimeout(15,TimeUnit.SECONDS).readTimeout(35,TimeUnit.SECONDS).build();
    static volatile OkHttpClient active=embedded;
    static void activate(OkHttpClient client){
        active=client;
        if(client!=embedded)LotusProxy.INSTANCE.disable();
    }
    static void cacheAudio(PluginCall call,android.content.Context context){
        pool.execute(()->{
            try{
                String url=call.getString("url","");
                String name=call.getString("name","");
                if(!url.startsWith("https://")||name.contains("/")||name.contains("\\")||!name.endsWith(".audio.part"))
                    throw new IllegalArgumentException();
                java.io.File dir=new java.io.File(context.getCacheDir(),"songs");
                dir.mkdirs();
                try(Response response=active.newCall(new Request.Builder().url(url).build()).execute()){
                    if(!response.isSuccessful()||response.body()==null)throw new java.io.IOException();
                    try(java.io.InputStream in=response.body().byteStream();
                        java.io.OutputStream out=new java.io.FileOutputStream(new java.io.File(dir,name))){
                        byte[] buffer=new byte[32768];
                        int n;
                        while((n=in.read(buffer))!=-1)out.write(buffer,0,n);
                    }
                }
                call.resolve();
            }catch(Exception e){call.reject("Не удалось загрузить файл",e);}
        });
    }
    static OkHttpClient client(PluginCall call){
        String mode=call.getString("mode","system");
        if("embedded".equals(mode))return embedded;
        if("system".equals(mode))return system;
        if("direct".equals(mode))return system.newBuilder().proxy(Proxy.NO_PROXY).build();
        String host=call.getString("host","");
        int port=call.getInt("port",0);
        if(!host.matches("[A-Za-z0-9.-]{1,253}")||port<1||port>65535||
           !("http".equals(mode)||"socks5".equals(mode)))throw new IllegalArgumentException();
        Proxy.Type type=mode.equals("http")?Proxy.Type.HTTP:Proxy.Type.SOCKS;
        return system.newBuilder().proxy(new Proxy(type,InetSocketAddress.createUnresolved(host,port))).build();
    }
    static void request(PluginCall call){
        pool.execute(()->{
            try{
                boolean testing=call.getBoolean("test",false);
                OkHttpClient selected=testing?client(call):active;
                OkHttpClient route=selected.newBuilder()
                    .callTimeout(selected==embedded?60:(testing?5:12),TimeUnit.SECONDS).build();
                String url=call.getString("url","");
                if(!url.startsWith("https://"))throw new IllegalArgumentException();
                Request.Builder builder=new Request.Builder().url(url);
                org.json.JSONObject headers=call.getData().optJSONObject("headers");
                if(headers==null)headers=new org.json.JSONObject();
                for(Iterator<String> it=headers.keys();it.hasNext();){
                    String name=it.next();
                    builder.header(name,headers.getString(name));
                }
                String method=call.getString("method","GET");
                if("POST".equals(method))builder.post(RequestBody.create(MediaType.parse(
                    headers.optString("content-type","application/x-www-form-urlencoded")),call.getString("data","")));
                if("HEAD".equals(method))builder.head();
                try(Response response=route.newCall(builder.build()).execute()){
                    JSObject result=new JSObject();
                    result.put("status",response.code());
                    result.put("data",response.body()==null?"":response.body().string());
                    call.resolve(result);
                }
            }catch(Exception e){call.reject("failed".equals(LotusProxy.INSTANCE.status())?"Tor недоступен в этой сети":"Нет соединения с музыкальным сервисом",e);}
        });
    }
}
