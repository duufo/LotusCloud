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
    static volatile OkHttpClient active=system;
    static OkHttpClient client(PluginCall call){
        String mode=call.getString("mode","system");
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
                OkHttpClient route=(testing?client(call):active).newBuilder()
                    .callTimeout(testing?5:12,TimeUnit.SECONDS).build();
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
            }catch(Exception e){call.reject("Нет соединения с музыкальным сервисом",e);}
        });
    }
}
