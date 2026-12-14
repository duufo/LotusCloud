import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const win=process.platform==='win32';
function run(command,args,cwd='.'){
 const result=spawnSync(command,args,{cwd,stdio:'inherit',shell:win});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error(command+' failed ('+result.status+')');
}
const cap=(...args)=>run('node',['node_modules/@capacitor/cli/bin/capacitor',...args]);
if(!fs.existsSync('android/app/build.gradle'))cap('add','android');
const main='android/app/src/main/';
const java=main+'java/com/lotuscloud/app/';
fs.mkdirSync(java,{recursive:true});
for(const f of fs.readdirSync('native').filter(f=>f.endsWith('.java')))fs.copyFileSync('native/'+f,java+f);
fs.copyFileSync('native/AndroidManifest.xml',main+'AndroidManifest.xml');
fs.mkdirSync(main+'res/drawable-nodpi',{recursive:true});
fs.copyFileSync('../src/assets/lotus.png',main+'res/drawable-nodpi/lotus_launcher.png');
const res=main+'res/';
fs.writeFileSync(res+'values/lotus_ink.xml','<resources><color name="lotus_ink">#07060E</color></resources>');
const adaptive=res+'mipmap-anydpi-v26/';
fs.mkdirSync(adaptive,{recursive:true});
for(const name of ['ic_launcher','ic_launcher_round']){
 for(const dpi of ['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi']){
  const dir=res+'mipmap-'+dpi+'/';
  fs.mkdirSync(dir,{recursive:true});
  fs.copyFileSync('../src/assets/lotus.png',dir+name+'.png');
 }
 fs.writeFileSync(adaptive+name+'.xml','<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/lotus_ink"/><foreground><inset android:drawable="@drawable/lotus_launcher" android:inset="16%"/></foreground></adaptive-icon>');
}
if(!win)fs.chmodSync('android/gradlew',0o755);
const strings=main+'res/values/strings.xml';
fs.writeFileSync(strings,fs.readFileSync(strings,'utf8').replaceAll('LotusCloud','Lotus').replaceAll('com.lotuscloud.mobile','com.lotuscloud.app'));
const gradle='android/app/build.gradle';
let config=fs.readFileSync(gradle,'utf8').replace(/versionCode\s+\d+/,'versionCode 20004').replace(/versionName\s+"[^"]+"/,'versionName "2.0.0"');
if(!config.includes('androidx.media3:media3-exoplayer:'))config+=`
dependencies {
    implementation 'androidx.media3:media3-exoplayer:1.5.1'
    implementation 'androidx.media3:media3-exoplayer-hls:1.5.1'
}
`;
if(!config.includes('androidx.media3:media3-datasource-okhttp:'))config+="\ndependencies { implementation 'androidx.media3:media3-datasource-okhttp:1.5.1' }\n";
if(!config.includes('com.squareup.okhttp3:okhttp:'))config+="\ndependencies { implementation 'com.squareup.okhttp3:okhttp:4.12.0' }\n";
if(!config.includes('info.guardianproject:tor-android:'))config+="\ndependencies { implementation 'info.guardianproject:tor-android:0.4.9.18.1' }\n";
for(const dir of ['android/app','android/capacitor-cordova-android-plugins','node_modules/@capacitor/android/capacitor',...fs.readdirSync('node_modules/@capacitor').map(name=>'node_modules/@capacitor/'+name+'/android')]){
 const file=dir+'/build.gradle';
 if(fs.existsSync(file))fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('proguard-android.txt','proguard-android-optimize.txt'));
}
config=config.replace(/^\s*compileSdk(?:Version)?\s+.*$/m,'\n    compileSdk { version = release(37) { minorApiLevel = 2 } }');
config=config.replaceAll('proguard-android.txt','proguard-android-optimize.txt');
const rootGradle='android/build.gradle';
const wrapper='android/gradle/wrapper/gradle-wrapper.properties';
fs.writeFileSync(rootGradle,fs.readFileSync(rootGradle,'utf8').replace(/com.android.tools.build:gradle:[\d.]+/,'com.android.tools.build:gradle:9.2.1'));
fs.writeFileSync(wrapper,fs.readFileSync(wrapper,'utf8').replace(/gradle-[\d.]+-(?:bin|all).zip/,'gradle-9.4.1-bin.zip'));
fs.appendFileSync('android/gradle.properties','\nandroid.newDsl=false\nandroid.builtInKotlin=false\n');
if(!win && process.env.CI){
 let jdk=process.env.JAVA_HOME_25_X64;
 if(!jdk){
  jdk=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP,'lotus-jdk-'));
  run('curl',['-fsSL','--retry','3','https://api.adoptium.net/v3/binary/latest/25/ga/linux/x64/jdk/hotspot/normal/eclipse','-o',jdk+'/jdk.tar.gz']);
  run('tar',['-xzf',jdk+'/jdk.tar.gz','-C',jdk,'--strip-components=1']);
 }
 process.env.JAVA_HOME=jdk;
 process.env.PATH=jdk+'/bin:'+process.env.PATH;
 fs.appendFileSync('android/gradle.properties','\norg.gradle.java.home='+jdk+'\n');
 run('javac',['-version']);
}
const variables='android/variables.gradle';
fs.writeFileSync(variables,fs.readFileSync(variables,'utf8').replace(/compileSdkVersion\s*=\s*\d+/,'compileSdkVersion = 37').replace(/minSdkVersion\s*=\s*(\d+)/,(_,v)=>'minSdkVersion = '+Math.max(24,Number(v))));
fs.writeFileSync(gradle,config.replaceAll("com.lotuscloud.mobile","com.lotuscloud.app"));
if(process.argv.includes('--prepare-only'))process.exit(0);
cap('sync','android');
run(win?'gradlew.bat':'./gradlew',['assembleDebug'],'android');
const apk='android/app/build/outputs/apk/debug/app-debug.apk';
if(!fs.existsSync(apk)||fs.statSync(apk).size<1000000)throw Error('APK missing');
const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT;
if(!sdk)throw Error('Set ANDROID_HOME');
const baseTools=path.join(sdk,'build-tools');
const tools=path.join(baseTools,win?'35.0.0':fs.readdirSync(baseTools).filter(v=>/^\d+\.\d+\.\d+$/.test(v)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).at(-1));
const result=spawnSync(path.join(tools,win?'aapt.exe':'aapt'),['dump','badging',apk],{encoding:'utf8'});
if(result.status!==0||!result.stdout.includes("name='com.lotuscloud.app'")||!result.stdout.includes("versionName='2.0.0'"))throw Error('Unexpected package or version');
const signer=path.join(tools,win?'apksigner.bat':'apksigner');
if(win)run('verify-apk.cmd',[]);else run(signer,['verify','--verbose',apk]);
fs.mkdirSync('../release',{recursive:true});
fs.copyFileSync(apk,'../release/LotusCloud.apk');
console.log(path.resolve('../release/LotusCloud.apk'));
