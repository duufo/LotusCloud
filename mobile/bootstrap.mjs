// Android-only build. No system PATH or desktop package changes.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
const env=process.env;
const windows=process.platform==='win32';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const tools=path.resolve('toolchain');
const run=(bin,args=[])=>{
 const r=spawnSync(bin,args,{stdio:'inherit',shell:windows&&bin.endsWith('.cmd')});
 if(r.status!==0)throw r.error||Error(bin+' exited '+r.status);
};
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(240000)});
 if(!r.ok)throw Error(url+' HTTP '+r.status);
 return r;
}
async function extract(url,dest,digest,algorithm){
 const archive=dest+'.zip';
 await pipeline((await get(url)).body,fs.createWriteStream(archive));
 const hash=createHash(algorithm);
 for await(const chunk of fs.createReadStream(archive))hash.update(chunk);
 if(hash.digest('hex').toLowerCase()!==digest.toLowerCase())throw Error('Checksum mismatch '+url);
 fs.mkdirSync(dest,{recursive:true});
 run('tar.exe',['-xf',archive,'-C',dest]);
 fs.unlinkSync(archive);
}
async function java(){
 const dir=path.join(tools,'java');
 function installed(){
  const local=fs.existsSync(dir)?fs.readdirSync(dir).map(d=>path.join(dir,d)):[];
  const homes=[env.JAVA_HOME,...local,path.join(env.ProgramFiles||'C:\\Program Files','Android','Android Studio','jbr')];
  for(const home of homes){
   if(!home||!fs.existsSync(path.join(home,'bin','javac.exe')))continue;
   const version=spawnSync(path.join(home,'bin','javac.exe'),['-version'],{encoding:'utf8'});
   if(/javac 21(?:[. ]|$)/m.test(version.stdout+version.stderr))return home;
  }
 }
 if(!installed()){
   console.log('Downloading Eclipse Temurin JDK 21');
   const [release]=await (await get('https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse')).json();
   const pkg=release.binary.package;
   if(!pkg.link.startsWith('https://')||!pkg.link.endsWith('.zip'))throw Error('No Windows JDK archive');
   await extract(pkg.link,dir,pkg.checksum,'sha256');
 }
 env.JAVA_HOME=installed()||'';
 if(!env.JAVA_HOME)throw Error('JDK 21 missing');
 env.PATH=path.join(env.JAVA_HOME,'bin')+';'+env.PATH;
}
async function sdk(){
 const home=env.ANDROID_HOME||env.ANDROID_SDK_ROOT||path.join(env.LOCALAPPDATA,'Android','Sdk');
 const complete=dir=>['platforms/android-35/android.jar','build-tools/35.0.0/apksigner.bat','platform-tools/adb.exe'].every(f=>fs.existsSync(path.join(dir,f)));
 const dir=complete(home)?home:path.join(tools,'sdk');
 env.ANDROID_HOME=env.ANDROID_SDK_ROOT=dir;
 if(complete(dir))return;
 const target=path.join(dir,'cmdline-tools','latest');
 const manager=path.join(target,'bin','sdkmanager.bat');
 if(!fs.existsSync(manager)){
   console.log('Downloading Android command line tools');
   const root='https://dl.google.com/android/repository/';
   const xml=await (await get(root+'repository2-1.xml')).text();
   const latest=xml.match(/<remotePackage\b[^>]*path="cmdline-tools;latest"[^>]*>([\s\S]*?)<\/remotePackage>/)?.[1];
   const archive=latest?.match(/<archive>[\s\S]*?<\/archive>/g)?.find(a=>a.includes('<host-os>windows</host-os>'));
   const url=archive?.match(/<url>(commandlinetools-win-[\w.-]+\.zip)<\/url>/)?.[1];
   const checksum=archive?.match(/<checksum[^>]*>([a-fA-F0-9]+)<\/checksum>/)?.[1];
   if(!url||!checksum)throw Error('Install SDK 35 with Android Studio SDK Manager');
   const stage=fs.mkdtempSync(path.join(tools,'extract-'));
   await extract(root+url,stage,checksum,checksum.length===64?'sha256':'sha1');
   fs.mkdirSync(path.dirname(target),{recursive:true});
   fs.renameSync(path.join(stage,'cmdline-tools'),target);
 }
 // Keep the license questions interactive. Do not silently accept them.
 run('cmd.exe',['/d','/c','sdk-install.cmd']);
 if(!complete(dir))throw Error('Android SDK installation incomplete');
}
try{
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Use Node.js 22.12+ or 24 LTS');
 if(windows){
   fs.mkdirSync(tools,{recursive:true});
   await java();
   await sdk();
 }
 const npm=windows?'npm.cmd':'npm';
 run(npm,[fs.existsSync('package-lock.json')?'ci':'install','--no-audit','--no-fund']);
 run(npm,['run','apk']);
}catch(e){console.error('Android build failed:',e.message,e.cause?.message??'');process.exitCode=1}
