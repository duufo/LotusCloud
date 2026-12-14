package com.lotuscloud.app;

import android.app.*;
import android.content.*;
import android.media.MediaMetadata;
import android.media.audiofx.DynamicsProcessing;
import android.media.audiofx.AudioEffect;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.*;
import androidx.media3.common.*;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.okhttp.OkHttpDataSource;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;

public final class Playback extends Service {
    private static final String CHANNEL="music";
    private final Handler handler=new Handler(Looper.getMainLooper());
    private MediaSession session;
    private ExoPlayer player;
    private String id="",title="",artist="";
    private boolean normalize;
    private AudioEffect dynamics;
    private float[] gains=new float[10];
    private void updateBands(){
        if(Build.VERSION.SDK_INT<28 || dynamics==null)return;
        float[] cuts={45,90,177,354,707,1414,2828,5657,11314,20000};
        try {
            for(int j=0;j<10;j++) ((DynamicsProcessing)dynamics).setPreEqBandAllChannelsTo(j,
                new DynamicsProcessing.EqBand(true,cuts[j],gains[j]));
        } catch(RuntimeException unsupported){releaseEffect();}
    }
    private void releaseEffect(){
        if(dynamics!=null){dynamics.release();dynamics=null;}
    }
    private void attachEffect(int audioSession){
        releaseEffect();
        if(Build.VERSION.SDK_INT<28 || audioSession<=0)return;
        try{
            DynamicsProcessing.Config cfg=new DynamicsProcessing.Config.Builder(
                DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,2,true,10,normalize,normalize?1:0,false,0,normalize).build();
            DynamicsProcessing effect=new DynamicsProcessing(0,audioSession,cfg);
            dynamics=effect;
            updateBands();
            if(dynamics==null)return;
            if(normalize)effect.setMbcBandAllChannelsTo(0,new DynamicsProcessing.MbcBand(
                true,20000f,12f,180f,2.4f,-17f,5f,-85f,1f,0f,5f));
            effect.setEnabled(true);
        }catch(RuntimeException unsupported){releaseEffect();}
    }
    private boolean foreground=false,keep=true;
    // Keep an active service while the next recording is resolved with the screen locked.
    private final Runnable demote=()->{
        if(foreground && (!player.getPlayWhenReady() || player.getPlaybackState()==Player.STATE_ENDED)){
            stopForeground(false);
            foreground=false;
        }
    };
    @Override public void onTaskRemoved(Intent intent){
        if(!keep || !player.getPlayWhenReady()){player.pause();stopSelf();}
    }
    private final Runnable tick=new Runnable(){
        public void run(){
            if(!player.isPlaying())return;
            emit("timeupdate");
            handler.postDelayed(this,450);
        }
    };
    private void emit(String event){
        LotusAudio.send(id,event,player.getCurrentPosition(),player.getDuration());
    }
    private void control(String action){
        switch(action){
            case "next":case "prev":emit(action);break;
            case "play":if(player.getPlaybackState()==Player.STATE_ENDED)player.seekTo(0);player.play();break;
            case "pause":player.pause();break;
            case "stop":player.pause();stopSelf();break;
        }
    }
    private PendingIntent button(String command){
        return PendingIntent.getService(this,0,new Intent(this,Playback.class).setAction(command),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private void publish(){
        if(id.isEmpty())return;
        boolean playing=player.getPlayWhenReady() && player.getPlaybackState()!=Player.STATE_ENDED;
        MediaMetadata.Builder metadata=new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE,title).putString(MediaMetadata.METADATA_KEY_ARTIST,artist);
        if(player.getDuration()>0)metadata.putLong(MediaMetadata.METADATA_KEY_DURATION,player.getDuration());
        session.setMetadata(metadata.build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE|
                PlaybackState.ACTION_SEEK_TO|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_STOP)
            .setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,player.getCurrentPosition(),playing?1f:0f).build());
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        Notification n=b.setContentTitle(title).setContentText(artist).setSmallIcon(android.R.drawable.ic_media_play)
            .setOnlyAlertOnce(true).setOngoing(playing).setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE))
            .setDeleteIntent(button("stop"))
            .addAction(android.R.drawable.ic_media_previous,"Назад",button("prev"))
            .addAction(playing?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play,playing?"Пауза":"Играть",button(playing?"pause":"play"))
            .addAction(android.R.drawable.ic_media_next,"Далее",button("next"))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2)).build();
        handler.removeCallbacks(demote);
        if(playing){
            if(!foreground){startForeground(71,n);foreground=true;}
            else getSystemService(NotificationManager.class).notify(71,n);
        }else{
            getSystemService(NotificationManager.class).notify(71,n);
            handler.postDelayed(demote,60000);
        }
    }
    @Override public void onCreate(){
        super.onCreate();
        if(Build.VERSION.SDK_INT>=26)getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL,"Музыка",NotificationManager.IMPORTANCE_LOW));
        session=new MediaSession(this,"Lotus");
        session.setCallback(new MediaSession.Callback(){
            public void onPlay(){control("play");}
            public void onPause(){control("pause");}
            public void onSkipToPrevious(){control("prev");}
            public void onSkipToNext(){control("next");}
            public void onSeekTo(long ms){player.seekTo(ms);publish();}
            public void onStop(){control("stop");}
        });
        player=new ExoPlayer.Builder(this).setWakeMode(C.WAKE_MODE_NETWORK)
            .setAudioAttributes(AudioAttributes.DEFAULT,true).setHandleAudioBecomingNoisy(true).build();
        session.setActive(true);
        player.addListener(new Player.Listener(){
            @Override public void onAudioSessionIdChanged(int sessionId){attachEffect(sessionId);}
            @Override public void onPlayWhenReadyChanged(boolean ready,int reason){publish();}
            @Override public void onIsPlayingChanged(boolean playing){
                LotusProxy.INSTANCE.playing(playing);
                handler.removeCallbacks(tick);
                emit(playing?"playing":"pause");
                if(playing)handler.post(tick);
                publish();
            }
            @Override public void onPlaybackStateChanged(int state){
                if(state==Player.STATE_READY){emit("loadedmetadata");publish();}
                if(state==Player.STATE_ENDED){emit("ended");publish();}
            }
            @Override public void onPlayerError(PlaybackException error){player.pause();emit("error");publish();}
        });
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null)return START_NOT_STICKY;
        String action=intent.getAction();
        double v=intent.getDoubleExtra("value",1);
        if(intent.hasExtra("bands"))gains=intent.getFloatArrayExtra("bands");
        switch(action){
            case "eq":updateBands();break;
            case "load":
                id="";handler.removeCallbacks(demote);player.stop();
                id=intent.getStringExtra("id");title=intent.getStringExtra("title");artist=intent.getStringExtra("artist");
                MediaItem.Builder item=new MediaItem.Builder().setUri(intent.getStringExtra("url")).setMediaId(id);
                if(intent.getBooleanExtra("hls",false))item.setMimeType(MimeTypes.APPLICATION_M3U8);
                keep=intent.getBooleanExtra("keep",true);
                normalize=intent.getBooleanExtra("normalize",false);
                attachEffect(player.getAudioSessionId());
                DefaultDataSource.Factory source=new DefaultDataSource.Factory(this,new OkHttpDataSource.Factory(MusicNetwork.active));
                player.setMediaSource(new DefaultMediaSourceFactory(source).createMediaSource(item.build()));player.setVolume((float)v);
                player.setPlaybackSpeed((float)Math.max(.5,Math.min(2,intent.getDoubleExtra("tempo",1))));player.prepare();player.play();publish();break;
            case "sync":if(id.isEmpty())stopSelf();else {emit(player.isPlaying()?"playing":"pause");emit("timeupdate");}break;
            case "seek":player.seekTo((long)(1000*v));publish();break;
            case "tempo":player.setPlaybackSpeed((float)Math.max(.5,Math.min(2,v)));break;
            case "volume":player.setVolume((float)v);break;
            default:control(action);
        }
        return START_NOT_STICKY;
    }
    @Override public void onDestroy(){
        LotusProxy.INSTANCE.playing(false);handler.removeCallbacksAndMessages(null);releaseEffect();id="";player.clearMediaItems();player.release();session.release();stopForeground(true);getSystemService(NotificationManager.class).cancel(71);super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent){return null;}
}