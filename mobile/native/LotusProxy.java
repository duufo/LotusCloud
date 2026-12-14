package com.lotuscloud.app;

import android.content.*;
import android.os.IBinder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.IOException;
import java.net.*;
import java.util.*;
import org.torproject.jni.TorService;

// Only Lotus requests use the loopback proxy. No OS VPN or third-party proxy list.
final class LotusProxy extends ProxySelector implements ServiceConnection {
    static final LotusProxy INSTANCE=new LotusProxy();
    private final Handler main=new Handler(Looper.getMainLooper());
    private Context context;
    private volatile TorService service;
    private boolean bound;
    private volatile long lastUse;
    private volatile long retryAfter;
    private volatile int readyPort;
    private volatile boolean playing;
    private final Runnable idle=new Runnable(){
        public void run(){
            if(!playing && SystemClock.elapsedRealtime()-lastUse>180000) stop();
            else main.postDelayed(this,60000);
        }
    };
    void init(Context c){context=c.getApplicationContext();}
    void playing(boolean value){playing=value; lastUse=SystemClock.elapsedRealtime();}
    public void onServiceConnected(ComponentName name,IBinder binder){
        service=((TorService.LocalBinder)binder).getService();
    }
    public void onServiceDisconnected(ComponentName name){readyPort=0;service=null;}
    private void start(){
        if(bound)return;
        try{
            bound=context.bindService(new Intent(context,TorService.class),this,Context.BIND_AUTO_CREATE);
            if(bound)main.postDelayed(idle,190000);
        }catch(RuntimeException e){bound=false;}
        if(!bound)retryAfter=SystemClock.elapsedRealtime()+30000;
    }
    private void stop(){
        main.removeCallbacks(idle);
        if(bound)context.unbindService(this);
        bound=false;
        readyPort=0;
        service=null;
    }
    void disable(){main.post(this::stop);}
    String status(){
        if(readyPort>0)return "ready";
        if(SystemClock.elapsedRealtime()<retryAfter)return "failed";
        return service==null?"idle":"connecting";
    }
    synchronized int port(){
        lastUse=SystemClock.elapsedRealtime();
        if(readyPort>0)return readyPort;
        if(lastUse<retryAfter)return 0;
        main.post(this::start);
        long limit=lastUse+35000;
        while(SystemClock.elapsedRealtime()<limit && SystemClock.elapsedRealtime()>=retryAfter){
            TorService tor=service;
            if(tor!=null && tor.getHttpTunnelPort()>0 && "1".equals(tor.getInfo("status/circuit-established"))){
                readyPort=tor.getHttpTunnelPort();
                return readyPort;
            }
            try{Thread.sleep(350);}catch(InterruptedException e){Thread.currentThread().interrupt();return 0;}
        }
        retryAfter=SystemClock.elapsedRealtime()+30000;
        return 0;
    }
    public List<Proxy> select(URI uri){
        int p=port();
        if(p<=0)p=1; // Never fall back to a direct connection
        return Collections.singletonList(new Proxy(Proxy.Type.HTTP,new InetSocketAddress("127.0.0.1",p)));
    }
    public void connectFailed(URI uri,SocketAddress address,IOException error){
        if(error instanceof ConnectException)readyPort=0;
    }
}
