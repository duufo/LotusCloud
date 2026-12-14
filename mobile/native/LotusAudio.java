package com.lotuscloud.app;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;

@CapacitorPlugin(name="LotusAudio")
public class LotusAudio extends Plugin {
    static WeakReference<LotusAudio> current = new WeakReference<>(null);
    @Override public void load() { current = new WeakReference<>(this); LotusProxy.INSTANCE.init(getContext()); }
    static void send(String id, String event, long position, long duration) {
        LotusAudio target=current.get();
        if(target==null)return;
        JSObject data=new JSObject();
        data.put("id",id);data.put("event",event);
        data.put("position",position);data.put("duration",duration);
        target.notifyListeners("state",data);
    }
    @PluginMethod public void proxyStatus(PluginCall call){
        JSObject status=new JSObject();
        status.put("state",LotusProxy.INSTANCE.status());
        call.resolve(status);
    }
    @PluginMethod public void cacheAudio(PluginCall call){ MusicNetwork.cacheAudio(call,getContext()); }
    @PluginMethod public void route(PluginCall call){
        try {
            okhttp3.OkHttpClient client=MusicNetwork.client(call);
            if(!call.getBoolean("test",false)) MusicNetwork.activate(client);
            call.resolve();
        }catch(Exception e){ call.reject("Некорректный адрес прокси",e); }
    }
    @PluginMethod public void request(PluginCall call){ MusicNetwork.request(call); }
    @PluginMethod public void control(PluginCall call) {
        String command=call.getString("command","");
        Intent i=new Intent(getContext(),Playback.class).setAction(command);
        for(String key:new String[]{"id","url","title","artist"})i.putExtra(key,call.getString(key,""));
        org.json.JSONArray bands=call.getData().optJSONArray("bands");
        if(bands!=null && bands.length()==10){
            float[] gains=new float[10];
            for(int j=0;j<10;j++) gains[j]=(float)Math.max(-12,Math.min(12,bands.optDouble(j,0)));
            i.putExtra("bands",gains);
        }
        i.putExtra("tempo",call.getData().optDouble("tempo",1d));
        i.putExtra("value",call.getData().optDouble("value",1d));
        i.putExtra("hls",call.getData().optBoolean("hls",false));
        i.putExtra("keep",call.getData().optBoolean("keep",true));
        i.putExtra("normalize",call.getData().optBoolean("normalize",false));
        try {
            if(Build.VERSION.SDK_INT>=26 && command.equals("load"))getContext().startForegroundService(i);
            else getContext().startService(i);
            call.resolve();
        } catch(Exception e){call.reject("Не удалось запустить звук",e);}
    }
}