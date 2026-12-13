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
const java=main+'java/com/lotuscloud/mobile/';
fs.mkdirSync(java,{recursive:true});
for(const f of fs.readdirSync('native').filter(f=>f.endsWith('.java')))fs.copyFileSync('native/'+f,java+f);
fs.copyFileSync('native/AndroidManifest.xml',main+'AndroidManifest.xml');
fs.mkdirSync(main+'res/drawable-nodpi',{recursive:true});
fs.copyFileSync('../src/assets/lotus.png',main+'res/drawable-nodpi/lotus_launcher.png');
const gradle='android/app/build.gradle';
let config=fs.readFileSync(gradle,'utf8').replace(/versionCode\s+\d+/,'versionCode 20000').replace(/versionName\s+"[^"]+"/,'versionName "2.0.0"');
if(!config.includes('androidx.media3:media3-exoplayer:'))config+=`
dependencies {
    implementation 'androidx.media3:media3-exoplayer:1.5.1'
    implementation 'androidx.media3:media3-exoplayer-hls:1.5.1'
}
`;
if(!config.includes('androidx.media3:media3-datasource-okhttp:'))config+="\ndependencies { implementation 'androidx.media3:media3-datasource-okhttp:1.5.1' }\n";
if(!config.includes('com.squareup.okhttp3:okhttp:'))config+="\ndependencies { implementation 'com.squareup.okhttp3:okhttp:4.12.0' }\n";
fs.writeFileSync(gradle,config);
if(process.argv.includes('--prepare-only'))process.exit(0);
cap('sync','android');
run(win?'gradlew.bat':'./gradlew',['assembleDebug'],'android');
const apk='android/app/build/outputs/apk/debug/app-debug.apk';
if(!fs.existsSync(apk)||fs.statSync(apk).size<1000000)throw Error('APK missing');
const sdk=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT;
if(!sdk)throw Error('Set ANDROID_HOME');
const tools=path.join(sdk,'build-tools','35.0.0');
const result=spawnSync(path.join(tools,win?'aapt.exe':'aapt'),['dump','badging',apk],{encoding:'utf8'});
if(result.status!==0||!result.stdout.includes("name='com.lotuscloud.mobile'")||!result.stdout.includes("versionName='2.0.0'"))throw Error('Unexpected package or version');
const signer=path.join(tools,win?'apksigner.bat':'apksigner');
if(win)run('verify-apk.cmd',[]);else run(signer,['verify','--verbose',apk]);
fs.mkdirSync('../release',{recursive:true});
fs.copyFileSync(apk,'../release/LotusCloud.apk');
console.log(path.resolve('../release/LotusCloud.apk'));
