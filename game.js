
(()=>{'use strict';
// Online co-op uses native WebRTC data channels. No library or game asset download.
// PeerServer-compatible signaling is used only to set up the peer connections.
const COOP_BUILD='bmbp-online-27-movement-replay';
const COOP_COLORS=['#6ef1d2','#ff91ba','#9fbdff','#ffd766'];
const coop={role:'solo',running:false,starting:false,myId:0,code:'',peerId:'',token:'',ws:null,signalToken:'',signalReady:false,signalRetry:0,
 players:[],links:new Map(),pendingICE:new Map(),events:[],eventSerial:0,lastEvent:0,frameSeq:0,lastSnapshot:0,inputSeq:0,actionSeq:0,
 lastPing:0,ping:0,lastPacket:0,remoteMode:'play',localMenu:null,closing:false,
 options:null,session:0,teamWipeT:0,notice:'',noticeUntil:0,reconnectTimer:null,signalReconnectTimer:null,cancelSocket:null,hostRetry:0,hostLink:null,
 runEpoch:0,seenEpoch:-1,health:1,testInput:null,stats:{sent:0,received:0,snapshots:0},packetBytes:0};

// Big Money Big Prizes TV. Circuit v5: online co-op for four players. All art, audio, and game logic are local.
const $=id=>document.getElementById(id), canvas=$('game'), ctx=canvas.getContext('2d',{alpha:false});
let W=960,H=560;
const TAU=Math.PI*2,STEP=1/60,BOUNDS={l:12,r:948,t:22,b:538};
const INVULNERABILITY_SECONDS=6,VEHICLE_ENTRY_PROTECTION_SECONDS=1.5;
const EXTRA_LIFE_SCORE=250000;
// Shared, screen-independent expanded floor: 960 × 540, centered on the old world.
const ARENA_FRAME={x:0,y:10,w:960,h:540};
ctx.imageSmoothingEnabled=false;
const C={cyan:'#6ef1d2',gold:'#ffd766',pink:'#ff678d',white:'#edf5dc',dark:'#07121d',red:'#f86a63'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), rnd=(a,b)=>a+Math.random()*(b-a), irnd=(a,b)=>Math.floor(rnd(a,b+1)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), norm=(x,y)=>{const d=Math.hypot(x,y);return d?{x:x/d,y:y/d}:{x:0,y:0}};
const money=n=>'$'+Math.floor(n).toLocaleString('en-US'), timeString=t=>Math.floor(t/60).toString().padStart(2,'0')+':'+Math.floor(t%60).toString().padStart(2,'0');
let storageOK=true;
function readSave(){try{const value=JSON.parse(localStorage.getItem('bmbp-tv-v1')||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch{storageOK=false;return {};}}
let saved=readSave(),best=Number.isFinite(saved.best)?Math.max(0,Math.floor(saved.best)):0, muted=saved.muted===true,crt=saved.crt!==false;
let fx=typeof saved.fx==='boolean'?saved.fx:!matchMedia('(prefers-reduced-motion: reduce)').matches;
let volume=Number.isFinite(saved.volume)?clamp(saved.volume,0,1):.65;
let musicVolume=Number.isFinite(saved.musicVolume)?clamp(saved.musicVolume,0,1):.55;
let announcerVolume=Number.isFinite(saved.announcerVolume)?clamp(saved.announcerVolume,0,1):.85;
let touchAuto=saved.touchAuto!==false,showHud=saved.showHud!==false,autoFullscreen=saved.autoFullscreen!==false;
function save(){try{localStorage.setItem('bmbp-tv-v1',JSON.stringify({best,muted,crt,fx,volume,musicVolume,announcerVolume,touchAuto,showHud,autoFullscreen,geoGlow}));storageOK=true;return true;}catch{storageOK=false;return false;}}
$('effects').checked=fx;$('volume').value=Math.round(volume*100);$('musicVolume').value=Math.round(musicVolume*100);$('announcerVolume').value=Math.round(announcerVolume*100);
const VOICES={"phase2":"assets/audio/voices/phase2.mp3"};
Object.assign(VOICES,{"warranty":"assets/audio/voices/warranty.mp3","expense":"assets/audio/voices/expense.mp3","premium":"assets/audio/voices/premium.mp3","helicopter":"assets/audio/voices/helicopter.mp3","jeep":"assets/audio/voices/jeep.mp3","tankline":"assets/audio/voices/tankline.mp3","deadAir":"assets/audio/voices/deadAir.mp3","zombieLine":"assets/audio/voices/zombieLine.mp3","graveyard":"assets/audio/voices/graveyard.mp3","boardReady":"assets/audio/voices/boardReady.mp3","boarded":"assets/audio/voices/boarded.mp3","vehicleLost":"assets/audio/voices/vehicleLost.mp3","fanGift":"assets/audio/voices/fanGift.mp3","sponsorGift":"assets/audio/voices/sponsorGift.mp3","killerDeal":"assets/audio/voices/killerDeal.mp3","cleanup":"assets/audio/voices/cleanup.mp3","overtime":"assets/audio/voices/overtime.mp3","reunion":"assets/audio/voices/reunion.mp3"});
// Supplied announcer recordings. The embedded WAV bytes are unchanged.
// Cues join these clips in memory. Their playback rate stays at 1.
const ANNOUNCER_RECORDINGS={"clipMoney":"assets/audio/announcer/clipMoney.wav","clipPrizes":"assets/audio/announcer/clipPrizes.wav","clipLuck":"assets/audio/announcer/clipLuck.wav","clipDollar":"assets/audio/announcer/clipDollar.wav","clipLove":"assets/audio/announcer/clipLove.wav","clipTen":"assets/audio/announcer/clipTen.wav","clipNeed":"assets/audio/announcer/clipNeed.wav","clipBingo":"assets/audio/announcer/clipBingo.wav","clipCheer":"assets/audio/announcer/clipCheer.wav","clipGo":"assets/audio/announcer/clipGo.wav","clipYeah":"assets/audio/announcer/clipYeah.wav","clipWoo":"assets/audio/announcer/clipWoo.wav"};
const ANNOUNCER_CLIP_INFO={"clipMoney":{"file":"Voice - Big Money.wav","text":"Big money!","sha256":"7d59f9778f1066b59ab3333bb2317755c0e4e553f605d0b01bacedf46f4a1894"},"clipPrizes":{"file":"Voice - Big prizes!.wav","text":"Big prizes!","sha256":"0f0ee19153d40cb1fec255ee840680809ea2e6f985817df232e87faa3dd2441b"},"clipLuck":{"file":"Voice - Good luck!.wav","text":"Good luck!","sha256":"47724de0a4d4be27cfc3a7269b2d0fc7e53354f15a13988b27962fa38a53e667"},"clipDollar":{"file":"Voice - I buy that for a dollar!.wav","text":"I'd buy that for a dollar!","sha256":"7b9765d3fe82db78d6533849abfed638da12d9e2346a6f2ba2a5cbbd9358f939"},"clipLove":{"file":"Voice - I love it!.wav","text":"I love it!","sha256":"1daf60d7c2ce4812af5f67516d4f54c8cb75df8bdec83fdb8a25c597efc14e3c"},"clipTen":{"file":"Voice - Ten seconds!.wav","text":"Ten seconds!","sha256":"74e0f55a9c5b857f8a414232808a830fcafa52f36c099fd4079ce981e8a6fe34"},"clipNeed":{"file":"Voice - You'll need it!.wav","text":"You'll need it!","sha256":"62d61a3a6e0645bcbaff27e41bc83698e0c5b323e6c91d74611505db48aa3000"},"clipBingo":{"file":"Voice - Bingo!(1).wav","text":"Bingo!","sha256":"ac47104c479d4b88534905a4c36ff0f76fbf69fc005bf315a7f0323b2648660a"},"clipCheer":{"file":"Voice - Cheer 1(1).wav","text":"Crowd cheers.","sha256":"b1394335e7e2de98e0038c0c93ba4b12511cfd35aa546cafd064283582a72788"},"clipGo":{"file":"Voice - Go!(1).wav","text":"Go!","sha256":"eb88e7648912bfed91eba2819a9efbf9e61e7ad618dfa977e788f174f15bdb9f"},"clipYeah":{"file":"Voice - YEAH!(1).wav","text":"Yeah!","sha256":"8858dd3ce2c2e331dbe2a08e83f2936b212370df62ef48a47c625249f3c3e7c2"},"clipWoo":{"file":"Voice - Woo!(1).wav","text":"Woo!","sha256":"ecf2cb4ba482e2f1745d33c002fffb40e4c1f25ae24f28014a7ea886e4ad8510"}};
Object.assign(VOICES,ANNOUNCER_RECORDINGS);
const ANNOUNCER_CUES={
 intro:{variants:[['clipGo','clipGo','clipGo']],priority:6},
 wave:{variants:[['clipLuck','clipNeed'],['clipLuck']],priority:3},
 boss:{variants:[['clipLuck','clipNeed']],priority:3},
 bonus:{variants:[['clipMoney','clipPrizes']],priority:3},
 win:{variants:[['clipMoney','clipPrizes','clipLove']],priority:5},
 prize:{variants:[['clipPrizes'],['clipDollar'],['clipMoney'],['clipLove']],priority:1},
 dollar:{variants:[['clipDollar']],priority:1},
 bigMoney:{variants:[['clipMoney']],priority:1},
 bigPrizes:{variants:[['clipPrizes']],priority:1},
 loveIt:{variants:[['clipLove']],priority:1},
 luckNeed:{variants:[['clipLuck','clipNeed']],priority:3},
 shield:{variants:[['clipNeed']],priority:2},
 boosted:{variants:[['clipLove']],priority:2},
 tenSeconds:{variants:[['clipTen']],priority:6},
 nuke:{variants:[['clipBingo']],priority:7,repeatable:true},
 death:{variants:[['clipCheer']],priority:8,repeatable:true},
 powerup:{variants:[['clipYeah'],['clipWoo']],priority:4,repeatable:true},
 idleGo:{variants:[['clipGo']],priority:2}
};
const VOICE_PRIORITY={phase2:5,vehicleLost:4,deadAir:3,boardReady:3,boarded:2,fanGift:2,sponsorGift:2};
class Sound {
 constructor(){this.ctx=null;this.buffers={};this.lastVoice=-10;this.voice=null;this.lastShot=0;this.lastHit=0;
  this.voiceJob=null;this.voiceGain=null;this.voiceQueue=[];this.voiceCache=new Map();this.voiceVariants={};
  this.voiceFailed=new Set();this.voiceReady=null;this.voiceSerial=0;this.voiceNextAt=0;this.lastVoiceEnd=-10;this.voiceRecent=new Map();
  this.track=$('gameMusic');this.musicSource=null;this.musicActive=false;this.musicPromise=null;this.musicBlocked=false;
  this.track.addEventListener('error',()=>{this.musicBlocked=true;console.warn('The music could not be played.',this.track.error?.code);});
 }
 init(){
  try{
   if(!this.ctx){
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    this.ctx=new AC();const ac=this.ctx;
    this.master=ac.createGain();this.master.gain.value=muted?0:volume*.58;
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-15;comp.ratio.value=5;
    this.master.connect(comp);comp.connect(ac.destination);
    this.musicBus=ac.createGain();this.musicBus.gain.value=musicVolume;this.musicBus.connect(this.master);
    this.fxBus=ac.createGain();this.fxBus.gain.value=.55;this.fxBus.connect(this.master);
    this.voiceBus=ac.createGain();this.voiceBus.gain.value=1.1*announcerVolume;this.voiceBus.connect(this.master);
    this.noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
    const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    // Decode the supplied clips first. A pending cue waits until all its parts are ready.
    const names=[...Object.keys(ANNOUNCER_RECORDINGS),...Object.keys(VOICES).filter(k=>!ANNOUNCER_RECORDINGS[k])];
    this.voiceReady=Promise.all(names.map(name=>{
     return fetch(VOICES[name]).then(r=>r.arrayBuffer()).then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{
      this.buffers[name]=this.balanceVoice(buffer);this.pumpVoice();
     }).catch(error=>{this.voiceFailed.add(name);console.warn('An announcer clip could not be read:',name,error.name);this.pumpVoice();});
    }));
   }
   this.initMusic();this.musicBlocked=false;
   if(this.ctx.state==='suspended')this.ctx.resume().then(()=>this.pumpVoice()).catch(()=>{});
  }catch(error){console.warn('Audio is not available.',error);}
 }
 balanceVoice(buffer){
  // Match average speech level without clipping. Keep the source pitch and texture.
  let sum=0,peak=0,samples=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c);samples+=data.length;
   for(let i=0;i<data.length;i++){sum+=data[i]*data[i];peak=Math.max(peak,Math.abs(data[i]));}
  }
  const rms=Math.sqrt(sum/Math.max(1,samples)),gain=Math.min(5,.86/Math.max(.0001,peak),.10/Math.max(.0001,rms));
  const edge=Math.max(1,Math.round(buffer.sampleRate*.003));
  for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c);
   for(let i=0;i<data.length;i++)data[i]*=gain*Math.min(1,i/edge,(data.length-1-i)/edge);
  }
  return buffer;
 }
 setVolume(){if(this.master)this.master.gain.setTargetAtTime(muted?0:volume*.58,this.ctx.currentTime,.025);}
 setMusicVolume(){
  if(!this.ctx)return;
  const speaking=Boolean(this.voice)&&announcerVolume>0;
  if(this.musicBus)this.musicBus.gain.setTargetAtTime(musicVolume*(speaking?.32:1),this.ctx.currentTime,speaking?.04:.16);
  if(this.fxBus)this.fxBus.gain.setTargetAtTime(.55*(speaking?.85:1),this.ctx.currentTime,.04);
 }
 setAnnouncerVolume(){
  if(this.voiceBus)this.voiceBus.gain.setTargetAtTime(1.1*announcerVolume,this.ctx.currentTime,.025);
  if(announcerVolume<=0)this.stopVoice();else this.setMusicVolume();
 }
 initMusic(){
  if(!this.ctx||this.musicSource)return;
  // Send the embedded MP3 through the same master volume and mute controls.
  this.musicSource=this.ctx.createMediaElementSource(this.track);
  this.musicSource.connect(this.musicBus);
 }
 resetMusic(){
  this.music(false);this.musicBlocked=false;
  try{this.track.currentTime=0;}catch{}
 }
 tone(f,d=.1,type='square',gain=.1,slide=0,at=0,bus=null){if(!this.ctx||muted)return;const ac=this.ctx,t=at||ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(20,f),t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),t+d);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(gain,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(bus||this.fxBus);o.start(t);o.stop(t+d+.02);o.onended=()=>{o.disconnect();g.disconnect();};}
 hiss(d=.15,gain=.15,f=1800,at=0){if(!this.ctx||muted)return;const ac=this.ctx,t=at||ac.currentTime,s=ac.createBufferSource(),g=ac.createGain(),filter=ac.createBiquadFilter();s.buffer=this.noise;filter.type='lowpass';filter.frequency.value=f;g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(filter);filter.connect(g);g.connect(this.fxBus);s.start(t,Math.random()*.5,d);s.onended=()=>{s.disconnect();filter.disconnect();g.disconnect();};}
 play(name){if(!this.ctx||muted||state?.mode==='title')return;const t=this.ctx.currentTime;switch(name){case'minigun':if(t-this.lastShot<.047)return;this.lastShot=t;this.tone(88,.07,'sawtooth',.13,46);this.hiss(.065,.16,3900);this.tone(165,.045,'square',.05,100);break;case'flame':if(t-this.lastShot<.08)return;this.lastShot=t;this.hiss(.2,.18,1250);this.tone(61,.15,'sawtooth',.07,39);break;case'board':this.tone(98,.25,'sawtooth',.12,220);[523,784,1047].forEach((f,i)=>this.tone(f,.13,'square',.1,0,t+i*.08));break;case'shot':if(t-this.lastShot<.047)return;this.lastShot=t;this.tone(900,.055,'square',.07,160);this.hiss(.035,.07,3600);break;case'laser':if(t-this.lastShot<.07)return;this.lastShot=t;this.tone(1300,.07,'sawtooth',.065,430);break;case'rocket':this.tone(110,.2,'sawtooth',.13,35);this.hiss(.14,.16,1400);break;case'hit':if(t-this.lastHit<.055)return;this.lastHit=t;this.tone(180,.04,'square',.07,55);this.hiss(.04,.075,2400);break;case'boom':this.hiss(.36,.35,1500);this.tone(95,.3,'sawtooth',.2,28);this.tone(52,.4,'sine',.2,22);break;case'cash':this.tone(1174,.07,'square',.08);this.tone(1568,.14,'square',.07,0,t+.055);break;case'power':[392,494,587,784].forEach((f,i)=>this.tone(f,.14,'square',.14,0,t+i*.065));break;case'death':this.hiss(.3,.25,2100);[330,260,165,82].forEach((f,i)=>this.tone(f,.17,'sawtooth',.16,0,t+i*.09));break;case'count':this.tone(660,.09,'square',.13);break;case'go':this.tone(1320,.3,'square',.15,660);break;case'clear':[523,659,784,1047].forEach((f,i)=>this.tone(f,.24,'square',.13,0,t+i*.12));this.crowd();break;case'warning':this.tone(330,.22,'sawtooth',.1,500);break;case'shield':this.tone(1400,.22,'sine',.15,300);break;case'click':this.tone(600,.05,'square',.08,900);break;case'nuke':this.hiss(.9,.44,2200);this.tone(190,.7,'sawtooth',.26,23);this.crowd();break;}}
 crowd(){if(!this.ctx||muted)return;this.hiss(1.1,.13,950);const t=this.ctx.currentTime;for(let i=0;i<8;i++)this.tone(rnd(480,790),rnd(.3,.7),'triangle',.028,rnd(900,1250),t+rnd(0,.4));}
 voiceScope(){return state.phase==='intro'?'money':circuit?.current||'money';}
 voiceAllowed(job){
  if(!job||muted||announcerVolume<=0||document.hidden)return false;
  // The final death cheer continues onto the game-over screen, once only.
  const finalDeath=job.name==='death'&&job.mode==='play'&&state.mode==='end'&&!state.win;
  if((job.mode!==state.mode&&!finalDeath)||!['play','end'].includes(state.mode))return false;
  if(job.name==='idleGo'&&job!==this.voiceJob&&(!exitIdleAllowed()||!state.exitIdle||
   state.exitIdle.elapsed<CLEAR_IDLE_SECONDS||state.exitIdle.phase!==state.phase))return false;
  if(job.mode==='play'&&job.room!==this.voiceScope())return false;
  if(job.name==='tenSeconds'){
   if(!['bonus','secretBonus'].includes(state.phase)||state.bonusT<=0)return false;
   // Only a waiting warning can become late. Let an active warning finish its full clip.
   if(job!==this.voiceJob&&(state.bonusT<9.4||state.bonusT>10.001))return false;
  }
  return true;
 }
 say(name,force=false){
  if(!this.ctx||muted||announcerVolume<=0||document.hidden||!['play','end'].includes(state.mode))return false;
  const definition=ANNOUNCER_CUES[name],t=this.ctx.currentTime;
  if(!definition&&!VOICES[name])return false;
  const priority=Math.max(definition?.priority||VOICE_PRIORITY[name]||1,force?2:1);
  // Do not build a backlog of reactions to old prizes or kills.
  if(priority===1&&(this.voice||this.voiceQueue.length||t-this.lastVoiceEnd<1.25||t-this.lastVoice<3.8))return false;
  const repeatable=definition?.repeatable===true;
  // A second bomb or pickup is a new event, not a duplicate line.
  if(!repeatable&&(this.voiceJob?.name===name||this.voiceQueue.some(q=>q.name===name)))return false;
  const variant=this.voiceVariants[name]||0;
  const clips=definition?definition.variants[variant%definition.variants.length]:[name];
  const signature=clips.join('|');
  if(priority===1&&t-(this.voiceRecent.get(signature)??-100)<10)return false;
  const job={name,clips:clips.slice(),signature,priority,repeatable,mode:state.mode,room:this.voiceScope(),
   requested:t,expires:repeatable?Infinity:t+(name==='tenSeconds'?.45:name==='idleGo'?1.5:priority>=3?5:priority===2?2.6:1.4),
   rate:definition||ANNOUNCER_CLIP_INFO[name]?1:.94,
   text:definition?clips.map(k=>ANNOUNCER_CLIP_INFO[k].text).join(' '):HOST_LINES[name]||''};
  if(!this.voiceAllowed(job))return false;
  this.voiceVariants[name]=variant+1;
  if(priority>=4&&name!=='powerup'){
   // Keep one call per bomb, life lost, and power-up. Never play two at once.
   this.voiceQueue=this.voiceQueue.filter(q=>q.repeatable||q.priority>=priority);
   if(this.voice&&priority>this.voiceJob.priority&&!this.voiceJob.repeatable)this.cancelActiveVoice(true);
  }
  if(!repeatable&&this.voiceQueue.length>=3){
   const optional=this.voiceQueue.filter(q=>!q.repeatable);
   if(!optional.length)return false;
   const lowest=optional.reduce((a,b)=>a.priority<b.priority?a:b);
   if(lowest.priority>=priority)return false;
   this.voiceQueue.splice(this.voiceQueue.indexOf(lowest),1);
  }
  this.voiceQueue.push(job);this.voiceQueue.sort((a,b)=>b.priority-a.priority||a.requested-b.requested);
  this.pumpVoice();return true;
 }
 cueBuffer(job){
  if(job.clips.some(name=>!this.buffers[name]))return null;
  if(job.clips.length===1)return this.buffers[job.clips[0]];
  if(this.voiceCache.has(job.signature))return this.voiceCache.get(job.signature);
  const parts=job.clips.map(name=>this.buffers[name]),rate=this.ctx.sampleRate;
  // Brief, fixed pauses keep each recorded word intact and the joined line natural.
  const gap=Math.round(rate*.14),length=parts.reduce((n,b)=>n+b.length,0)+gap*(parts.length-1);
  const joined=this.ctx.createBuffer(1,length,rate),out=joined.getChannelData(0);let offset=0;
  for(const part of parts){out.set(part.getChannelData(0),offset);offset+=part.length+gap;}
  this.voiceCache.set(job.signature,joined);return joined;
 }
 pumpVoice(){
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  this.voiceQueue=this.voiceQueue.filter(q=>q.expires>=t&&this.voiceAllowed(q)&&!q.clips.some(k=>this.voiceFailed.has(k)));
  if(this.voice&&!this.voiceAllowed(this.voiceJob))this.cancelActiveVoice(true);
  if(this.voice||!this.voiceQueue.length||this.ctx.state!=='running'||t<this.voiceNextAt)return;
  const job=this.voiceQueue[0],buffer=this.cueBuffer(job);if(!buffer)return;
  this.voiceQueue.shift();
  const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
  source.buffer=buffer;source.playbackRate.value=job.rate;source.connect(gain);gain.connect(this.voiceBus);
  this.voice=source;this.voiceGain=gain;this.voiceJob=job;this.lastVoice=t;
  this.voiceRecent.set(job.signature,t);const serial=++this.voiceSerial;
  source.onended=()=>{
   source.disconnect();gain.disconnect();
   if(serial!==this.voiceSerial||this.voice!==source)return;
   this.voice=null;this.voiceGain=null;this.voiceJob=null;this.lastVoiceEnd=this.ctx.currentTime;
   this.voiceNextAt=this.ctx.currentTime+.10;this.setMusicVolume();
  };
  source.start();this.setMusicVolume();
  if(job.text){
   state.quip=job.text;state.quipT=buffer.duration/job.rate+.5;
   state.caption=job.name==='idleGo'?exitIdlePrompt():job.text;
   state.captionT=buffer.duration/job.rate+(job.name==='idleGo'?3:1);
   $('a11yStatus').textContent=state.caption;
  }
 }
 cancelActiveVoice(fade=false){
  const source=this.voice,gain=this.voiceGain;if(!source)return;
  this.voice=null;this.voiceGain=null;this.voiceJob=null;++this.voiceSerial;
  const t=this.ctx.currentTime;
  try{
   if(fade&&gain){gain.gain.cancelScheduledValues(t);gain.gain.setValueAtTime(gain.gain.value,t);gain.gain.linearRampToValueAtTime(0,t+.008);source.stop(t+.009);this.voiceNextAt=t+.012;}
   else source.stop();
  }catch{}
  this.lastVoiceEnd=t;this.setMusicVolume();
 }
 finishDeathVoice(){
  this.voiceQueue=this.voiceQueue.filter(q=>q.name==='death');
  if(this.voice&&this.voiceJob?.name!=='death')this.cancelActiveVoice(true);
  this.pumpVoice();
 }
 stopVoice(){this.voiceQueue=[];this.cancelActiveVoice();this.voiceNextAt=0;this.setMusicVolume();}
 resetVoice(){this.stopVoice();this.voiceVariants={};this.voiceRecent.clear();this.lastVoice=-10;this.lastVoiceEnd=-10;}
 // Preserve the track position during a pause or a continue. New runs start at zero.
 music(active){
  this.musicActive=Boolean(active)&&!document.hidden;
  const track=this.track;
  if(!this.musicActive){if(!track.paused)track.pause();return;}
  if(!this.ctx||!this.musicSource||this.musicBlocked||this.musicPromise||!track.paused)return;
  try{
   const pending=track.play();
   if(pending&&typeof pending.then==='function'){
    this.musicPromise=pending;
    pending.then(()=>{if(!this.musicActive)track.pause();}).catch(error=>{
     // A pause can cancel a pending play request. Retry other failures only on user input.
     if(error.name!=='AbortError'){this.musicBlocked=true;console.warn('Music playback was blocked.',error.name);}
    }).finally(()=>{if(this.musicPromise===pending)this.musicPromise=null;});
   }
  }catch(error){this.musicBlocked=true;console.warn('Music playback was blocked.',error.name);}
 }
}
const audio=new Sound();
// A small original bitmap font keeps every in-game label crisp, with no font files.
const FONT={A:['01110','11011','11011','11111','11011','11011','11011'],B:['11110','11011','11011','11110','11011','11011','11110'],C:['01111','11000','11000','11000','11000','11000','01111'],D:['11110','11011','11011','11011','11011','11011','11110'],E:['11111','11000','11000','11110','11000','11000','11111'],F:['11111','11000','11000','11110','11000','11000','11000'],G:['01111','11000','11000','11011','11011','11011','01110'],H:['11011','11011','11011','11111','11011','11011','11011'],I:['11111','00100','00100','00100','00100','00100','11111'],J:['00111','00011','00011','00011','11011','11011','01110'],K:['11011','11010','11100','11100','11110','11011','11011'],L:['11000','11000','11000','11000','11000','11000','11111'],M:['10001','11011','11111','10101','10001','10001','10001'],N:['11001','11101','11101','11011','11011','11011','11001'],O:['01110','11011','11011','11011','11011','11011','01110'],P:['11110','11011','11011','11110','11000','11000','11000'],Q:['01110','11011','11011','11011','11111','01110','00011'],R:['11110','11011','11011','11110','11100','11010','11011'],S:['01111','11000','11000','01110','00011','00011','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],U:['11011','11011','11011','11011','11011','11011','01110'],V:['11011','11011','11011','11011','11011','01110','00100'],W:['10001','10001','10001','10101','11111','11011','10001'],X:['11011','11011','01110','00100','01110','11011','11011'],Y:['11011','11011','01110','00100','00100','00100','00100'],Z:['11111','00011','00110','01100','11000','11000','11111'],'0':['01110','11011','11011','11011','11011','11011','01110'],'1':['00100','01100','00100','00100','00100','00100','01110'],'2':['01110','11011','00011','00110','01100','11000','11111'],'3':['11110','00011','00011','01110','00011','00011','11110'],'4':['11011','11011','11011','11111','00011','00011','00011'],'5':['11111','11000','11000','11110','00011','00011','11110'],'6':['01110','11000','11000','11110','11011','11011','01110'],'7':['11111','00011','00110','00110','01100','01100','01100'],'8':['01110','11011','11011','01110','11011','11011','01110'],'9':['01110','11011','11011','01111','00011','00011','01110'],'!':['00100','00100','00100','00100','00100','00000','00100'],'?':['01110','11011','00011','00110','00100','00000','00100'],'.':['00000','00000','00000','00000','00000','01100','01100'],':':['00000','01100','01100','00000','01100','01100','00000'],',':['00000','00000','00000','00000','00110','00110','00100'],'/':['00001','00011','00110','00100','01100','11000','10000'],'-':['00000','00000','00000','11111','00000','00000','00000'],'+':['00000','00100','00100','11111','00100','00100','00000'],'$':['00100','01111','10100','01110','00101','11110','00100'],'%':['11001','11011','00010','00100','01000','11011','10011'],'>':['10000','01000','00100','00010','00100','01000','10000'],'<':['00001','00010','00100','01000','00100','00010','00001'],'=':['00000','00000','11111','00000','11111','00000','00000'],'*':['00000','10101','01110','11111','01110','10101','00000'],'#':['01010','01010','11111','01010','11111','01010','01010'],'(':['00010','00100','01000','01000','01000','00100','00010'],')':['01000','00100','00010','00010','00010','00100','01000']};
function textWidth(s,z){return Math.max(0,s.length*6-1)*z;}
function pxText(s,x,y,z=2,color=C.white,align='left',shadow=true,c=ctx){s=String(s).toUpperCase();if(align==='center')x-=textWidth(s,z)/2;if(align==='right')x-=textWidth(s,z);x=Math.round(x);y=Math.round(y);const paint=(dx,dy,col)=>{c.fillStyle=col;for(let n=0;n<s.length;n++){const rows=FONT[s[n]];if(!rows)continue;for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(rows[j][i]==='1')c.fillRect(x+n*6*z+i*z+dx,y+j*z+dy,z,z);}};if(shadow)paint(z,z,'#050c13');paint(0,0,color);}
function rect(x,y,w,h,c,g=ctx){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function line(x1,y1,x2,y2,c,width=1,g=ctx){g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.moveTo(Math.round(x1),Math.round(y1));g.lineTo(Math.round(x2),Math.round(y2));g.stroke();}
function ellipse(x,y,rx,ry,c,g=ctx){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();}
function ring(x,y,r,c,width=2){ctx.strokeStyle=c;ctx.lineWidth=width;ctx.beginPath();for(let i=0;i<=12;i++){const a=i*TAU/12;const xx=Math.round(x+Math.cos(a)*r),yy=Math.round(y+Math.sin(a)*r);i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();}
function makeSprite(rows,pal){const a=document.createElement('canvas');a.width=Math.max(...rows.map(r=>r.length));a.height=rows.length;const g=a.getContext('2d');rows.forEach((r,y)=>[...r].forEach((v,x)=>{if(pal[v]){g.fillStyle=pal[v];g.fillRect(x,y,1,1);}}));return a;}
const BODY=[
'.....oooooo.....','....ohhhhho.....','....ohhhhhh.....','....osssssh.....','....osessso.....','.....osssso.....','...ooaCCCaaoo...','..oaACcccCAao...','..osACcLcCAso...','..osACcccCAso...','..ooACcccCAoo...','....oDDDDDo.....','....oDPDPDo.....','....oDPoPDo.....','....oDPoPDo.....','...ooDPoPDoo....','...oBBo.oBBo....','...oooo.oooo....'];
const PAL={o:'#07121b',h:'#5d3531',s:'#dbaa82',e:'#293d40',a:'#7b9292',A:'#12646d',C:'#61e5cd',c:'#1f9f9c',L:'#cffbdd',D:'#153e52',P:'#28667a',B:'#283347'};
const gruntPal={...PAL,h:'#899689',s:'#bdc5a8',e:'#ff8b73',a:'#615d42',A:'#334d38',C:'#95ab66',c:'#617a49',L:'#c8d89d',D:'#3e4534',P:'#718064',B:'#313b36'};
const runnerPal={...PAL,h:'#8e3545',s:'#e1a17b',e:'#fff3ae',a:'#a44848',A:'#7e293f',C:'#f87770',c:'#c64758',L:'#ffd39b',D:'#552840',P:'#97445a',B:'#39233b'};
const gunnerPal={...PAL,h:'#734f9e',s:'#c2a8c9',e:'#80fff0',a:'#50376b',A:'#3c3058',C:'#ba79e0',c:'#8554b0',L:'#e3bcff',D:'#392c50',P:'#62557b',B:'#252a40'};
const spriteCache={};
function registerSprite(name,pal){spriteCache[name]=[makeSprite(BODY,pal),makeSprite(BODY.slice(0,14).concat(['....oDPoPDo.....','....oBBoPDo.....','....ooooPBBo....','........oooo....']),pal)];spriteCache[name+'White']=makeSprite(BODY,Object.fromEntries(Object.keys(pal).map(k=>[k,'#fbffdf'])));}
for(const [name,pal]of Object.entries({player:PAL,grunt:gruntPal,runner:runnerPal,gunner:gunnerPal}))registerSprite(name,pal);
const PRIZES={
 toaster:{name:'Toaster',value:1000,weight:22},tv:{name:'Color TV',value:2500,weight:12},
 dvd:{name:'DVD player',value:1250,weight:12},phone:{name:'Smart phone',value:1800,weight:8},
 dishwasher:{name:'Dishwasher',value:2200,weight:7},fridge:{name:'Fridge',value:3000,weight:6},
 hotTub:{name:'Hot tub',value:7500,weight:3},mower:{name:'Lawn mower',value:2000,weight:7},
 couch:{name:'Couch',value:2800,weight:9},knives:{name:'Steak knives',value:750,weight:13},
 car:{name:'Car',value:20000,weight:1,rare:true},gift:{name:'Mystery prize',value:5000,weight:0}
};
function pickPrize(random=Math.random){let roll=random()*100;for(const [type,prize]of Object.entries(PRIZES)){roll-=prize.weight;if(roll<0)return type;}return'toaster';}
const ICONS={
 cash:makeSprite(['..oooooooooo..','.oggGGGGGGggo.','ogGggGGggggGgo','ogGgGggGgGgGgo','ogGgGggGgGgGgo','ogGggGGggggGgo','.oggGGGGGGggo.','..oooooooooo..'],{o:'#173d35',g:'#3c9e62',G:'#beefa0'}),
 gold:makeSprite(['....oooooo....','...oyYYYYYo...','..oyYWWYYyyo..','.oyYYYYYYYyyo.','oyyyyyyyyyyyyo','oYyyyyyyyyyYyo','oyyyyyyyyyyyyo','.oooooooooooo.'],{o:'#75572c',y:'#cf922e',Y:'#ffd766',W:'#fff4b3'}),
 tv:makeSprite(['....o....o....','.....oooo.....','..oooooooooo..','.oSSSSSSSSSSo.','.oSbbbbbbbBSo.','.oSbBBBBBbBSo.','.oSbBBccBbBSo.','.oSbBBBBBbBSo.','.oSbbbbbbbBSo.','.oSSSSSSSSSSo.','..oSSSSSSSSo..','..ooo....ooo..'],{o:'#17242e',S:'#aec0b7',b:'#0e606d',B:'#2dacb4',c:'#acfff0'}),
 gift:makeSprite(['....yy..yy....','...yYYyyYYy...','....yyyyyy....','.oooooooooooo.','.oPPPyyPPPPPo.','.oPpPyyPpPpPo.','.oPPPyyPPPPPo.','.oyyyyyyyyyyo.','.oPPPyyPPPPPo.','.oPpPyyPpPpPo.','.oPPPyyPPPPPo.','.oooooooooooo.'],{o:'#46243d',P:'#f582a3',p:'#c65383',y:'#ffc76a',Y:'#fff2c3'}),
 toaster:makeSprite(['....oooooooo...','...oBSSSSSBBo..','..oBbbbbbbbBBo.','..oSBBBBBBBBSo.','..oSSSSSSSSSBo.','..oSWWSSSSSSBo.','..oSWWSSSSSSBo.','..oSSSSSSSSSBo.','...oooooooooo..'],{o:'#283438',B:'#71898e',S:'#ccd9ce',W:'#f2f5db',b:'#303e42'}),
 heart:makeSprite(['..ooo...ooo..','.oRRRo.oRRRo.','oRRWWRoRRRRRo','oRRWRRRRRRRRo','oRRRRRRRRRRRo','.oRRRRRRRRRo.','..oRRRRRRRo..','...oRRRRRo...','....oRRRo....','.....oRo.....','......o......'],{o:'#783749',R:'#ff7090',W:'#ffcad4'})
};
// Merchandise shares one 16 × 16 cell (32 × 32 in the arena).
const prizePalette={o:'#122631',s:'#7f989e',S:'#d7e4d6',W:'#f4ffe6',B:'#60bdcf',c:'#79e5cf',p:'#db7198',P:'#a94571',y:'#ffdb78',g:'#539b67',G:'#a8d888',r:'#e86168',R:'#963745',n:'#ac744d',N:'#69462e'};
const prizePixels={
 dvd:['................','................','................','................','..oooooooooooo..','.oSSSSSSSSSSSSo.','.oSssssssssssSo.','.osooooooooosso.','.osSSSSSSSoscco.','.osssssssssssso.','..oooooooooooo..','...oo......oo...','................'],
 phone:['.....oooooo.....','....osSSSSso....','....osoossso....','....osBBBBso....','....osBWWBso....','....osBBBcso....','....oscBBcso....','....oscccBso....','....osBBBcso....','....oscBBBso....','....osBBBBso....','....osssssso....','....ossWSsso....','.....oooooo.....'],
 dishwasher:['..oooooooooooo..','..oSSSSSSSSSSo..','..oSsssyccssSo..','..osooooooooso..','..oSSSSSSSSSSo..','..oSssssssssSo..','..oSsSSSSSSsSo..','..oSsSssssSsSo..','..oSsSssssSsSo..','..oSsSSSSSSsSo..','..oSssssssssSo..','..oSSSSSSSSSSo..','..osssssssssso..','...oo......oo...'],
 fridge:['...oooooooooo...','...oSSSSSSSSo...','...oSssssssSo...','...oSssSSssSo...','...oSyssssSSo...','...oSyssssSSo...','...oooooooooo...','...oSSSSSSSSo...','...oSyssssSSo...','...oSyssssSSo...','...oSssssssSo...','...oSssssssSo...','...oSSSSSSSSo...','...osssssssso...','....oo....oo....'],
 hotTub:['....c.....c.....','...c.....c......','....c.....c.....','..oooooooooooo..','.oSSSSSSSSSSSSo.','oSBBccBBBccBBSSo','oSBWBBccBBBBBSSo','oSSSSSSSSSSSSSSo','onNNnNNnNNnNNnNo','onNNnNNnNNnNNnNo','onNNnNNnNNnNNnNo','.oNNnNNnNNnNNo..','..oooooooooooo..'],
 mower:['...........oo...','..........oso...','.........oso....','........oso.....','.......oso......','...ooooso.......','..oSSSso........','..osssso........','.oGGGGGGo.......','ogGGGGGgggo.....','ogGGGGGGGggo....','oogggggggggoo...','osooGGGGGooso...','ossooooooosso...','.oo.......oo....'],
 couch:['................','................','..oooooooooooo..','.oPPPPPPPPPPPPo.','.oPppppPPppppPo.','.oPppppPPppppPo.','ooPppppPPppppPoo','opoppppPPppppopo','opoppppPPppppopo','opoooooooooooopo','oppPPPPPPPPPPppo','oppppppppppppppo','.oooooooooooooo.','..oN........No..','................'],
 knives:['................','..oooooooooooo..','.onNNNNNNNNNNno.','.onWSNWSNWSNNno.','.onWSNWSNWSNNno.','.onWSNWSNWSNNno.','.onWSNWSNWSNNno.','.onSsNSsNSsNNno.','.onnnNnnNnnNNno.','.onNoNNoNNoNNno.','.onNoNNoNNoNNno.','.onNoNNoNNoNNno.','.onnNNNNNNNNnno.','..oooooooooooo..','................'],
 car:['................','................','.....oooooo.....','....oBBBBBBo....','...oBBWWBBBBo...','..orrrrrrrrrro..','.orRRrrrrRRrrro.','orrrrrrrrrrrrrro','oyrrWWWWWWrrryro','orrrrrrrrrrrrrro','oSSSSSSSSSSSSSSo','.oooossssssoooo.','.osso......osso.','..oo........oo..','................']
};
for(const [type,rows]of Object.entries(prizePixels))ICONS[type]=makeSprite(rows,prizePalette);
for(const type of Object.keys(PRIZES)){
 const original=ICONS[type],cell=document.createElement('canvas');cell.width=cell.height=16;
 cell.getContext('2d').drawImage(original,Math.floor((16-original.width)/2),Math.floor((16-original.height)/2));ICONS[type]=cell;
}
const zombiePal={...gruntPal,h:'#5b7861',s:'#a2b278',e:'#ffd174',a:'#48513f',A:'#344848',C:'#778a71',c:'#435958',L:'#b9bd88',D:'#333e3b',P:'#56625a'};
const sprinterPal={...zombiePal,s:'#c0b17e',e:'#ffb277',C:'#b47765',c:'#794b46',P:'#634f48'};
const brutePal={...zombiePal,s:'#b0bb79',e:'#ffbd67',h:'#727758',C:'#a3a47c',c:'#686c52',P:'#4c5543'};
for(const [name,pal] of Object.entries({zombie:zombiePal,zrunner:sprinterPal,zbrute:brutePal}))registerSprite(name,pal);
let room='pit' ,floorCanvas=document.createElement('canvas');floorCanvas.width=W;floorCanvas.height=H;
function makeFloor(which){for(const id of X_IDS)document.body.classList.toggle(id+'-room',which===id);adaptivePrepare(which);if(X_IDS.includes(which)||which==='halo'||which==='robotron'||which==='tilt'){resetGeometry(false);room=which;return;}if(which==='gauntlet'){if(geo.active)resetGeometry(false);room=which;gPaintFloor();return;}if((which==='geometry')!==geo.active)resetGeometry(which==='geometry');room=which;const g=floorCanvas.getContext('2d');g.imageSmoothingEnabled=false;const vault=which==='vault',boss=which==='boss';const base=vault?'#343a32':boss?'#28303d':which==='zombie'?'#303f35':'#2c3e43',edge=vault?'#6f6542':boss?'#584254':which==='zombie'?'#69714a':'#37585d';rect(0,0,W,H,'#0a131e',g);rect(28,22,904,516,'#182832',g);rect(52,58,856,439,edge,g);rect(56,62,848,431,base,g);let seed=58291;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let y=63;y<493;y+=32)for(let x=57;x<904;x+=32){const tone=rand();g.fillStyle=tone<.25?(vault?'#394032':boss?'#2b3340':'#304248'):tone>.8?(vault?'#30382e':boss?'#252c38':'#283b40'):base;g.fillRect(x,y,31,31);line(x,y,x+31,y,vault?'#454a39':boss?'#343a46':'#3a4b4f',1,g);line(x,y,x,y+31,'#202f36',1,g);if(rand()<.09){line(x+12,y+6,x+8,y+13,'#182c32',1,g);line(x+8,y+13,x+12,y+18,'#182c32',1,g);}}
 for(let i=0;i<190;i++){const x=60+rand()*840,y=64+rand()*426;rect(x,y,rand()*5+1,1,'#72807822',g);} 
 // Recessed service lanes and the central show emblem.
 g.strokeStyle=vault?'#7b704533':boss?'#82677633':'#85b6ae24';g.lineWidth=2;g.strokeRect(83,88,794,377);g.setLineDash([12,10]);g.strokeRect(104,107,752,339);g.setLineDash([]);
 g.globalAlpha=.12;g.strokeStyle=vault?'#f5cf6b':boss?'#f9a2b9':'#b5d6c4';g.lineWidth=6;g.beginPath();g.arc(480,277,107,0,TAU);g.stroke();g.lineWidth=2;g.beginPath();g.arc(480,277,98,0,TAU);g.stroke();g.save();pxText(which==='vault'?'$$':which==='boss'?'08':which==='zombie'?'DEAD':'BMBP',480,245,which==='pit'||which==='zombie'?5:8,'#deedcf','center',false,g);pxText(which==='vault'?'TAKE IT ALL':which==='boss'?'THE HOUSE':which==='zombie'?'AIR':'TELEVISION',480,310,2,'#deedcf','center',false,g);g.restore();g.globalAlpha=1;
 for(const x of[59,853])for(const y of[69,448]){rect(x,y,48,26,'#192e34',g);for(let n=0;n<7;n++)rect(x+3+n*6,y+3,3,20,'#0d2029',g);}
 // Heavy bevelled walls with indicator lamps, rivets, and stripe paint.
 for(const y of[24,498]){rect(32,y,896,37,'#101d29',g);rect(34,y+2,892,5,'#5d737a',g);rect(34,y+7,892,20,'#2b414d',g);rect(34,y+28,892,7,'#192732',g);line(36,y+36,924,y+36,'#6c8983',1,g);for(let x=48;x<926;x+=32){rect(x,y+10,2,2,'#93a49b',g);rect(x,y+22,2,2,'#0b151f',g);}}
 for(const x of[24,907]){rect(x,52,29,455,'#162630',g);rect(x+2,54,5,451,'#4d646c',g);rect(x+8,54,17,451,'#293e49',g);for(let y=72;y<489;y+=31){rect(x+10,y,10,13,'#172a35',g);rect(x+11,y+2,8,2,'#405864',g);rect(x+3,y,2,2,'#a9b6a2',g);}}
 for(const y of[62,491])for(let x=66;x<899;x+=28){if(x>420&&x<532)continue;rect(x,y,16,2,vault?'#ac914b':boss?'#b95d78':'#64b8a9',g);}for(const x of[54,904])for(let y=78;y<477;y+=26){if(y>222&&y<333)continue;rect(x,y,2,13,boss?'#ba627c':'#64b8a9',g);}
 const sign=(x,y,w,label,col)=>{rect(x,y,w,25,'#101a24',g);rect(x,y,w,2,'#587077',g);rect(x+4,y+4,w-8,17,'#111c26',g);pxText(label,x+w/2,y+9,1,col,'center',true,g);};sign(101,28,216,vault?'CASH IS KING':'BMBP // LIVE FROM STUDIO 08',C.cyan);sign(643,28,216,boss?'THE HOUSE ALWAYS WINS':'BIG MONEY. BIG PRIZES.',C.gold);sign(103,501,212,'YOUR LIFE. THEIR ENTERTAINMENT.',C.gold);sign(645,501,212,'NO REFUNDS. NO REGRETS.',C.pink);
 for(const x of[25,900])for(const y of[24,495]){rect(x,y,34,40,'#13222c',g);rect(x+3,y+3,28,32,'#4a5d65',g);rect(x+6,y+6,22,26,'#142532',g);for(let v=0;v<6;v++)rect(x+8,y+8+v*4,18,2,'#35434c',g);rect(x+4,y+4,2,2,'#c0c4a5',g);}
}
let clock=0,accumulator=0,lastFrame=0,hudClock=0,uid=0;
let state,p,enemies=[],bullets=[],enemyBullets=[],pickups=[],particles=[],floaters=[],hazards=[],explosions=[],decals=[],boss=null;
const doors=[{x:480,y:16,a:0,sx:480,sy:34},{x:954,y:280,a:Math.PI/2,sx:936,sy:280},{x:480,y:544,a:Math.PI,sx:480,sy:526},{x:6,y:280,a:-Math.PI/2,sx:24,sy:280}].map(d=>({...d,open:0,timer:0,warn:0}));
const keys=new Set(),mouse={x:660,y:280,down:false,active:false},touch={move:null,aim:null,used:false};
let padPrevious={},howReturn='title',focusedBeforeModal=null;
const WEAPONS={minigun:{name:'MINIGUN',color:'#f5eca0',rate:.042,damage:1.12},flame:{name:'FLAME THROWER',color:'#ff9956',rate:.075,damage:.62,bossDamage:.95,burnDamage:2.4},blaster:{name:'BLASTER',color:C.cyan,rate:.105,damage:1},spread:{name:'SPREAD SHOT',color:C.gold,rate:.18,damage:1},rocket:{name:'ROCKETS',color:'#ff9d62',rate:.24,damage:5.5},laser:{name:'LASER',color:'#90e7fa',rate:.073,damage:1.6},rapid:{name:'RAPID FIRE',color:C.pink,rate:.052,damage:1}};
// Combat balance, revision 2. Assets and vehicle rules are unchanged.
// Starting perk revision: one run perk changes wipe, weapon inventory, or item pull behavior.
const PERK_PULL_COOLDOWN=10,PERK_PULL_FLASH=.16,PERK_PULL_RANGE=71.25;
const TACTICAL_ROLL_SECONDS=.38,TACTICAL_ROLL_COOLDOWN=3,TACTICAL_ROLL_SPEED=560;
const STARTING_PERKS={
 A:{name:'Wipe Pocket',hint:'Start with a stored wipe. Space uses it.'},
 B:{name:'Two-Gun Act',hint:'Carry a spare weapon. Space throws and swaps.'},
 C:{name:'Pull',hint:'Space collects nearby items. Recharges in 10 seconds.'},
 D:{name:'Forever Armed',hint:'Special weapons never expire. Starting perks are disabled in themed rooms.'},
 E:{name:'Triple Threat',hint:'Fire up to three distinct specials together, each with half duration. Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.'},
 F:{name:'Specialist',hint:'Collect your equipped special again to upgrade and refresh it. Three levels per weapon. Changing weapons starts at level 1.'},
 G:{name:'Double Deal',hint:'Every sponsor gift you collect gives you twice its usual stat benefit.'},
 H:{name:'Tactical Roll',hint:'Space / left trigger rolls in your movement direction, or toward your aim. Invulnerable while rolling. Recharges in 3 seconds.'}
};
function cleanStartingPerk(value){return typeof value==='string'&&Object.hasOwn(STARTING_PERKS,value)?value:'A';}
let perkTimer=0,perkDeadline=0;
const CLEAR_IDLE_SECONDS=8,CLEAR_IDLE_REPEAT_SECONDS=12;
const BASE_WEAPON_SECONDS=7;
const WEAPON_TIME_BOOST=.125;
// Lower shot frequency by 25%. Movement and warning times use normal game time.
const ENEMY_FIRE_SCALE=.75;
// Phase boundaries use fractions, so only health scales with the team size.
const HOUSE_PHASES=Object.freeze([
 {name:'ARMORED',title:'HOUSE SECURITY',hint:'DODGE THE TWIN CANNONS',color:'#f4cf61'},
 {name:'BREACHED',title:'ARMOR BREACH',hint:'MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS',color:'#f29c79'},
 {name:'MELTDOWN',title:'CORE MELTDOWN',hint:'DODGE THE RAM / USE THE GAPS IN THE PULSE',color:'#ff7188'}
]);
const HOUSE_PHASE_BREAK=1.8;
// Later phases halve warning lengths and double projectile cadence each time.
function houseTempo(b=boss){return 2**(Math.max(1,Math.min(3,b?.phase||1))-1);}
function houseTell(key,seconds,b=boss){return dv(key,seconds)/houseTempo(b);}

const THEMED_ROOMS=new Set(['geometry','gauntlet','tilt','robotron','halo','powder','haunted','paint','drift','train']);
function startingPerksEnabled(id=circuit?.current){return !THEMED_ROOMS.has(id)&&!THEMED_ROOMS.has(SECRETS[id]?.parent);}
function selectedPerk(q=p){return q===p?state.perk:q?.perk;}
function currentPerk(q=p){return startingPerksEnabled()?selectedPerk(q):null;}
// Gifts record the benefit at collection time. A disabled Double Deal cannot
// double a theme reward later, and bonuses already earned never disappear.
function boostStacks(id,q=p){return (state.boosts[id]||0)+(q.giftBonus?.[id]||0);}
function bonusValue(id,q=p){
 const personal=Math.max(0,Number(q?.bonuses?.[id])||0);
 // Legacy stacks are only a developer tuning input. Collected gifts live on q.
 const legacy={damage:.2,rate:.06,speed:.05,ammo:BASE_WEAPON_SECONDS*WEAPON_TIME_BOOST,magnet:17.5/55}[id]??BOOSTS[id]?.tiers[0]??0;
 const value=personal+legacy*((state.boosts?.[id]||0)+(q?.giftBonus?.[id]||0));
 return id==='luck'?Math.min(100,value):value;
}
function specializationScale(type,q=p){return type==='minigun'?1+bonusValue('specialization',q):1;}
function extraSpreadPellets(q=p){const value=bonusValue('specialization',q),whole=Math.floor(value);return 2*(whole+(Math.random()<value-whole?1:0));}
function pickupRange(q=p){return (state.phase==='jackpot'?210:['bonus','secretBonus'].includes(state.phase)?69:55)*(1+bonusValue('magnet',q))*dv('player.magnet',1);}
function prizePayout(value,q=p){return Math.round(value*(1+bonusValue('prize',q)));}
function weaponDurationValue(type,q=p,linked=currentPerk(q)==='E',ammo=bonusValue('ammo',q),specialization=bonusValue('specialization',q)){
 return (dv('weapon.'+type+'.seconds',BASE_WEAPON_SECONDS)*dv('weapon.durationScale',1)+ammo)*(linked?.5:1)*(type==='minigun'?1+specialization:1);
}
function grantGiftStat(id,tier=1,q=p){
 const amount=BOOSTS[id].tiers[tier-1]*(currentPerk(q)==='G'?2:1);
 q.bonuses||={};const before=q.bonuses[id]||0;
 q.bonuses[id]=id==='luck'?Math.min(100,before+amount):Math.round((before+amount)*10000)/10000;
 q.bonusCount=(q.bonusCount||0)+1;return q.bonuses[id]-before;
}
function themePerkTransition(from,id){
 const enabled=startingPerksEnabled(id),wasEnabled=startingPerksEnabled(from);
 for(const q of coop.running?coop.players:[p]){
  if(!enabled){
   if(wasEnabled&&!q.themeOriginal)q.themeOriginal=Object.fromEntries(INK_INVENTORY_FIELDS.map(k=>[k,k==='weaponSlots'?(q[k]||[]).map(slot=>({...slot})):q[k]]));
   resetWeaponInventory('blaster',q);q.rollT=0;q.pullT=0;q.pullReadyT=0;
   if(q===p){state.pullT=0;state.pullReadyT=0;}
  }else if(!wasEnabled){
   if(q.themeOriginal)Object.assign(q,q.themeOriginal);
   else resetWeaponInventory('blaster',q);
   q.themeOriginal=null;
  }
 }
}
function weaponTime(type=p?.weapon,q=p){return devWeaponTime(type,q);}
function specialistLevel(q=p,type=q.weapon){return currentPerk(q)==='F'&&!q.vehicle&&type!=='blaster'?clamp(q.weaponLevel||1,1,3):1;}
function syncTripleLoadout(q=p){
 const slots=q.weaponSlots||[],first=slots[0];q.weapon=first?.type||'blaster';q.weaponT=first?.t||0;q.weaponMax=first?.max||BASE_WEAPON_SECONDS;
 if(slots.length&&!q.vehicle)q.fireT=Math.min(...slots.map(slot=>slot.fireT));
}
function resetWeaponInventory(type='blaster',q=p){
 q.weapon=type;q.weaponLevel=1;q.weaponMax=weaponTime(type,q);q.weaponT=type==='blaster'?0:q.weaponMax;q.fireT=0;
 q.storedWeapon=null;q.storedWeaponT=0;q.storedWeaponMax=0;q.weaponSlots=[];q.hOriginal=null;
 if(currentPerk(q)==='E'&&type!=='blaster')q.weaponSlots.push({type,t:q.weaponT,max:q.weaponMax,fireT:0});
}
function pickupSpecialWeapon(type){
 const max=weaponTime(type),name=isPaint()?inkWeaponName(type):WEAPONS[type].name;
 if(currentPerk()==='E'){
  const slots=p.weaponSlots||(p.weaponSlots=[]);let slot=slots.find(q=>q.type===type);
  if(slot){slot.t=slot.max=max;}else{if(slots.length===3)slots.shift();slots.push({type,t:max,max,fireT:0});}
  syncTripleLoadout();state.caption=name+' / '+slots.length+' of 3 specials. Each lasts '+max.toFixed(1)+' seconds.';return name+(slot?' REFRESHED':' ADDED');
 }
 if(currentPerk()==='B'&&p.weapon!=='blaster'&&!p.storedWeapon){p.storedWeapon=type;p.storedWeaponMax=max;p.storedWeaponT=max;state.caption=name+' stored. Press Space to throw your equipped special and swap.';return name+' STORED';}
 const level=currentPerk()==='F'&&p.weapon===type&&p.weaponT>0?Math.min(3,(p.weaponLevel||1)+1):1;
 p.weapon=type;p.weaponLevel=level;p.weaponMax=max;p.weaponT=type==='blaster'?0:max;p.fireT=0;
 const label=name+(currentPerk()==='F'?' / LV '+level:'');
 state.caption=currentPerk()==='D'?label+' / No time limit.':currentPerk()==='F'?label+' / '+max.toFixed(1)+' seconds. '+(level===3?'Maximum upgrade.':'Collect it again to upgrade.'):label+' / '+max.toFixed(1)+' seconds.';
 return label;
}
function tickSpecialWeapons(dt){
 const active=!p.vehicle&&['combat','boss','demo'].includes(state.phase),infinite=currentPerk()==='D'||dv('player.infiniteWeapon',false);
 if(currentPerk()==='E'){
  const before=p.weaponSlots?.length||0;
  for(const slot of p.weaponSlots||[]){slot.fireT=Math.max(0,slot.fireT-dt);if(active&&!infinite)slot.t=Math.max(0,slot.t-dt);}
  p.weaponSlots=(p.weaponSlots||[]).filter(slot=>slot.t>0);syncTripleLoadout();
  if(before&&!p.weaponSlots.length){p.fireT=0;floatText(isPaint()?'SPLATTERSHOT':'BLASTER',p.x,p.y-30,C.cyan,1);}return;
 }
 if(p.weaponT<=0||!active||infinite)return;
 p.weaponT=Math.max(0,p.weaponT-dt);if(p.weaponT>0)return;
 if(currentPerk()==='B'&&p.storedWeapon){
  const next=p.storedWeapon,nextT=p.storedWeaponT,nextMax=p.storedWeaponMax||weaponTime(next);resetWeaponInventory(next);p.weaponT=nextT;p.weaponMax=nextMax;
  floatText(isPaint()?inkWeaponName(next):WEAPONS[next].name,p.x,p.y-30,WEAPONS[next].color,1.2);state.caption=(isPaint()?inkWeaponName(next):WEAPONS[next].name)+' moved from inventory.';state.captionT=2.5;updateHUD(true);
 }else{resetWeaponInventory();floatText(isPaint()?'SPLATTERSHOT':isGauntlet()?gHero().weapon:'BLASTER',p.x,p.y-30,isGauntlet()?gHero().color:C.cyan,1);}
}
function extendWeaponGift(q=p,inventory=q,suspended=false,delta=1,bonus='ammo'){
 if(inventory===q)for(const key of ['themeOriginal','inkOriginal','hOriginal'])if(q[key])extendWeaponGift(q,q[key],true,delta,bonus);
 const linked=(suspended?selectedPerk(q):currentPerk(q))==='E',ammo=bonusValue('ammo',q),specialization=bonusValue('specialization',q);
 const max=type=>weaponDurationValue(type,q,linked,ammo,specialization);
 const extra=type=>max(type)-weaponDurationValue(type,q,linked,Math.max(0,ammo-(bonus==='ammo'?delta:0)),Math.max(0,specialization-(bonus==='specialization'?delta:0)));
 if(linked&&inventory.weaponSlots?.length){
  for(const slot of inventory.weaponSlots){slot.t+=extra(slot.type);slot.max=max(slot.type);}
  const first=inventory.weaponSlots[0];inventory.weaponT=first.t;inventory.weaponMax=first.max;
 }else if(inventory.weaponT>0){inventory.weaponT+=extra(inventory.weapon);inventory.weaponMax=max(inventory.weapon);}
 if(inventory.storedWeapon){inventory.storedWeaponT+=extra(inventory.storedWeapon);inventory.storedWeaponMax=max(inventory.storedWeapon);}
 if(inventory===q&&q.hGuns&&bonus==='ammo')for(const gun of q.hGuns){const capacity=hMagazine(gun,q),previous=hMagazine(gun,q,Math.max(0,ammo-delta));gun.ammo=Math.min(capacity,gun.ammo+capacity-previous);}
}
function bonusText(type,value){return '+'+(type==='ammo'?value.toFixed(1)+'s':type==='luck'?value:Math.round(value*10000)/100+'%');}
function giftDetail(type,q=p,tier=1){return bonusText(type,BOOSTS[type].tiers[tier-1]*(currentPerk(q)==='G'?2:1))+' '+BOOSTS[type].name;}
function specialWeaponLabel(){
 if(isPaint()){
  if(currentPerk()==='E'&&p.weaponSlots?.length)return p.weaponSlots.map(slot=>inkWeaponName(slot.type)+' '+Math.ceil(slot.t)+'s').join(' + ');
  return inkWeaponName(p.weapon)+(currentPerk()==='F'?' LV '+specialistLevel():'')+(currentPerk()==='D'?' ∞':p.weapon==='blaster'?'':' '+Math.ceil(p.weaponT)+'s')+(currentPerk()==='B'&&p.storedWeapon?' / '+inkWeaponName(p.storedWeapon)+' STORED':'');
 }
 if(currentPerk()==='E'&&p.weaponSlots?.length)return p.weaponSlots.map(slot=>({minigun:'MINIGUN',flame:'FLAME',spread:'SPREAD',rocket:'ROCKETS',laser:'LASER',rapid:'RAPID'}[slot.type])+' '+Math.ceil(slot.t)+'s').join(' + ');
 return (p.weapon==='blaster'?(isGauntlet()?gHero().weapon:isRobotron()?'PULSE RIFLE':'BLASTER'):WEAPONS[p.weapon].name+(currentPerk()==='F'?' LV '+specialistLevel():'')+(currentPerk()==='D'?' ∞':p.weaponT>0?' '+Math.ceil(p.weaponT)+'s':''));
}
function playerMuzzle(){return{x:p.x,y:p.y};}
function aimFromPlayer(x,y){const o=playerMuzzle();return Math.atan2(y-o.y,x-o.x);}
// Geometry room. Original vector art and local effects; no remote art or engine files.
// The host sends enemy state and small burst events. Each client draws its own sparks.
const GEO_SPECS={
 geoDiamond:[1,85,10,120],geoWander:[1,48,10,100],geoWeaver:[1,91,11,180],
 geoSpinner:[2,63,13,240],geoShard:[1,132,6,65],geoSnake:[2,108,10,400],
 geoRepulsor:[3,58,13,400],geoBlackhole:[10,0,16,1000]
};
const GEO_COLORS={geoDiamond:'#39bfff',geoWander:'#bb72ff',geoWeaver:'#68ff4d',geoSpinner:'#ff57d5',geoShard:'#ff83e5',geoSnake:'#ffcf4a',geoRepulsor:'#ff4c70',geoBlackhole:'#ff653b'};
let geoPractice=false,geoGlow=saved.geoGlow!==false;
const geo={time:0,particles:[],waves:[],trails:new Map(),grid:[],cols:0,rows:0,active:false,
 light:document.createElement('canvas'),bloom:document.createElement('canvas')};
geo.light.width=W;geo.light.height=H;geo.bloom.width=320;geo.bloom.height=187;
const geoLight=geo.light.getContext('2d'),geoBloom=geo.bloom.getContext('2d');
function isGeoRoom(){return room==='geometry';}
function isGeoEnemy(e){return !!GEO_SPECS[e.type];}
function geoRandom(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
function resetGeometry(active=false){
 geo.time=0;geo.particles.length=0;geo.waves.length=0;geo.trails.clear();geo.grid=[];geo.active=active;
 document.body.classList.toggle('geometry-room',active);
 if(!active)return;
 geo.cols=37;geo.rows=20;
 for(let y=0;y<geo.rows;y++)for(let x=0;x<geo.cols;x++)geo.grid.push({bx:56+x*848/(geo.cols-1),by:62+y*431/(geo.rows-1),x:0,y:0,vx:0,vy:0,edge:!x||!y||x===geo.cols-1||y===geo.rows-1});
}
function geoParticleCap(){const cap=dv('fx.cap',1900);return Math.min(cap,fx?(touch.used?1100:cap):420);}
function geoParticle(x,y,vx,vy,color,life=.6,size=1,kind=0,angle=0,spin=0){
 const cap=geoParticleCap();
 if(geo.particles.length>=cap)return;
 life*=dv('fx.life',1);geo.particles.push({x,y,px:x,py:y,vx,vy,c:color,t:life,max:life,size,kind,angle,spin});
}
function geoImpulse(x,y,strength=200,radius=130){
 if(!fx||!isGeoRoom())return;strength*=dv('fx.grid',1);
 for(const q of geo.grid){if(q.edge)continue;const dx=q.bx-x,dy=q.by-y,d=Math.hypot(dx,dy);if(d>1&&d<radius){const f=(1-d/radius)*strength;q.vx+=dx/d*f;q.vy+=dy/d*f;}}
}
function geoBurst(x,y,color,radius=24,shape='geoDiamond',angle=0,seed=(Math.random()*4294967295)>>>0,send=true){
 if(!isGeoRoom())return;
 const random=geoRandom(seed),large=radius>=65,count=Math.round((fx?(large?170:touch.used?60:78):large?34:14)*dv('fx.particles',1));
 // Make room for the new impact without letting a wipe allocate unbounded particles.
 const cap=geoParticleCap();
 if(geo.particles.length+count+20>cap)geo.particles.splice(0,Math.min(geo.particles.length,count+20));
 for(let i=0;i<count;i++){
  const a=random()*TAU,speed=(45+random()*255)*(large?1.6:1),life=.30+random()*(large?1.05:.80);
  const c=i%9===0?'#e8fbff':i%7===0?'#52e7ff':color;
  geoParticle(x+(random()-.5)*5,y+(random()-.5)*5,Math.cos(a)*speed,Math.sin(a)*speed,c,life,.7+random()*1.4,0);
 }
 const outline=geoShape(shape),r=GEO_SPECS[shape]?.[2]||12;
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],mx=(a[0]+b[0])*.5*r,my=(a[1]+b[1])*.5*r;
  const rx=Math.cos(angle)*mx-Math.sin(angle)*my,ry=Math.sin(angle)*mx+Math.cos(angle)*my,dir=Math.atan2(ry,rx),v=80+random()*120;
  geoParticle(x+rx,y+ry,Math.cos(dir)*v,Math.sin(dir)*v,color,.48+random()*.5,Math.hypot(b[0]-a[0],b[1]-a[1])*r*.5,1,Math.atan2(b[1]-a[1],b[0]-a[0])+angle,(random()-.5)*11);
 }
 if(geo.waves.length>=22)geo.waves.shift();
 geo.waves.push({x,y,c:color,t:0,max:large?1.05:.65,r:radius*(large?3:3.4)});
 geoImpulse(x,y,large?360:170,large?270:110);
 if(fx)state.shake=Math.max(state.shake,large?3.5:.65);
 if(send)coopEvent('geoBurst',{x,y,color,radius,shape,angle,seed});
}
function geoHit(e,owner=p.pid??0){
 const col=GEO_COLORS[e.type];
 for(let i=0;i<(fx?5:2);i++){const a=rnd(0,TAU),s=rnd(35,110);geoParticle(e.x,e.y,Math.cos(a)*s,Math.sin(a)*s,col,rnd(.10,.26),1);}
 geoImpulse(e.x,e.y,35,45);
 if(e.type==='geoBlackhole'&&!e.geoActive){e.geoActive=true;e.geoOwner=owner;geoImpulse(e.x,e.y,-150,190);}
}
const GEO_SHAPES={geoDiamond:[[0,-1.2],[.83,0],[0,1.2],[-.83,0]],geoWeaver:[[-1,-1],[1,-1],[1,1],[-1,1]],geoSpinner:[[-1,-1],[1,-1],[1,1],[-1,1]],geoShard:[[0,-1.15],[.95,.75],[-.95,.75]],geoSnake:[[1.1,0],[-.8,-.7],[-.35,0],[-.8,.7]],geoRepulsor:[[1,0],[-.75,-.95],[-.2,0],[-.75,.95]],geoWander:[[0,-1.2],[.3,-.3],[1.2,0],[.3,.3],[0,1.2],[-.3,.3],[-1.2,0],[-.3,-.3]]},GEO_OCTAGON=Array.from({length:8},(_,i)=>[Math.cos(i*TAU/8),Math.sin(i*TAU/8)]),GEO_SHIP_BODY=[[13,0],[9,-5],[3,-8],[-3,-8],[-9,-5],[-12,0],[-9,5],[-3,8],[3,8],[9,5]];
const PICKUP_WEAPON_LABELS={blaster:'BLASTER',spread:'SPREAD',rapid:'RAPID',rocket:'ROCKET',laser:'LASER',minigun:'MINIGUN',flame:'FLAME'},PICKUP_ITEM_LABELS={nuke:'WIPE',shield:'SHIELD',heart:'LIFE'};
function geoShape(type){return GEO_SHAPES[type]||GEO_OCTAGON;}
function geoAngle(e){return e.type==='geoSnake'||e.type==='geoRepulsor'?e.heading:e.type==='geoDiamond'?Math.sin(geo.time*1.8+e.seed)*.12:(e.geoAge||0)*(e.type==='geoWander'?1.8:e.type==='geoWeaver'?.8:2.4)+e.seed;}
function initGeoEnemy(e,side){
 const party=coop.running?coopLiving():[p];
 let x,y;
 for(let i=0;i<24;i++){
  x=side===3?94:side===1?866:rnd(112,848);y=side===0?102:side===2?457:rnd(118,443);
  if(party.every(q=>Math.hypot(x-q.x,y-q.y)>145)&&enemies.every(q=>q.dead||q.type!=='geoBlackhole'||Math.hypot(x-q.x,y-q.y)>125))break;
 }
 e.x=x;e.y=y;e.spawn=.85;e.geoAge=0;e.gvx=0;e.gvy=0;e.geoDash=0;e.geoTurn=rnd(2.2,3.3);
 e.heading=Math.atan2(280-y,480-x);e.aim=e.heading;e.geoActive=false;e.geoEat=0;
 if(e.type==='geoBlackhole'){e.speed=0;e.x=clamp(x,130,830);e.y=clamp(y,132,426);}
 if(e.type==='geoSnake')e.geoTail=Array.from({length:dv('geo.tail',12)},()=>[e.x,e.y]);
}
function chooseGeoEnemy(index){
 const t=state.encounter?.elapsed||0,n=Math.random();
 if(t>24&&index%37===19&&enemies.filter(e=>e.type==='geoBlackhole'&&!e.dead).length<2)return'geoBlackhole';
 if(t>29&&index%13===7)return'geoSnake';
 if(t>43&&index%17===5)return'geoRepulsor';
 if(t>18&&n<.20)return'geoSpinner';
 if(t>9&&n<.46)return'geoWeaver';
 return n<.22?'geoWander':'geoDiamond';
}
function geoEnemyDeath(e,noDrop,kind,owner){
 const col=GEO_COLORS[e.type],hole=e.type==='geoBlackhole';
 geoBurst(e.x,e.y,col,hole?80:kind==='gravity'?14:e.type==='geoSpinner'?30:24,e.type,geoAngle(e));
 if(e.type==='geoSnake'&&e.geoTail)for(let i=1;i<e.geoTail.length;i+=2){const q=e.geoTail[i];for(let j=0;j<(fx?6:2);j++){const a=rnd(0,TAU);geoParticle(q[0],q[1],Math.cos(a)*rnd(40,150),Math.sin(a)*rnd(40,150),col,rnd(.25,.75),1.2);}}
 if(e.type==='geoSpinner'&&!noDrop&&kind!=='gravity'){
  const cap=devProfile('geometry').cap;
  for(let i=0;i<dv('geo.children',3)&&hostileCount()<cap;i++){
   const a=e.seed+i*TAU/Math.max(1,dv('geo.children',3)),door=doors[i%4],doorTimer=door.timer,doorWarn=door.warn,child=spawnEnemy('geoShard',i%4);door.timer=doorTimer;door.warn=doorWarn;
   child.x=clamp(e.x+Math.cos(a)*15,BOUNDS.l+7,BOUNDS.r-7);child.y=clamp(e.y+Math.sin(a)*15,BOUNDS.t+7,BOUNDS.b-7);
   child.gvx=Math.cos(a)*180;child.gvy=Math.sin(a)*180;child.spawn=.42;
  }
 }
 if(hole){
  audio.play('boom');
  // The hole is already dead. A chain reaction cannot recurse into the same hole.
  if(kind!=='wipe')for(const q of enemies.slice())if(!q.dead&&q!==e&&dist(q,e)<dv('geo.blast',158)+Math.min(e.geoEat||0,10)*7)damageEnemy(q,20*coopHealthScale(),true,'gravity',owner);
 }
 if(!noDrop&&state.mode==='play'){
  const n=Math.random();
  if(n<.034)spawnPickup(randomGun(),e.x,e.y);
  else if(n<.051)spawnPickup('shield',e.x,e.y);
  else if(n<.067)spawnPickup('nuke',e.x,e.y);
  if(pickups.length<140){const gem=spawnPickup('geom',e.x+rnd(-7,7),e.y+rnd(-7,7),10);gem.bob=e.seed;}
 }
}
function updateGeoEnemy(e,dt,demo=false){
 if(e.spawn>0)return;
 e.geoAge=(e.geoAge||0)+dt;
 if(e.type==='geoBlackhole'){
  if(!e.geoActive)return;
  const reach=dv('geo.range',200)+Math.min(e.geoEat,10)*5;
  for(const q of enemies){
   if(q.dead||q===e||q.type==='geoBlackhole'||q.spawn>0)continue;
   const dx=e.x-q.x,dy=e.y-q.y,d=Math.hypot(dx,dy)||1;
   if(d<e.r+q.r*.5+3){
    // Do not swallow an invulnerable arrival or count it more than once.
    damageEnemy(q,9999,true,'gravity',e.geoOwner??0);e.geoEat=Math.min(15,(e.geoEat||0)+1);continue;
   }
   if(d<reach){const f=(1-d/reach)*165*dv('geo.pull',1);q.x+=dx/d*f*dt;q.y+=dy/d*f*dt;}
  }
  for(const q of coop.running?coopLiving():[p]){
   if(q.deadT>0)continue;const dx=e.x-q.x,dy=e.y-q.y,d=Math.hypot(dx,dy)||1;
   if(d<reach){const f=(1-d/reach)*70*dv('geo.pull',1);q.x=clamp(q.x+dx/d*f*dt,BOUNDS.l,BOUNDS.r);q.y=clamp(q.y+dy/d*f*dt,BOUNDS.t,BOUNDS.b);}
   if(!demo&&d<e.r+q.r-1){hurtPlayer(q);}
  }
  e.r=dv('enemy.geoBlackhole.radius',16)+Math.min(e.geoEat,10)*.45;
  if(e.geoEat>=dv('geo.eat',14))damageEnemy(e,9999,false,'gravity',e.geoOwner??0);
  return;
 }
 const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1;
 let vx=dx/d,vy=dy/d,speed=e.speed;
 if(e.type==='geoWander'){
  e.heading+=Math.sin(e.geoAge*.8+e.seed)*dt*.75;
  if(e.x<BOUNDS.l+12&&Math.cos(e.heading)<0||e.x>BOUNDS.r-12&&Math.cos(e.heading)>0)e.heading=Math.PI-e.heading;
  if(e.y<BOUNDS.t+12&&Math.sin(e.heading)<0||e.y>BOUNDS.b-12&&Math.sin(e.heading)>0)e.heading=-e.heading;
  vx=Math.cos(e.heading);vy=Math.sin(e.heading);
 }else if(e.type==='geoWeaver'){
  // Move across the shot line instead of simply running away from the player.
  let danger=null,nearest=Infinity;
  for(const b of bullets){if(b.dead)continue;const rx=e.x-b.x,ry=e.y-b.y,v2=b.vx*b.vx+b.vy*b.vy;if(!v2)continue;const ahead=(rx*b.vx+ry*b.vy)/v2;
   if(ahead<0||ahead>.25)continue;const miss=Math.hypot(rx-b.vx*ahead,ry-b.vy*ahead);if(miss<38&&ahead<nearest){nearest=ahead;danger=b;}}
  if(danger){const n=norm(danger.vx,danger.vy),cross=n.x*(e.y-danger.y)-n.y*(e.x-danger.x),sign=cross===0?Math.sin(e.seed)>=0?1:-1:Math.sign(cross);vx=vx*.28-n.y*sign*1.7;vy=vy*.28+n.x*sign*1.7;speed*=1.15;}
  else{const s=Math.sin(e.geoAge*4+e.seed)*.2;vx-=dy/d*s;vy+=dx/d*s;}
 }else if(e.type==='geoSnake'){
  const target=Math.atan2(dy,dx)+Math.sin(e.geoAge*4.2+e.seed)*.48;
  e.heading+=Math.atan2(Math.sin(target-e.heading),Math.cos(target-e.heading))*Math.min(1,dt*2.7);
  vx=Math.cos(e.heading);vy=Math.sin(e.heading);
 }else if(e.type==='geoRepulsor'){
  e.geoTurn-=dt;
  if(e.geoDash>0){e.geoDash=Math.max(0,e.geoDash-dt);vx=Math.cos(e.heading);vy=Math.sin(e.heading);speed=dv('geo.dash',238)*dv('enemy.speed',1);}
  else if(e.tell>0){e.tell=Math.max(0,e.tell-dt);speed=5;if(e.tell===0){e.geoDash=.55;e.geoTurn=dv('geo.dashGap',2.8);}}
  else if(e.geoTurn<=0){e.tell=.6;e.heading=Math.atan2(dy,dx);speed=5;}
  else e.heading=Math.atan2(dy,dx);
 }
 const nv=norm(vx,vy);vx=nv.x*speed;vy=nv.y*speed;
 let sx=0,sy=0;
 for(const other of nearby(e.x,e.y)){
  if(other===e||other.dead||other.type==='geoBlackhole')continue;
  const ox=e.x-other.x,oy=e.y-other.y,len=Math.hypot(ox,oy),r=e.r+other.r+2;
  if(len>0&&len<r){const k=(r-len)/r*65;sx+=ox/len*k;sy+=oy/len*k;}
 }
 const ease=1-Math.exp(-dt*(e.type==='geoWeaver'?12:7));
 e.gvx=(e.gvx||0)+(vx-(e.gvx||0))*ease;e.gvy=(e.gvy||0)+(vy-(e.gvy||0))*ease;
 e.x=clamp(e.x+(e.gvx+sx)*dt,BOUNDS.l+3,BOUNDS.r-3);e.y=clamp(e.y+(e.gvy+sy)*dt,BOUNDS.t+3,BOUNDS.b-3);
 if(e.geoTail){let x=e.x,y=e.y;for(const q of e.geoTail){const tx=q[0]-x,ty=q[1]-y,len=Math.hypot(tx,ty)||1;if(len>9){q[0]=x+tx/len*9;q[1]=y+ty/len*9;}x=q[0];y=q[1];}}
 if(demo)return;
 const testContact=()=>{if(p.deadT>0||p.vehicle?.type==='helicopter'||e.dead)return;
  const bodyHit=dist(e,p)<e.r+p.r-1,tailHit=e.geoTail?.some(q=>Math.hypot(p.x-q[0],p.y-q[1])<p.r+4);
  if(bodyHit||tailHit){if(p.vehicle&&e.ramT<=0){e.ramT=.25;damageEnemy(e,2.5*(1+bonusValue('damage')));if(!e.dead)hitPlayer();}else if(!p.vehicle)hitPlayer();}
 };
 if(coop.running){for(const q of coopLiving())coopWith(q,testContact);}else testContact();
}
function geoFrontShield(e,damage,kind,owner){
 if(!dv('geo.shield',true)||e.type!=='geoRepulsor'||kind!=='normal'||damage>=4||e.tell>0||e.geoDash>0)return false;
 const q=recordPlayer(owner),dx=q.x-e.x,dy=q.y-e.y,d=Math.hypot(dx,dy)||1;
 if((dx*Math.cos(e.heading)+dy*Math.sin(e.heading))/d<.38)return false;
 for(let i=0;i<(fx?7:2);i++){const a=e.heading+rnd(-.8,.8);geoParticle(e.x+Math.cos(e.heading)*16,e.y+Math.sin(e.heading)*16,Math.cos(a)*rnd(80,160),Math.sin(a)*rnd(80,160),'#ff7892',.26,1);}
 return true;
}
function geoTailBlocks(b){
 if(!isGeoRoom()||b.type==='rocket')return false;
 for(const e of enemies){if(e.dead||e.type!=='geoSnake'||e.spawn>0||!e.geoTail)continue;
  // The first links overlap the head. Leave a clear head hit box.
  for(let i=3;i<e.geoTail.length;i++){const q=e.geoTail[i];if(Math.hypot(b.x-q[0],b.y-q[1])<b.r+4){
   for(let k=0;k<3;k++)geoParticle(b.x,b.y,rnd(-70,70),rnd(-70,70),'#ffcf4a',.18,1);
   b.dead=true;return true;
  }}
 }
 return false;
}
function updateGeometryVisual(dt){
 if(!isGeoRoom())return;geo.time+=dt;if(!fx&&geo.particles.length>420)geo.particles.splice(0,geo.particles.length-420);
 for(const q of geo.particles){q.t-=dt;q.px=q.x;q.py=q.y;q.x+=q.vx*dt;q.y+=q.vy*dt;const drag=Math.exp(-dt*(q.kind===1?1.6:2.05));q.vx*=drag;q.vy*=drag;q.angle+=q.spin*dt;}
 geo.particles=geo.particles.filter(q=>q.t>0);
 for(const q of geo.waves)q.t+=dt;geo.waves=geo.waves.filter(q=>q.t<q.max);
 const units=enemies.filter(q=>!q.dead),party=coop.running?coop.players.filter(q=>q.connected&&q.lives>0&&q.deadT<=0):p.deadT<=0?[p]:[];
 const ids=new Set();
 for(const q of [...units,...party]){
  const id=q.type?'e'+q.id:'p'+(q.pid??0);ids.add(id);let tr=geo.trails.get(id);
  if(!tr){tr={points:[],x:q.x,y:q.y,t:0};geo.trails.set(id,tr);}
  const dx=q.x-tr.x,dy=q.y-tr.y,speed=Math.hypot(dx,dy)/Math.max(dt,.001);
  tr.t+=dt;if(tr.t>.025){tr.t=0;tr.points.unshift([q.x,q.y]);if(tr.points.length>(q.type?5:14))tr.points.pop();}
  if(!q.type&&speed>10){
   const a=Math.atan2(dy,dx)+Math.PI;
   for(let i=0;i<(fx?2:1);i++){const spread=a+rnd(-.22,.22),v=rnd(35,100);geoParticle(q.x-Math.cos(a)*-8,q.y-Math.sin(a)*-8,Math.cos(spread)*v,Math.sin(spread)*v,i?'#428aff':'#7cf5ff',rnd(.16,.42),.9);}
   if(fx)geoImpulse(q.x,q.y,10,44);
  }
  tr.x=q.x;tr.y=q.y;
 }
 for(const id of geo.trails.keys())if(!ids.has(id))geo.trails.delete(id);
 for(const e of units)if(e.type==='geoBlackhole'&&e.geoActive&&e.spawn<=0){
  // Orbital motes are local. They never occupy the network particle budget.
  if(Math.random()<dt*(fx?65:12)){const a=rnd(0,TAU),r=rnd(26,94),s=rnd(50,95);geoParticle(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,-Math.cos(a)*s-Math.sin(a)*55,-Math.sin(a)*s+Math.cos(a)*55,GEO_COLORS.geoBlackhole,.55,1,2);}
  if(fx)geoImpulse(e.x,e.y,-16,150);
 }
 for(let i=0;i<bullets.length;i+=Math.max(1,Math.ceil(bullets.length/8))){const b=bullets[i];if(fx)geoImpulse(b.x,b.y,9,26);}
 // Elastic grid. The outer edge is fixed; all motion is cosmetic.
 const grid=geo.grid,cols=geo.cols,rows=geo.rows;
 for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++){
  const i=y*cols+x,q=grid[i],l=grid[i-1],r=grid[i+1],t=grid[i-cols],b=grid[i+cols];
  if(!fx){q.x=q.y=q.vx=q.vy=0;continue;}
  q.vx+=(-28*q.x+12*(l.x+r.x+t.x+b.x-4*q.x))*dt;q.vy+=(-28*q.y+12*(l.y+r.y+t.y+b.y-4*q.y))*dt;
 }
 const damp=Math.exp(-4.5*dt);
 for(const q of grid){if(q.edge)continue;q.vx=clamp(q.vx*damp,-280,280);q.vy=clamp(q.vy*damp,-280,280);q.x=clamp(q.x+q.vx*dt,-30,30);q.y=clamp(q.y+q.vy*dt,-30,30);}
}
function geoPath(g,points,x=0,y=0,r=1,angle=0,close=true){
 const c=Math.cos(angle),s=Math.sin(angle);g.beginPath();points.forEach((p,i)=>{const px=x+(p[0]*c-p[1]*s)*r,py=y+(p[0]*s+p[1]*c)*r;i?g.lineTo(px,py):g.moveTo(px,py);});if(close)g.closePath();
}
function geoStroke(g,color,width=1.6,core=true){g.strokeStyle=color;g.lineWidth=width;g.stroke();if(core){g.strokeStyle='#f0ffff';g.lineWidth=.48;g.globalAlpha*=.62;g.stroke();g.globalAlpha/=.62;}}
function geoCircle(g,x,y,r,color,width=1.2){g.beginPath();g.arc(x,y,Math.max(.01,r),0,TAU);g.strokeStyle=color;g.lineWidth=width;g.stroke();}
let geoBackdropCache=null;function geoBackdrop(g){if(!geoBackdropCache){geoBackdropCache=g.createRadialGradient(480,280,50,480,280,520);geoBackdropCache.addColorStop(0,'#071322');geoBackdropCache.addColorStop(1,'#02040c');}return geoBackdropCache;}
function drawGeoGrid(g){
 g.fillStyle='#02040d';g.fillRect(0,0,W,H);
 g.fillStyle=geoBackdrop(g);g.fillRect(56,62,848,431);
 const grid=geo.grid;
 g.save();g.beginPath();g.rect(56,62,848,431);g.clip();g.lineWidth=.7;g.strokeStyle='#205272';g.globalAlpha=.50;
 g.beginPath();
 for(let y=0;y<geo.rows;y++)for(let x=0;x<geo.cols;x++){const q=grid[y*geo.cols+x];x?g.lineTo(q.bx+q.x,q.by+q.y):g.moveTo(q.bx+q.x,q.by+q.y);}
 for(let x=0;x<geo.cols;x++)for(let y=0;y<geo.rows;y++){const q=grid[y*geo.cols+x];y?g.lineTo(q.bx+q.x,q.by+q.y):g.moveTo(q.bx+q.x,q.by+q.y);}
 g.stroke();g.globalAlpha=.24;g.strokeStyle='#4994b6';g.lineWidth=.65;g.beginPath();
 for(let y=0;y<geo.rows;y+=4)for(let x=0;x<geo.cols;x++){const q=grid[y*geo.cols+x];x?g.lineTo(q.bx+q.x,q.by+q.y):g.moveTo(q.bx+q.x,q.by+q.y);}
 for(let x=0;x<geo.cols;x+=4)for(let y=0;y<geo.rows;y++){const q=grid[y*geo.cols+x];y?g.lineTo(q.bx+q.x,q.by+q.y):g.moveTo(q.bx+q.x,q.by+q.y);}
 g.stroke();g.restore();
}
function drawGeoDoors(g){
 const ports=portalList();
 for(let i=0;i<4;i++){
  const d=doors[i],port=ports.find(q=>q.side===i),col=port?'#72ffc8':d.warn>0?'#ff54ce':'#3873a2';
  g.save();g.translate(d.x,d.y);g.rotate(d.a);g.globalAlpha=port?1:.85;
  geoPath(g,[[-44,15],[-44,-15],[44,-15],[44,15]],0,0,1,0,false);geoStroke(g,col,1.4,false);
  if(!port){g.globalAlpha=.5;g.beginPath();g.moveTo(-40+36*d.open,3);g.lineTo(40-36*d.open,3);g.strokeStyle=col;g.lineWidth=1.2;g.stroke();}
  else{g.globalAlpha=.9;geoPath(g,[[-8,10],[0,0],[8,10]],0,0,1,0,false);geoStroke(g,col,2,false);}
  g.restore();
 }
 // A thin double border, with a gap at each door.
 for(const inset of [0,4]){
  g.globalAlpha=inset?.26:.75;g.strokeStyle='#499dcd';g.lineWidth=inset?.7:1.3;g.beginPath();
  g.moveTo(437,62+inset);g.lineTo(56+inset,62+inset);g.lineTo(56+inset,237);
  g.moveTo(56+inset,323);g.lineTo(56+inset,493-inset);g.lineTo(437,493-inset);
  g.moveTo(523,493-inset);g.lineTo(904-inset,493-inset);g.lineTo(904-inset,323);
  g.moveTo(904-inset,237);g.lineTo(904-inset,62+inset);g.lineTo(523,62+inset);g.stroke();
 }
 g.globalAlpha=1;
}
function drawGeoEnemy(g,e){
 const col=GEO_COLORS[e.type]||'#ff6ddf',a=geoAngle(e),alpha=e.spawn>0?clamp(1-e.spawn/.95,.1,1):1;
 if(e.spawn>0){g.globalAlpha=.6;geoCircle(g,e.x,e.y,12+e.spawn*35,col,1);g.globalAlpha=.35;geoCircle(g,e.x,e.y,8+e.spawn*20,col,.7);}
 g.globalAlpha=alpha;
 if(e.type==='geoBlackhole'){
  const active=e.geoActive,r=e.r;
  g.globalAlpha=active?.95:.48;geoCircle(g,e.x,e.y,r+5,col,2);
  for(let i=0;i<3;i++){g.save();g.translate(e.x,e.y);g.rotate(geo.time*(active?2.4:.65)+i*TAU/3);g.beginPath();g.ellipse(0,0,r+10,r*.72,.35,.1,Math.PI*1.4);g.strokeStyle=active?'#ffb263':col;g.lineWidth=1.1;g.stroke();g.restore();}
  if(active){g.globalAlpha=.35;geoCircle(g,e.x,e.y,r+18+Math.sin(geo.time*5)*3,'#ff436f',1);}
  g.globalAlpha=1;g.fillStyle='#01020a';g.beginPath();g.arc(e.x,e.y,r*.83,0,TAU);g.fill();geoCircle(g,e.x,e.y,r*.88,'#ffd1a0',.7);
 }else{
  const tr=geo.trails.get('e'+e.id);
  if(tr?.points.length>1&&e.type!=='geoSnake'){g.globalAlpha=alpha*.23;geoPath(g,tr.points,0,0,1,0,false);g.strokeStyle=col;g.lineWidth=1.5;g.stroke();}
  if(e.geoTail){
   const chain=[[e.x,e.y],...e.geoTail];g.globalAlpha=alpha*.35;geoPath(g,chain,0,0,1,0,false);g.strokeStyle=col;g.lineWidth=3;g.stroke();
   for(let i=0;i<e.geoTail.length;i++){const q=e.geoTail[i],prev=i?e.geoTail[i-1]:[e.x,e.y],angle=Math.atan2(prev[1]-q[1],prev[0]-q[0]),r=Math.max(.6,4.6-i*.20);g.globalAlpha=alpha*Math.max(.1,1-i*.047);geoPath(g,[[1,0],[0,-1],[-1,0],[0,1]],q[0],q[1],r,angle);geoStroke(g,col,1.2,false);}
  }
  g.globalAlpha=alpha;geoPath(g,geoShape(e.type),e.x,e.y,e.r,a);g.fillStyle=col;g.globalAlpha*=.045;g.fill();g.globalAlpha=alpha;geoStroke(g,e.hit>0?'#ffffff':col,1.85);
  if(e.type==='geoSpinner'){g.globalAlpha=alpha*.7;geoPath(g,geoShape(e.type),e.x,e.y,e.r*.53,-a);geoStroke(g,col,1,false);}
  if(e.type==='geoRepulsor'){if(e.tell<=0&&e.geoDash<=0){g.beginPath();g.arc(e.x,e.y,e.r+4,a-.95,a+.95);g.strokeStyle=col;g.lineWidth=2;g.stroke();}geoPath(g,geoShape(e.type),e.x-Math.cos(a)*7,e.y-Math.sin(a)*7,e.r*.77,a);geoStroke(g,col,1.4,false);
   if(e.tell>0){g.globalAlpha=.35;g.setLineDash([5,8]);g.beginPath();g.moveTo(e.x,e.y);g.lineTo(e.x+Math.cos(a)*140,e.y+Math.sin(a)*140);g.stroke();g.setLineDash([]);}}
  if(e.type==='geoWeaver'){g.globalAlpha=alpha*.65;for(const off of[-1,1]){g.beginPath();g.moveTo(e.x+off*e.r*.6,e.y-e.r*.55);g.lineTo(e.x+off*e.r*.6,e.y+e.r*.55);g.strokeStyle=col;g.lineWidth=.6;g.stroke();}}
 }
 if(e.hp<e.maxHp&&e.type==='geoBlackhole'){g.globalAlpha=.8;g.beginPath();g.arc(e.x,e.y,e.r+27,-Math.PI/2,-Math.PI/2+TAU*e.hp/e.maxHp);g.strokeStyle='#ffe1a1';g.lineWidth=1.2;g.stroke();}
 g.globalAlpha=1;
}
function drawGeoPlayer(g,q){if(drawTacticalRoll(g,q))return;
 if(q.deadT>0)return;
 drawTimedProtection(g,q,true);
 const col=COOP_COLORS[q.pid??0]||'#80f9ff',a=q.aim;
 const tr=geo.trails.get('p'+(q.pid??0));
 if(tr?.points.length>1){g.globalAlpha=.4;geoPath(g,tr.points,0,0,1,0,false);g.strokeStyle='#64deff';g.lineWidth=2.4;g.stroke();}
 const pulse=.86+.14*Math.sin(geo.time*6.2),outline=q.hit>0?'#ffffff':col,core='#081d31';
 if(q.invuln>0||q.shield>0){g.globalAlpha=.25+.13*Math.sin(geo.time*5);geoCircle(g,q.x,q.y,24,col,1.2);if(q.shield>0)geoCircle(g,q.x,q.y,28,'#b2fff0',1);}
 g.globalAlpha=1;
 g.save();
 g.translate(q.x,q.y);
 g.rotate(a);
 const body=GEO_SHIP_BODY;
 g.beginPath();
 body.forEach((pt,i)=>{const x=pt[0],y=pt[1];if(i===0)g.moveTo(x,y);else g.lineTo(x,y);});
 g.closePath();
 g.fillStyle=core;
 g.fill();
 g.strokeStyle=outline;
 g.lineWidth=2.2;
 g.stroke();
 g.beginPath();
 g.arc(-3.5,0,4.3,0,TAU);
 g.fillStyle='#103451';
 g.fill();
 g.stroke();
 g.beginPath();
 g.moveTo(-7.5,-4.5);g.lineTo(-11.5,-9.5);g.lineTo(-4.5,-7);
 g.moveTo(-7.5,4.5);g.lineTo(-11.5,9.5);g.lineTo(-4.5,7);
 g.moveTo(0,-7.5);g.lineTo(4.2,-12);g.lineTo(6.4,-6.6);
 g.moveTo(0,7.5);g.lineTo(4.2,12);g.lineTo(6.4,6.6);
 g.strokeStyle=outline;
 g.lineWidth=1.4;
 g.stroke();
 g.beginPath();
 g.moveTo(5.5,-2.2);g.lineTo(14.5,-2.2);g.lineTo(16.8,-.7);g.lineTo(16.8,.7);g.lineTo(14.5,2.2);g.lineTo(5.5,2.2);
 g.closePath();
 g.fillStyle='#0d2740';
 g.fill();
 g.stroke();
 g.beginPath();
 g.moveTo(13.5,-1.5);g.lineTo(19.5,-1.5);g.lineTo(20.8,0);g.lineTo(19.5,1.5);g.lineTo(13.5,1.5);
 g.closePath();
 g.fillStyle='#9eefff';
 g.globalAlpha=.45*pulse;
 g.fill();
 g.globalAlpha=1;
 g.stroke();
 g.beginPath();
 g.moveTo(9.5,0);g.lineTo(21.5,0);
 g.strokeStyle='#b7f9ff';
 g.lineWidth=1.1;
 g.globalAlpha=.55+.2*Math.sin(geo.time*8.5);
 g.stroke();
 g.globalAlpha=1;
 g.beginPath();
 g.moveTo(-10.5,0);g.lineTo(-18.5,-4.5);g.lineTo(-16.2,0);g.lineTo(-18.5,4.5);g.closePath();
 g.fillStyle='#0a2033';
 g.fill();
 g.strokeStyle=outline;
 g.lineWidth=1.4;
 g.stroke();
 g.beginPath();
 g.moveTo(-17.2,0);g.lineTo(-21.5,0);
 g.strokeStyle='#7fe8ff';
 g.lineWidth=1.2;
 g.globalAlpha=.6+.24*Math.sin(geo.time*10+(q.pid??0));
 g.stroke();
 g.globalAlpha=1;
 g.restore();
 g.globalAlpha=.24;
 geoPath(g,[[1,0],[0,-1],[-1,0],[0,1]],q.x,q.y,16.5,.78539816339+a);
 g.fillStyle=outline;
 g.fill();
 g.globalAlpha=1;
 if(q.vehicle){g.globalAlpha=.6;geoPath(g,[[-1,-1],[1,-1],[1,1],[-1,1]],q.x,q.y,22,a);geoStroke(g,col,1,false);g.globalAlpha=1;}
 if(coop.running){g.save();g.translate(q.x,q.y);g.rotate(-view.rotation);g.font='bold 8px "Courier New",monospace';g.textAlign='center';g.fillStyle=col;g.fillText('P'+((q.pid??0)+1),0,-29);g.restore();}
}
function drawGeoPickup(g,item){
 if(item.collected||item.t<1.5&&Math.floor(geo.time*6)%2)return;
 const isGem=item.type==='geom',weapon=WEAPONS[item.type],col=isGem?'#8dff65':weapon?.color|| (item.type==='nuke'?'#ff76df':item.type==='shield'?'#69ffef':'#ffe08a');
 const y=item.y+Math.sin(geo.time*3+item.bob)*(isGem?1.5:3),r=isGem?3.3:10;
 g.globalAlpha=isGem?.9:.82;
 geoPath(g,[[0,-1],[1,0],[0,1],[-1,0]],item.x,y,r);geoStroke(g,col,isGem?1.2:1.5,false);
 if(isGem){g.globalAlpha=.65;g.fillStyle=col;g.fill();}
 else{
  g.save();g.translate(item.x,y);g.rotate(-view.rotation);g.textAlign='center';g.fillStyle=col;g.font='bold 8px "Courier New",monospace';
  if(item.type==='invulnerability'){drawProtectionStar(g,0,0,8,C.gold);g.fillText('INVULN',0,-19);g.restore();g.globalAlpha=1;return;}
  const label=weapon?PICKUP_WEAPON_LABELS[item.type]:(PICKUP_ITEM_LABELS[item.type]||'PRIZE');
  g.fillText(label,0,-15);g.fillText(weapon?'+':item.type==='nuke'?'B':item.type==='shield'?'S':'$',0,3);g.restore();
 }
 g.globalAlpha=1;
}
function drawGeoShots(g){
 for(const b of bullets){
  const n=norm(b.vx,b.vy),color=WEAPONS[b.type]?.color||'#9bfeff',len=b.type==='laser'?32:b.type==='rocket'?20:16,width=b.type==='laser'?(b.r||3)/3:1;
  g.globalAlpha=.22;g.strokeStyle=color;g.lineWidth=5*width;g.beginPath();g.moveTo(b.x-n.x*len,b.y-n.y*len);g.lineTo(b.x,b.y);g.stroke();
  g.globalAlpha=1;g.lineWidth=1.3*width;g.strokeStyle=b.type==='blaster'?'#9cfcff':color;g.beginPath();
  for(const sign of[-1,1]){const ox=-n.y*2*sign*width,oy=n.x*2*sign*width;g.moveTo(b.x-n.x*len+ox,b.y-n.y*len+oy);g.lineTo(b.x+ox,b.y+oy);}g.stroke();
  g.fillStyle='#ecffff';g.fillRect(b.x-1,b.y-1,2,2);
 }
 for(const q of shotLines){g.globalAlpha=clamp(q.t/q.max,0,1);g.beginPath();g.moveTo(q.x,q.y);g.lineTo(q.ex,q.ey);geoStroke(g,q.color,1.25);}
 for(const f of flames){g.globalAlpha=clamp(f.t/f.max,0,.75);geoCircle(g,f.x,f.y,f.size*(1-f.t/f.max+.4),'#ffb84f',1.8);}
 for(const b of enemyBullets){g.globalAlpha=1;geoCircle(g,b.x,b.y,b.r,'#ff698e',1.8);}
 g.globalAlpha=1;
}
function drawGeoParticles(g){
 // One path per colour and opacity band, not one shadow blur per particle.
 const batches=new Map();
 for(const p of geo.particles){const level=Math.min(3,Math.floor(p.t/p.max*4)),key=p.c+'|'+level;let bucket=batches.get(key);if(!bucket){bucket={color:p.c,level,items:[]};batches.set(key,bucket);}bucket.items.push(p);}
 for(const b of batches.values()){
  g.globalAlpha=(b.level+1)*.24;g.strokeStyle=b.color;g.lineWidth=1.1;g.beginPath();
  for(const p of b.items){
   if(p.kind===1){const x=Math.cos(p.angle)*p.size,y=Math.sin(p.angle)*p.size;g.moveTo(p.x-x,p.y-y);g.lineTo(p.x+x,p.y+y);}
   else{const len=Math.hypot(p.vx,p.vy),trail=Math.min(22,2+len*.042);g.moveTo(p.x-p.vx/(len||1)*trail,p.y-p.vy/(len||1)*trail);g.lineTo(p.x,p.y);}
  }g.stroke();
 }
 for(const e of geo.waves){const f=e.t/e.max;if(fx){g.globalAlpha=(1-f)*(e.r>200?.7:.5);geoCircle(g,e.x,e.y,4+e.r*(1-Math.pow(1-f,2)),e.c,Math.max(.45,2.4*(1-f)));}
  if(f<.14){g.globalAlpha=(1-f/.14)*.6;geoCircle(g,e.x,e.y,4+f*20,'#ffffff',2);}}
 // Convert legacy muzzle, wipe, and pickup particles to light streaks in this room.
 for(const p of particles){g.globalAlpha=Math.min(.6,p.t/.2);g.strokeStyle=p.c;g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*.018,p.y-p.vy*.018);g.stroke();}
 for(const e of explosions){const f=e.t/e.max;g.globalAlpha=(1-f)*.7;geoCircle(g,e.x,e.y,Math.max(3,e.r*(e.shock?f:.3+f)),e.color,2);}
 g.globalAlpha=1;
}
function drawGeometryWorld(){
 if(!geo.active)resetGeometry(true);
 ctx.save();ctx.imageSmoothingEnabled=true;drawGeoGrid(ctx);drawExtendedFloor();
 const g=geoLight;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.lineCap='round';g.lineJoin='round';g.globalCompositeOperation='source-over';g.globalAlpha=1;
 drawGeoDoors(g);for(const item of pickups)drawGeoPickup(g,item);
 for(const e of enemies)if(!e.dead&&isGeoEnemy(e))drawGeoEnemy(g,e);
 for(const q of coop.running?coop.players.filter(q=>q.connected&&q.lives>0):[p])drawGeoPlayer(g,q);
 drawGeoShots(g);drawGeoParticles(g);
 // Downsample before blur. The bloom costs the same for ten sparks or a thousand.
 if(geoGlow){
  geoBloom.setTransform(1,0,0,1,0,0);geoBloom.clearRect(0,0,320,187);geoBloom.imageSmoothingEnabled=true;geoBloom.drawImage(geo.light,0,0,320,187);
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.filter='blur(7px)';ctx.globalAlpha=Math.min(1,(fx?.72:.42)*dv('fx.glow',1));ctx.drawImage(geo.bloom,0,0,W,H);
  ctx.filter='blur(2px)';ctx.globalAlpha=Math.min(1,.65*dv('fx.glow',1));ctx.drawImage(geo.bloom,0,0,W,H);ctx.restore();
 }
 ctx.drawImage(geo.light,0,0);drawCircuitWorld();drawPerkEffects();
 for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 for(const f of floaters)if(!f.damage){ctx.globalAlpha=clamp(f.t/.25,0,1)*.85;upright(f.x,f.y,()=>pxText(f.text,f.x,f.y,Math.min(f.size,1.15),f.color,'center'));}
 ctx.globalAlpha=1;
 if(mouse.active&&state.mode==='play'&&!touch.used){const x=mouse.x,y=mouse.y;ctx.strokeStyle='#a6eeff';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x-7,y);ctx.lineTo(x-3,y);ctx.moveTo(x+3,y);ctx.lineTo(x+7,y);ctx.moveTo(x,y-7);ctx.lineTo(x,y-3);ctx.moveTo(x,y+3);ctx.lineTo(x,y+7);ctx.stroke();}
 ctx.restore();
}
function beginGeometryPractice(){
 if(coop.running||coop.role!=='solo')return;if(dev.active)devDisable();
 recordCheckpoint();geoPractice=true;resetRun(false);state.mode='play';enterCircuitRoom('geometry',2);circuit.path=['geometry'];circuit.edges=[];setOverlay(null);enterImmersive();canvas.focus({preventScroll:true});updateHUD(true);
}
function leaveGeometryPractice(){
 if(!geoPractice)return;clearInterval(perkTimer);perkTimer=0;geoPractice=false;audio.stopVoice();resetRun(true);setOverlay('titleOverlay');updateHUD(true);
}

// Dead Air expansion. Vehicle bodies keep the existing small-tank scale.
const VEHICLE_TYPES=['jeep','helicopter','tank'];
const VEHICLE_STATS={
 jeep:{label:'JEEP',hp:7,speed:92,r:18,value:700,drive:230,gun:'rapid'},
 helicopter:{label:'HUEY',hp:8,speed:104,r:18,value:850,drive:285,gun:'minigun'},
 tank:{label:'TANK',hp:9,speed:37,r:18,value:700,drive:185,gun:'rocket'}
};
const GUN_DROPS=['spread','rapid','rocket','laser','minigun','flame'];
const randomGun=()=>GUN_DROPS[irnd(0,GUN_DROPS.length-1)];
const BOOSTS={
 damage:{name:'DAMAGE',color:'#ffffff',icon:'+',stat:'Damage',tiers:[.10,.15,.25,.40,.60]},
 rate:{name:'FIRE RATE',color:'#ffffff',icon:'>',stat:'Fire rate',tiers:[.10,.15,.25,.40,.60]},
 ammo:{name:'GUN TIME',color:'#ffffff',icon:'T',stat:'Weapon duration',tiers:[1,1.5,2.5,4,6]},
 speed:{name:'MOVE SPEED',color:'#ffffff',icon:'>>',stat:'Movement speed',tiers:[.10,.15,.25,.40,.60]},
 prize:{name:'PRIZES',color:'#ffffff',icon:'$',stat:'Prize value',tiers:[.20,.30,.50,.80,1.20]},
 specialization:{name:'SPECIALIST',color:'#ffffff',icon:'W',stat:'Weapon specialization',tiers:[.10,.15,.25,.40,.60]},
 luck:{name:'LUCK',color:'#ffffff',icon:'?',stat:'Luck',tiers:[5,10,15,25,40]},
 magnet:{name:'PULL RANGE',color:'#ffffff',icon:'O',stat:'Item pull range',tiers:[.20,.30,.50,.75,1]}
};
const BONUS_TIERS=[{color:'#ffffff',chance:65},{color:'#66e58a',chance:20},{color:'#69a9ff',chance:10},{color:'#ffad55',chance:4},{color:'#ff6666',chance:1}];
function bonusTierOdds(luck=0){
 return luck>=99?[5,20,50,20,5]:luck>=71?[15,40,30,12,3]:luck>=46?[20,45,25,8,2]:luck>=26?[25,50,20,4,1]:luck>=11?[40,40,15,4,1]:luck>0?[55,30,10,4,1]:[65,20,10,4,1];
}
function rollBonusTier(luck,random=Math.random()){
 let cutoff=0;for(const [i,chance]of bonusTierOdds(luck).entries()){cutoff+=chance;if(random*100<cutoff)return i+1;}return 5;
}
function personalGifts(q=p){return sponsorGifts.filter(gift=>gift.owner===(q.pid??0));}
const SPONSORS=['THE FAN CLUB','TITAN MOTORS','OCTANE TV','MIDNIGHT CLUB'];
const HOST_LINES={"dollar":"I'd buy that for a dollar!","warranty":"That voids the warranty!","expense":"Put it on the company card!","premium":"Your insurance premium just went up!","helicopter":"Here comes the traffic report!","jeep":"The company cars are here!","tankline":"Heavy metal. Light on safety!","deadAir":"Dead air! The audience wants your brains!","zombieLine":"They came back for the cash!","graveyard":"Welcome to the graveyard shift!","boardReady":"The keys are in it! Take the ride!","boarded":"You are now the designated driver!","vehicleLost":"Please return your rental in one piece!","fanGift":"A gift from a fan! Pick one. Keep it!","sponsorGift":"Our sponsor has a gift. Choose wisely!","killerDeal":"Now that is a killer deal!","cleanup":"Cleanup in every aisle!","overtime":"Our legal team is working overtime!","reunion":"Look at that crowd! A family reunion!"};
Object.assign(HOST_LINES,{bigMoney:'Big money!',bigPrizes:'Big prizes!',loveIt:'I love it!'});
const HOST_POOLS={
 prizes:['dollar','bigMoney','bigPrizes','loveIt','killerDeal','expense'],
 streak:['loveIt','warranty','cleanup','overtime','premium'],
 zombies:['zombieLine','graveyard','reunion'],
 gifts:['fanGift','sponsorGift']
};
let flames=[],shotLines=[],sponsorGifts=[],hostDeck={};

FONT["'"]=['00100','00100','00000','00000','00000','00000','00000'];

// The room uses the long axis of the screen. Actors and controls stay upright.
// This keeps all four doors visible in portrait, without shrinking or cropping combat.
const view={w:960,h:560,dpr:1,scale:1,rotation:0,portrait:false,cx:480,cy:280,safe:{t:0,r:0,b:0,l:0}};
let viewportFrame=0,immersiveTried=false,touchHintUntil=0;
const coarseQuery=matchMedia('(pointer: coarse)');
// Inverse camera rotation. All input uses this transform, including mid-turn input.
function worldVector(x,y){const c=Math.cos(view.rotation),s=Math.sin(view.rotation);return{x:c*x+s*y,y:-s*x+c*y};}
function screenVector(x,y){const c=Math.cos(view.rotation),s=Math.sin(view.rotation);return{x:c*x-s*y,y:s*x+c*y};}
function worldToScreen(x,y){const v=screenVector(x-W/2,y-H/2);return{x:view.cx+v.x*view.scale,y:view.cy+v.y*view.scale};}
function screenToWorld(x,y){const v=worldVector((x-view.cx)/view.scale,(y-view.cy)/view.scale);return{x:W/2+v.x,y:H/2+v.y};}
function upright(x,y,paint){ctx.save();ctx.translate(x,y);ctx.rotate(-view.rotation);ctx.translate(-x,-y);paint();ctx.restore();}
function bodyPoint(unit,x,y){return{x:unit.x+x,y:unit.y+y};}
function setInputMode(isTouch){
 touch.used=isTouch;document.body.classList.toggle('touch-mode',isTouch);
 $('touchHint').textContent=touchAuto?'LEFT: MOVE + AUTO-FIRE   ·   RIGHT: MANUAL AIM':'LEFT: MOVE   ·   RIGHT: AIM + FIRE';
}
function syncViewport(){
 viewportFrame=0;
 const vv=window.visualViewport,w=Math.max(1,Math.round(vv?.width||innerWidth)),h=Math.max(1,Math.round(vv?.height||innerHeight));
 const root=document.documentElement;root.style.setProperty('--app-w',w+'px');root.style.setProperty('--app-h',h+'px');
 root.style.setProperty('--app-x',(vv?.offsetLeft||0)+'px');root.style.setProperty('--app-y',(vv?.offsetTop||0)+'px');
 const changed=w!==view.w||h!==view.h;
 view.w=w;view.h=h;view.portrait=h>w;
 const padding=getComputedStyle($('safeProbe'));
 view.safe={t:parseFloat(padding.paddingTop)||0,r:parseFloat(padding.paddingRight)||0,b:parseFloat(padding.paddingBottom)||0,l:parseFloat(padding.paddingLeft)||0};
 // The shared camera sets scale, center and angle. A resize cannot reset its turn.
 view.dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2000000/(w*h)));
 const bw=Math.max(1,Math.round(w*view.dpr)),bh=Math.max(1,Math.round(h*view.dpr));
 if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;ctx.imageSmoothingEnabled=false;}
 document.body.classList.toggle('portrait-room',view.portrait);
 if(changed&&state)clearInputs(); // Screen changes reset stale touch input, not the game.
 adaptiveLayout();
}
function scheduleViewport(){if(!viewportFrame)viewportFrame=requestAnimationFrame(syncViewport);}
function isNativeFullscreen(){return Boolean(document.fullscreenElement||document.webkitFullscreenElement);}
function enterImmersive(force=false){
 if((!autoFullscreen&&!force)||isNativeFullscreen()||(!force&&immersiveTried))return;
 if(navigator.userActivation&&!navigator.userActivation.isActive)return;
 const el=document.documentElement,request=el.requestFullscreen||el.webkitRequestFullscreen;
 if(!request)return;
 immersiveTried=true;
 try{const result=request.call(el,{navigationUI:'hide'});if(result?.catch)result.catch(()=>{});}catch{}
}
async function fullscreen(){
 audio.init();
 try{if(isNativeFullscreen()){const exit=document.exitFullscreen||document.webkitExitFullscreen;await exit?.call(document);}else enterImmersive(true);}catch{}
}
function nativeFullscreenChanged(){
 scheduleViewport();
}
window.addEventListener('resize',scheduleViewport);
window.visualViewport?.addEventListener('resize',scheduleViewport);
window.visualViewport?.addEventListener('scroll',scheduleViewport);
window.addEventListener('orientationchange',()=>{clearInputs();scheduleViewport();setTimeout(scheduleViewport,150);});
screen.orientation?.addEventListener?.('change',()=>{clearInputs();scheduleViewport();});
document.addEventListener('fullscreenchange',nativeFullscreenChanged);
document.addEventListener('webkitfullscreenchange',nativeFullscreenChanged);
coarseQuery.addEventListener?.('change',e=>{clearInputs();setInputMode(e.matches);});

function clearInputs(){keys.clear();mouse.down=false;touch.move=null;touch.aim=null;}
function resetRun(demo=false){adaptiveReset();if(demo&&dev.active)devDisable();recordCheckpoint();records.run=null;resetGeometry(false);hLocal.fx=[];hLocal.rings=[];hLocal.paths.clear();rLocal.bits=[];rLocal.rings=[];tLocal.fx=[];tLocal.trails.clear();gRuntime.fx=[];gRuntime.fields.clear();flames=[];shotLines=[];sponsorGifts=[];hostDeck={};enemies=[];bullets=[];enemyBullets=[];pickups=[];particles=[];floaters=[];hazards=[];explosions=[];decals=[];boss=null;state={mode:demo?'title':'play',phase:demo?'demo':'intro',phaseT:0,t:0,round:0,score:0,kills:0,prizes:0,shots:0,hits:0,chain:0,chainT:0,mult:1,continues:2,usedContinues:0,extraAt:EXTRA_LIFE_SCORE,lives:3,nukes:0,nukeCD:0,perk:null,pullCD:0,pullT:0,pullReadyT:0,exitIdle:null,encounter:null,spawnT:0,spawned:0,supplyT:0,bonusT:18,bonusValue:0,caption:'The cameras are rolling. Make it worth watching.',captionT:8,banner:null,shake:0,flash:0,freeze:0,lastCount:4,win:false,deathTotal:0,transitionTo:null,bonusPerfect:false};state.boosts={damage:0,rate:0,speed:0,ammo:0,magnet:0};state.giftChosen=false;state.quipT=0;state.quip='';state.lastHost=-20;state.hostQuiet=0;state.introduced={};p={vehicle:null,weaponMax:BASE_WEAPON_SECONDS,x:480,y:350,r:10,speed:205,aim:-Math.PI/2,moving:false,walk:0,weapon:'blaster',weaponT:0,weaponLevel:1,weaponSlots:[],storedWeapon:null,storedWeaponT:0,storedWeaponMax:0,fireT:0,invuln:demo?999:3.5,invulnerabilityT:0,invulnerabilityMax:INVULNERABILITY_SECONDS,shield:0,deadT:0,outSince:null,outSerial:0,rollCD:0,rollT:0,rollAim:0,inkOriginal:null,themeOriginal:null,giftBonus:{},bonuses:{},bonusCount:0};doors.forEach(d=>{d.open=0;d.timer=0;d.warn=0;});makeFloor('pit');clearInputs();if(demo){for(let i=0;i<24;i++)spawnEnemy(i%7===0?'gunner':i%5===0?'runner':'grunt',i%4,true);for(let i=0;i<8;i++)spawnPickup(i%3?'cash':'gold',rnd(160,790),rnd(160,430));spawnPickup('spread',280,315);spawnPickup('tv',737,200);}else{audio.resetMusic();announce('WELCOME, CONTESTANT!','Your life is the grand prize. Try not to lose it.','intro',3.2);}initCircuit(demo);if(!demo)recordBegin();}
function setOverlay(name){document.body.dataset.mode=state.mode;audio.music(state.mode==='play');for(const id of[...X_IDS.map(id=>id+'Guide'),'titleOverlay','perkOverlay','pauseOverlay','howOverlay','endOverlay','mapOverlay','coopOverlay','recordsOverlay','devOverlay','gntGuide','tiltGuide','robGuide','haloGuide','gClassOverlay'])$(id)?.classList.toggle('hidden',id!==name);$('touchPulse').classList.toggle('show',touch.used&&state.mode==='play');}
function announce(title,caption,voice='',duration=2.5,sub=''){state.hostQuiet=state.t+duration+1;state.banner={text:title,sub:sub,time:duration,max:duration};state.caption=caption;state.captionT=Math.max(duration+2,5);$('a11yStatus').textContent=caption;if(voice)audio.say(voice,true);}
function finishPerkSelection(code='A'){if(state.mode!=='perk')return;clearInterval(perkTimer);perkTimer=0;code=cleanStartingPerk(code);state.perk=code;state.pullCD=0;state.pullT=0;state.pullReadyT=0;state.nukes=code==='A'?1:0;state.mode='play';touchHintUntil=clock+6;$('pauseNote').textContent='The doors can wait.';setOverlay(null);$('startBtn').blur();canvas.focus({preventScroll:true});updateHUD(true);enterImmersive();announce('PERK '+code+' LOCKED',STARTING_PERKS[code].hint,'intro',3.2);if(geoPractice){enterCircuitRoom('geometry',2);circuit.path=['geometry'];circuit.edges=[];announce('WARS OF GEOMETRY','Room test. Scores and records are not saved.','',3,'75 SECONDS / MOVE + SHOOT / STARTING PERKS OFF');}else arcadeBeginEntrance();}
function updatePerkCountdown(){if(state.mode!=='perk')return;const left=Math.max(0,(perkDeadline-performance.now())/1000);$('perkCountdown').textContent='AUTO SELECT A IN '+left.toFixed(1)+'s';if(left<=0)finishPerkSelection('A');}
function beginPerkSelection(){$('againBtn').textContent='PLAY AGAIN';$('geoExitPractice').hidden=!geoPractice;audio.init();audio.resetVoice();resetRun(false);audio.stopVoice();state.banner=null;state.mode='perk';perkDeadline=performance.now()+10000;clearInterval(perkTimer);perkTimer=setInterval(updatePerkCountdown,100);updatePerkCountdown();setOverlay('perkOverlay');$('perkA').focus({preventScroll:true});updateHUD(true);enterImmersive();}
function startGame(){roomEditorEndSession();if(dev.active)devDisable();geoPractice=false;return beginPerkSelection();}
function addScore(n){if(state.mode==='title')return;state.score+=Math.round(n);if(circuit&&state.mode==='play')roomRecord().score+=Math.round(n);while(state.score>=state.extraAt){state.extraAt+=EXTRA_LIFE_SCORE;state.lives++;floatText('EXTRA LIFE',p.x,p.y-38,C.pink,2);audio.play('power');state.caption='A new life. The show must go on.';state.captionT=4;}}
function floatText(s,x,y,color=C.gold,size=1){floaters.push({text:s,x,y,vy:-28,t:1.05,max:1.05,color,size});if(floaters.length>35){const i=floaters.findIndex(f=>f.damage);floaters.splice(i<0?0:i,1);}}
function floatDamage(target,amount,shield=false){
 if(!dv('inspect.damageNumbers',false)||!devSessionAllowed()||!Number.isFinite(amount)||amount<=0||state.mode==='title')return;
 const hits=floaters.filter(f=>f.damage),near=hits.filter(f=>Math.hypot(f.x-target.x,f.y-target.y)<40),last=near.at(-1),lane=!last?0:last.lane===0?-1:last.lane===-1?1:0;
 // Separate rapid hits into columns and lift older numbers before reusing a column.
 for(const f of near)if(f.lane===lane)f.stack++;
 if(hits.length>=20||floaters.length>=35){if(!hits.length)return;floaters.splice(floaters.indexOf(hits[0]),1);}
 floaters.push({damage:true,text:amount<.01?'<0.01':String(Number(amount.toFixed(2))),x:target.x,y:target.y,vy:0,t:.85,max:.85,color:shield?'#83e7ff':'#ffe6a1',offset:Math.max(12,target.r||0)+14,lane,stack:0});
}
function drawDamageNumbers(){
 if(!dv('inspect.damageNumbers',false)||!devSessionAllowed())return;
 const size=Math.max(12,11/view.scale);
 ctx.save();ctx.font='bold '+size+'px monospace';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#071321';ctx.lineJoin='round';
 for(const f of floaters)if(f.damage){
  ctx.globalAlpha=clamp(f.t/.22,0,1);ctx.fillStyle=f.color;
  upright(f.x,f.y,()=>{const x=f.x+f.lane*size*4.5,y=f.y-f.offset-(f.max-f.t)*38-f.stack*size*1.35-Math.abs(f.lane)*6;ctx.strokeText(f.text,x,y);ctx.fillText(f.text,x,y);});
 }
 ctx.restore();
}
function spark(x,y,color,count=7,speed=90){count=Math.round(count*dv('fx.particles',1));for(let i=0;i<count;i++){const a=rnd(0,TAU),v=rnd(speed*.3,speed);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-rnd(0,15),t:rnd(.16,.45),max:.5,c:color,size:irnd(2,4),gravity:100});}if(particles.length>650)particles.splice(0,particles.length-650);}
function explode(x,y,r=40,color='#ffb157',quiet=false){explosions.push({x,y,r,t:0,max:.48,color});spark(x,y,color,Math.ceil(r*.45),r*3);spark(x,y,'#f7e5a2',Math.ceil(r*.14),r*2);state.shake=Math.max(state.shake,Math.min(8,r/14));if(!quiet)audio.play('boom');}
function decal(x,y,type=0){decals.push({x,y,type,rot:rnd(0,TAU),size:rnd(5,11)});if(decals.length>140)decals.shift();}
function spawnEnemy(type='grunt',door=0,demo=false,placement=null){
 const d=doors[door],offset=rnd(-25,25),vertical=door%2===0;
 const specs=ENEMY_SPECS;
 const [baseHp,speed,r,value]=specs[type]||specs.grunt,hpScale=demo?1:coopHealthScale(),hp=baseHp*hpScale;
 const e={baseHp,hpScale,id:++uid,type,x:d.sx+(vertical?offset:0),y:d.sy+(vertical?0:offset),hp,maxHp:hp,speed:speed+rnd(-6,6),r,value,walk:rnd(0,10),hit:0,shootT:rnd(1.2,2.1),tell:0,aim:0,heading:0,dead:false,spawn:.55,seed:rnd(0,TAU),mineT:-1,burnT:0,burnTick:0,burnDmg:0,claimRolled:false,claimable:false,claimT:0,credited:false,ramT:0};
 if(placement){e.x=placement.x;e.y=placement.y;e.spawn=0;}
 if(isXEnemy(e))xInitEnemy(e);e.heading=placement?placement.facing*Math.PI/180:Math.atan2(AY(280)-e.y,AX(480)-e.x);e.aim=e.heading;if(isGeoEnemy(e))initGeoEnemy(e,door);if(isGEnemy(e))gInitEnemy(e);if(isTEnemy(e))tInitEnemy(e);if(isREnemy(e))rInitEnemy(e);if(isHEnemy(e))hInitEnemy(e);
 if(demo){e.x=rnd(105,855);e.y=rnd(100,450);if(Math.hypot(e.x-p.x,e.y-p.y)<90)e.y=130;}
 enemies.push(e);if(!placement){d.timer=.8;d.warn=.35;}
 if(!demo&&state.mode==='play'&&VEHICLE_TYPES.includes(type)&&!state.introduced[type]){
  state.introduced[type]=true;
  const voice=type==='tank'?'tankline':type;
  hostLine(voice,true);
 }
 devEnemyTune(e);roomEditorTrace(e,placement?null:door);return e;
}
function startWave(n){
 const cfg=roomDef(),plan=roomSpawnPlan();sponsorGifts=[];state.giftChosen=false;
 state.phase='combat';state.phaseT=0;state.round=n;state.spawned=0;startEncounter(circuit.current);state.supplyT=2.5;state.waveDrop=false;state.lastCount=4;state.chain=0;state.chainT=0;state.mult=1;
 enemies=enemies.filter(e=>!e.dead&&!e.claimable);makeFloor(cfg.theme);paintRoomFloor();
 const voice=['dead','coldstore','coldfeed'].includes(circuit.current)?'deadAir':'wave';
 announce(cfg.name,cfg.challenge,voice,3,SECRETS[circuit.current]?'SECRET ROOM / '+cfg.spawn.toUpperCase():cfg.secret?'SECRET: '+cfg.clue.toUpperCase():'NEON GRID / 75 SECONDS / Q FOR MAP');
 if(cfg.gun){spawnPickup(cfg.gun,clamp(p.x+65,140,820),clamp(p.y-45,125,430),45);}
 audio.play('go');doors.forEach((d,i)=>{d.warn=plan?.mode!=='schedule'&&(cfg.pattern||[]).includes(i)?1.5:0;});
 if(plan?.initialEnemies?.length){for(const placed of plan.initialEnemies){spawnEnemy(placed.type,0,false,placed);state.spawned++;}state.encounter.initialCount=plan.initialEnemies.length;}
 if(plan?.mode==='layout')doors.forEach(d=>{d.warn=0;});
}
function clearWave(){
 const rec=roomRecord();if(rec.cleared)return;
 state.phase='intermission';state.phaseT=0;enemyBullets=[];bullets=[];flames=[];shotLines=[];hazards=[];
 const cfg=roomDef(),bonus=(cfg.tier||ROOMS[cfg.parent].tier)*2500;addScore(bonus);finishRoom();
 state.giftChosen=false;
 announce('ROOM CLEAR / '+money(bonus),'Choose one floating gift. Then leave through an open door.','',3,'PICK ONE / WALK TO AN EXIT');
 hostLine(pickHost('gifts'),true);audio.play('clear');
 for(let i=0;i<4;i++)spawnPickup(i===0?'tv':i%2?'cash':'gold',clamp(p.x+rnd(-100,100),AX(140),AX(820)),clamp(p.y+rnd(-70,70),AY(125),AY(425)),45);
 offerSponsorGifts();
}
function transition(to,side){
 // No timed room advance or map teleport. A live portal must be crossed.
 const valid=portalList().find(q=>q.side===side&&q.to===to);
 if(!valid||!doorReached(side)||state.mode!=='play')return false;
 circuit.travel={to,entry:SECRETS[circuit.current]&&to===roomDef().parent?3:(side+2)%4};
 audio.stopVoice();sponsorGifts=[];flames=[];shotLines=[];state.phase='transition';state.phaseT=0;state.transitionTo=to;enemyBullets=[];bullets=[];enemies=[];hazards=[];clearInputs();audio.play('clear');return true;
}
function startVault(){
 makeFloor('vault');paintRoomFloor();enemies=[];bullets=[];enemyBullets=[];pickups=[];particles=[];decals=[];hazards=[];boss=null;
 state.phase='bonus';state.phaseT=0;state.bonusT=dv('room.vault.bonus',18);state.bonusValue=0;state.lastCount=4;state.tenSecondCalled=false;p.invuln=Math.max(p.invuln,2);
 doors.forEach(d=>{d.open=0;d.timer=0;});
 // Keep 230 distinct positions, cash, gold, and five gifts; vary merchandise.
 const prizes=[];
 for(let group=0;group<5;group++){
  for(let row=0;row<5;row++)for(let col=0;col<9;col++)
   prizes.push((col+row)%7===0?'tv':(col+row)%4===0?'gold':'cash');
  prizes.push('gift');
 }
 // A fixed shuffle spreads the types without changing the combat random stream.
 let seed=271828;
 for(let i=prizes.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=seed%(i+1);[prizes[i],prizes[j]]=[prizes[j],prizes[i]];
 }
 // Put the five large gifts in separate parts of the room.
 const giftSpots=[25,43,103,185,205];
 for(let i=0;i<prizes.length;i++)if(prizes[i]==='gift'&&!giftSpots.includes(i)){
  const dest=giftSpots.find(k=>prizes[k]!=='gift');
  if(dest!==undefined)[prizes[i],prizes[dest]]=[prizes[dest],prizes[i]];
 }
 for(let i=0;i<prizes.length;i++){
  const row=Math.floor(i/23),col=i%23;
  const type=prizes[i]==='tv'?pickPrize(()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}):prizes[i];
  spawnPickup(type,110+(col+(row%2)*.5)*(740/22.5),112+row*(338/9),9999);
 }
 announce('PRIZE RUSH / 230 PRIZES','Eighteen seconds. The prizes cover the room. Use a door when time ends.','bonus',2.8,'SECRET: ALL 230 PRIZES / FINISH WITH 3s LEFT');audio.crowd();
}
function startBoss(){makeFloor('boss');paintRoomFloor();enemies=[];bullets=[];enemyBullets=[];pickups=[];particles=[];decals=[];hazards=[];state.phase='bossIntro';state.phaseT=0;state.supplyT=9;placeAtEntry(circuit.entry);p.invuln=5;p.shield=Math.max(p.shield,5);p.deadT=0;resetWeaponInventory('spread');state.nukes=currentPerk()==='A'?Math.min(state.nukes,wipeCapacity()):0;boss={baseHp:850,hpScale:coopHealthScale(),x:480,y:71,hp:850*coopHealthScale(),maxHp:850*coopHealthScale(),r:56,t:0,combatT:0,hit:0,shotT:1.8,ringT:5,addsT:9,chargeT:8,charge:0,tell:0,chargeDir:{x:0,y:1},phase:1,phaseT:0,transitionT:0,
 volleyTell:0,aimLocks:[],sweepAngle:0,mortarT:2.5,coreTell:0,gapAngle:0,
 recovery:0,damageFxT:0,dead:false,deathT:0,deathBoom:0};doors[0].timer=4;announce('MEET THE HOUSE','The grand prize has a very large security system.','boss',3.6,'THREE PHASES / GRAND PRIZE $50,000');audio.play('warning');spawnPickup(dv('room.house.gun','rocket'),225,326,30);spawnPickup('laser',735,326,30);spawnPickup('shield',480,446,30);}
function wipeCapacity(){return currentPerk()==='A'?dv('ability.wipeCapacity',1):0;}
function detonateWipe(){if(state.mode!=='play'||state.lives<=0||p.deadT>0||state.phase==='transition')return false;if(isHalo())hState().grenades=[];if(circuit&&['combat','boss','bossIntro'].includes(state.phase))roomRecord().wipes++;recordBump('wipes');state.nukeCD=dv('ability.wipeCooldown',.8);enemyBullets=[];hazards=[];explosions.push({x:p.x,y:p.y,r:1000,t:0,max:.8,color:C.cyan,shock:true});for(const e of enemies){e.spawn=0;damageEnemy(e,isGauntlet()&&e.type==='gWarden'?dv('ability.wipeBossDamage',95):coop.running?Math.max(30,e.hp+1):dv('ability.wipeDamage',30),true,'nuke');}enemies=enemies.filter(e=>!e.dead);if(boss&&!boss.dead&&state.phase==='boss')damageBoss(dv('ability.wipeBossDamage',95));p.invuln=Math.max(p.invuln,dv('ability.wipeProtection',1.1));state.flash=.2;state.shake=10;audio.play('nuke');audio.say('nuke',true);state.caption='Bingo! Screen cleared.';state.captionT=3;floatText('SCREEN WIPE!',p.x,p.y-35,C.cyan,2);updateHUD(true);return true;}
function useNuke(fromPickup=false){if(!fromPickup&&(arcadeInputBlocked()||p.rollT>0))return false;if(state.mode!=='play'||state.lives<=0||p.deadT>0||state.phase==='transition'||(!fromPickup&&state.nukeCD>0))return false;if(fromPickup===true){if(wipeCapacity()>0&&state.nukes<wipeCapacity()){state.nukes++;audio.play('power');floatText('WIPE STORED',p.x,p.y-35,C.cyan,1.4);state.caption='Wipe stored. Press Space to use it.';state.captionT=3;updateHUD(true);return true;}return detonateWipe();}if(currentPerk()!=='A'||state.nukes<=0)return false;state.nukes--;return detonateWipe();}
function throwEquippedWeapon(){if(currentPerk()!=='B'||!p.storedWeapon||p.vehicle||p.deadT>0||state.mode!=='play')return false;const thrown=p.weapon,stored=p.storedWeapon,storedT=p.storedWeaponT,storedMax=p.storedWeaponMax||weaponTime(),a=p.aim??-Math.PI/2,m=playerMuzzle(),speed=dv('ability.throwSpeed',520);bullets.push({owner:p.pid??0,x:m.x,y:m.y,px:m.x,py:m.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,angle:a,type:'tossed',weaponKind:thrown,t:dv('ability.throwLife',.95),r:10,damage:dv('ability.throwDamage',9)*(1+bonusValue('damage')),dead:false,hitIds:new Set()});p.weapon=stored;p.weaponT=storedT;p.weaponMax=storedMax;p.storedWeapon=null;p.storedWeaponT=0;p.storedWeaponMax=0;p.fireT=.12;audio.play('power');floatText('THROW + SWAP',p.x,p.y-33,WEAPONS[p.weapon].color,1.2);updateHUD(true);return true;}
function activateLongPull(){if(currentPerk()!=='C'||state.mode!=='play'||state.pullCD>0||p.deadT>0)return false;state.pullT=dv('ability.pullFlash',PERK_PULL_FLASH);state.pullCD=dv('ability.pullCooldown',PERK_PULL_COOLDOWN);state.pullReadyT=0;const pulled=[];for(const item of pickups){if(item.collected||item.t<=0||dist(item,p)>dv('ability.pullRange',PERK_PULL_RANGE))continue;pulled.push(item);spark(item.x,item.y,C.cyan,4,70);item.x=p.x;item.y=p.y;collect(item);}pickups=pickups.filter(i=>!i.collected);audio.play('power');floatText(pulled.length?'PULL! ×'+pulled.length:'PULL!',p.x,p.y-32,C.cyan,1.05);state.caption=pulled.length?pulled.length+' item'+(pulled.length===1?'':'s')+' pulled in.':'Nothing in pull range.';state.captionT=1.8;updateHUD(true);return true;}
function canUsePerkAction(){
 if(!startingPerksEnabled()||state.mode!=='play'||state.lives<=0||p.deadT>0)return false;
 if(arcadeInputBlocked())return false;
 if(currentPerk()==='H')return !p.vehicle&&!p.xLeap&&!(p.rollCD>0||p.rollT>0)&&['combat','boss','bossIntro','bonus','bonusEnd','secretBonus','exit','intermission','secretExit','victoryExit'].includes(state.phase);
 if(currentPerk()==='A')return state.phase!=='transition'&&state.nukes>0&&state.nukeCD<=0;
 if(currentPerk()==='B')return isHalo()?state.phase==='combat'&&!!p.hGuns&&!(p.hThrowCD>0||p.hSwapCD>0):!p.vehicle&&!!p.storedWeapon;
 return currentPerk()==='C'&&state.pullCD<=0&&state.phase!=='transition';
}
function usePerkAction(){if(coop.running&&state.lives<=0)return coopClaimLife();if(!canUsePerkAction())return false;if(coop.running&&coop.role==='client')return coopAction('perk');if(currentPerk()==='H')return activateTacticalRoll();if(isHalo()&&currentPerk()==='B')return hThrowSwap();if(currentPerk()==='A')return useNuke(false);if(currentPerk()==='B')return throwEquippedWeapon();if(currentPerk()==='C')return activateLongPull();return false;}
function activateTacticalRoll(){
 if(!canUsePerkAction()||currentPerk()!=='H')return false;
 const v=coop.running&&p.pid!==coop.myId?coopInputFor(p):inputVector(false);
 p.rollAim=Math.hypot(v.mx,v.my)>.1?Math.atan2(v.my,v.mx):p.aim;
 p.rollT=TACTICAL_ROLL_SECONDS;p.rollCD=TACTICAL_ROLL_COOLDOWN;p.xVX=p.xVY=0;
 audio.play('click');updateHUD(true);return true;
}
function drawTacticalRoll(g,q){
 if(!(q.rollT>0)||q.deadT>0)return false;
 const color=isPaint()?'#29dac9':coop.running?COOP_COLORS[q.pid]:'#ffcf32';
 g.save();g.translate(q.x,q.y);g.rotate(q.rollAim||0);
 for(let i=3;i>0;i--){g.globalAlpha=.12*(4-i);g.fillStyle=color;g.beginPath();g.ellipse(-i*10,0,13,10,0,0,TAU);g.fill();}
 g.globalAlpha=1;g.rotate((1-q.rollT/TACTICAL_ROLL_SECONDS)*TAU*1.5);
 g.strokeStyle='#11172b';g.lineWidth=3;g.fillStyle=color;g.beginPath();g.ellipse(0,0,14,11,0,0,TAU);g.fill();g.stroke();
 g.fillStyle='#ffe2a8';g.beginPath();g.arc(5,-5,6,0,TAU);g.fill();g.stroke();
 g.strokeStyle='#fff8cf';g.lineWidth=2;g.beginPath();g.arc(0,0,19,.2,4.8);g.stroke();g.restore();return true;
}

// Pickup protection is separate from shield time and short hit protection.
// Vehicle entry protection belongs to the occupied vehicle, not to the player.
function timedProtection(q=p){return Math.max(q.invulnerabilityT||0,q.vehicle?.entryInvulnT||0);}
function grantInvulnerability(){
 const duration=dv('pickup.invulnerabilitySeconds',INVULNERABILITY_SECONDS);
 p.invulnerabilityT=Math.max(p.invulnerabilityT||0,duration);
 p.invulnerabilityMax=Math.max(p.invulnerabilityT, duration, .001);
 return p.invulnerabilityT;
}
function updateTimedProtection(dt){
 const before=p.invulnerabilityT||0;
 const left=before-dt;p.invulnerabilityT=left>1e-7?left:0;
 if(p.vehicle){const left=(p.vehicle.entryInvulnT||0)-dt;p.vehicle.entryInvulnT=left>1e-7?left:0;}
 if(before>0&&p.invulnerabilityT===0&&p.deadT<=0){
  floatText('INVULNERABILITY ENDED',p.x,p.y-42,C.gold,1);
  audio.play('shield');
  if(!coop.running||p.pid===coop.myId)$('a11yStatus').textContent='Invulnerability ended.';
 }
}
function drawProtectionStar(g,x,y,r,color=C.gold){
 g.save();g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.44:r;const px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;if(i)g.lineTo(px,py);else g.moveTo(px,py);}
 g.closePath();g.fillStyle=color;g.globalAlpha*=.2;g.fill();g.globalAlpha=Math.min(1,g.globalAlpha*5);g.strokeStyle=color;g.lineWidth=1.7;g.lineJoin='round';g.stroke();g.restore();
}
function drawTimedProtection(g,q,neon=false){
 if(q.deadT>0)return;
 const pickup=q.invulnerabilityT||0,entry=q.vehicle?.entryInvulnT||0;
 if(pickup<=0&&entry<=0)return;
 const x=q.x,y=q.y+(neon?0:q.vehicle?-5:-3),r=q.vehicle?(q.vehicle.type==='helicopter'?44:37):(neon?25:29);
 g.save();g.globalCompositeOperation=neon?'lighter':'source-over';
 const drawArc=(seconds,max,radius,color)=>{
  const fraction=clamp(seconds/Math.max(max,.001),0,1);
  g.globalAlpha=.07;g.fillStyle=color;g.beginPath();g.arc(x,y,radius,0,TAU);g.fill();
  g.globalAlpha=.28;g.strokeStyle=color;g.lineWidth=1;g.stroke();
  g.globalAlpha=.95;g.lineWidth=2.5;g.beginPath();g.arc(x,y,radius,-Math.PI/2,-Math.PI/2+TAU*fraction);g.stroke();
 };
 if(entry>0)drawArc(entry,q.vehicle.entryInvulnMax||VEHICLE_ENTRY_PROTECTION_SECONDS,r+(pickup>0?5:0),C.cyan);
 if(pickup>0){
  drawArc(pickup,q.invulnerabilityMax||INVULNERABILITY_SECONDS,r,C.gold);
  const turn=fx?clock*.9:0;
  for(let i=0;i<4;i++){const a=turn+i*TAU/4;drawProtectionStar(g,x+Math.cos(a)*r,y+Math.sin(a)*r,3.4,'#ffe9a8');}
 }
 g.restore();
}
function drawInvulnerabilityPickup(g,x,y){
 g.save();g.globalAlpha=.13;g.fillStyle=C.gold;g.beginPath();g.arc(x,y,25,0,TAU);g.fill();g.globalAlpha=1;
 g.fillStyle='#17252e';g.fillRect(x-17,y-17,34,34);g.strokeStyle=C.gold;g.lineWidth=2;g.strokeRect(x-16,y-16,32,32);
 drawProtectionStar(g,x,y,11);pxText('INVULN',x,y+23,1,C.gold,'center');g.restore();
}

function spawnPickup(type,x,y,ttl=14){if(isHalo()&&state.halo&&WEAPONS[type]){const id={blaster:'assault',spread:'shotgun',rapid:'plasmaRifle',minigun:'assault',laser:'sniper',rocket:'rocket',flame:'needler'}[type];const rack={id:++uid,x:clamp(x,AX(100),AX(861)),y:clamp(y,AY(103),AY(454)),gun:id,t:ttl,dropped:true};state.halo.racks.push(rack);return rack;}const item={id:++uid,type,x:clamp(x,AX(100),AX(861)),y:clamp(y,AY(103),AY(454)),t:ttl,max:ttl,bob:rnd(0,TAU),collected:false};pickups.push(item);return item;}
function supply(type){const a=rnd(0,TAU),d=rnd(75,140);spawnPickup(type,clamp(p.x+Math.cos(a)*d,AX(150),AX(815)),clamp(p.y+Math.sin(a)*d,AY(135),AY(421)),17);}
function collect(item){
 if(arcadeInputBlocked())return;
 if(gCollect(item))return;if(item.collected)return;
 // Do not consume an item during a pause, transition, or death animation.
 if(state.mode!=='title'&&(state.mode!=='play'||p.deadT>0||state.lives<=0||state.phase==='transition'))return;
 if(hCollect(item))return;item.collected=true;const type=item.type;let value=0,label='',col=C.gold,powerup=false;
 recordBump('pickups');if(state.mode==='play'&&p.record&&PRIZES[type]){p.record.prizes[type]=(p.record.prizes[type]||0)+1;recordBump('prizeValue',prizePayout(PRIZES[type].value));}
 state.prizes++;if(circuit&&state.mode==='play')roomRecord().prizes++;
 if(WEAPONS[type]){
  label=pickupSpecialWeapon(type);
  col=WEAPONS[type].color;powerup=true;audio.play('power');state.captionT=4;
  }else if(PRIZES[type]){
   const prize=PRIZES[type];value=prizePayout(prize.value);label=prize.name.toUpperCase()+'  '+money(value);
   if(prize.rare){col=C.pink;hostLine('bigPrizes',true);}else if(!hostLine(pickHost('prizes')))audio.say('prize');
  }else switch(type){
  case'invulnerability':{const seconds=grantInvulnerability();label=seconds>0?'INVULNERABLE / '+seconds.toFixed(1)+'s':'INVULNERABILITY OFF';col=C.gold;powerup=true;audio.play('power');state.caption=seconds>0?'Invulnerable for '+seconds.toFixed(1)+' seconds. Keep moving.':'Invulnerability duration is zero in Dev Mode.';state.captionT=3;if(!coop.running||p.pid===coop.myId)$('a11yStatus').textContent=state.caption;break;}
  case'shield':{const shieldSeconds=dv('player.shieldSeconds',12);p.shield=Math.min(Math.max(20,shieldSeconds),Math.max(p.shield,shieldSeconds));}label='SHIELD UP';col=C.cyan;powerup=true;audio.play('power');break;
  case'nuke':useNuke(true);label='BINGO!';col=C.cyan;break;
  case'heart':state.lives++;label='EXTRA LIFE';col=C.pink;powerup=true;audio.play('power');break;
  case'geom':value=prizePayout(65);col='#a5ff75';break;
  case'cash':value=prizePayout(500);break;
  case'gold':value=prizePayout(1500);break;
 }
 if(powerup)audio.say('powerup',true);
 if(value){addScore(value);if(state.phase==='bonus'||state.phase==='secretBonus')state.bonusValue+=value;audio.play('cash');}
 if(type!=='geom')floatText(label||money(value),item.x,item.y-14,col,label?1:2);if(type==='geom'){for(let i=0;i<3;i++)geoParticle(item.x,item.y,rnd(-30,30),rnd(-30,30),col,.2,.8);}else spark(item.x,item.y,col,8,90);
 if(state.mode==='title')state.prizes=0;
}
function damageEnemy(e,dmg,noDrop=false,kind='normal',owner=p.pid??0){
 if(isXEnemy(e)){xDamageEnemy(e,dmg,noDrop,kind,owner);return;}
 if(isHalo()&&isHEnemy(e)&&kind!=='hRaw'){hDamage(e,dmg,kind,owner,null,noDrop);return;}
 if(e.dead||e.claimable||e.spawn>.34)return;if(rDamageFilter(e,dmg,kind,owner))return;if(tDamageFilter(e,dmg,kind,owner))return;if(gDamageFilter(e,dmg,kind,owner))return;if(isGauntlet()&&e.type==='gWarden'&&dv('gnt.holdKing',false))dmg=Math.min(dmg,Math.max(0,e.hp-.01));if(isGeoEnemy(e)&&geoFrontShield(e,dmg,kind,owner))return;
 if(isGauntlet()&&e.type==='gWarden'&&kind!=='gauntletFinish'&&e.gPhase<3)dmg=Math.min(dmg,Math.max(0,e.hp-e.maxHp*(3-e.gPhase)/3));if(kind==='fire'&&e.type.startsWith('z'))dmg*=1.5;
 floatDamage(e,Math.min(e.hp,dmg));e.hp-=dmg;e.hit=.08;audio.play('hit');
 if(isGeoEnemy(e))geoHit(e,owner);else spark(e.x,e.y-5,VEHICLE_TYPES.includes(e.type)?'#ffd786':e.type.startsWith('z')?'#aabd74':'#b1c6a1',3,70);
 if(e.hp>0){
  // One roll per craft when it first enters the last 1–2 standard-hit band.
  // A lethal shot has no opportunity. A failed roll is never repeated.
  if(VEHICLE_TYPES.includes(e.type)&&!e.claimRolled&&e.hp<=dv('vehicle.band',2)){
   e.claimRolled=true;
   if(state.mode==='play'&&Math.random()<dv('vehicle.chance',.10)){
    e.claimable=true;e.claimT=14;e.lock=false;e.tell=0;e.burnT=0;e.burnDmg=0;e.burnTick=0;
    e.hp=Math.max(1,Math.ceil(e.hp));
    hostLine('boardReady',true);floatText('KEYS INSIDE',e.x,e.y-44,C.cyan,1);audio.play('power');
   }
  }
  return;
 }
 e.dead=true;e.killedBy=kind;e.creditPid=owner;creditEnemy(e);
 if(!noDrop&&e.type!=='rElectrode'&&state.mode==='play'&&Math.random()<dv('pickup.invulnerabilityDrop',.015))spawnPickup('invulnerability',e.x,e.y);
 if(isHalo()&&isHEnemy(e)){hDeath(e,noDrop);return;}if(isRobotron()&&isREnemy(e)){rEnemyDeath(e,noDrop);return;}if(isTilt()&&isTEnemy(e)){tEnemyDeath(e,noDrop);return;}if(isGauntlet()&&isGEnemy(e)){gDeath(e,noDrop,kind,owner);return;}if(isGeoEnemy(e)){geoEnemyDeath(e,noDrop,kind,owner);return;}decal(e.x,e.y,VEHICLE_TYPES.includes(e.type)?1:0);
 if(VEHICLE_TYPES.includes(e.type)){
  explode(e.x,e.y,e.type==='helicopter'?43:39);
  if(!noDrop)spawnPickup(Math.random()<.45?(e.type==='tank'?'rocket':'minigun'):'gold',e.x,e.y);
 }else if(e.type==='mine')explode(e.x,e.y,27,'#ed92b2',true);
 else{
  spark(e.x,e.y,e.type.startsWith('z')?'#99a76b':e.type==='runner'?'#d66874':e.type==='gunner'?'#b092d4':'#a4b68b',8,130);
  if(e.type==='zbrute')spark(e.x,e.y,'#bac27d',14,150);
 }
 if(!noDrop&&!VEHICLE_TYPES.includes(e.type)&&state.mode!=='title'){
  const chance=Math.random();
  if(chance<.035)spawnPickup(randomGun(),e.x,e.y);
  else if(chance<.056)spawnPickup('shield',e.x,e.y);
  else if(chance<.071)spawnPickup('nuke',e.x,e.y);
   else if(chance<.105)spawnPickup(pickPrize(),e.x,e.y);
  else if(chance<.15)spawnPickup('gold',e.x,e.y);
  else if(chance<.31)spawnPickup('cash',e.x,e.y);
 }
}
function enterHousePhase(next){
 if(!boss||boss.dead||next!==boss.phase+1||next>3)return false;
 const b=boss,phaseBreak=dv('boss.phaseBreak',HOUSE_PHASE_BREAK);b.phase=next;b.phaseT=0;b.transitionT=phaseBreak;
 b.tell=0;b.charge=0;b.recovery=0;b.volleyTell=0;b.coreTell=0;b.aimLocks=[];
 b.shotT=next===2?1:.9;b.ringT=1.5;b.mortarT=2.8;b.chargeT=3.8;
 b.sweepAngle=Math.atan2(p.y-b.y,p.x-b.x)+Math.PI/2;b.damageFxT=0;
 // Old attacks cannot carry through a phase change. Health does not refill.
 enemyBullets=[];hazards=[];
 for(const q of coopLiving())q.invuln=Math.max(q.invuln,phaseBreak+.35);
 explode(b.x-36,b.y-24,38,next===2?'#f2b071':'#ff8268',true);
 explode(b.x+34,b.y+17,29,'#f4cf61',true);state.shake=Math.max(state.shake,7);
 const info=HOUSE_PHASES[next-1];
 announce('PHASE '+next+' / '+info.title,
  next===2?'Armor is off. Watch the rotating shots and marked strikes.':'The core is exposed. Step out of the ram path. Use the gaps in the pulse.',
  next===2?'phase2':'warranty',phaseBreak,info.hint);
 audio.play('warning');return true;
}
function damageBoss(dmg){
 if(!boss||boss.dead||state.phase!=='boss'||boss.transitionT>0||!Number.isFinite(dmg)||dmg<=0)return;
 const b=boss,before=b.hp,boundary=b.phase<3?b.maxHp*(3-b.phase)/3:0;
 // One hit cannot skip an entire attack phase, even with four players.
 b.hp=Math.max(boundary+(dv('boss.hold',false)?.01:0),b.hp-dmg);floatDamage(b,before-b.hp);b.hit=.075;audio.play('hit');
 if(b.phase<3&&b.hp<=boundary+.000001){enterHousePhase(b.phase+1);return;}
 if(b.hp<=0){
  b.hp=0;b.dead=true;b.deathT=0;state.phase='bossDeath';state.phaseT=0;
  // Capture eligibility before the jackpot can award an extra life.
  roomRecord().livesAtDefeat=coop.running?Math.min(...coop.players.filter(q=>q.connected).map(coopLife)):state.lives;
  b.tell=0;b.charge=0;b.coreTell=0;b.volleyTell=0;b.transitionT=0;
  enemyBullets=[];hazards=[];enemies.forEach(e=>{e.dead=true;});enemies=[];
  for(const q of coopLiving())q.invuln=Math.max(q.invuln,30);
  announce('THE HOUSE IS DOWN!','You broke the bank! The lawyers are on their way.','win',3.5);audio.crowd();state.shake=12;
 }
}
function hurtPlayer(q){if(coop.running)coopWith(q,()=>hitPlayer());else hitPlayer();}
function hitPlayer(amount=25){
 if(p.rollT>0||arcadeInputBlocked())return;
 // Count real impacts, including armor/shields, once. Protection and Halo's
 // recursive fatal-hit callback must not charge a second challenge hit.
 if(circuit&&!roomRecord().cleared&&state.mode==='play'&&state.lives>0&&p.deadT<=0&&
  p.invuln<=0&&timedProtection(p)<=0&&!dv('player.god',false)&&!p.hDying&&amount>0&&
  ['combat','boss','intro','bossIntro'].includes(state.phase)&&(!isHalo()||state.phase==='combat'&&hState().ready<=0))roomRecord().damageHits++;
 if(hAbsorbHit(amount))return;if(gAbsorbHit(amount))return;if(dv('player.god',false))return;if(state.mode==='title'||p.invuln>0||timedProtection(p)>0||p.deadT>0||!['combat','boss','intro','bossIntro'].includes(state.phase))return;if(p.vehicle){audio.play('hit');p.vehicle.hit=.08;state.shake=Math.max(state.shake,4);spark(p.x,p.y,C.gold,12,150);if(--p.vehicle.hp>0){p.invuln=.6;return;}leaveVehicle(true);return;}if(p.shield>0){p.shield=0;p.invuln=1.2;explode(p.x,p.y,48,C.cyan,true);audio.play('shield');floatText('SHIELD BROKEN',p.x,p.y-28,C.cyan,1);for(const e of enemies)if(dist(e,p)<65)damageEnemy(e,3,true);return;}state.lives--;p.rollT=0;p.inkOriginal=null;p.themeOriginal=null;if(isX())xPlayerDeath(p);state.deathTotal++;if(isRobotron()&&rState())rState().chain=0;recordBump('deaths');p.lifeMs=0;p.invulnerabilityT=0;if(circuit)roomRecord().deaths++;state.chain=0;state.mult=1;state.chainT=0;p.deadT=.85;p.invuln=dv('player.respawnInvuln',3.8);resetWeaponInventory();p.hOriginal=null;state.freeze=.12;state.flash=.13;state.shake=8;explode(p.x,p.y,45,'#a9f5cf',true);audio.play('death');audio.say('death',true);floatText('CONTESTANT DOWN',p.x,p.y-25,C.pink,2);for(const e of enemies)if(dist(e,p)<90)damageEnemy(e,20,true);enemyBullets=enemyBullets.filter(b=>dist(b,p)>155);state.caption=state.lives>0?'Walk it off. Your contract is not done yet.':'A brief pause for a new contestant.';state.captionT=4;if(state.lives<=0&&!coop.running){state.deathWait=1.1;}updateHUD(true);}
function endRun(won){state.mode='end';state.win=won;recordCheckpoint();void recordSync();state.caption=won?'Broadcast complete. The grand prize is yours.':'Signal lost. Use a free credit to return to this room.';state.captionT=999;clearInputs();if(won){audio.stopVoice();audio.say('win',true);}else audio.finishDeathVoice();const newBest=!geoPractice&&!dev.active&&!state.devTest&&state.score>best;if(newBest){best=state.score;save();}$('endEyebrow').textContent=won?'BROADCAST COMPLETE':'SIGNAL LOST';$('endHeading').textContent=won?'YOU BROKE THE BANK.':'OFF THE AIR.';$('endScore').textContent=money(state.score);$('endKills').textContent=state.kills;$('endPrizes').textContent=state.prizes;$('endTime').textContent=timeString(state.t);$('endRankLabel').textContent=won?'SHOW RATING':'THE SHOW IS NOT OVER';$('endRank').textContent=won?(state.usedContinues>0?'B · CROWD FAVORITE':state.deathTotal<3?'S · PRIME TIME':'A · MAIN EVENT'):(state.continues+' FREE CREDIT'+(state.continues===1?'':'S')+' LEFT');$('continueBtn').style.display=!won&&state.continues>0?'flex':'none';$('continueBtn').textContent='BACK ON AIR · '+state.continues+' CREDIT'+(state.continues===1?'':'S');$('againBtn').textContent=won?'PLAY AGAIN':'NEW CONTESTANT';$('againBtn').className=won||state.continues<=0?'primary':'secondary';$('endNote').textContent=newBest?(storageOK?'NEW HIGH SCORE · Saved on this device.':'NEW HIGH SCORE · Saved for this session only.'):won?'All prizes are fictional. The glory is real.':'Continue from this room, or start a new run.';setOverlay('endOverlay');$('a11yStatus').textContent=(won?'You won. ':'Game over. ')+'Total winnings: '+money(state.score);updateHUD(true);if(geoPractice){$('endEyebrow').textContent='WARS OF GEOMETRY TEST';$('endHeading').textContent=won?'GRID CLEARED.':'TRY ANOTHER LINE.';$('endNote').textContent='Practice only. Scores and player records were not saved.';$('againBtn').textContent='PLAY THE FULL SHOW';$('endRankLabel').textContent='ROOM TEST';$('endRank').textContent='NO RECORD SAVED';}}
function continueGame(){if(state.mode!=='end'||state.win||state.continues<=0)return;audio.stopVoice();state.continues--;state.usedContinues++;roomRecord().continues++;state.mode='play';state.lives=3;state.deathWait=0;p.vehicle=null;p.r=10;p.deadT=0;p.outSince=null;grantInvulnerability();p.invuln=4;p.shield=6;resetWeaponInventory('spread');state.nukes=selectedPerk()==='A'?state.nukes:0;p.x=480;p.y=408;enemies=enemies.filter(e=>(isGauntlet()&&['gGenerator','gWarden'].includes(e.type))||(isX()&&X_BOSSES.includes(e.type))||dist(e,p)>160);if(isGauntlet()){p.gHP=p.gHPMax;Object.assign(p,gSafe(p.x,p.y,p.r));}if(isHalo()){hPlayerInit(p,true);Object.assign(p,hSafe(p.x,p.y,p.r));}if(isX())xRescuePlayer(p);enemyBullets=[];hazards=[];clearInputs();audio.init();announce('BACK ON AIR!','Our next contestant looks strangely familiar.','luckNeed',2);setOverlay(null);canvas.focus({preventScroll:true});updateHUD(true);}
function firePlayer(a,demo=false){
 if(!demo&&(p.rollT>0||arcadeInputBlocked()))return;
 if(isPaint())return inkFire(a,demo);
 if(currentPerk()!=='E'||isHalo()||p.vehicle||!p.weaponSlots?.length)return fireSinglePlayer(a,demo);
 for(const slot of p.weaponSlots){if(slot.fireT>0)continue;p.weapon=slot.type;p.fireT=0;fireSinglePlayer(a,demo);slot.fireT=p.fireT;}
 syncTripleLoadout();
}
function weaponBaseDamage(type){return dv('weapon.'+type+'.baseDamage',WEAPONS[type].damage);}
function weaponLevelDamageScale(type,level){return type==='rocket'?1+.25*(level-1):1;}
function fireSinglePlayer(a,demo=false){
 if(p.fireT>0||p.deadT>0)return;if(isHalo()){hFire(a);return;}if(isRobotron()&&(rState().stage!=='wave'||rState().ready>0))return;if(isRobotron()&&!p.vehicle&&p.weapon==='blaster'){rFire(a,demo);return;}if(isGauntlet()&&!p.vehicle&&p.weapon==='blaster'){gFire(a,demo);return;}
 const type=p.vehicle?VEHICLE_STATS[p.vehicle.type].gun:p.weapon,w=WEAPONS[type],level=specialistLevel(p,type);
 const power=(1+bonusValue('damage'))*dv('player.damage',1)*dv('weapon.'+type+'.damage',1);
 const damage=weaponBaseDamage(type)*weaponLevelDamageScale(type,level)*power;
 p.fireT=dv('weapon.'+type+'.interval',w.rate)/(1+bonusValue('rate'))/specializationScale(type)/dv('player.fireRate',1);p.aim=a;
 const cx=Math.cos(a),cy=Math.sin(a),muzzle=playerMuzzle();if(isX())xWeaponFire(type,a);
 if(type==='minigun'){
  // Hitscan: find the first ray/circle intersection and apply damage now.
  // The short line below is only a flash. There is no projectile entity.
  const dx=cx,dy=cy;
  // Test from the weapon origin, not past nearby enemies at the barrel tip.
  const origin=muzzle;
  const range=dv('weapon.minigun.range',0);
  const pierced=new Set();for(let n=0;n<level;n++){
  let nearest=rayWallDistance(origin.x,origin.y,dx,dy),target=null;
  if(range>0)nearest=Math.min(nearest,range);
  for(const e of enemies){
   if(e.dead||e.claimable||e.spawn>.34||pierced.has(e))continue;
   const t=rayCircle(origin.x,origin.y,dx,dy,e.x,e.y,e.r+2);
   if(t!==null&&t<nearest){nearest=t;target=e;}
  }
  if(isGeoRoom())for(const e of enemies){if(e.dead||e.type!=='geoSnake'||e.spawn>0||!e.geoTail)continue;for(let i=3;i<e.geoTail.length;i++){const q=e.geoTail[i],t=rayCircle(origin.x,origin.y,dx,dy,q[0],q[1],5);if(t!==null&&t<nearest){nearest=t;target=null;}}}
  if(boss&&!boss.dead&&state.phase==='boss'){
   const t=rayCircle(origin.x,origin.y,dx,dy,boss.x,boss.y,boss.r);
   if(t!==null&&t<nearest){nearest=t;target=boss;}
  }
  if(isGauntlet()&&dv('gnt.breakableFood',true))for(const item of pickups)if(item.type==='gFood'&&!item.collected){const t=rayCircle(origin.x,origin.y,dx,dy,item.x,item.y,10);if(t!==null&&t<nearest){nearest=t;target=item;}}
  if(isRobotron())for(const shot of enemyBullets)if(!shot.dead){const d=rayCircle(origin.x,origin.y,dx,dy,shot.x,shot.y,shot.r+2);if(d!==null&&d<nearest){nearest=d;target=shot;}}
  if(isTilt())for(const ball of tState().balls)if(ball.held<0){const d=rayCircle(origin.x,origin.y,dx,dy,ball.x,ball.y,ball.r+2);if(d!==null&&d<nearest){nearest=d;target=ball;}}
  const start={x:origin.x+dx*Math.min(19,nearest),y:origin.y+dy*Math.min(19,nearest)};
  const end={x:origin.x+dx*nearest,y:origin.y+dy*nearest};
  if(isX())xRayImpact(origin,end,damage);
   if(target){if(isRobotron()&&enemyBullets.includes(target)){rClearShot(target);}else if(isTilt()&&tState().balls.includes(target)){target.vx+=dx*dv('tilt.shotImpulse',140)*.55;target.vy+=dy*dv('tilt.shotImpulse',140)*.55;target.owner=p.pid??0;target.charge=Math.min(3,target.charge+.08);}else if(target.type==='gFood')gBreakFood(target);else if(target===boss)damageBoss(damage);else damageEnemy(target,damage);if(!demo)state.hits++;spark(end.x,end.y,'#fff2b0',4,115);}
  else spark(end.x,end.y,'#e6cc80',2,75);
  shotLines.push({x:start.x,y:start.y,ex:end.x,ey:end.y,t:.055,max:.055,color:'#f6e3a0'});
  if(shotLines.length>12)shotLines.shift();
  if(!target||!enemies.includes(target))break;pierced.add(target);
  }
  if(!demo){state.shots++;recordBump('shots');}
 }else if(type==='flame'){
  const reach=dv('weapon.flame.range',172)*(1+.25*(level-1))*(1+bonusValue('specialization')),halfAngle=dv('weapon.flame.angle',.34)*(1+.15*(level-1));
  for(const e of enemies){
   if(e.dead||e.claimable||e.spawn>.34)continue;
   const dx=e.x-muzzle.x,dy=e.y-muzzle.y,d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
   const off=Math.atan2(Math.sin(angle-a),Math.cos(angle-a));
   if(d<reach+e.r&&Math.abs(off)<halfAngle+Math.asin(Math.min(1,e.r/Math.max(d,1)))&&(!isGauntlet()||gVisible(muzzle,e))&&(!isX()||xVisible(muzzle,e))){
    e.burnT=dv('weapon.flame.burn',1.65)*(1+.25*(level-1));const burn=dv('weapon.flame.burnDamage',w.burnDamage)*power*dv('weapon.flame.burnPower',1);if(burn>=e.burnDmg)e.burnOwner=p.pid??0;e.burnDmg=Math.max(e.burnDmg,burn);
    damageEnemy(e,damage,false,'fire');if(!demo)state.hits++;
   }
  }
  if(boss&&!boss.dead&&state.phase==='boss'){
   const d=dist(muzzle,boss),angle=Math.atan2(boss.y-muzzle.y,boss.x-muzzle.x);
   if(d<reach+boss.r&&Math.abs(Math.atan2(Math.sin(angle-a),Math.cos(angle-a)))<halfAngle+Math.asin(Math.min(1,boss.r/Math.max(d,1)))){damageBoss(dv('weapon.flame.bossDamage',w.bossDamage)*power);if(!demo)state.hits++;}
  }
  if(isGauntlet()&&dv('gnt.breakableFood',true))for(const item of pickups)if(item.type==='gFood'&&!item.collected&&gVisible(muzzle,item)){const dx=item.x-muzzle.x,dy=item.y-muzzle.y,off=Math.atan2(Math.sin(Math.atan2(dy,dx)-a),Math.cos(Math.atan2(dy,dx)-a));if(Math.hypot(dx,dy)<reach+10&&Math.abs(off)<halfAngle+.05)gBreakFood(item);}
  if(isRobotron())for(const shot of enemyBullets)if(!shot.dead&&dist(shot,muzzle)<reach+shot.r){const sa=Math.atan2(shot.y-muzzle.y,shot.x-muzzle.x);if(Math.abs(Math.atan2(Math.sin(sa-a),Math.cos(sa-a)))<halfAngle+.1)rClearShot(shot);}
  if(isTilt())for(const ball of tState().balls)if(ball.held<0&&dist(ball,muzzle)<reach+ball.r){const a2=Math.atan2(ball.y-muzzle.y,ball.x-muzzle.x);if(Math.abs(Math.atan2(Math.sin(a2-a),Math.cos(a2-a)))<halfAngle+.1){ball.vx+=cx*70;ball.vy+=cy*70;ball.charge=Math.min(3,ball.charge+.18);ball.owner=p.pid??0;}}
  for(let i=0;i<7;i++){
   const off=rnd(-halfAngle,halfAngle),v=rnd(300,410)*reach/172,life=rnd(.28,.43);
   flames.push({x:muzzle.x+cx*22,y:muzzle.y+cy*22,vx:Math.cos(a+off)*v,vy:Math.sin(a+off)*v,t:life,max:life,size:rnd(5,10),seed:Math.random()});
  }
  if(flames.length>160)flames.splice(0,flames.length-160);
  if(!demo){state.shots++;recordBump('shots');}
 }else{
  const shot=(angle,side=0)=>{
   const c=Math.cos(angle),s=Math.sin(angle),speed=dv('weapon.'+type+'.speed',type==='rocket'?410:type==='laser'?880:680);
   bullets.push({owner:p.pid??0,x:muzzle.x+cx*19-cy*side,y:muzzle.y+cy*19+cx*side,px:muzzle.x,py:muzzle.y,vx:c*speed,vy:s*speed,angle,type,t:dv('weapon.'+type+'.life',1.7),r:type==='rocket'?5:type==='laser'?3*(1+bonusValue('specialization')):3,damage,blastScale:type==='rocket'?Math.sqrt(1+bonusValue('specialization')):undefined,weaponLevel:level>1?level:undefined,dead:false,hitIds:new Set()});
   if(!demo){state.shots++;recordBump('shots');}
  };
  if(type==='spread'){const n=dv('weapon.spread.pellets',5)+2*(level-1)+extraSpreadPellets(),half=dv('weapon.spread.angle',.26);for(let i=0;i<n;i++)shot(a+(n===1?0:(i/(n-1)*2-1)*half));}
  else if(type==='rapid'){for(let i=0;i<level;i++)shot(a+rnd(-.025,.025),level===1?(state.shots%2?4:-4):(i-(level-1)/2)*8);}
  else if(type==='laser'){for(let i=0;i<level;i++)shot(a,(i-(level-1)/2)*10);}
  else shot(a);
 }
 if(p.vehicle){p.vehicle.aim=a;p.vehicle.flash=.06;}
 if(!demo)audio.play(type==='minigun'?'minigun':type==='flame'?'flame':type==='rocket'?'rocket':type==='laser'?'laser':'shot');
 spark(muzzle.x+cx*26,muzzle.y+cy*26,w.color,type==='flame'?1:2,60);
}
// Branching broadcast circuit. Travel requires a physical door crossing.
const ENCOUNTERS={
 geometry:{seconds:75,target:[14,36],cap:88,burst:4,interval:.91},
 money:{seconds:45,target:[16,30],cap:58,burst:4,interval:.80},
 motor:{seconds:60,target:[22,38],cap:68,burst:4,interval:.82},
 dead:{seconds:60,target:[32,52],cap:92,burst:6,interval:.76},
 rotor:{seconds:75,target:[24,42],cap:74,burst:4,interval:.84},
 cross:{seconds:75,target:[24,42],cap:74,burst:4,interval:.85},
 furnace:{seconds:80,target:[32,54],cap:94,burst:6,interval:.78},
 last:{seconds:90,target:[34,58],cap:100,burst:6,interval:.76},
 fanclub:{seconds:45,target:[16,28],cap:54,burst:4,interval:.85},
 garage:{seconds:50,target:[18,32],cap:60,burst:4,interval:.85},
 coldstore:{seconds:50,target:[24,42],cap:78,burst:5,interval:.84},
 hangar:{seconds:60,target:[20,36],cap:64,burst:4,interval:.86},
 offcamera:{seconds:60,target:[18,34],cap:60,burst:4,interval:.90},
 coldfeed:{seconds:65,target:[26,44],cap:80,burst:5,interval:.78},
 sponsors:{seconds:75,target:[28,48],cap:86,burst:5,interval:.78}
};
const BOSS_REINFORCEMENT_SECONDS=90;
function startEncounter(id){
 const profile=devProfile(id),plan=roomSpawnPlan(id);
 state.encounter={id,elapsed:0,duration:profile.seconds,pending:[],warningT:0,closed:false,surge:false,target:profile.target[0]};
 if(plan?.mode==='layout'){state.encounter.duration=0;state.encounter.closed=true;}
 if(plan?.mode==='schedule'){state.encounter.next=plan.waves.map(w=>w.at);state.encounter.queue=[];}
 state.spawnT=plan?.startDelay??.12;
}
function incomingSeconds(){const wave=state.encounter;return wave?Math.max(0,Math.ceil(wave.duration-wave.elapsed)):0;}
function hostileCount(){return enemies.reduce((n,e)=>n+(!e.dead&&!e.claimable?1:0),0);}
function encounterDoor(index){
 const pattern=roomDef().pattern||[0,1,2,3],plan=roomSpawnPlan();
 let side=pattern[plan?.doorMode==='random'?irnd(0,pattern.length-1):Math.floor(index/(plan?.doorBatch||1))%pattern.length];
 // Keep the room's door pattern. Use another allowed door near a camping player.
 if(plan?.avoidPlayer!==false&&pattern.length>1&&dist(p,doors[side])<92){
  const other=pattern.filter(s=>dist(p,doors[s])>=150);
  if(other.length)side=other[index%other.length];
 }
 return side;
}
function updateEncounter(dt){
 const wave=state.encounter;if(!wave||wave.closed)return;
 if(dv('spawn.stop',false))return;const profile=devProfile(wave.id),plan=roomSpawnPlan(wave.id);
 if(!dv('spawn.freezeClock',false))wave.elapsed=Math.min(wave.duration,wave.elapsed+dt);
 if(plan?.mode==='schedule'){roomScheduleStep(wave,plan);return;}
 // Do not carry a delayed spawn past the deadline. Surviving enemies still must be killed.
 if(wave.elapsed>=wave.duration-1e-7){
  wave.elapsed=wave.duration;wave.closed=true;wave.pending=[];
  state.caption='No more arrivals. Clear the remaining enemies, then use a door.';state.captionT=4;
  floatText('LAST ENEMIES',480,210,C.gold,1);return;
 }
 const progress=wave.elapsed/wave.duration;
 wave.surge=dv('spawn.surge',plan?.surge??true)&&(wave.elapsed%12>=8||wave.duration-wave.elapsed<=10);
 wave.target=Math.round(profile.target[0]+(profile.target[1]-profile.target[0])*progress)+(wave.surge?6:0);
 let live=hostileCount();
 if(wave.pending.length){
  wave.warningT-=dt;
  if(wave.warningT>0)return;
  const batch=wave.pending;wave.pending=[];
  for(const item of batch){
   if(live>=profile.cap)break;
   spawnEnemy(chooseRoomEnemy(wave.id,state.spawned-(wave.initialCount||0)),item.side);state.spawned++;live++;
  }
  return;
 }
 state.spawnT-=dt;
 // Refill a depleted room promptly. Never exceed the room's active-enemy cap.
 if(plan?.adaptivePace!==false&&live<wave.target*.55)state.spawnT=Math.min(state.spawnT,.14/dv('spawn.rate',1));
 if(state.spawnT>0)return;
 if(live>=profile.cap){state.spawnT=.20;return;}
 const amount=Math.min(profile.cap-live,profile.burst+(wave.surge?2:0)+(plan?.adaptivePace!==false&&live<wave.target*.55?2:0));
 for(let i=0;i<amount;i++){
  const side=encounterDoor(state.spawned-(wave.initialCount||0)+i);wave.pending.push({side});
  // Door warning comes before every group, not after the enemies appear.
  doors[side].warn=Math.max(doors[side].warn,dv('spawn.warning',plan?.warning??.5)+.1);doors[side].timer=Math.max(doors[side].timer,dv('spawn.warning',plan?.warning??.5)+.4);
 }
 wave.warningT=dv('spawn.warning',plan?.warning??.5);
 const pace=plan?.adaptivePace===false?1:live<wave.target?.60:live>wave.target*1.30?1.30:1;
 state.spawnT=profile.interval*pace;
}
// Secret challenges are deterministic and judged once, when the parent room clears.
// Room totals belong to the team; deaths, wipes and continues always fail the attempt.
// Arcade presentation uses simulation time: opening cards freeze combat and all
// personal cooldowns. The host owns their timing and the contestant entrance.
const ARCADE_RULES={
 powder:{action:'PLANT A BOMB',steps:['T: plant. Shoot the fuse.','Chain blasts open 3 magazines.','Bomb the Foreman. Leave an escape route.']},
 haunted:{action:'TETHER A SPIRIT',steps:['Shoot until a spirit glows.','T: tether. Aim to swing it.','Drag it onto a trap. Capture 9.']},
 paint:{action:'MAKE YOUR MARK',steps:['Ink weapons paint teal escape routes.','Hold each painted press for 4 seconds.','T: Squid Roll. Ink beneath the boss.']},
 drift:{action:'THRUST. COAST. BRAKE.',steps:['Shoot wreckage to release salvage.','Carry 3. Deliver 12 to the centre.','T: brake and pull salvage closer.']},
 train:{action:'JUMP THE CARRIAGES',steps:['Aim at the next train roof.','T: vault onto that carriage.','Recover 3 mail bags. Stay on the roofs.']},
 gauntlet:{action:'BREAK THE DUNGEON',steps:['Destroy 4 monster generators.','Take 2 keys to the gold gate.','T: potion. Save food for healing.']},
 tilt:{action:'CATCH. AIM. LAUNCH.',steps:['T: catch a nearby steel ball.','Aim, then T again to launch.','Balls break targets and the open core.']},
 robotron:{action:'SAVE THE HUMANS',steps:['Touch humans before robots reach them.','Rescues charge your T: EMP.','Clear 5 waves. Hulks cannot be killed.']},
 halo:{action:'CAPTURE THE RELAYS',steps:['Stand at 3 relays to capture them.','T: grenade. X: swap. R: reload.','Break shields, then fire. Use cover.']},
 geometry:{action:'READ THE SHAPES',steps:['Shoot snake heads. Flank red shields.','Black holes pull enemies into chains.','Survive 75 seconds, then clear the grid.']}
};
const arcadeLocal={card:null,lastCard:'',prompt:null,stage:null};
const CONTESTANT_STAGE=Object.freeze({booths:Object.freeze([156,372,588,804]),spawnY:256,aisleY:410,exitX:1016,hold:.9,speed:300,stagger:.09,duration:4.6});
function arcadeInputBlocked(){return !!state.roomBriefing||state.entrance?.active===true||(state.arcadeInputLock||0)>0;}
function arcadeBeginEntrance(){
 state.entrance={active:true,t:0};state.phase='intro';state.phaseT=0;state.banner=null;
 state.caption='CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.';state.captionT=8;
 $('a11yStatus').textContent='Contestant stage. Four numbered booths. The contestants will run down from their booths and through the door on the right to begin.';
 clearInputs();arcadePositionContestants(0);
}
function arcadeStageSlot(q){return Number.isInteger(q.pid)?clamp(q.pid,0,3):0;}
function arcadePositionContestants(t){
 const team=coop.running?coop.players.filter(q=>q.connected):[p];
 const s=CONTESTANT_STAGE,down=s.aisleY-s.spawnY;
 for(const q of team){
  const slot=arcadeStageSlot(q),elapsed=Math.max(0,t-s.hold-slot*s.stagger),distance=elapsed*s.speed;
  q.x=Math.min(s.exitX,s.booths[slot]+Math.max(0,distance-down));q.y=s.spawnY+Math.min(down,distance);
  q.aim=distance<down?Math.PI/2:0;q.moving=distance>0&&q.x<s.exitX;q.walk=elapsed*13;q.rollT=0;
 }
}
function arcadeEntranceStep(dt){
 const a=state.entrance;a.t+=dt;state.phaseT=a.t;arcadePositionContestants(a.t);
 if(a.t>=CONTESTANT_STAGE.duration){a.active=false;clearInputs();placeAtEntry(3);state.banner=null;startWave(0);touchHintUntil=clock+6;state.arcadeInputLock=.15;}
}
function arcadeShowRules(id){
 // Ordinary circuit rooms and their secrets start without an instruction pause.
 if(!THEMED_ROOMS.has(id)&&!THEMED_ROOMS.has(SECRETS[id]?.parent))return;
 const cfg=roomDef(id);let rule=ARCADE_RULES[id];
 if(!rule&&cfg.kind==='secretBonus')rule={action:'BONUS ROOM!',steps:['Collect as many prizes as you can.','Watch the bonus timer.','When it ends, use the return door.']};
 if(!rule&&cfg.kind==='lounge')rule={action:'TAKE YOUR PRIZES',steps:['This room is safe. Take the prizes.','There is no timer. Collect the supplies.','Leave through the marked return door.']};
 if(!rule)return;
 state.roomBriefing={id,t:0,duration:4.5,action:rule.action,steps:rule.steps};state.banner=null;clearInputs();
 $('a11yStatus').textContent=cfg.name+'. '+rule.action+'. '+rule.steps.join(' ')+'. Combat is paused. Enter or Let\'s go to start.';
}
function arcadeDismissRules(){
 if(!state.roomBriefing)return false;
 if(coop.running&&coop.role==='client')return coopAction('briefing-skip');
 state.roomBriefing=null;state.arcadeInputLock=.18;
 if(isX()&&xData()){xData().ready=0;if(xData().stage==='intro')xData().stage='objective';}
 if(isHalo()&&hState())hState().ready=0;
 clearInputs();canvas.focus({preventScroll:true});arcadeHUD();return true;
}
function arcadeContextPrompt(){
 if(state.mode!=='play'||state.roomBriefing||state.entrance?.active||p.deadT>0||state.lives<=0)return '';
 const key=touch.used?'ROOM ACTION':'T / Y';
 if(isX()&&state.phase==='combat'){
  const x=xData();if(x.stage==='boss')return xBossHint();
  if(x.id==='haunted'){if(p.xTether>=0)return key+': RELEASE · GUIDE THE SPIRIT ONTO A TRAP';if(enemies.some(e=>!e.dead&&e.xWeak>0&&e.xHeld<0&&dist(e,p)<200))return key+': TETHER THE GLOWING SPIRIT';return 'SHOOT TO WEAKEN → TETHER → DRAG TO A TRAP';}
  if(x.id==='train')return key+': JUMP CARRIAGES · AIM AT THE NEXT ROOF';
  if(x.id==='paint'){const pad=x.pads.find(pad=>!pad.done&&dist(p,pad)<56);return pad?'PAINT THIS PRESS · STAY '+Math.max(0,4-pad.progress).toFixed(1)+'s':key+': SQUID ROLL · INK AND HOLD ALL 3 PRESSES';}
  if(x.id==='drift')return key+': BRAKE + PULL · '+(p.xCargo||0)+'/3 SALVAGE';
  if(x.id==='powder')return key+': BOMB · SHOOT THE FUSE · ESCAPE THE CROSS BLAST';
 }
 if(state.phase==='combat')return {tilt:key+': CATCH BALL → AIM → '+key+': LAUNCH',gauntlet:key+': POTION · 4 GENERATORS → 2 KEYS → KING',robotron:key+': EMP · TOUCH HUMANS TO RESCUE',halo:key+': GRENADE · CAPTURE THE 3 RELAYS',geometry:'HIT SNAKE HEADS · FLANK RED SHIELDS'}[circuit.current]||'';
 return '';
}
function arcadeHUD(){
 if(!arcadeLocal.card)return;
 const b=state.roomBriefing,visible=!!b&&state.mode==='play';arcadeLocal.card.hidden=!visible;
 if(visible){
  const signature=JSON.stringify([b.id,b.action,b.steps,touch.used]);
  if(arcadeLocal.lastCard!==signature){arcadeLocal.lastCard=signature;$('arcadeRuleRoom').textContent=roomDef(b.id).name;$('arcadeRuleTitle').textContent=b.action;
   $('arcadeRuleSteps').innerHTML=b.steps.map((s,i)=>'<div class="arcade-rule-step"><b>'+String(i+1).padStart(2,'0')+'</b><span>'+escapeHTML(s.replaceAll('T:',touch.used?'ROOM ACTION:':'T / Y:'))+'</span></div>').join('');
   $('arcadeRuleIcon').innerHTML=menuIcon(b.id);
   $('arcadePerkRule').textContent=startingPerksEnabled(b.id)?'':'STARTING PERKS OFF · EARNED STATS STAY';
  }
  $('arcadeRuleBar').style.transform='scaleX('+clamp(1-b.t/b.duration,0,1)+')';
 }
 const prompt=arcadeContextPrompt();arcadeLocal.prompt.hidden=!prompt;hudText(arcadeLocal.prompt,prompt);
 document.body.classList.toggle('arcade-entrance',!!state.entrance?.active&&state.mode!=='title');
}
function arcadeStageLayout(){
 const portrait=view.h>view.w*1.1,w=portrait?480:960,h=portrait?Math.round(clamp(view.h/view.w*480,620,1120)/2)*2:560;
 return {w,h,portrait,boothW:portrait?84:136,booths:portrait?[76,184,292,400]:CONTESTANT_STAGE.booths,spawnY:portrait?Math.round(h*.39/2)*2:256,aisleY:portrait?Math.round(h*.73/2)*2:410};
}
function arcadeStageScreenPosition(q,layout){
 const s=CONTESTANT_STAGE,slot=arcadeStageSlot(q),x0=layout.booths[slot];
 return q.y<s.aisleY?{x:x0,y:layout.spawnY+(q.y-s.spawnY)/(s.aisleY-s.spawnY)*(layout.aisleY-layout.spawnY)}:{x:x0+(q.x-s.booths[slot])/(s.exitX-s.booths[slot])*(layout.w+32-x0),y:layout.aisleY};
}
function arcadeDrawEntrance(){
 // Draw at the same two-world-unit pixel scale as the game's 16x18 player sprite.
 // Nearest-neighbour compositing keeps the room crisp in portrait and landscape.
 const layout=arcadeStageLayout(),{w,h,booths,spawnY,aisleY,boothW,portrait}=layout,team=coop.running?coop.players.filter(q=>q.connected):[p];
 if(!arcadeLocal.stage)arcadeLocal.stage=document.createElement('canvas');
 const stage=arcadeLocal.stage;if(stage.width!==w/2||stage.height!==h/2){stage.width=w/2;stage.height=h/2;}
 const g=stage.getContext('2d');g.setTransform(.5,0,0,.5,0,0);g.imageSmoothingEnabled=false;
 const r=(x,y,width,height,color)=>rect(x,y,width,height,color,g),text=(label,x,y,size,color,align='center')=>{const left=x-(align==='center'?textWidth(label,size)/2:align==='right'?textWidth(label,size):0);pxText(label,Math.round(left/2)*2,Math.round(y/2)*2,size,color,'left',true,g);};
 const ink='#07121b',blue='#163bc8',bright='#4168f0',pink='#ed2998',gold='#ffdb37',cream='#fff0bd';
 r(0,0,w,h,'#070f29');r(12,12,w-24,h-24,ink);r(18,18,w-36,h-36,blue);r(30,124,w-60,h-158,'#162967');
 for(let y=132;y<h-36;y+=32)for(let x=36;x<w-36;x+=32){r(x,y,30,30,((x+y)/32|0)%2?'#192f77':'#1c3480');r(x,y,30,2,'#294695');}
 // Raised perimeter, squared curtain folds, and a bulb-lit pixel marquee.
 for(const x of [18,w-30]){r(x,24,12,h-50,pink);r(x+4,24,4,h-50,'#a91877');}
 r(30,h-42,w-60,12,ink);r(30,h-42,w-60,4,gold);r(30,122,w-60,10,ink);r(30,122,w-60,4,gold);
 const signW=portrait?392:550,signX=(w-signW)/2;
 r(signX+8,28,signW,96,ink);r(signX,20,signW,96,ink);r(signX+4,24,signW-8,88,gold);r(signX+10,30,signW-20,76,pink);r(signX+16,36,signW-32,64,blue);
 for(let x=signX+14;x<signX+signW-12;x+=24){const lit=(Math.floor(state.phaseT*6)+Math.round(x/24))%4!==0;r(x,24,6,6,lit?cream:'#b98c27');r(x,106,6,6,lit?cream:'#b98c27');}
 text('BIG MONEY',w/2,36,4,gold);text('BIG PRIZES TV',w/2,68,4,gold);
 text('CONTESTANT STAGE',w/2,portrait?162:140,2,cream);
 // Four open-front booths; empty seats remain visible in solo and smaller parties.
 booths.forEach((x,i)=>{
  const occupied=team.some(q=>arcadeStageSlot(q)===i),accent=occupied?(coop.running?COOP_COLORS[i]:C.cyan):'#7088c9',left=x-boothW/2,top=spawnY-62;
  r(left+6,top+10,boothW,108,'#080f30');r(left,top,boothW,102,ink);r(left+6,top+6,boothW-12,94,bright);r(left+12,top+24,boothW-24,78,'#263f91');
  r(left,top,boothW,10,pink);r(left+6,top,boothW-12,4,gold);r(left,top+10,8,96,blue);r(left+boothW-8,top+10,8,96,blue);
  r(left+8,top+20,boothW-16,12,ink);r(left+12,top+22,boothW-24,4,'#778eec');
  r(x-24,top-32,48,26,ink);r(x-22,top-30,44,22,occupied?pink:'#253c81');text('P'+(i+1),x,top-26,2,occupied?gold:'#9caedc');
  // Side consoles leave a clear opening straight down to the common aisle.
  r(left+8,top+46,12,24,ink);r(left+10,top+48,8,6,accent);r(left+10,top+60,4,4,gold);
  r(left+boothW-20,top+46,12,24,ink);r(left+boothW-18,top+48,8,6,pink);r(left+boothW-18,top+60,4,4,cream);
  r(x-18,top+94,36,16,'#263f91');r(left+14,top+102,(boothW-64)/2,4,occupied?gold:'#4760a0');r(x+18,top+102,(boothW-64)/2,4,occupied?gold:'#4760a0');
  if(!occupied)text('OPEN',x,spawnY,2,'#9babd7');
  for(let y=spawnY+68;y<aisleY-28;y+=32){r(x-2,y,4,10,'#9a8144');r(x-8,y+8,16,4,gold);r(x-4,y+12,8,4,gold);}
 });
 // Shared pink aisle turns toward a real opening in the right-hand room wall.
 r(44,aisleY-24,w-62,50,ink);r(44,aisleY-20,w-62,42,'#7d246a');r(44,aisleY-20,w-62,4,pink);r(44,aisleY+18,w-62,4,gold);
 for(let x=64;x<w-90;x+=80){r(x,aisleY-2,18,4,gold);r(x+14,aisleY-8,4,16,gold);r(x+18,aisleY-4,4,8,gold);}
 const doorX=w-42;r(doorX-12,aisleY-54,54,108,ink);r(doorX-4,aisleY-44,46,88,'#020814');r(doorX-4,aisleY+16,46,8,'#332341');
 r(doorX-4,aisleY-48,46,4,gold);r(doorX-4,aisleY+46,46,4,gold);r(doorX-8,aisleY-44,4,88,pink);
 for(let y=aisleY-40;y<aisleY+40;y+=16)r(doorX+4,y,6,8,'#a17c36');
 r(w-150,aisleY-88,126,24,ink);text('ARENA >',w-88,aisleY-83,2,gold);
 // These are the exact ordinary-game sprites, not the Paint room's ink characters.
 for(const q of team){
  if(q.x>=CONTESTANT_STAGE.exitX)continue;
  const pos=arcadeStageScreenPosition(q,layout),x=Math.round(pos.x/2)*2,y=Math.round(pos.y/2)*2,frame=q.moving?Math.floor(q.walk)%2:0,color=coop.running?COOP_COLORS[q.pid]:C.cyan;
  r(x-14,y+10,28,6,'#090f3588');g.drawImage(spriteCache.player[frame],x-16,y-22,32,36);
  r(x-2,y-32,4,4,color);text('P'+(arcadeStageSlot(q)+1),x,y-50,2,color);
 }
 // The front edge occludes the feet at the door threshold, as in the arena.
 r(doorX-12,aisleY+48,54,8,ink);r(doorX-12,aisleY+48,54,4,pink);
 text(state.phaseT<CONTESTANT_STAGE.hold?'CONTESTANTS, GET READY!':'LET THE SHOW BEGIN!',w/2,h-96,portrait?2:4,gold);
 text('NEXT: THE MONEY PIT',w/2,h-62,2,cream);
 const scale=Math.min(view.w/w,view.h/h);ctx.save();ctx.imageSmoothingEnabled=false;rect(0,0,view.w,view.h,'#070f29');ctx.drawImage(stage,Math.round((view.w-w*scale)/2),Math.round((view.h-h*scale)/2),w*scale,h*scale);ctx.restore();
}
function arcadeSetupPresentation(){
 $('coopPerk').innerHTML=Object.entries(STARTING_PERKS).map(([id,perk])=>'<option value="'+id+'">'+id+' · '+escapeHTML(perk.name)+'</option>').join('');
 const style=document.createElement('style');style.textContent=`
 body.paint-room #game{image-rendering:auto}
 body.arcade-entrance #game{image-rendering:pixelated}
 body.paint-room .scanlines{display:none}
 body.arcade-entrance .compact-hud,body.arcade-entrance #arenaView,body.arcade-entrance #touchPulse,body.arcade-entrance #inputHint,body.arcade-entrance #coopTeam,body.arcade-entrance #touchHint{display:none!important}
 .arcade-rule-screen{position:absolute;inset:0;z-index:20;display:grid;place-items:center;padding:14px;background:#071229ad;pointer-events:auto}
 .arcade-rule-screen[hidden],.arcade-prompt[hidden]{display:none}
 .arcade-rule-card{position:relative;width:min(680px,100%);max-height:100%;overflow:auto;background:#fff0c7;color:#101529;border:5px solid #101529;box-shadow:9px 9px 0 #e92c97;padding:20px 24px 16px;transform:rotate(-1deg);text-align:center}
 .arcade-rule-card p{margin:0;color:#1c3ed0;font:700 12px system-ui;letter-spacing:1.2px}.arcade-rule-card h2{margin:6px 0 16px;font:clamp(22px,4vw,36px)/1.05 Showtime,Impact,sans-serif;color:#11152b;letter-spacing:.3px}
 .arcade-rule-icon{float:right;width:46px;height:46px;color:#e82796}.arcade-rule-icon svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
 .arcade-rule-steps{display:grid;gap:9px;text-align:left}.arcade-rule-step{display:flex;align-items:center;gap:13px;background:#173ddd;color:#fff8df;border:3px solid #11152b;padding:9px 14px;box-shadow:3px 3px 0 #11152b}.arcade-rule-step b{font:29px Showtime,Impact,sans-serif;color:#ffdd31}.arcade-rule-step span{font:700 17px/1.25 system-ui}
 .arcade-rule-card button{margin:17px auto 10px;background:#ef3097;color:#fff6d6;border:3px solid #11152b;box-shadow:3px 3px 0 #11152b;min-height:44px;padding:8px 30px;font:23px Showtime,Impact,sans-serif;cursor:pointer}.arcade-rule-card button:focus-visible{outline:3px solid #123bd5;outline-offset:4px}
 .theme-perks-off #touchPulse{display:none!important}
 #arcadePerkRule:not(:empty){margin-top:12px;font-weight:800;color:#173ddd}
 .arcade-rule-foot{font:700 11px system-ui;color:#37394d}.arcade-rule-progress{height:5px;background:#bcb8a5;margin-top:10px;overflow:hidden}.arcade-rule-progress i{display:block;height:100%;background:#e92c97;transform-origin:left}
 .arcade-prompt{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);z-index:8;max-width:calc(100% - 24px);width:max-content;padding:7px 13px;border:2px solid #11162c;background:#fff0c7;color:#101529;box-shadow:3px 3px 0 #e92c97;font:800 clamp(10px,1.4vw,13px)/1.3 system-ui;text-align:center;pointer-events:none}
 @media(max-width:600px){.arcade-rule-card{padding:14px 12px 12px;box-shadow:5px 5px 0 #e92c97}.arcade-rule-step{padding:8px 10px;gap:9px}.arcade-rule-step span{font-size:14px}.arcade-rule-icon{width:30px;height:30px}.arcade-prompt{bottom:105px}}
 @media(max-height:500px){.arcade-rule-screen{padding:7px}.arcade-rule-card{padding:10px 14px}.arcade-rule-card h2{font-size:22px;margin:4px 0 8px}.arcade-rule-steps{grid-template-columns:repeat(3,1fr);gap:6px}.arcade-rule-step{display:block;text-align:center;padding:6px}.arcade-rule-step b{display:block;font-size:22px}.arcade-rule-step span{font-size:12px}.arcade-rule-card button{margin:9px auto 5px;font-size:19px}.arcade-prompt{bottom:57px}}
 `;document.head.append(style);
 const wrap=$('screenWrap');arcadeLocal.card=document.createElement('div');arcadeLocal.card.className='arcade-rule-screen';arcadeLocal.card.id='arcadeRules';arcadeLocal.card.hidden=true;arcadeLocal.card.setAttribute('role','region');arcadeLocal.card.setAttribute('aria-label','Room instructions. Combat paused.');
 arcadeLocal.card.innerHTML='<div class="arcade-rule-card"><div class="arcade-rule-icon" id="arcadeRuleIcon"></div><p id="arcadeRuleRoom"></p><h2 id="arcadeRuleTitle"></h2><div class="arcade-rule-steps" id="arcadeRuleSteps"></div><div id="arcadePerkRule" class="arcade-rule-foot"></div><button id="arcadeRuleGo" type="button">LET\'S GO!</button><div class="arcade-rule-foot">COMBAT PAUSED · ENTER / A TO START · AUTO STARTS</div><div class="arcade-rule-progress"><i id="arcadeRuleBar"></i></div></div>';
 wrap.append(arcadeLocal.card);$('arcadeRuleGo').addEventListener('click',arcadeDismissRules);
 arcadeLocal.prompt=document.createElement('div');arcadeLocal.prompt.className='arcade-prompt';arcadeLocal.prompt.id='arcadePrompt';arcadeLocal.prompt.hidden=true;wrap.append(arcadeLocal.prompt);
 window.addEventListener('keydown',e=>{if(state.mode==='play'&&state.roomBriefing&&e.code==='Tab'){e.preventDefault();e.stopImmediatePropagation();$('arcadeRuleGo').focus();return;}if(state.mode==='play'&&state.roomBriefing&&['Enter','Space','KeyT'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)arcadeDismissRules();}},true);
}

// EXPERIMENTAL THEME ROOMS BEGIN
// Five experimental broadcasts. World state is plain data for host snapshots.
const X_IDS=['powder','haunted','paint','drift','train'];
const X_SPECS={xFuse:[4,66,12,350],xMole:[7,48,14,500],xForeman:[180,32,38,15000],xWisp:[6,75,13,550],xBellhop:[10,48,16,850],xPorter:[150,35,35,15000],xDauber:[4,70,12,350],xRoller:[10,47,17,800],xDirector:[200,34,38,15000],xDrone:[4,90,12,400],xSaucer:[9,54,18,850],xCollector:[180,36,38,15000],xBandit:[4,68,12,450],xGatling:[10,30,17,950],xEngine:[210,0,41,15000]};
const X_NAMES={xFuse:'Fuse runner',xMole:'Powder mole',xForeman:'The Foreman',xWisp:'Lobby wisp',xBellhop:'Possessed bellhop',xPorter:'The Night Porter',xDauber:'Paint dauber',xRoller:'Heavy roller',xDirector:'The Colour Director',xDrone:'Scrap drone',xSaucer:'Salvage saucer',xCollector:'The Collector',xBandit:'Rail bandit',xGatling:'Gatling carriage',xEngine:'The Golden Engine'};
const X_BOSSES=['xForeman','xPorter','xDirector','xCollector','xEngine'],X_GHOSTS=['xWisp','xBellhop','xPorter'];
const X_ENEMY_THEME=Object.fromEntries(Object.keys(X_SPECS).map((type,i)=>[type,X_IDS[Math.floor(i/3)]]));
const X_COLORS={powder:'#ffba68',haunted:'#9ff7da',paint:'#46cde1',drift:'#ffc08b',train:'#ffd178'};
const xLocal={floor:null,key:'',paint:null,pad:false};
// Paint's inventory slots retain the shared perk/transport format, but every
// slot has its own ink weapon, firing model, artwork and effects in this room.
const INK_WEAPONS={
 blaster:{name:'SPLATTERSHOT',kind:'shooter',rate:.15,damage:1.4,color:'#23dac9'},
 rapid:{name:'SPLAT DUALIES',kind:'dualies',rate:.17,damage:.9,color:'#23dac9'},
 spread:{name:'SLOSHER',kind:'slosher',rate:.65,damage:3.2,color:'#ffc93c'},
 laser:{name:'SPLAT CHARGER',kind:'charger',rate:.18,damage:2,color:'#69e7dc'},
 rocket:{name:'SPLAT ROLLER',kind:'roller',rate:.65,damage:8,color:'#ffc93c'},
 minigun:{name:'INKBRUSH',kind:'brush',rate:.19,damage:2.3,color:'#ee50a4'},
 flame:{name:'SPLAT BRELLA',kind:'brella',rate:.62,damage:.72,color:'#ee50a4'}
};
const INK_DROPS=['rocket','spread','laser','rapid','minigun','flame'];
const INK_INVENTORY_FIELDS=['weapon','weaponT','weaponMax','weaponLevel','weaponSlots','storedWeapon','storedWeaponT','storedWeaponMax','fireT'];
function isPaint(){return circuit?.current==='paint'&&state.experiment?.id==='paint';}
function inkEnter(q){
 if(!q.inkOriginal){q.inkOriginal=Object.fromEntries(INK_INVENTORY_FIELDS.map(k=>[k,k==='weaponSlots'?(q[k]||[]).map(s=>({...s})):q[k]]));}
 resetWeaponInventory('blaster',q);q.inkCharge=0;q.inkGuardT=0;
 xPaintDisk(q.x,q.y,56,1);
}
function inkLeave(){for(const q of coop.running?coop.players:[p]){if(q.inkOriginal)Object.assign(q,q.inkOriginal);q.inkOriginal=null;q.inkCharge=0;q.inkGuardT=0;}xLocal.paint=null;}
function inkWeaponName(type){return INK_WEAPONS[type]?.name||INK_WEAPONS.blaster.name;}
function inkHitDamage(type,level,charge=0){const w=INK_WEAPONS[type]||INK_WEAPONS.blaster;return w.damage+(w.kind==='charger'?8*clamp(charge/.72,0,1)+3*(level-1):0);}
function inkSound(kind){if(!audio.ctx||muted)return;audio.tone(kind==='charger'?670:kind==='roller'?180:320,.10,'sine',.06,110);audio.hiss(.06,.035,700);}
function inkBurst(x,y,color='#27d7c6',count=10){
 for(let i=0;i<count;i++){const a=(i*.6180339%1)*TAU,v=55+(i%4)*28;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:.28+(i%3)*.08,max:.44,c:color,size:3+i%4,gravity:0});}
 if(particles.length>650)particles.splice(0,particles.length-650);
}
function inkFire(a,demo=false,release=false){
 if(p.deadT>0||p.xDashT>0||state.phase!=='combat'||xData().ready>0)return;
 if(currentPerk()==='E'&&p.weaponSlots?.length){for(const slot of p.weaponSlots){if(slot.fireT>0||release&&slot.type!=='laser')continue;p.weapon=slot.type;p.fireT=0;inkSingle(a,demo,release);slot.fireT=p.fireT;}syncTripleLoadout();return;}
 inkSingle(a,demo,release);
}
function inkSingle(a,demo=false,release=false){
 if(p.fireT>0)return;const type=p.weapon,w=INK_WEAPONS[type]||INK_WEAPONS.blaster,level=specialistLevel(p,type),power=(1+bonusValue('damage'))*dv('player.damage',1),origin=playerMuzzle(),hitDamage=inkHitDamage(type,level,p.inkCharge||0);
 if(w.kind==='charger'&&(!release||!(p.inkCharge>0)))return;
 p.aim=a;p.fireT=w.rate/(1+bonusValue('rate'));
 const shot=(angle,side=0,damage=1,r=5,life=.48,speed=480,kind=w.kind)=>{const c=Math.cos(angle),s=Math.sin(angle);bullets.push({x:origin.x+c*16-s*side,y:origin.y+s*16+c*side,px:origin.x,py:origin.y,vx:c*speed,vy:s*speed,angle,type:'inkShot',inkKind:kind,t:life,r,damage:damage*power,owner:p.pid??0,dead:false,hitIds:new Set()});};
 if(w.kind==='charger'){
  const charge=clamp(p.inkCharge/.72,0,1);p.inkCharge=0;const dx=Math.cos(a),dy=Math.sin(a);
  const reach=Math.min(160+490*charge,dx>1e-6?(BOUNDS.r-origin.x)/dx:dx<-1e-6?(BOUNDS.l-origin.x)/dx:Infinity,dy>1e-6?(BOUNDS.b-origin.y)/dy:dy<-1e-6?(BOUNDS.t-origin.y)/dy:Infinity);
  const surface=xRaySurface(origin.x,origin.y,dx,dy,Math.max(0,reach),3),end={x:origin.x+dx*surface.t,y:origin.y+dy*surface.t};
  xPaintLine(origin,end,1,19+level*2);xPaintDisk(end.x,end.y,36,1);
  for(const e of enemies)if(!e.dead&&e.spawn<=.34){const t=rayCircle(origin.x,origin.y,dx,dy,e.x,e.y,e.r+4);if(t!==null&&t<=surface.t){damageEnemy(e,hitDamage*power,false,'ink',p.pid??0);state.hits++;inkBurst(e.x,e.y);}}
  shotLines.push({x:origin.x,y:origin.y,ex:end.x,ey:end.y,t:.18,max:.18,color:'#2ee3d0'});
 }else if(w.kind==='roller'||w.kind==='brush'){
  const roller=w.kind==='roller',reach=(roller?112:98)+10*(level-1),spread=roller?.67:.85,tip={x:origin.x+Math.cos(a)*reach,y:origin.y+Math.sin(a)*reach};
  for(let i=-3;i<=3;i++){const angle=a+i*spread/3,surface=xRaySurface(origin.x,origin.y,Math.cos(angle),Math.sin(angle),reach,2);xPaintLine(origin,{x:origin.x+Math.cos(angle)*surface.t,y:origin.y+Math.sin(angle)*surface.t},1,roller?25:18);}
  for(const e of enemies)if(!e.dead&&e.spawn<=.34&&dist(e,origin)<reach+e.r&&xVisible(origin,e)){const off=Math.abs(Math.atan2(Math.sin(Math.atan2(e.y-origin.y,e.x-origin.x)-a),Math.cos(Math.atan2(e.y-origin.y,e.x-origin.x)-a)));if(off<spread+.12){damageEnemy(e,hitDamage*power,false,'ink',p.pid??0);state.hits++;}}
  inkBurst(tip.x,tip.y,'#29d7c4',roller?15:8);
 }else if(w.kind==='slosher'){
  for(let i=-1;i<=1;i++)shot(a+i*.16,0,hitDamage,10+level,.72,335,'slosher');
 }else if(w.kind==='dualies'){
  shot(a-.018,-8,hitDamage,5,.5);shot(a+.018,8,hitDamage,5,.5);if(level>=2)shot(a-.06,0,.65,4,.5);if(level>=3)shot(a+.06,0,.65,4,.5);
 }else if(w.kind==='brella'){
  for(let i=0;i<5+level;i++)shot(a+(i-(4+level)/2)*.09,0,hitDamage,4,.4,450);p.inkGuardT=.42;
 }else shot(a+rnd(-.04,.04),0,hitDamage,5,.55,500);
 if(!demo){state.shots++;recordBump('shots');}inkSound(w.kind);if(bullets.length>600)bullets.splice(0,bullets.length-600);
}
function inkPlayerTick(dt,v){
 p.inkGuardT=Math.max(0,(p.inkGuardT||0)-dt);
 const charging=p.weapon==='laser'||currentPerk()==='E'&&p.weaponSlots?.some(s=>s.type==='laser');
 if(charging&&!p.rollT&&!p.xDashT){if(v.firing)p.inkCharge=Math.min(.72,(p.inkCharge||0)+dt);else{if(p.inkCharge>0)inkFire(v.angle,false,true);p.inkCharge=0;}}else p.inkCharge=0;
 if(v.firing&&!p.rollT&&!p.xDashT&&p.weapon==='rocket'&&state.phase==='combat'&&xData().ready<=0){const a=p.aim; xPaintDisk(p.x+Math.cos(a)*24,p.y+Math.sin(a)*24,33,1);}
}
function inkHUD(){
 const w=INK_WEAPONS[p.weapon]||INK_WEAPONS.blaster,base=currentPerk()==='E'&&p.weaponSlots?.length?p.weaponSlots.map(s=>inkWeaponName(s.type)).join(' + '):w.name;
 hudText('compactWeapon',base+(currentPerk()==='B'&&p.storedWeapon?' / '+inkWeaponName(p.storedWeapon):'')+(p.weapon==='laser'?' / '+Math.round((p.inkCharge||0)/.72*100)+'%':''));
 hudText('weapon',w.name);$('weapon').style.color=w.color;$('compactWeapon').style.color=w.color;
}
function inkPath(g,points,fill,stroke='#11182d',width=3){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.lineJoin='round';g.stroke();}}
function inkEllipse(g,x,y,rx,ry,fill,stroke='#11182d',width=2.5){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}}
function inkRound(g,x,y,w,h,r,fill,stroke='#11182d',width=3){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}}
function inkDrawWeapon(g,type,x,y,a=0,scale=1,color='#24d7c4'){
 const kind=INK_WEAPONS[type]?.kind||'shooter';g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);g.lineJoin='round';
 if(kind==='roller'){inkPath(g,[[0,-2],[21,-2],[21,-23],[28,-23],[28,23],[21,23],[21,3],[0,3]],'#fff0c0');inkRound(g,22,-27,15,54,6,color);inkRound(g,26,-25,9,46,4,'#64f3d8',null);}
 else if(kind==='brush'){inkRound(g,0,-3,29,6,3,'#eab56a');inkPath(g,[[27,-11],[41,-15],[46,-9],[43,0],[47,9],[40,15],[27,10]],color);inkPath(g,[[27,-10],[34,-12],[34,12],[27,10]],'#f8f4d2');}
 else if(kind==='slosher'){inkPath(g,[[7,-14],[34,-11],[30,15],[10,15]],'#ffe242');inkEllipse(g,20,-12,14,6,'#26d9c8');g.strokeStyle='#11182d';g.lineWidth=3;g.beginPath();g.arc(15,0,17,1.7,4.6);g.stroke();}
 else if(kind==='brella'){inkRound(g,0,-3,29,6,3,'#e6d4ae');inkPath(g,[[27,-26],[40,-15],[44,0],[40,15],[27,26],[31,0]],color);g.strokeStyle='#fff0c1';g.lineWidth=2;g.beginPath();g.moveTo(29,-22);g.lineTo(36,0);g.lineTo(29,22);g.stroke();}
 else if(kind==='charger'){inkRound(g,0,-7,39,13,4,'#f3d244');inkRound(g,27,-4,28,7,3,'#eff6d5');inkRound(g,7,-13,17,9,3,color);inkRound(g,5,4,8,13,3,'#161d31');}
 else{for(const side of kind==='dualies'?[-9,9]:[0]){inkRound(g,1,side-7,30,14,5,'#ffcc32');inkRound(g,6,side-12,17,9,4,color);inkRound(g,25,side-4,13,8,3,'#fff4d7');inkRound(g,3,side+5,9,11,3,'#254351');}}
 g.restore();
}
function inkDrawContestant(q,color,enemy=false,stage=false){
 const g=ctx,stride=q.moving?Math.sin(q.walk||0)*4:0,aim=(q.aim||0)+(stage?0:view.rotation);
 inkEllipse(g,2,13,17,7,'#11182d55',null);
 inkRound(g,-11,9+stride,10,11,4,'#fff2c6');inkRound(g,2,9-stride,12,11,4,'#fff2c6');
 inkRound(g,-12,-11,23,24,6,color);inkPath(g,[[-10,2],[10,5],[10,12],[-8,12]],enemy?'#b2197e':'#168d93',null);
 inkRound(g,-17,-10,8,22,4,'#ffe16a');inkRound(g,-16,-7,6,10,3,color,null);
 inkEllipse(g,0,-19,13,13,'#ffdab3');
 inkPath(g,[[-13,-24],[-10,-35],[1,-38],[12,-32],[17,-23],[10,-24],[11,-7],[4,-12],[3,-25],[-2,-23],[-7,-25],[-9,-7],[-16,-10]],color);
 inkPath(g,[[-8,-32],[1,-35],[9,-31],[0,-31]],'#a2fff0',null);
 inkRound(g,-9,-22,18,8,4,'#172033',null);inkEllipse(g,-4,-18,3,4,'#fff8dc',null);inkEllipse(g,5,-18,3,4,'#fff8dc',null);inkEllipse(g,-3,-18,1.4,2.7,'#141b30',null);inkEllipse(g,6,-18,1.4,2.7,'#141b30',null);
 if(!stage){inkDrawWeapon(g,q.weapon||'blaster',5,0,aim,.66,color);inkEllipse(g,10*Math.cos(aim),2+10*Math.sin(aim),4,4,'#ffdbb1');}
}
function inkDrawPlayer(q){
 if(q.deadT>0)return;
 if(timedProtection(q)>0||q.shield>0){ctx.save();inkEllipse(ctx,q.x,q.y-9,30,39,'#31e7ce26','#73ffe2',3);ctx.strokeStyle='#ecfff4';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(q.x-5,q.y-17,16,24,-.3,3.4,4.6);ctx.stroke();ctx.restore();}
 upright(q.x,q.y,()=>{ctx.save();ctx.translate(q.x,q.y);
 if(q.xDashT>0){ctx.rotate(q.xDashAim+view.rotation);inkPath(ctx,[[23,0],[6,-15],[-11,-13],[-19,-6],[-10,0],[-19,6],[-11,13],[6,15]],'#2ce1ce');inkEllipse(ctx,9,-5,5,4,'#fff7dd');inkEllipse(ctx,9,5,5,4,'#fff7dd');}
 else{if(q.invuln>0&&Math.floor(clock*14)%2===0)ctx.globalAlpha=.68;inkDrawContestant(q,'#25d6c3');}
 ctx.restore();});
 if(q.inkGuardT>0){ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.aim);ctx.strokeStyle='#bcffed';ctx.lineWidth=8;ctx.beginPath();ctx.arc(0,0,39,-.9,.9);ctx.stroke();ctx.strokeStyle='#16c8b5';ctx.lineWidth=4;ctx.stroke();ctx.restore();}
 if(q.inkCharge>0){ctx.save();ctx.strokeStyle='#23f7d0';ctx.lineWidth=4;ctx.beginPath();ctx.arc(q.x,q.y,25,-Math.PI/2,-Math.PI/2+TAU*Math.min(1,q.inkCharge/.72));ctx.stroke();ctx.restore();}
 if(coop.running)xText('P'+(q.pid+1),q.x,q.y-48,12,COOP_COLORS[q.pid]);
}
function inkDrawEnemy(e){
 const chief=e.type==='xDirector';upright(e.x,e.y,()=>{ctx.save();ctx.translate(e.x,e.y);if(e.spawn>0)ctx.globalAlpha=.55;ctx.scale(chief?2.05:e.type==='xRoller'?1.22:1,chief?2.05:e.type==='xRoller'?1.22:1);
 const type=chief?(e.xPhase===1?'spread':e.xPhase===2?'rocket':'flame'):e.type==='xRoller'?'rocket':'blaster';inkDrawContestant({...e,weapon:type,moving:true},e.hit>0?'#fff9d0':'#ef3c9c',true);
 if(chief){inkPath(ctx,[[-14,-32],[-17,-46],[-5,-40],[0,-50],[7,-40],[18,-45],[14,-31]],'#ffdc38');}
 ctx.restore();});
 if(e.xWindup>0){ctx.save();ctx.strokeStyle='#ff73c0';ctx.lineWidth=3;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x+Math.cos(e.heading)*115,e.y+Math.sin(e.heading)*115);ctx.stroke();ctx.restore();}
}
function inkFloor(g){
 g.fillStyle='#141b32';g.fillRect(0,0,960,560);inkRound(g,22,33,916,493,20,'#fff0c7','#11182d',5);
 inkPath(g,[[31,315],[360,55],[595,55],[30,504]],'#e0dccb',null);inkPath(g,[[465,512],[928,142],[928,322],[694,512]],'#e0dccb',null);
 for(const x of[34,908]){inkRound(g,x,62,18,423,6,'#ffda31');for(let y=80;y<475;y+=34)inkPath(g,[[x,y],[x+18,y-12],[x+18,y+3],[x,y+15]],'#151e36',null);}
 for(let i=0;i<12;i++){inkRound(g,70+i*70,38,36,7,3,i%2?'#f438a6':'#26d6cb',null);inkRound(g,70+i*70,515,36,7,3,i%2?'#26d6cb':'#f438a6',null);}
 g.font='22px Showtime,Impact,sans-serif';g.textAlign='center';g.fillStyle='#fff2cd';g.fillText('PAINT THE TOWN',480,27);
}
function inkContours(team){
 const x=xData(),segments=[],links=new Map();
 const cases={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],5:[[3,0],[1,2]],6:[[0,2]],7:[[3,2]],8:[[2,3]],9:[[0,2]],10:[[0,1],[2,3]],11:[[1,2]],12:[[1,3]],13:[[0,1]],14:[[3,0]]};
 const on=(c,r)=>c>=0&&r>=0&&c<x.cols&&r<x.rows&&x.paint[r*x.cols+c]===team;
 for(let r=-1;r<x.rows;r++)for(let c=-1;c<x.cols;c++){
  const mask=(on(c,r)?1:0)|(on(c+1,r)?2:0)|(on(c+1,r+1)?4:0)|(on(c,r+1)?8:0);if(!cases[mask])continue;
  const points=[[c+.5,r],[c+1,r+.5],[c+.5,r+1],[c,r+.5]].map(([cx,cy])=>[x.left+(cx+.5)*32,x.top+(cy+.5)*32]);
  for(const [a,b]of cases[mask]){const index=segments.length;segments.push([points[a],points[b]]);for(const p of [points[a],points[b]]){const key=p.join(',');if(!links.has(key))links.set(key,[]);links.get(key).push(index);}}
 }
 const used=new Set(),paths=[];
 for(let start=0;start<segments.length;start++){if(used.has(start))continue;const points=[segments[start][0]];let i=start,p=segments[start][0];
  while(!used.has(i)){used.add(i);const edge=segments[i];p=edge[0][0]===p[0]&&edge[0][1]===p[1]?edge[1]:edge[0];points.push(p);const next=links.get(p.join(',')).find(k=>!used.has(k));if(next===undefined)break;i=next;}
  if(points.length>3){points.pop();paths.push(points);}
 }
 return paths;
}
function inkPaintLayer(){
 const x=xData();if(!xLocal.paint){xLocal.paint=document.createElement('canvas');xLocal.paint.width=1920;xLocal.paint.height=1120;xLocal.inkVersion=-1;}if(xLocal.paintWorld!==x){if(!xLocal.paintWorld||x.time<xLocal.paintWorld.time)xLocal.inkVersion=-1;xLocal.paintWorld=x;}
 if(xLocal.inkVersion!==x.paintVersion){const g=xLocal.paint.getContext('2d');g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,960,560);g.save();g.beginPath();g.roundRect(32,48,896,464,14);g.clip();
  for(const team of [1,2]){
   g.beginPath();for(const points of inkContours(team)){const end=points.at(-1);g.moveTo((end[0]+points[0][0])/2,(end[1]+points[0][1])/2);for(let i=0;i<points.length;i++){const p=points[i],n=points[(i+1)%points.length];g.quadraticCurveTo(p[0],p[1],(p[0]+n[0])/2,(p[1]+n[1])/2);}g.closePath();}
   g.fillStyle=team===1?'#24cdb9':'#ed3da0';g.fill('evenodd');g.strokeStyle=team===1?'#167d88':'#992275';g.lineWidth=2.5;g.stroke();
  }
  for(let i=0;i<x.paint.length;i++){const team=x.paint[i];if(!team||i%11)continue;const q=xCellCenter(i);g.fillStyle=team===1?'#96fbe0':'#ffa1d3';g.beginPath();g.ellipse(q.x-3,q.y-5,7,2.2,-.35,0,TAU);g.fill();}
  g.restore();xLocal.inkVersion=x.paintVersion;
 }
 ctx.drawImage(xLocal.paint,0,0,960,560);
}
function inkDrawArena(){
 const x=xData();inkPaintLayer();
 if(x.stage==='intro'||x.stage==='objective'){inkRound(ctx,364,53,232,32,8,'#203edb');xText('TEAL CREW / ON AIR',480,76,17,'#fff0ca');}
 for(const b of xBoxes()){inkRound(ctx,b.x-b.w/2+4,b.y-b.h/2+7,b.w,b.h,7,'#141b3244',null);inkRound(ctx,b.x-b.w/2,b.y-b.h/2,b.w,b.h,6,'#244cda');inkPath(ctx,[[b.x-b.w/2,b.y-b.h/2],[b.x+b.w/2,b.y-b.h/2],[b.x+b.w/2-8,b.y-b.h/2+15],[b.x-b.w/2+7,b.y-b.h/2+15]],'#708aff');inkRound(ctx,b.x-16,b.y-12,32,28,4,'#ffdc35');xText('INK',b.x,b.y+6,18,'#15223a');}
 for(const [i,pad]of x.pads.entries()){
  inkEllipse(ctx,pad.x+4,pad.y+8,49,40,'#13193040',null);inkEllipse(ctx,pad.x,pad.y,47,43,pad.done?'#fff19f':'#f7f1d9','#151a31',5);inkEllipse(ctx,pad.x,pad.y,36,32,pad.done?'#28d7bd':'#e736a0','#141a32',3);
  ctx.strokeStyle='#ffdb39';ctx.lineWidth=7;ctx.beginPath();ctx.arc(pad.x,pad.y,43,-Math.PI/2,-Math.PI/2+TAU*pad.progress/4);ctx.stroke();xText(pad.done?'OK':String(i+1).padStart(2,'0'),pad.x,pad.y+9,25,'#fff6d2');xText(pad.done?'CLAIMED':'INK + HOLD 4s',pad.x,pad.y+61,13,'#1c2740');
 }
 for(const [i,s]of x.stencils.entries()){const n=xCellAt(s.x,s.y),done=[n,n-1,n+1,n-x.cols,n+x.cols].every(j=>x.paint[j]===1);ctx.save();ctx.globalAlpha=done?1:.35;drawProtectionStar(ctx,s.x,s.y,15,done?'#fff6b2':'#273956');ctx.restore();if(done)xText('MURAL '+(i+1),s.x,s.y+26,10,'#1d3450');}
}
function inkDrawPickup(item){
 const bob=Math.sin(clock*4+item.bob)*3,x=item.x,y=item.y+bob;
 if(INK_WEAPONS[item.type]){inkEllipse(ctx,x,y+16,29,10,'#11172d44',null);inkRound(ctx,x-29,y-26,58,49,9,'#fff2cd','#151a32',3);inkDrawWeapon(ctx,item.type,x-17,y-2,-.28,.8);xText(inkWeaponName(item.type),x,y+37,12,'#15213c');return;}
 const label=item.type==='shield'?'BUBBLER':item.type==='invulnerability'?'INK ARMOR':item.type==='bomb'?'SPLASHDOWN':item.type==='cash'?'$':item.type==='gold'?'$$':PRIZES[item.type]?.name?.toUpperCase()||item.type.toUpperCase();
 inkRound(ctx,x-15,y-14,30,28,7,item.type==='shield'?'#5cf0d7':'#ffdb3c');xText(label.length<5?label:'+',x,y+6,16,'#151a32');if(label.length>=5)xText(label,x,y+30,10,'#25334f');
}
function inkDrawEffects(){
 let inkShotIndex=0;for(const b of [...bullets,...enemyBullets]){const hostile=inkShotIndex++>=bullets.length;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));if(b.type==='tossed'){inkDrawWeapon(ctx,b.weaponKind,-10,0,clock*8,.8);ctx.restore();continue;}inkEllipse(ctx,0,0,b.inkKind==='slosher'?13:Math.max(8,b.r*1.6),b.inkKind==='slosher'?9:Math.max(4,b.r),hostile?'#f048a7':'#26debf','#172038',1.5);inkEllipse(ctx,2,-2,3,1.6,hostile?'#ffb4db':'#b5ffdf',null);ctx.restore();}
 for(const l of shotLines){ctx.save();ctx.globalAlpha=Math.max(0,l.t/(l.max||.18));ctx.lineCap='round';ctx.strokeStyle='#173645';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(l.x,l.y);ctx.lineTo(l.ex,l.ey);ctx.stroke();ctx.strokeStyle='#39eaca';ctx.lineWidth=7;ctx.stroke();ctx.restore();}
 for(const q of particles){ctx.save();ctx.globalAlpha=Math.min(1,q.t/.2);inkEllipse(ctx,q.x,q.y,q.size,q.size*.7,q.c,null);ctx.restore();}
 for(const e of explosions){ctx.save();ctx.globalAlpha=Math.max(0,1-e.t/e.max);const r=Math.min(560,e.r)*Math.min(1,e.t/e.max+.15);ctx.strokeStyle='#32e0c6';ctx.lineWidth=12;ctx.beginPath();ctx.arc(e.x,e.y,r,0,TAU);ctx.stroke();ctx.strokeStyle='#cdffe3';ctx.lineWidth=3;ctx.stroke();ctx.restore();}
 for(const f of floaters)if(!f.damage)xText(f.text,f.x,f.y,12*f.size,f.color);
}
function inkEnemyAttack(e){
 if(!dv('enemy.fire',true)||xData().stage==='clear')return;
 const chief=e.type==='xDirector',roller=e.type==='xRoller'||chief&&e.xPhase===2,a=e.heading;
 if(roller){
  for(let i=-3;i<=3;i++){const angle=a+i*.2,end={x:e.x+Math.cos(angle)*138,y:e.y+Math.sin(angle)*138};if(xVisible(e,end))xPaintLine(e,end,2,26);}
  for(const q of xPlayers()){const off=Math.abs(Math.atan2(Math.sin(Math.atan2(q.y-e.y,q.x-e.x)-a),Math.cos(Math.atan2(q.y-e.y,q.x-e.x)-a)));if(dist(q,e)<155&&off<.85&&xVisible(e,q)){hurtPlayer(q);}}
  inkBurst(e.x+Math.cos(a)*100,e.y+Math.sin(a)*100,'#ef43a0',14);return;
 }
 const slosh=chief&&e.xPhase===1,count=chief?(slosh?3:7):2;
 for(let i=0;i<count;i++){const before=enemyBullets.length;emitBullet(e.x,e.y,a+(i-(count-1)/2)*(slosh?.19:.12),slosh?185:215,'paint',e.type);const b=enemyBullets.length>before?enemyBullets.at(-1):null;if(b){b.inkKind=slosh?'slosher':chief?'brella':'shooter';b.r=slosh?9:5;b.t=slosh?1.3:1.8;}}
}
function inkDrawWorld(){
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(xFloor(),0,0,960,560);inkDrawArena();
 drawCircuitWorld();drawPerkEffects();
 for(const item of pickups)if(!item.collected)upright(item.x,item.y,()=>inkDrawPickup(item));
 for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 for(const e of enemies)if(!e.dead)inkDrawEnemy(e);
 for(const q of xPlayers())xDrawPlayer(q);inkDrawEffects();
 if(mouse.active&&state.mode==='play'&&!touch.used){ctx.strokeStyle='#111b36';ctx.lineWidth=4;ctx.beginPath();ctx.arc(mouse.x,mouse.y,9,0,TAU);ctx.stroke();ctx.strokeStyle='#ebfff0';ctx.lineWidth=2;ctx.stroke();}
 ctx.restore();
}
function isX(){return X_IDS.includes(circuit?.current);}
function isXEnemy(e){return Object.hasOwn(X_SPECS,e.type);}
function xData(){return state.experiment;}
function xPlayers(){return coop.running?coopLiving():state.lives>0&&p.deadT<=0?[p]:[];}
function xBoss(){return enemies.find(e=>!e.dead&&X_BOSSES.includes(e.type));}
function xInitEnemy(e){Object.assign(e,{xAge:0,xPhase:1,xPause:0,xWeak:0,xHeld:-1,xCapture:0,xHitCD:0,xCar:-1,xOpen:0,xWindup:0,xVX:0,xVY:0});}
function xSpawn(type,x,y){const e=spawnEnemy(type,0);e.x=x;e.y=y;e.spawn=.65;return e;}
function xNotice(text){state.caption=text;state.captionT=5;if(!coop.running||p.pid===coop.myId)$('a11yStatus').textContent=text;}
function xInit(returning=false){
 const id=circuit.current;
 state.experiment={id,time:0,stage:returning?'clear':'intro',ready:returning?0:2.5,wave:0,spawnT:1,supplyT:5,grid:[],bombs:[],blasts:[],traps:[],paint:[],pads:[],rocks:[],salvage:[],satellites:[],cars:[],bags:[],stats:{chain:0,caches:0,captures:0,trapMask:0,swingBest:0,paintBest:0,murals:0,delivered:0,rockKills:0,brakes:0,bags:0,bonds:0,vaults:0},nextId:0};
 const x=xData();
 if(id==='powder'){
  x.cols=17;x.rows=9;x.cell=48;x.left=72;x.top=64;x.gridVersion=0;
  for(let r=0;r<x.rows;r++)for(let c=0;c<x.cols;c++)x.grid.push(r%2===1&&c%2===1?1:(c*7+r*11)%5<3?2:0);
  for(let c=0;c<17;c++){x.grid[7*17+c]=0;x.grid[c]=0;}
  for(let r=0;r<9;r++){x.grid[r*17]=0;x.grid[r*17+16]=0;x.grid[r*17+8]=0;}
  for(const [c,r]of [[2,2],[14,2],[8,4]])x.grid[r*17+c]=3;
  for(const [c,r]of [[4,0],[6,0],[8,0],[10,0],[12,0],[0,4],[16,4]]){const q=xCellCenter(r*17+c);x.bombs.push({id:++x.nextId,cell:r*17+c,x:q.x,y:q.y,fuse:999,owner:-1,barrel:true});}
 }else if(id==='haunted'){
  x.traps=[{x:180,y:180,t:0,used:0},{x:780,y:180,t:0,used:0},{x:480,y:420,t:0,used:0}];
 }else if(id==='paint'){
  x.cols=28;x.rows=15;x.cell=32;x.left=32;x.top=40;x.paint=Array(420).fill(0);
  x.pads=[{x:192,y:168,progress:0,done:false},{x:768,y:168,progress:0,done:false},{x:480,y:392,progress:0,done:false}];
  x.stencils=[{x:112,y:296},{x:336,y:104},{x:624,y:104},{x:848,y:296},{x:480,y:488}];x.paintVersion=0;
 }else if(id==='drift'){
  for(let i=0;i<8;i++){const a=i*TAU/8;x.rocks.push({id:++x.nextId,x:480+Math.cos(a)*330,y:280+Math.sin(a)*178,r:27,hp:6,vx:Math.sin(a)*22,vy:-Math.cos(a)*22,level:2,owner:-1,hitT:0});}
 }else if(id==='train'){
  for(let i=0;i<3;i++){x.cars.push({id:i,x:220+i*260,y:344,w:228,h:144,dx:0});x.cars.push({id:i+3,x:220+i*260,y:144,w:174,h:105,dx:0});}
  for(let i=0;i<3;i++){x.bags.push({id:i,car:i+3,kind:'bag',offset:0,taken:false});for(const offset of [-49,49])x.bags.push({id:x.bags.length+3,car:i+3,kind:'bond',offset,taken:false});}
 }
 if(returning){Object.assign(x,roomRecord().xReturn||{});x.stage='clear';x.bombs=[];x.blasts=[];}
 for(const q of coop.running?coop.players:[p]){
  if(q.vehicle){if(coop.running)coopWith(q,()=>leaveVehicle(false));else leaveVehicle(false);}
  Object.assign(q,{xCD:0,xVX:0,xVY:0,xTether:-1,xSwingIds:[],xCargo:0,xLeap:null,xDashT:0,xLandCar:-1});
  if(!returning||!xPositionSafe(q.x,q.y,q.r))xRescuePlayer(q);
  if(id==='paint')inkEnter(q);
  q.invuln=Math.max(q.invuln,3);q.shield=Math.max(q.shield,3);
 }
 if(!returning){state.phase='combat';state.phaseT=0;state.encounter=null;state.giftChosen=false;sponsorGifts=[];boss=null;enemies=[];bullets=[];enemyBullets=[];
  announce(roomDef().name,roomDef().challenge,'',2.5,xControls());
  spawnPickup(roomDef().gun,480,id==='train'?370:440,45);
  if(id==='paint'){spawnPickup('rocket',185,422,45);spawnPickup('laser',775,422,45);}
 }
 xLocal.key='';
}
function xControls(){return {powder:'T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.',haunted:'T / Y / TETHER: GRAB A WEAK SPIRIT. DRAG IT TO A TRAP.',paint:'T / Y: SQUID ROLL FROM YOUR INK. INK + HOLD EACH PRESS.',drift:'T / Y / BRAKE: STOP AND PULL IN SALVAGE.',train:'T / Y / VAULT: AIM AT A ROOF AND JUMP.'}[circuit.current];}
function xCellCenter(i){const x=xData();return{x:x.left+(i%x.cols+.5)*x.cell,y:x.top+(Math.floor(i/x.cols)+.5)*x.cell};}
function xCellAt(px,py){const x=xData(),c=Math.floor((px-x.left)/x.cell),r=Math.floor((py-x.top)/x.cell);return c>=0&&r>=0&&c<x.cols&&r<x.rows?r*x.cols+c:-1;}
function xCarAt(px,py,pad=0){return xData()?.cars.find(c=>Math.abs(px-c.x)<=c.w/2-pad&&Math.abs(py-c.y)<=c.h/2-pad);}
function xBoxes(){
 const x=xData();if(!x)return [];
 const key=x.stage+':'+(x.id==='powder'?x.gridVersion:x.id==='train'?x.time:0);
 if(xLocal.boxWorld===x&&xLocal.boxKey===key)return xLocal.boxes;
 let boxes=[];
 if(x.id==='powder')boxes=x.grid.flatMap((v,i)=>v?[{...xCellCenter(i),w:44,h:44,cell:i}]:[]);
 else if(x.id==='haunted')boxes=[{x:320,y:210,w:68,h:38},{x:640,y:210,w:68,h:38},{x:280,y:362,w:60,h:36},{x:680,y:362,w:60,h:36}];
 else if(x.id==='paint')boxes=[{x:320,y:270,w:45,h:80},{x:640,y:270,w:45,h:80}];
 else if(x.id==='train'&&x.stage!=='clear')boxes=x.cars.filter(c=>x.stage!=='boss'||c.id!==4).flatMap(c=>[{x:c.x-68,y:c.y+13,w:28,h:35},{x:c.x+60,y:c.y-20,w:30,h:30}]);
 xLocal.boxWorld=x;xLocal.boxKey=key;xLocal.boxes=boxes;return boxes;
}
function xPositionSafe(px,py,r=10){return px>=BOUNDS.l+r&&px<=BOUNDS.r-r&&py>=BOUNDS.t+r&&py<=BOUNDS.b-r&&!xBoxes().some(b=>Math.abs(px-b.x)<b.w/2+r&&Math.abs(py-b.y)<b.h/2+r);}
function xRescuePlayer(q){
 const id=xData()?.id;
 const spawn=id==='powder'?{x:120+(q.pid||0)*48,y:424}:id==='train'?{x:220+(q.pid||0)*30,y:364}:{x:450+(q.pid||0)*27,y:455};
 Object.assign(q,spawn,{xVX:0,xVY:0,xLeap:null,xDashT:0,xTether:-1});
}
function xPlayerDeath(q){
 if(!isX())return;
 if(xData().id==='drift')for(let i=0;i<(q.xCargo||0);i++)xData().salvage.push({id:++xData().nextId,x:q.x+i*8,y:q.y,vx:30*Math.cos(i*2),vy:30*Math.sin(i*2)});
 q.xCargo=0;q.xTether=-1;q.xLeap=null;q.xVX=q.xVY=0;
}
function xMotion(v,speed,dt,q=p){
 const x=xData();if(!x||state.phase!=='combat')return{dx:v.mx*speed*dt,dy:v.my*speed*dt};
 if(x.id==='drift'){
  q.xVX=(q.xVX||0)*Math.exp(-.18*dt)+v.mx*510*dt;q.xVY=(q.xVY||0)*Math.exp(-.18*dt)+v.my*510*dt;
  const chief=xBoss();if(chief?.xPhase===3){const n=norm(chief.x-q.x,chief.y-q.y);q.xVX+=n.x*75*dt;q.xVY+=n.y*75*dt;}
  const len=Math.hypot(q.xVX,q.xVY),limit=speed*1.55;if(len>limit){q.xVX*=limit/len;q.xVY*=limit/len;}
  return{dx:q.xVX*dt,dy:q.xVY*dt};
 }
 if(x.id==='paint'){
  const i=xCellAt(q.x,q.y);if(i>=0&&x.paint[i]===1)speed*=1.35;
  if(q.xDashT>0){q.xDashT=Math.max(0,q.xDashT-dt);return{dx:Math.cos(q.xDashAim)*540*dt,dy:Math.sin(q.xDashAim)*540*dt};}
 }
 if(x.id==='haunted'&&q.xTether>=0)speed*=.83;
 return{dx:v.mx*speed*dt,dy:v.my*speed*dt};
}
function xMove(q,dx,dy,dt=STEP,worldEffects=coop.role!=='client'){
 const x=xData();
 if(q.xLeap&&state.phase==='combat'){
  const j=q.xLeap,car=x.cars.find(c=>c.id===j.car);if(car){j.tx=car.x+j.ox;j.ty=car.y+j.oy;}j.t=Math.min(1,j.t+dt/.38);q.x=j.x+(j.tx-j.x)*j.t;q.y=j.y+(j.ty-j.y)*j.t;
  if(j.t>=1){const car=xCarAt(q.x,q.y);if(car){if(car.id>=3&&q.xLandCar!==car.id&&worldEffects)x.stats.vaults++;q.xLandCar=car.id;}q.xLeap=null;}
  return;
 }
 const boxes=xBoxes();
 const move=(axis,delta)=>{q[axis]+=delta;for(const b of boxes)if(Math.abs(q.x-b.x)<b.w/2+q.r&&Math.abs(q.y-b.y)<b.h/2+q.r)q[axis]=b[axis]+Math.sign(delta||q[axis]-b[axis]||1)*((axis==='x'?b.w:b.h)/2+q.r)*-1;};
 move('x',dx);move('y',dy);
 if(x.id==='drift'&&state.phase==='combat'){
  for(const rock of x.rocks){const n=norm(q.x-rock.x,q.y-rock.y),d=dist(q,rock),over=q.r+rock.r-d;if(over>0){q.x+=n.x*over;q.y+=n.y*over;const dot=(q.xVX-rock.vx)*n.x+(q.xVY-rock.vy)*n.y;if(dot<0){q.xVX-=dot*n.x*1.5;q.xVY-=dot*n.y*1.5;if(worldEffects){rock.vx+=dot*n.x*.2;rock.vy+=dot*n.y*.2;if(!isXEnemy(q))rock.owner=q.pid??0;}}}}
  if(q.x<BOUNDS.l+q.r||q.x>BOUNDS.r-q.r)q.xVX*=-.7;if(q.y<BOUNDS.t+q.r||q.y>BOUNDS.b-q.r)q.xVY*=-.7;
 }
 if(x.id==='paint'&&q.xDashT>0&&worldEffects)xPaintDisk(q.x,q.y,30,1);
 if(x.id==='train'&&!isXEnemy(q)&&state.phase==='combat'&&!xCarAt(q.x,q.y)&&!(q.y>319&&q.y<369&&q.x>100&&q.x<860)){
  q.x=clamp(q.x,100,860);q.y=344;if(worldEffects){hurtPlayer(q);xNotice('MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT');}q.xLeap=null;
 }
}
function xRayRect(px,py,dx,dy,b,pad=0){let lo=0,hi=Infinity,r=b.w/2+pad;if(Math.abs(dx)<1e-8){if(Math.abs(px-b.x)>r)return null;}else{let a=(b.x-r-px)/dx,z=(b.x+r-px)/dx;if(a>z){const s=a;a=z;z=s;}lo=Math.max(lo,a);hi=Math.min(hi,z);if(lo>hi)return null;}r=b.h/2+pad;if(Math.abs(dy)<1e-8){if(Math.abs(py-b.y)>r)return null;}else{let a=(b.y-r-py)/dy,z=(b.y+r-py)/dy;if(a>z){const s=a;a=z;z=s;}lo=Math.max(lo,a);hi=Math.min(hi,z);if(lo>hi)return null;}return lo;}
function xRaySurface(px,py,dx,dy,limit,pad=0){
 let best={t:limit,target:null,kind:''};const x=xData();if(!x)return best;
 const check=(t,target,kind)=>{if(t!==null&&t<=best.t){best={t,target,kind};}};
 for(const b of xBoxes())check(xRayRect(px,py,dx,dy,b,pad),b,'wall');
 if(x.id==='powder')for(const b of x.bombs)if(!b.dead)check(rayCircle(px,py,dx,dy,b.x,b.y,10+pad),b,'bomb');
 if(x.id==='drift')for(const r of [...x.rocks,...x.satellites])if(!r.dead)check(rayCircle(px,py,dx,dy,r.x,r.y,r.r+pad),r,r.satellite?'satellite':'rock');
 return best;
}
function xVisible(a,b){const n=norm(b.x-a.x,b.y-a.y),d=dist(a,b);return !xRaySurface(a.x,a.y,n.x,n.y,d-.01).target;}
function xWeaponFire(type,a){
 if(!isX()||state.phase!=='combat')return;
 const x=xData();if(x.id==='drift'){const recoil=type==='rocket'?25:type==='spread'?12:5;p.xVX=(p.xVX||0)-Math.cos(a)*recoil;p.xVY=(p.xVY||0)-Math.sin(a)*recoil;}
 if(type==='flame'){
  const level=specialistLevel(p,type),reach=dv('weapon.flame.range',172)*(1+.25*(level-1)),spread=dv('weapon.flame.angle',.34)*(1+.15*(level-1)),m=playerMuzzle();
  for(const off of[-spread*.85,0,spread*.85]){const d=xRaySurface(m.x,m.y,Math.cos(a+off),Math.sin(a+off),reach);if(d.target)xHitSurface(d,.6,p.pid??0,Math.cos(a+off),Math.sin(a+off));}
 }
}
function xRayImpact(start,end,damage=1,owner=p.pid??0){
 if(!isX())return;const n=norm(end.x-start.x,end.y-start.y),d=xRaySurface(start.x,start.y,n.x,n.y,dist(start,end)+.1,2);
 if(d.target)xHitSurface(d,damage,owner,n.x,n.y);
}
function xHitSurface(hit,damage,owner,dx=0,dy=0){
 const q=hit.target;if(!q)return;
 if(hit.kind==='bomb'&&q.fuse>.25){q.fuse=.02;q.owner=owner;}
 if(hit.kind==='rock'){q.vx+=dx*28;q.vy+=dy*28;q.owner=owner;floatDamage(q,Math.min(q.hp,damage));q.hp-=damage;if(q.hp<=0)xBreakRock(q);}
 if(hit.kind==='satellite'){floatDamage(q,Math.min(q.hp,damage));q.hp-=damage;if(q.hp<=0){q.dead=true;explode(q.x,q.y,27,'#a9c7e7',true);}}
}
function xBullets(dt){
 const x=xData(),living=xPlayers();
 const advance=(list,hostile)=>{
  for(const b of list){
   if(b.dead)continue;b.hitIds??=new Set();b.px=b.x;b.py=b.y;const len=Math.hypot(b.vx,b.vy)*dt,n=norm(b.vx,b.vy),surface=xRaySurface(b.x,b.y,n.x,n.y,len,b.r||2);let limit=surface.t;
   const targets=hostile?living:enemies,hits=[];
   for(const e of targets){if(e.dead||e.deadT>0||e.spawn>.34||b.hitIds.has(e.id)||hostile&&e.xLeap)continue;const t=rayCircle(b.x,b.y,n.x,n.y,e.x,e.y,e.r+(b.r||2));if(t!==null&&t<=limit)hits.push({e,t});}
   hits.sort((a,b)=>a.t-b.t);
   for(const {e,t}of hits){if(b.dead)break;b.x=b.px+n.x*t;b.y=b.py+n.y*t;
    if(x.id==='paint'){xPaintLine({x:b.px,y:b.py},b,hostile?2:1,hostile?22:16);xPaintDisk(b.x,b.y,hostile?28:48,hostile?2:1);}
    if(hostile){const incoming=Math.atan2(b.py-e.y,b.px-e.x),blocked=x.id==='paint'&&e.inkGuardT>0&&Math.abs(Math.atan2(Math.sin(incoming-e.aim),Math.cos(incoming-e.aim)))<1;if(!blocked){if(coop.running)coopWith(e,()=>hitPlayer());else hitPlayer();}if(x.id==='paint')inkBurst(b.x,b.y,blocked?'#b3fff0':'#f34aab',6);b.dead=true;}
    else{state.hits++;if(b.type==='rocket'){xSplash(b.x,b.y,rocketBlast(b),b.damage,b.owner??0);b.dead=true;}else{damageEnemy(e,b.damage,false,'normal',b.owner??0);b.hitIds.add(e.id);if(b.type!=='laser'||!dv('weapon.laser.pierce',true))b.dead=true;}}
   }
   if(!b.dead){b.x=b.px+n.x*limit;b.y=b.py+n.y*limit;if(x.id==='paint')xPaintLine({x:b.px,y:b.py},b,hostile?2:1,hostile?20:16);
    if(surface.target){if(!hostile)xHitSurface(surface,b.damage||1,b.owner??0,n.x,n.y);if(b.type==='rocket')xSplash(b.x,b.y,rocketBlast(b),b.damage,b.owner??0);b.dead=true;}
   }
   b.t-=dt;if(b.t<=0||b.x<BOUNDS.l||b.x>BOUNDS.r||b.y<BOUNDS.t||b.y>BOUNDS.b)b.dead=true;
  }
  return list.filter(b=>!b.dead);
 };
 bullets=advance(bullets,false);enemyBullets=advance(enemyBullets,true);
}
function xSplash(px,py,r,damage,owner){
 explode(px,py,r);
 if(xData().id==='paint')xPaintDisk(px,py,r,1);
 for(const e of enemies)if(!e.dead&&dist({x:px,y:py},e)<r+e.r&&xVisible({x:px,y:py},e))damageEnemy(e,damage,false,'normal',owner);
 if(xData().id==='powder')for(const b of xData().bombs)if(dist({x:px,y:py},b)<r){b.fuse=Math.min(b.fuse,.04);b.owner=owner;}
 if(xData().id==='drift')for(const rock of [...xData().rocks,...xData().satellites])if(!rock.dead&&dist({x:px,y:py},rock)<r+rock.r)xHitSurface({kind:rock.satellite?'satellite':'rock',target:rock},damage,owner);
}
function xAction(id=circuit.current){
 if(arcadeInputBlocked()||p.rollT>0)return false;
 if(!isX()||id!==circuit.current||state.mode!=='play'||state.phase!=='combat'||p.deadT>0||state.lives<=0||xData().ready>0)return false;
 if(coop.running&&coop.role==='client')return coopAction('experiment-'+id);
 const x=xData();
 if(id==='haunted'&&p.xTether>=0){const e=enemies.find(e=>e.id===p.xTether);if(e)e.xHeld=-1;p.xTether=-1;return true;}
 if(p.xCD>0)return false;
 if(id==='powder'){
  const cell=xCellAt(p.x,p.y);if(cell<0||x.grid[cell]||x.bombs.length>=24||x.bombs.some(b=>!b.dead&&b.cell===cell)||x.bombs.filter(b=>!b.dead&&b.owner===(p.pid??0)&&!b.barrel).length>=3)return false;
  const q=xCellCenter(cell);x.bombs.push({id:++x.nextId,cell,x:q.x,y:q.y,fuse:2.2,owner:p.pid??0,barrel:false});p.xCD=.45;
 }else if(id==='haunted'){
  const e=enemies.filter(e=>!e.dead&&e.xWeak>0&&e.xHeld<0&&dist(e,p)<200).sort((a,b)=>dist(a,p)-dist(b,p))[0];
  if(!e){xNotice('WEAKEN A SPIRIT WITH YOUR GUN, THEN TETHER');return false;}
  e.xHeld=p.pid??0;p.xTether=e.id;p.xSwingIds=[];p.xCD=.2;
 }else if(id==='paint'){if(x.paint[xCellAt(p.x,p.y)]!==1){xNotice('INK THE FLOOR FIRST / SQUID ROLL STARTS IN YOUR TEAL INK');return false;}p.xDashT=.32;p.xDashAim=p.aim;p.xCD=3.5;p.invuln=Math.max(p.invuln,.35);xPaintDisk(p.x,p.y,48,1);}
 else if(id==='drift'){p.xVX=p.xVY=0;p.xCD=3.5;x.stats.brakes++;for(const s of x.salvage)if(dist(p,s)<150){const n=norm(p.x-s.x,p.y-s.y);s.vx=n.x*240;s.vy=n.y*240;}spark(p.x,p.y,'#b0e5ff',14,120);}
 else if(id==='train'){
  const from=xCarAt(p.x,p.y),candidates=x.cars.filter(c=>c.id!==from?.id).map(c=>{const tx=clamp(p.x+Math.cos(p.aim)*210,c.x-c.w/2+20,c.x+c.w/2-20),ty=clamp(p.y+Math.sin(p.aim)*210,c.y-c.h/2+20,c.y+c.h/2-20),d=Math.hypot(tx-p.x,ty-p.y),a=Math.atan2(ty-p.y,tx-p.x);return{c,tx,ty,d,diff:Math.abs(Math.atan2(Math.sin(a-p.aim),Math.cos(a-p.aim)))};}).filter(v=>v.d>40&&v.d<260&&v.diff<.8).sort((a,b)=>a.diff-b.diff||a.d-b.d);
  if(!candidates.length){xNotice('AIM AT ANOTHER ROOF TO VAULT');return false;}const q=candidates[0];p.xLeap={x:p.x,y:p.y,tx:q.tx,ty:q.ty,car:q.c.id,ox:q.tx-q.c.x,oy:q.ty-q.c.y,t:0};p.xCD=1.1;p.invuln=Math.max(p.invuln,.42);
 }
 audio.play('click');updateHUD(true);return true;
}
function xDetonate(first){
 const x=xData(),queue=[first],seen=new Set(),cells=new Set();let owner=first.owner;
 while(queue.length){const b=queue.shift();if(b.dead||seen.has(b.id))continue;seen.add(b.id);b.dead=true;if(owner<0&&b.owner>=0)owner=b.owner;cells.add(b.cell);
  const col=b.cell%x.cols,row=Math.floor(b.cell/x.cols);
  for(const [dc,dr]of [[1,0],[-1,0],[0,1],[0,-1]])for(let reach=1;reach<=5;reach++){
   const c=col+dc*reach,r=row+dr*reach;if(c<0||r<0||c>=x.cols||r>=x.rows)break;const i=r*x.cols+c,v=x.grid[i];if(v===1)break;cells.add(i);
   for(const other of x.bombs)if(!other.dead&&other.cell===i)queue.push(other);
   if(v>=2){x.grid[i]=0;if(v===3){x.stats.caches++;const q=xCellCenter(i);spawnPickup('gold',q.x,q.y,45);floatText('MAGAZINE OPEN',q.x,q.y-20,'#ffd99b',1);}break;}
  }
 }
 x.gridVersion++;x.stats.chain=Math.max(x.stats.chain,seen.size);x.blasts.push({cells:[...cells],t:.42,owner});if(x.blasts.length>16)x.blasts.shift();
 for(const e of enemies)if(!e.dead&&cells.has(xCellAt(e.x,e.y)))damageEnemy(e,24,false,'powder',owner<0?0:owner);
 for(const q of xPlayers())if(cells.has(xCellAt(q.x,q.y))){hurtPlayer(q);}
 explode(first.x,first.y,35,'#ffbd73');if(seen.size>=3){floatText(seen.size+' BOMB CHAIN',first.x,first.y-40,'#fff0b0',1.3);addScore(seen.size*750);}
 x.bombs=x.bombs.filter(b=>!b.dead);
}
function xPaintDisk(px,py,r,team){
 const x=xData();if(x?.id!=='paint')return;
 const left=Math.max(0,Math.floor((px-r-x.left)/x.cell)),right=Math.min(x.cols-1,Math.floor((px+r-x.left)/x.cell)),top=Math.max(0,Math.floor((py-r-x.top)/x.cell)),bottom=Math.min(x.rows-1,Math.floor((py+r-x.top)/x.cell));let changed=false;
 for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){const i=row*x.cols+col,q=xCellCenter(i);if(Math.hypot(q.x-px,q.y-py)<r+x.cell*.5&&x.paint[i]!==team){x.paint[i]=team;changed=true;}}
 if(changed)x.paintVersion++;
}
function xPaintLine(a,b,team,r=17){const d=dist(a,b),steps=Math.max(1,Math.ceil(d/24));for(let i=0;i<=steps;i++)xPaintDisk(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,r,team);}
function xPaintShare(){const x=xData();return x.paint.filter(v=>v===1).length/Math.max(1,x.paint.length);}
function xBreakRock(rock){
 const x=xData();if(rock.dead)return;rock.dead=true;explode(rock.x,rock.y,rock.r,'#afbecd',true);
 x.salvage.push({id:++x.nextId,x:rock.x,y:rock.y,vx:rock.vx*.5,vy:rock.vy*.5});
 if(rock.level>1)for(const side of[-1,1])x.rocks.push({id:++x.nextId,x:clamp(rock.x+side*20,45,915),y:rock.y,r:15,hp:3,vx:rock.vx+side*55,vy:rock.vy-side*25,level:1,owner:rock.owner,hitT:0});
 x.rocks=x.rocks.filter(r=>!r.dead);
}
function xCapture(e,trapIndex){
 const x=xData(),trap=x.traps[trapIndex];if(e.dead||e.xHeld<0||e.xWeak<=0||trap.t>0)return false;
 const q=xPlayers().find(q=>(q.pid??0)===e.xHeld);if(!q)return false;
 q.xTether=-1;trap.t=2.5;trap.used++;x.stats.trapMask|=1<<trapIndex;x.stats.captures++;
 xDefeat(e,false,q.pid??0,'capture');floatText('SPIRIT CAPTURED',trap.x,trap.y-25,'#a8f6d8',1.2);audio.play('power');return true;
}
function xDamageEnemy(e,damage,noDrop=false,kind='normal',owner=p.pid??0){
 if(e.dead||e.spawn>.34||damage<=0||e.xPause>0||isX()&&state.phase!=='combat')return;
 const x=xData(),chief=X_BOSSES.includes(e.type),ghost=X_GHOSTS.includes(e.type);
 if(e.type==='xForeman'&&kind!=='powder'&&kind!=='wipe')damage*=.025;
 if(e.type==='xDirector'&&x?.id==='paint'&&x.paint[xCellAt(e.x,e.y)]!==1)damage*=.06;
 if(e.type==='xCollector'&&x?.satellites.some(q=>!q.dead))damage*=.035;
 if(e.type==='xEngine'&&e.xOpen<=0&&kind!=='wipe')damage*=.04;
 if(chief&&e.xPhase<3)damage=Math.min(damage,Math.max(0,e.hp-e.maxHp*(3-e.xPhase)/3));
 floatDamage(e,Math.min(Math.max(0,e.hp-(ghost?1:0)),damage));e.hp-=damage;e.hit=.1;
 if(chief&&e.xPhase<3&&e.hp<=e.maxHp*(3-e.xPhase)/3+1e-7){e.xPhase++;e.xPause=1.2;e.xWindup=0;enemyBullets=[];floatText('PHASE '+e.xPhase,e.x,e.y-55,'#ffd89a',1.3);}
 if(ghost){e.hp=Math.max(1,e.hp);if(e.hp<=Math.max(1,e.maxHp*.2)&&(!chief||e.xPhase===3)){if(e.xWeak<=0&&e.xHeld<0)floatText('TETHER NOW',e.x,e.y-30,'#d6fff2',.9);e.xWeak=7;}return;}
 if(e.hp<=0)xDefeat(e,noDrop,owner,kind);
}
function xDefeat(e,noDrop=false,owner=0,kind='normal'){
 if(e.dead)return;e.dead=true;e.hp=0;e.creditPid=owner;e.killedBy=kind;creditEnemy(e);if(isPaint())inkBurst(e.x,e.y,'#f24aa5',20);else spark(e.x,e.y,X_COLORS[circuit.current]||C.gold,15,140);
 if(isX()&&kind==='wreckage')xData().stats.rockKills++;
 if(X_BOSSES.includes(e.type)){xFinish();return;}
 if(!noDrop){if(Math.random()<.14)spawnPickup('gold',e.x,e.y);else if(Math.random()<.08)spawnPickup('shield',e.x,e.y);}
}
function xAwaken(){
 const x=xData();if(x.stage==='boss'||x.stage==='clear')return;
 x.stage='boss';x.spawnT=3;
 const type=X_BOSSES[X_IDS.indexOf(x.id)],chief=xSpawn(type,480,x.id==='train'?144:124);chief.spawn=1.1;chief.shootT=1.8;
 if(x.id==='drift')for(let i=0;i<3;i++)x.satellites.push({id:++x.nextId,x:chief.x,y:chief.y,r:13,hp:12*coopHealthScale(),satellite:true,angle:i*TAU/3,dead:false});
 if(x.id==='train'){const car=x.cars.find(c=>c.id===4);chief.x=car.x;chief.y=car.y;chief.xCar=4;}
 if(x.id==='powder'){chief.x=480;chief.y=232;for(let row=2;row<=4;row++)for(let col=6;col<=10;col++)if(x.grid[row*x.cols+col]!==3)x.grid[row*x.cols+col]=0;x.gridVersion++;}
 announce(X_NAMES[type],xBossHint(chief),'',2.2,'THE FINAL ACT');
}
function xFinish(){
 const x=xData();if(!x||x.stage==='clear'||roomRecord().cleared)return;
 if(x.id==='paint'){x.stats.paintBest=xPaintShare();x.stats.murals=x.stencils.filter(s=>{const i=xCellAt(s.x,s.y);return i>=0&&[i,i-1,i+1,i-x.cols,i+x.cols].every(j=>x.paint[j]===1);}).length;}
 roomRecord().xSummary={...x.stats,bossDead:true};x.stage='clear';x.bombs=[];x.blasts=[];
 roomRecord().xReturn={grid:x.grid.slice(),gridVersion:x.gridVersion,paint:x.paint.slice(),paintVersion:x.paintVersion,stats:{...x.stats},pads:x.pads.map(q=>({...q})),traps:x.traps.map(q=>({...q})),rocks:[],salvage:[],satellites:[],bags:x.bags.map(q=>({...q}))};
 enemies=[];enemyBullets=[];for(const q of xPlayers()){q.xTether=-1;q.xLeap=null;q.xVX=q.xVY=0;}
 clearWave();
 if(['powder','paint','train'].includes(x.id))sponsorGifts.forEach(gift=>{gift.x=x.id==='train'?220+gift.index*260:329+gift.index*151;gift.y=x.id==='powder'?424:x.id==='train'?364:440;});
}
function xBossHint(e=xBoss()){
 if(!e)return '';
 if(e.xPause>0||e.spawn>0)return 'PHASE CHANGE / GET READY';
 return {xForeman:'BOMBS BREAK HIS ARMOR / SHOOT THE FUSES',xPorter:e.xWeak>0?'TETHER THE PORTER / DRAG HIM TO A TRAP':'WEAKEN THE PORTER / WATCH THE PORTRAITS',xDirector:'PAINT THE FLOOR UNDER THE DIRECTOR TO HURT IT',xCollector:xData()?.satellites.some(q=>!q.dead)?'BREAK THE THREE ORBITING SHIELDS':'CORE EXPOSED / BRAKE AGAINST THE PULL',xEngine:e.xOpen>0?'BOILER OPEN / FIRE NOW':'DODGE THE VOLLEY / WAIT FOR THE BOILER'}[e.type]||'';
}
function xEnemyUpdate(e,dt){
 const x=xData();if(!x||!isX())return;e.xAge=(e.xAge||0)+dt;e.xPause=Math.max(0,(e.xPause||0)-dt);e.xHitCD=Math.max(0,(e.xHitCD||0)-dt);e.xOpen=Math.max(0,(e.xOpen||0)-dt);
 if(e.spawn>0||x.ready>0||state.phase!=='combat'||e.xPause>0)return;
 const chief=X_BOSSES.includes(e.type),ghost=X_GHOSTS.includes(e.type);
 if(ghost&&e.xHeld>=0)return;
 if(ghost&&e.xWeak>0){e.xWeak=Math.max(0,e.xWeak-dt);if(!e.xWeak)e.hp=Math.max(e.hp,e.maxHp*.5);return;}
 const target=xPlayers().reduce((a,b)=>!a||dist(e,b)<dist(e,a)?b:a,null);if(!target)return;
 const a=Math.atan2(target.y-e.y,target.x-e.x),d=dist(target,e);e.aim=a;
 let speed=e.speed,dx=Math.cos(a),dy=Math.sin(a);
 if(chief){
  if(e.type==='xForeman'){dx=Math.cos(e.xAge*.6);dy=Math.sin(e.xAge*.8)*.3;}
  else if(e.type==='xPorter'){dx=Math.cos(e.xAge*.9);dy=Math.sin(e.xAge*.65);}
  else if(e.type==='xDirector'){dx=Math.cos(e.xAge*.45);dy=Math.sin(e.xAge*.8);xPaintDisk(e.x,e.y,55,2);}
  else if(e.type==='xCollector'){dx=Math.cos(e.xAge*.55);dy=Math.sin(e.xAge*.7);}
  else if(e.type==='xEngine'){const car=x.cars.find(c=>c.id===4);e.x=car.x;e.y=car.y;speed=0;}
 }else if(['xBellhop','xMole','xRoller','xSaucer','xGatling'].includes(e.type)&&d<220){dx=-Math.sin(a);dy=Math.cos(a);speed*=.55;}
 if(x.id==='paint'&&!chief){xPaintDisk(e.x,e.y,e.type==='xRoller'?35:20,2);if(x.paint[xCellAt(e.x,e.y)]===2)speed*=1.35;}
 if(x.id==='powder'&&!chief){
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]],choices=dirs.map(([nx,ny])=>({nx,ny,score:Math.hypot(target.x-(e.x+nx*38),target.y-(e.y+ny*38))})).filter(v=>xPositionSafe(e.x+v.nx*22,e.y+v.ny*22,e.r)).sort((a,b)=>a.score-b.score);
  if(choices.length){dx=choices[0].nx;dy=choices[0].ny;}else speed=0;
 }
 if(x.id==='train'&&!chief){const car=x.cars.find(c=>c.id===e.xCar)||x.cars[0];e.x=clamp(e.x+dx*speed*dt,car.x-car.w/2+22,car.x+car.w/2-22);e.y=clamp(e.y+dy*speed*dt,car.y-car.h/2+22,car.y+car.h/2-22);}
 else if(ghost){e.x=clamp(e.x+dx*speed*dt,65,895);e.y=clamp(e.y+dy*speed*dt,80,470);}
 else if(e.type!=='xEngine'){xMove(e,dx*speed*dt,dy*speed*dt,dt);e.x=clamp(e.x,50+e.r,910-e.r);e.y=clamp(e.y,66+e.r,494-e.r);}
 e.shootT-=dt*dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1);
 if(e.xWindup>0){e.xWindup=Math.max(0,e.xWindup-dt);if(!e.xWindup)xEnemyAttack(e,target);}
 else if(e.shootT<=0){e.xWindup=chief?.8:.55;e.heading=a;e.shootT=chief?3.4-.55*e.xPhase:e.type==='xFuse'?3.3:2.8;}
 if(d<e.r+target.r&&!target.xLeap){if(coop.running)coopWith(target,()=>hitPlayer());else hitPlayer();}
}
function xEnemyAttack(e,target){
 if(isPaint()){inkEnemyAttack(e);return;}
 const x=xData(),phase=e.xPhase||1;if(!dv('enemy.fire',true)||x.stage==='clear')return;
 if(e.type==='xForeman'||e.type==='xFuse'){
  const q=e.type==='xForeman'?target:e,cell=xCellAt(q.x,q.y);if(cell>=0&&!x.grid[cell]&&x.bombs.length<24&&!x.bombs.some(b=>b.cell===cell)){const pos=xCellCenter(cell);x.bombs.push({id:++x.nextId,cell,...pos,fuse:1.7,owner:-1,barrel:false});}
  if(e.type==='xFuse')return;
 }
 if(e.type==='xPorter'&&phase>=2&&enemies.filter(e=>!e.dead).length<14){xSpawn('xWisp',180+(Math.sin(e.xAge)>0?600:0),120);}
 if(e.type==='xDirector'){for(let i=0;i<phase+1;i++)xPaintDisk(130+((e.xAge*63+i*251)%700),110+((i*121+e.xAge*17)%330),55,2);}
 if(e.type==='xEngine')e.xOpen=1.4;
 const count=X_BOSSES.includes(e.type)?3+phase*2:['xBellhop','xRoller','xSaucer','xGatling'].includes(e.type)?3:1;
 for(let i=0;i<count;i++){const a=e.heading+(i-(count-1)/2)*.14;emitBullet(e.x,e.y,a,X_BOSSES.includes(e.type)?155+phase*12:155,'normal',e.type);}
 if(e.type==='xCollector'&&phase===3)for(let i=0;i<12;i++)emitBullet(e.x,e.y,e.xAge*.2+i*TAU/12,110,'normal',e.type);
}
function xWave(){
 const x=xData(),index=X_IDS.indexOf(x.id),types=[['xFuse','xMole'],['xWisp','xBellhop'],['xDauber','xRoller'],['xDrone','xSaucer'],['xBandit','xGatling']][index];
 x.wave++;const count=x.stage==='boss'?2:x.id==='haunted'?3:4;
 for(let i=0;i<count;i++){
  let px=90+((x.wave*197+i*227)%770),py=i%2?100:450;
  if(x.id==='powder'){const players=xPlayers(),cells=x.grid.map((v,i)=>v?null:i).filter(i=>i!==null&&players.every(q=>dist(xCellCenter(i),q)>130));if(!cells.length)continue;const q=xCellCenter(cells[(x.wave*7+i*11)%cells.length]);px=q.x;py=q.y;}
  const e=xSpawn(types[i===count-1?1:0],px,py);
  if(x.id==='train'){e.xCar=(x.wave+i)%6;const car=x.cars.find(c=>c.id===e.xCar);e.x=car.x;e.y=car.y-28;}
 }
}
function xStep(dt){
 const x=xData();if(!x||!isX()||state.phase!=='combat')return;
 x.time+=dt;x.ready=Math.max(0,x.ready-dt);for(const q of coop.running?coop.players:[p])q.xCD=Math.max(0,(q.xCD||0)-dt);
 if(x.ready>0)return;if(x.stage==='intro')x.stage='objective';
 const living=xPlayers();if(!living.length)return;
 for(const q of living)if(q.xTether>=0&&!enemies.some(e=>!e.dead&&e.id===q.xTether&&e.xHeld===(q.pid??0)))q.xTether=-1;
 if(!x.spawnStopped&&!dv('spawn.stop',false)&&!dv('sim.freezeAI',false)){
  x.spawnT-=dt;const cap=x.id==='haunted'?12:26;
  if(x.spawnT<=0&&enemies.filter(e=>!e.dead).length<cap){xWave();x.spawnT=x.id==='haunted'?8:x.stage==='boss'?9:7.5;}
 }
 if(dv('spawn.supplies',true)){x.supplyT-=dt;if(x.supplyT<=0){const q=living[Math.floor(x.time/10)%living.length];let spot={x:clamp(q.x+54,80,880),y:clamp(q.y,100,460)};if(!xPositionSafe(spot.x,spot.y,12))spot={x:q.x,y:q.y};spawnPickup(Math.floor(x.time/10)%3===0?'shield':x.id==='paint'?INK_DROPS[Math.floor(x.time/10)%INK_DROPS.length]:roomDef().gun,spot.x,spot.y,25);x.supplyT=10;}}
 if(x.id==='powder'){
  for(const b of x.bombs)if(!b.barrel||b.fuse<20)b.fuse-=dt;for(const b of [...x.bombs])if(!b.dead&&b.fuse<=0)xDetonate(b);
  for(const blast of x.blasts)blast.t-=dt;x.blasts=x.blasts.filter(b=>b.t>0);
  if(x.stats.caches===3)xAwaken();
 }else if(x.id==='haunted'){
  for(const t of x.traps)t.t=Math.max(0,t.t-dt);
  for(const e of enemies){if(e.dead||e.xHeld<0)continue;const q=living.find(q=>(q.pid??0)===e.xHeld);
   if(!q||q.xTether!==e.id){const owner=coop.players.find(q=>q.pid===e.xHeld);if(owner?.xTether===e.id)owner.xTether=-1;e.xHeld=-1;e.xCapture=0;continue;}
   const tx=q.x+Math.cos(q.aim)*68,ty=q.y+Math.sin(q.aim)*68,old={x:e.x,y:e.y};e.x+=(tx-e.x)*Math.min(1,dt*7);e.y+=(ty-e.y)*Math.min(1,dt*7);e.xWeak=7;
   if(dist(q,e)>210){q.xTether=-1;e.xHeld=-1;continue;}
   if(dist(old,e)>dt*22)for(const other of enemies)if(other!==e&&!other.dead&&other.xHeld<0&&other.xHitCD<=0&&dist(e,other)<e.r+other.r+8){other.xHitCD=.75;damageEnemy(other,4,false,'swing',q.pid??0);if(!q.xSwingIds.includes(other.id))q.xSwingIds.push(other.id);x.stats.swingBest=Math.max(x.stats.swingBest,q.xSwingIds.length);spark(other.x,other.y,'#bdffdf',8,120);}
   const ti=x.traps.findIndex(t=>t.t<=0&&dist(t,e)<33);e.xCapture=ti>=0?(e.xCapture||0)+dt:0;if(e.xCapture>.5)xCapture(e,ti);
  }
  if(x.stats.captures>=9)xAwaken();
 }else if(x.id==='paint'){
  for(const pad of x.pads){if(pad.done)continue;const covered=x.paint[xCellAt(pad.x,pad.y)]===1;
   pad.progress=clamp(pad.progress+(covered&&living.some(q=>dist(q,pad)<48)?dt:-dt*.15),0,4);if(pad.progress>=4){pad.done=true;floatText('PRESS CLAIMED',pad.x,pad.y-30,'#9affed',1.1);addScore(2500);}
  }
  if(x.pads.every(p=>p.done))xAwaken();
 }else if(x.id==='drift'){
  for(const rock of [...x.rocks]){
   rock.hitT=Math.max(0,rock.hitT-dt);rock.x+=rock.vx*dt;rock.y+=rock.vy*dt;
   if(rock.x<BOUNDS.l+rock.r||rock.x>BOUNDS.r-rock.r){rock.vx*=-1;rock.x=clamp(rock.x,BOUNDS.l+rock.r,BOUNDS.r-rock.r);}if(rock.y<BOUNDS.t+rock.r||rock.y>BOUNDS.b-rock.r){rock.vy*=-1;rock.y=clamp(rock.y,BOUNDS.t+rock.r,BOUNDS.b-rock.r);}
   if(rock.owner>=0&&Math.hypot(rock.vx,rock.vy)>55&&rock.hitT<=0)for(const e of enemies)if(!e.dead&&dist(e,rock)<e.r+rock.r){damageEnemy(e,9,false,'wreckage',rock.owner);rock.hitT=.5;rock.vx*=-.7;rock.vy*=-.7;break;}
  }
  const chief=xBoss();for(const sat of x.satellites){if(!chief)break;sat.angle+=dt*.65;sat.x=chief.x+Math.cos(sat.angle)*78;sat.y=chief.y+Math.sin(sat.angle)*65;}x.satellites=x.satellites.filter(q=>!q.dead);
  for(const s of x.salvage){s.x=clamp(s.x+s.vx*dt,35,925);s.y=clamp(s.y+s.vy*dt,45,515);s.vx*=Math.exp(-dt*.5);s.vy*=Math.exp(-dt*.5);const q=living.find(q=>(q.xCargo||0)<3&&dist(q,s)<26);if(q){q.xCargo=(q.xCargo||0)+1;s.taken=true;audio.play('cash');}}
  x.salvage=x.salvage.filter(q=>!q.taken);
  for(const q of living)if(q.xCargo>0&&Math.hypot(q.x-480,q.y-280)<64){x.stats.delivered+=q.xCargo;addScore(q.xCargo*1500);floatText('SALVAGE +'+q.xCargo,480,250,'#ffd5a1',1);q.xCargo=0;}
  if(x.stats.delivered>=12)xAwaken();
 }else if(x.id==='train'){
  for(const car of x.cars){const old=car.x;car.x=220+(car.id%3)*260+(car.id>=3?Math.sin(x.time*.42+car.id*.8)*57:0);car.dx=car.x-old;
   for(const q of living)if(!q.xLeap&&Math.abs(q.x-old)<car.w/2&&Math.abs(q.y-car.y)<car.h/2)q.x+=car.dx;
   for(const e of enemies)if(e.xCar===car.id)e.x+=car.dx;
  }
  for(const b of x.bags)if(!b.taken){const car=x.cars.find(c=>c.id===b.car);b.x=car.x+b.offset;b.y=car.y+27;const q=living.find(q=>!q.xLeap&&dist(q,b)<25);if(q){b.taken=true;x.stats[b.kind==='bag'?'bags':'bonds']++;addScore(b.kind==='bag'?5000:1500);floatText(b.kind==='bag'?'MAIL SECURED':'GOLD BOND',b.x,b.y-24,'#ffdc83',1);}}
  if(x.stats.bags===3)xAwaken();
 }
}
function xObjective(){const x=xData();if(!x)return '';if(x.stage==='boss')return X_NAMES[xBoss()?.type]||'FINAL ACT';return {powder:'MAGAZINES '+x.stats.caches+'/3 / CHAIN '+x.stats.chain,haunted:'SPIRITS '+Math.min(9,x.stats.captures)+'/9 / WEAKEN → TETHER → TRAP',paint:'PRESSES '+x.pads.filter(p=>p.done).length+'/3 / '+Math.round(xPaintShareSafe()*100)+'% PAINTED',drift:'SALVAGE '+x.stats.delivered+'/12 / CARRY '+(p.xCargo||0)+'/3',train:'MAIL '+x.stats.bags+'/3 / BONDS '+x.stats.bonds+'/6'}[x.id]||'';}
function xPaintShareSafe(){return xData()?.id==='paint'?xPaintShare():0;}
function xActionLabel(){if(circuit.current==='haunted'&&p.xTether>=0)return 'RELEASE';return p.xCD>0?'READY '+p.xCD.toFixed(1)+'s':{powder:'BOMB',haunted:'TETHER',paint:'SQUID ROLL',drift:'BRAKE',train:'VAULT'}[circuit.current];}
function xPollPad(){if(!isX()||state.mode!=='play'){xLocal.pad=false;return;}let pad;try{pad=[...(navigator.getGamepads?.()||[])].find(q=>q?.connected);}catch{}const down=!!pad?.buttons[3]?.pressed;if(down&&!xLocal.pad)xAction();xLocal.pad=down;}
function xSetup(){window.addEventListener('keydown',e=>{if(isX()&&state.mode==='play'&&e.code==='KeyT'&&!e.repeat&&!e.target.closest?.('input,select,textarea')){e.preventDefault();e.stopImmediatePropagation();xAction();}},true);}
function xFloor(){
 const id=xData().id,key=id+':'+W+':'+H;if(xLocal.key===key)return xLocal.floor;
 const c=document.createElement('canvas'),scale=id==='paint'?2:1;c.width=W*scale;c.height=H*scale;const g=c.getContext('2d');g.scale(scale,scale);
 const box=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
 const stroke=(x,y,w,h,col,width=1)=>{g.strokeStyle=col;g.lineWidth=width;g.strokeRect(x,y,w,h);};
 const word=(s,x,y,size,col)=>{g.font='bold '+size+'px Courier New';g.textAlign='center';g.fillStyle=col;g.fillText(s,x,y);};
 if(id==='powder'){
  box(0,0,960,560,'#242438');box(30,35,900,490,'#714149');box(58,54,844,452,'#2d3444');
  for(let row=0;row<9;row++)for(let col=0;col<17;col++){box(72+col*48,64+row*48,47,47,(row+col)%2?'#434557':'#3b3d4d');box(75+col*48,67+row*48,4,4,'#535363');}
  for(let i=0;i<30;i++){box(35+i*30,40,15,7,i%2?'#f5b65e':'#382634');box(35+i*30,515,15,7,i%2?'#382634':'#f5b65e');}
  word('POWDER KEG',480,29,15,'#ffd996');word('BMBP DEMOLITION COMPANY  /  MIND THE FUSE',480,549,10,'#dfb09d');
 }else if(id==='haunted'){
  box(0,0,960,560,'#101626');box(25,37,910,478,'#394449');box(53,65,854,425,'#4e303e');
  for(let y=75;y<490;y+=32)for(let x=60;x<900;x+=32){g.fillStyle='#6e4554';g.beginPath();g.moveTo(x+15,y);g.lineTo(x+28,y+14);g.lineTo(x+15,y+28);g.lineTo(x+2,y+14);g.closePath();g.fill();box(x+12,y+11,6,6,'#ab8562');}
  stroke(73,82,814,389,'#bb9a64',3);stroke(81,90,798,373,'#806250');
  for(const x of[145,345,615,815]){box(x-34,29,68,49,'#bb9a64');box(x-29,33,58,40,'#1a2632');word('◇',x,60,27,'#9eb9a6');}
  box(400,20,160,65,'#162735');stroke(405,25,150,55,'#d6b681',2);word('THE ASTER',480,49,18,'#ffe1a8');word('HOTEL & SPIRITS',480,66,9,'#90c9ba');
  for(const x of[35,925])for(const y of[120,240,360,475]){box(x-4,y-12,8,25,'#c29865');box(x-9,y-10,18,8,'#eace9a');}
  word('PLEASE DO NOT DISTURB THE DEAD',480,539,10,'#adbbad');
 }else if(id==='paint'){
  inkFloor(g);
 }else if(id==='drift'){
  box(0,0,960,560,'#070f23');
  for(let i=0;i<200;i++){const x=(i*197+31)%960,y=(i*113+53)%560;box(x,y,i%9===0?2:1,i%9===0?2:1,['#7186a6','#e4d3ae','#3d557a'][i%3]);}
  for(let i=0;i<6;i++){const x=i*181-100,y=25+(i*119)%360;g.save();g.translate(x,y);g.rotate(-.3);box(0,0,210,64,'#12253a');box(18,8,150,42,'#193048');for(let k=0;k<6;k++)box(k*31,15,16,29,'#0b1b2e');box(174,6,28,52,'#594a47');g.restore();}
  stroke(14,24,932,512,'#42647b',2);word('STAR DRIFT / ORBITAL SALVAGE',480,18,12,'#ddc4a3');
 }else{
  box(0,0,960,560,'#bc6454');const sky=g.createLinearGradient(0,0,0,560);sky.addColorStop(0,'#59465e');sky.addColorStop(.35,'#df9368');sky.addColorStop(1,'#a2533d');g.fillStyle=sky;g.fillRect(0,0,960,560);
  g.fillStyle='#ffd992';g.beginPath();g.arc(755,92,58,0,TAU);g.fill();
  for(let i=0;i<9;i++){g.fillStyle=i%2?'#845064':'#a35b5c';g.beginPath();g.moveTo(i*145-60,240);g.lineTo(i*145+20,130-(i%3)*19);g.lineTo(i*145+75,152);g.lineTo(i*145+130,240);g.fill();}
  word('HIGH NOON',480,39,24,'#ffe3a5');word('THE MILLION DOLLAR MAIL RUN',480,58,10,'#fce3bc');
 }
 xLocal.floor=c;xLocal.key=key;xLocal.paint=null;return c;
}
function xText(s,x,y,size=10,color='#eee3c3'){upright(x,y,()=>{ctx.save();ctx.font=isPaint()?(size<15?'800 '+size+'px system-ui':size+'px Showtime,Impact,sans-serif'):'bold '+size+'px Courier New';ctx.textAlign='center';if(!isPaint()||size>=15){ctx.fillStyle='#081320';ctx.fillText(s,x+1,y+1);}if(isPaint()&&/^P[1-4]$/.test(s)){ctx.strokeStyle='#11182d';ctx.lineWidth=2.5;ctx.strokeText(s,x,y);}ctx.fillStyle=color;ctx.fillText(s,x,y);ctx.restore();});}
function xDrawPowder(){
 const x=xData();
 for(let i=0;i<x.grid.length;i++){const v=x.grid[i];if(!v)continue;const q=xCellCenter(i),px=q.x-22,py=q.y-22;
  rect(px+3,py+7,44,43,'#131e2bb0');rect(px,py,44,42,v===1?'#858d9f':v===3?'#b36b34':'#b75d54');rect(px,py,44,5,v===1?'#bec1c5':'#e18c68');rect(px,py+37,44,5,'#302936');
  if(v===1){rect(px+5,py+8,34,26,'#626e83');for(const ox of[6,35])for(const oy of[8,31])rect(px+ox,py+oy,3,3,'#d3ccc2');}
  else{line(px,py+20,px+44,py+20,'#693f45',3);line(px+22,py+5,px+22,py+19,'#713e46',2);line(px+12,py+21,px+12,py+36,'#713e46',2);if(v===3){rect(px+10,py+7,24,26,'#f7cb73');xText('TNT',q.x,q.y+4,11,'#5a3439');}}
 }
 for(const b of x.bombs){const lit=b.fuse<20;ellipse(b.x+3,b.y+8,16,9,'#15202bb0');ellipse(b.x,b.y,14,15,b.barrel?'#93533d':'#18243d');ring(b.x,b.y,14,b.owner<0&&lit?'#f58c89':'#ffd48c',2);rect(b.x-3,b.y-18,6,8,'#a98b73');line(b.x,b.y-17,b.x+6,b.y-23,'#e5bc78',2);if(lit){ellipse(b.x+6,b.y-23,3+Math.sin(x.time*25)**2*3,3,'#fff1ae');xText(Math.max(0,b.fuse).toFixed(1),b.x,b.y+5,10,'#ffe3ad');}else{xText('TNT',b.x,b.y+4,8,'#f8dcab');}}
 for(const b of x.blasts){ctx.save();ctx.globalAlpha=Math.min(1,b.t/.12);for(const cell of b.cells){const q=xCellCenter(cell);rect(q.x-23,q.y-17,46,34,'#fb995a');rect(q.x-15,q.y-23,30,46,'#ffc976');rect(q.x-9,q.y-17,18,34,'#fff1bd');}ctx.restore();}
}
function xDrawHaunted(){
 const x=xData();
 for(const [i,t]of x.traps.entries()){ellipse(t.x,t.y,38,19,'#102b2e');ring(t.x,t.y,34,t.t>0?'#597e7b':'#91f9d3',2);ring(t.x,t.y,24,t.t>0?'#426264':'#d9ffe7',1);rect(t.x-13,t.y-6,26,14,'#ad9670');rect(t.x-9,t.y-3,18,7,t.t>0?'#384c50':'#cdfde2');xText(t.t>0?'RECHARGING':'TRAP '+(i+1),t.x,t.y+49,9,'#b8e8cb');}
 for(const b of xBoxes()){ellipse(b.x+3,b.y+18,b.w*.58,12,'#171721a0');rect(b.x-b.w/2,b.y-b.h/2,b.w,b.h,'#b19a70');rect(b.x-b.w/2+3,b.y-b.h/2+3,b.w-6,b.h-6,'#735d62');rect(b.x-5,b.y-11,10,22,'#acccd0');ellipse(b.x,b.y-12,9,4,'#ddded0');}
 for(const q of xPlayers())if(q.xTether>=0){const e=enemies.find(e=>e.id===q.xTether);if(e){ctx.save();ctx.globalAlpha=.25;line(q.x,q.y,e.x,e.y,'#93edda',9);ctx.globalAlpha=1;const mx=(q.x+e.x)/2+Math.sin(x.time*32)*5,my=(q.y+e.y)/2+Math.cos(x.time*27)*5;line(q.x,q.y,mx,my,'#e4ffc6',2);line(mx,my,e.x,e.y,'#9ffff0',2);ctx.restore();}}
}
function xDrawDrift(){
 const x=xData();
 ring(480,280,64,'#335b78',2);ring(480,280,53,'#f3bf7e',3);rect(453,260,54,41,'#1c354a');rect(459,267,42,26,'#7cafb7');for(let i=0;i<12;i++)rect(444+i*6,319,4,7,i<x.stats.delivered?'#ffd398':'#25475c');xText('SALVAGE RECEIVER',480,246,9,'#ebd5b2');xText(x.stats.delivered+'/12',480,285,13,'#101c2b');
 for(const r of x.rocks){ctx.save();ctx.translate(r.x,r.y);ctx.rotate(x.time*.1+r.id);ctx.fillStyle='#738092';ctx.beginPath();for(let i=0;i<7;i++){const a=i*TAU/7,rr=r.r*(i%2?.82:1);if(i)ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);else ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}ctx.closePath();ctx.fill();rect(-r.r*.65,-5,r.r*1.3,9,'#afa48f');rect(-6,-r.r*.6,12,r.r*1.2,'#4d6279');rect(-4,-r.r*.5,8,7,'#c6c2b0');ctx.restore();}
 for(const s of x.salvage){ctx.save();ctx.translate(s.x,s.y);ctx.rotate(x.time*1.2+s.id);rect(-7,-7,14,14,'#cf9a58');rect(-4,-4,8,8,'#ffdf98');ctx.restore();}
 for(const s of x.satellites){ring(s.x,s.y,18,'#8abbf0',2);rect(s.x-10,s.y-10,20,20,'#416885');rect(s.x-5,s.y-5,10,10,'#e1d2a4');}
 for(const q of xPlayers())for(let i=0;i<(q.xCargo||0);i++){const a=x.time*.7+i*TAU/3;rect(q.x+Math.cos(a)*25-4,q.y+Math.sin(a)*25-4,8,8,'#ffcc7d');}
}
function xDrawTrain(){
 const x=xData(),scroll=fx?x.time*130:0;
 for(let i=0;i<20;i++){const px=((i*71-scroll)%1420+1420)%1420-210;rect(px,458+(i%3)*25,12,3,'#d8905e');rect(px+33,66,8,2,'#e9b481');}
 for(const y of[144,344]){rect(0,y+38,960,30,'#533d3b');for(let i=0;i<32;i++){const px=((i*40-scroll)%1280+1280)%1280-160;rect(px,y+31,8,42,'#6c4c3c');}line(0,y+40,960,y+40,'#a69584',3);line(0,y+60,960,y+60,'#a69584',3);}
 if(x.stage==='clear'){for(const [y,h]of[[27,61],[194,122],[420,112]]){rect(13,y,934,h,'#896145');for(let i=0;i<50;i++)line(i*20,y,i*20,y+h,'#b5885a',1);}for(const y of[88,194,316,416])line(13,y,947,y,'#f2c986',4);}
 for(let i=0;i<2;i++){rect(330+i*260,322,40,43,'#664839');for(let y=325;y<365;y+=8)rect(331+i*260,y,40,4,'#d4a46a');}
 for(const car of x.cars){
  const px=car.x-car.w/2,py=car.y-car.h/2;rect(px+5,py+12,car.w,car.h,'#342f3da0');rect(px-4,py-4,car.w+8,car.h+8,car.id>=3?'#344553':'#5a313a');rect(px,py,car.w,car.h,car.id>=3?'#63808a':'#b56b45');rect(px+8,py+8,car.w-16,car.h-16,car.id>=3?'#45616e':'#94583f');
  for(let y=py+14;y<py+car.h-8;y+=12)line(px+10,y,px+car.w-10,y,car.id>=3?'#6f9093':'#c48154',2);
  for(const ox of[9,car.w-12])for(const oy of[9,car.h-12])rect(px+ox,py+oy,3,3,'#e9bc87');
  xText(car.id<3?'BMBP EXPRESS':'MAIL '+(car.id-2),car.x,py+24,10,car.id<3?'#edbd81':'#d1d9ba');
 }
 if(x.stage!=='clear')for(const b of xBoxes()){ellipse(b.x,b.y+16,19,9,'#293340a0');rect(b.x-b.w/2,b.y-b.h/2,b.w,b.h,'#4b3b35');rect(b.x-b.w/2+3,b.y-b.h/2+3,b.w-6,b.h-6,'#b69a69');line(b.x-b.w/2,b.y,b.x+b.w/2,b.y,'#534338',3);}
 for(const b of x.bags)if(!b.taken&&Number.isFinite(b.x)){if(b.kind==='bag'){ellipse(b.x,b.y,13,15,'#e7c17d');rect(b.x-8,b.y-17,16,5,'#6b5342');xText('$',b.x,b.y+5,15,'#655044');}else{rect(b.x-9,b.y-6,18,12,'#ffd880');rect(b.x-5,b.y-3,10,6,'#fff1b0');}}
}
function xDrawActor(e){
 if(isPaint()){inkDrawEnemy(e);return;}
 const x=xData(),chief=X_BOSSES.includes(e.type),ghost=X_GHOSTS.includes(e.type),r=e.r;
 upright(e.x,e.y,()=>{ctx.save();ctx.translate(e.x,e.y);if(e.spawn>0)ctx.globalAlpha=.45+.4*Math.sin(e.spawn*20)**2;
  ellipse(3,r*.65,r*.92,r*.4,'#07132270');
  if(ghost){
   ctx.globalAlpha*=e.xWeak>0?.55+.3*Math.sin(x.time*9)**2:.9;const color=e.hit>0?'#fff8d5':chief?'#ccaaec':e.type==='xBellhop'?'#abf0d2':'#c8f9e6';ellipse(0,-r*.2,r,r*1.15,color);
   for(let i=0;i<4;i++)ellipse(-r*.72+i*r*.48,r*.68+Math.sin(x.time*5+i)*3,r*.27,r*.38,color);
   rect(-r*.55,-r*.3,r*.28,r*.3,'#263f50');rect(r*.23,-r*.3,r*.28,r*.3,'#263f50');ellipse(0,r*.18,r*.23,r*.13,'#3b6570');
   if(e.type!=='xWisp'){rect(-r*.9,-r*1.15,r*1.8,r*.23,'#604a77');rect(-r*.6,-r*1.5,r*1.2,r*.4,chief?'#392d59':'#a6637e');rect(-3,-r*1.25,6,5,'#f6d48f');}
  }else if(e.type==='xForeman'){
   rect(-33,-23,66,52,e.hit>0?'#fff1b1':'#687380');rect(-39,-28,78,13,'#eab769');rect(-25,-47,50,23,'#ec9c4e');rect(-14,-17,28,15,'#2a384e');rect(-10,-13,7,6,'#ffcd78');rect(4,-13,7,6,'#ffcd78');for(const s of[-1,1]){rect(s*34-9,-5,18,37,'#b76749');rect(s*20-12,28,24,13,'#29394a');}rect(-13,7,26,18,'#f3c67a');ctx.font='bold 10px Courier New';ctx.textAlign='center';ctx.fillStyle='#221c33';ctx.fillText('TNT',0,20);
  }else if(e.type==='xDirector'){
   ellipse(0,0,37,38,e.hit>0?'#fff0dc':'#333f62');ellipse(0,0,27,29,'#ed719b');rect(-37,-8,74,16,'#f3c881');for(const s of[-1,1]){rect(s*40-9,-26,18,53,'#323a54');rect(s*40-6,-22,12,45,'#8cdace');}rect(-17,-13,13,8,'#26374e');rect(5,-13,13,8,'#26374e');rect(-10,9,20,6,'#fff1b8');
  }else if(e.type==='xCollector'){
   ellipse(0,0,43,27,'#31465e');ellipse(0,-3,28,23,e.hit>0?'#fff1c1':'#ac9f8b');ellipse(0,-9,20,14,'#8cbcc4');for(const s of[-1,1]){rect(s*40-7,-15,14,40,'#ad794f');rect(s*40-3,11,6,22,'#eac48c');}ellipse(0,10,13,9,'#f6cf84');
  }else if(e.type==='xEngine'){
   rect(-65,-33,130,70,'#3b3741');rect(-57,-27,114,56,e.hit>0?'#fff0b7':'#b8894d');rect(-36,-35,72,10,'#efd598');rect(-23,-44,46,15,'#51484a');ellipse(0,2,29,28,e.xOpen>0?'#efbe70':'#403d45');ellipse(0,2,18,18,e.xOpen>0?'#fff2af':'#ad8155');for(const side of[-1,1])for(let i=0;i<3;i++)ellipse(side*57,-19+i*21,7,8,'#272f3d');
  }else if(x.id==='drift'){
   ctx.rotate(e.aim+view.rotation);ctx.fillStyle=e.hit>0?'#fff0c5':'#9aafb8';ctx.beginPath();ctx.moveTo(r+4,0);ctx.lineTo(-r,-r);ctx.lineTo(-r*.5,0);ctx.lineTo(-r,r);ctx.closePath();ctx.fill();rect(-r*.5,-3,r,6,'#d99073');rect(-r-7,-4,8,8,'#83dce1');
  }else{
   const suit=x.id==='train'?'#506579':'#65778b';rect(-7,-9,14,21,e.hit>0?'#ffe7b0':suit);rect(-6,-20,12,12,'#ddab7c');rect(-10,-24,20,5,x.id==='train'?'#52363f':'#f3b857');rect(-7,-29,14,7,x.id==='train'?'#815744':'#d88c45');rect(-8,12,6,8,'#29364b');rect(2,12,6,8,'#29364b');line(6,0,Math.cos(e.aim+view.rotation)*23,Math.sin(e.aim+view.rotation)*23,'#273647',5);if(e.type==='xMole'||e.type==='xGatling'){rect(-r,-5,r*2,r,'#93806c');rect(-4,-9,8,18,'#edc177');}
  }
  ctx.restore();
 });
 if(e.xWeak>0&&e.xHeld<0)xText('TETHER',e.x,e.y-e.r-17,9,'#d6ffe8');
 if(e.xHeld>=0&&e.xCapture>0)ring(e.x,e.y,e.r+8,'#ecffba',3);
 if(e.xWindup>0){const end={x:e.x+Math.cos(e.heading)*100,y:e.y+Math.sin(e.heading)*100};ctx.save();ctx.globalAlpha=.4;line(e.x,e.y,end.x,end.y,'#ffcfad',2);ctx.restore();}
}
function xDrawPlayer(q){if(drawTacticalRoll(ctx,q))return;if(isPaint()){inkDrawPlayer(q);return;}
 if(q.deadT>0)return;
 const x=xData(),col=coop.running?COOP_COLORS[q.pid]:{powder:'#82d1bf',haunted:'#d7c695',drift:'#e69658',train:'#c99460'}[x.id];
 drawTimedProtection(ctx,q);upright(q.x,q.y,()=>{ctx.save();ctx.translate(q.x,q.y);const jump=q.xLeap?Math.sin(q.xLeap.t*Math.PI)*32:0;
  ellipse(2,11,13,7,'#09162780');ctx.translate(0,-jump);if(q.invuln>0&&Math.floor(x.time*15)%2===0)ctx.globalAlpha=.6;
  const stride=q.moving?Math.sin(q.walk)*3:0;rect(-8,8+stride,6,10,'#243c4e');rect(2,8-stride,6,10,'#243c4e');rect(-9,-9,18,20,col);rect(-7,-21,14,14,'#edc294');rect(-5,-18,10,5,'#23394c');
  if(x.id==='drift'){ring(0,-15,13,'#e7e5d6',3);rect(-12,-5,6,15,'#57677b');if(Math.hypot(q.xVX||0,q.xVY||0)>35){ctx.save();ctx.rotate(Math.atan2(q.xVY,q.xVX));ctx.globalAlpha=.8;line(-11,0,-23-Math.sin(x.time*40)*4,0,'#90e5f2',4);ctx.restore();}}
  else if(x.id==='train'){rect(-15,-24,30,5,'#684b3d');rect(-9,-30,18,7,'#9c754e');rect(-9,-8,18,4,'#e1c681');}
  else if(x.id==='powder'){rect(-10,-24,20,6,'#f3cb6b');rect(-6,-29,12,6,'#dfad59');}
  else if(x.id==='haunted'){rect(-14,-5,6,21,'#647e76');rect(-12,-1,3,8,'#adf3d2');}
  line(4,-1,Math.cos(q.aim+view.rotation)*21,Math.sin(q.aim+view.rotation)*21,'#25384f',6);line(4,-3,Math.cos(q.aim+view.rotation)*21,Math.sin(q.aim+view.rotation)*21,col,2);ctx.restore();
 });
 if(coop.running){ring(q.x,q.y+12,20,COOP_COLORS[q.pid],1.5);xText('P'+(q.pid+1),q.x,q.y-42,9,COOP_COLORS[q.pid]);}
}
function xDrawWorld(){
 const x=xData();if(!x)return;if(isPaint()){inkDrawWorld();return;}ctx.drawImage(xFloor(),0,0);
 if(x.id==='powder')xDrawPowder();else if(x.id==='haunted')xDrawHaunted();else if(x.id==='drift')xDrawDrift();else xDrawTrain();
 drawCircuitWorld();drawPerkEffects();
 for(const item of pickups)upright(item.x,item.y,()=>drawPickup(item));for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 for(const e of enemies)if(!e.dead)xDrawActor(e);for(const q of xPlayers())xDrawPlayer(q);
 drawShots();drawExpansionEffects();drawEffects();
 const xPorts=portalList();for(let i=0;i<doors.length;i++)if(xPorts.some(p=>p.side===i))drawDoor(doors[i],i);
 if(x.ready>0)xText(xControls(),480,475,11,X_COLORS[x.id]);
 if(mouse.active&&state.mode==='play'&&!touch.used){ring(mouse.x,mouse.y,7,X_COLORS[x.id],1);line(mouse.x-11,mouse.y,mouse.x+11,mouse.y,X_COLORS[x.id],1);line(mouse.x,mouse.y-11,mouse.x,mouse.y+11,X_COLORS[x.id],1);}
}
function xSnapshotValid(msg){
 if(!X_IDS.includes(msg.circuit?.current))return true;const x=msg.world?.experiment;
 if(!x||x.id!==msg.circuit.current||!Number.isFinite(x.time)||x.time<0||!Number.isFinite(x.ready)||!['intro','objective','boss','clear'].includes(x.stage)||!x.stats)return false;
 for(const [key,max]of Object.entries({grid:153,bombs:24,blasts:16,traps:3,paint:420,pads:3,rocks:24,salvage:40,satellites:3,cars:6,bags:9}))if(!Array.isArray(x[key])||x[key].length>max)return false;
 const nums=(q,keys)=>q&&keys.split(' ').every(k=>Number.isFinite(q[k]));
 if(!nums(x.stats,'chain caches captures trapMask swingBest paintBest murals delivered rockKills brakes bags bonds vaults')||Object.values(x.stats).some(v=>v<0))return false;
 if(x.id==='powder'&&(x.cols!==17||x.rows!==9||x.cell!==48||x.left!==72||x.top!==64||!Number.isInteger(x.gridVersion)||x.grid.length!==153||x.grid.some(v=>!Number.isInteger(v)||v<0||v>3)))return false;
 if(x.id==='paint'&&(x.cols!==28||x.rows!==15||x.cell!==32||x.left!==32||x.top!==40||x.paint.length!==420||x.paint.some(v=>!Number.isInteger(v)||v<0||v>2)||!Array.isArray(x.stencils)||x.stencils.length!==5||x.stencils.some(q=>!nums(q,'x y'))||x.pads.length!==3))return false;
 if(x.id==='haunted'&&x.traps.length!==3||x.id==='train'&&(x.cars.length!==6||x.bags.length!==9))return false;
 for(const [key,fields]of Object.entries({bombs:'id cell x y fuse owner',traps:'x y t used',pads:'x y progress',rocks:'id x y r hp vx vy level owner hitT',salvage:'id x y vx vy',satellites:'id x y r hp angle',cars:'id x y w h dx'}))if(x[key].some(q=>!nums(q,fields)))return false;
 if(x.bombs.some(b=>!Number.isInteger(b.cell)||b.cell<0||b.cell>=153)||x.blasts.some(b=>!nums(b,'t owner')||!Array.isArray(b.cells)||b.cells.length>153||b.cells.some(i=>!Number.isInteger(i)||i<0||i>=153)))return false;
 if(x.bags.some(b=>!nums(b,'id car offset')||!['bag','bond'].includes(b.kind)||!x.cars.some(c=>c.id===b.car)))return false;
 return msg.players.every(q=>nums(q,'xCD xVX xVY xTether xCargo xDashT')&&Number.isInteger(q.xCargo)&&q.xCargo>=0&&q.xCargo<=3&&Array.isArray(q.xSwingIds)&&q.xSwingIds.length<=150&&q.xSwingIds.every(Number.isInteger)&&(!q.xDashT||Number.isFinite(q.xDashAim))&&(!q.xLeap||nums(q.xLeap,'x y tx ty t car ox oy')&&q.xLeap.t>=0&&q.xLeap.t<=1&&x.cars.some(c=>c.id===q.xLeap.car)));
}
const X_MENU_THEMES=[
 {id:'powder',name:'Powder Keg',title:'POWDER KEG',kind:'Bomb chains + breakable arenas',color:'#ecad75',intro:'Turn an industrial playground into one enormous chain reaction. Open three powder magazines, then demolish the Foreman.',rules:[['LIGHT THE FUSE','Place up to three bombs. Shoot a fuse to detonate early. Blasts travel in four directions, stop at solid pillars, and break the first brick they reach.'],['REBUILD THE ARENA','Chain bombs and TNT barrels together. Open all three marked magazines to summon the Foreman. Keep an escape route clear.'],['BREAK THE FOREMAN','Your bombs tear through his armor. His planted bombs can join your chains. Survive all three phases.']],controls:'T, gamepad Y, or BOMB places a bomb. The fuse lasts 2.2 seconds. Bomb blasts can hurt you and teammates. Starting perks are disabled in themed rooms; earned sponsor stats stay active.'},
 {id:'haunted',name:'Haunted Hotel',title:'HAUNTED HOTEL',kind:'Spirit capture + living weapons',color:'#b1d9bd',intro:'Check into the Aster Hotel. Weaken its residents, drag them into traps, and send the Night Porter to his final checkout.',rules:[['WEAKEN A SPIRIT','Your guns make ghosts vulnerable. When TETHER appears, use the room action to grab a nearby spirit.'],['SWING AND CAPTURE','Aim to swing the spirit through other enemies. Lead it onto a glowing floor trap and hold it there. Use the action again to release it.'],['FINAL CHECKOUT','Capture nine spirits to wake the Night Porter. Break all three phases, weaken him, then drag him into a trap.']],controls:'T, gamepad Y, or TETHER grabs a weakened spirit within 200 units. Move and aim to guide it. Traps recharge after a capture. Starting perks are disabled in themed rooms; earned sponsor stats stay active.'},
 {id:'paint',name:'Paint the Town',title:'PAINT THE TOWN',kind:'Cel-shaded ink battles + territory',color:'#f184b1',intro:'Make a mess with Splattershot, Splat Dualies, Slosher, Splat Charger, Splat Roller, Inkbrush and Splat Brella. Claim the presses and stop the Colour Director.',rules:[['SHOOT TO PAINT','Splatoon ink weapons paint the floor teal. You move 35% faster on your ink. The pink team paints back with ink weapons of its own.'],['CLAIM THE PRESSES','Paint beneath each of the three circular presses and stand there for four seconds to claim it. Use Squid Roll from your ink to cross danger. A Splat Roller lays a wide lane; the charger inks a long line.'],['COLOUR THE DIRECTOR','Claim all three presses to summon the Director. Paint beneath it to expose its armor, then defeat its three phases.']],controls:'T, gamepad Y, or SQUID ROLL launches from your teal ink toward your aim. Recharges in 3.5 seconds. Hold fire to charge the Splat Charger; release to shoot. Ink weapons replace your usual guns here; your usual loadout returns in ordinary rooms unless you die. Starting perks are disabled in themed rooms; earned sponsor stats stay active.'},
 {id:'drift',name:'Star Drift',title:'STAR DRIFT',kind:'Zero-gravity salvage + weapon recoil',color:'#91bedc',intro:'You are the smallest thing in a graveyard of spacecraft. Coast, brake, and turn drifting wreckage into cover or a weapon.',rules:[['THRUST AND COAST','Movement adds thrust. You keep drifting after releasing the controls. Firing nudges you backwards. Bounce off wreckage and the arena field.'],['BRING IT HOME','Shoot wreckage to break out salvage. Carry up to three pieces and deliver them to the central receiver. Brake to stop and pull nearby salvage toward you.'],['FACE THE COLLECTOR','Deliver twelve pieces to wake the Collector. Shoot its three orbiting shields, then break the core through three phases. Beware its final gravity pull.']],controls:'T, gamepad Y, or BRAKE stops your momentum and pulls nearby salvage. It recharges in 3.5 seconds. Aim and fire normally. Starting perks are disabled in themed rooms; earned sponsor stats stay active.'},
 {id:'train',name:'High Noon',title:'HIGH NOON',kind:'Moving train roofs + daring vaults',color:'#deb679',intro:'The million-dollar mail run is under attack. Fight across moving roofs, steal the mail back, and crack the Golden Engine.',rules:[['RIDE THE ROOFS','Blue mail carriages move alongside your train. Cover, enemies, and loot move with them. Wooden walkways join your three main cars.'],['MAKE THE JUMP','Aim at another carriage and vault onto its roof. Recover all three mail bags. Gold bonds reward a more thorough search. Walking off a roof costs a hit.'],['CRACK THE ENGINE','Recover the mail to summon the Golden Engine. Dodge its volley, then shoot the boiler while it glows. Break all three phases.']],controls:'T, gamepad Y, or VAULT jumps toward another roof in your aim direction. It recharges in 1.1 seconds. Keep moving and shooting during the heist. Starting perks are disabled in themed rooms; earned sponsor stats stay active.'}
].map(t=>({...t,button:t.id+'Try',overlay:t.id+'Guide',heading:t.id+'Heading',close:t.id+'GuideClose',start:t.id+'GuideStart',icon:t.id}));

const X_SECRET_RULES={
 powder:{maxHits:0,seconds:180,clue:'Clear in 180s, chain 8 bombs in one blast, and open all 3 magazines. No hits, lives lost or wipes.',met:r=>r.xSummary?.bossDead&&r.xSummary.chain>=8&&r.xSummary.caches===3,progress:r=>'CHAIN '+(xData()?.id==='powder'?xData().stats.chain:r.xSummary?.chain||0)+'/8'},
 haunted:{maxHits:0,seconds:210,clue:'Clear in 210s, use all 3 traps, and swing one tethered spirit through 4 enemies. No hits, lives lost or wipes.',met:r=>r.xSummary?.bossDead&&r.xSummary.captures>=10&&r.xSummary.trapMask===7&&r.xSummary.swingBest>=4,progress:r=>'SWING '+(xData()?.id==='haunted'?xData().stats.swingBest:r.xSummary?.swingBest||0)+'/4'},
 paint:{maxHits:0,seconds:180,clue:'Clear in 180s with 90% of the floor painted and all 5 murals revealed. No hits, lives lost or wipes.',met:r=>r.xSummary?.bossDead&&r.xSummary.paintBest>=.9&&r.xSummary.murals===5,progress:r=>'PAINT '+Math.round((xData()?.id==='paint'?xPaintShare():r.xSummary?.paintBest||0)*100)+'/90%'},
 drift:{maxHits:0,seconds:180,clue:'Clear in 180s, deliver 20 salvage, defeat 4 enemies with wreckage, and brake at most 3 times. No hits, lives lost or wipes.',met:r=>r.xSummary?.bossDead&&r.xSummary.delivered>=20&&r.xSummary.rockKills>=4&&r.xSummary.brakes<=3,progress:r=>'SALVAGE '+(xData()?.id==='drift'?xData().stats.delivered:r.xSummary?.delivered||0)+'/20'},
 train:{maxHits:0,seconds:150,clue:'Clear in 150s, recover all 3 mail bags and 6 bonds, and land 6 vaults on moving mail cars. No hits, lives lost or wipes.',met:r=>r.xSummary?.bossDead&&r.xSummary.bags===3&&r.xSummary.bonds===6&&r.xSummary.vaults>=6,progress:r=>'BONDS '+(xData()?.id==='train'?xData().stats.bonds:r.xSummary?.bonds||0)+'/6'}
};
// EXPERIMENTAL THEME ROOMS END
const SECRET_RULES={
 ...X_SECRET_RULES,
 money:{maxHits:0,seconds:60,clue:'Clear in 60s: 160 kills, an 80-kill chain, no hits or wipes.',met:r=>r.kills>=160&&r.chain>=80,progress:r=>r.kills+'/160 KILLS / '+r.chain+'/80 CHAIN'},
 motor:{maxHits:0,seconds:75,clue:'Clear in 75s: destroy or board 16 vehicles, an 80-kill chain, no hits or wipes.',met:r=>r.vehicles>=16&&r.chain>=80,progress:r=>r.vehicles+'/16 VEHICLES / '+r.chain+'/80 CHAIN'},
 dead:{maxHits:0,seconds:75,clue:'Clear in 75s: 200 fire kills, a 120-kill chain, no hits or wipes.',met:r=>r.fire>=200&&r.chain>=120,progress:r=>r.fire+'/200 FIRE KILLS / '+r.chain+'/120 CHAIN'},
 rotor:{maxHits:0,seconds:90,clue:'Clear in 90s: destroy or board 18 helicopters, a 100-kill chain, no hits or wipes.',met:r=>r.air>=18&&r.chain>=100,progress:r=>r.air+'/18 HELICOPTERS / '+r.chain+'/100 CHAIN'},
 cross:{maxHits:0,seconds:90,clue:'Clear in 90s: 240 kills, a 120-kill chain, no hits or wipes.',met:r=>r.kills>=240&&r.chain>=120,progress:r=>r.kills+'/240 KILLS / '+r.chain+'/120 CHAIN'},
 furnace:{maxHits:0,seconds:95,clue:'Clear in 95s: 220 fire kills, a 120-kill chain, no hits or wipes.',met:r=>r.fire>=220&&r.chain>=120,progress:r=>r.fire+'/220 FIRE KILLS / '+r.chain+'/120 CHAIN'},
 last:{maxHits:0,seconds:105,clue:'Clear in 105s: earn $150,000, destroy or board 24 vehicles, a 120-kill chain, no hits or wipes.',met:r=>r.score>=150000&&r.vehicles>=24&&r.chain>=120,progress:r=>money(r.score)+'/ $150,000 / '+r.vehicles+'/24 VEHICLES / '+r.chain+'/120 CHAIN'},
 gauntlet:{maxHits:0,seconds:150,clue:'Defeat the King in 150s with all 4 chests, no hits, wipes, potions or destroyed food.',met:r=>r.gChests===4&&r.gSummary?.bossDead&&r.gSummary.foodLost===0&&r.gSummary.potionsUsed===0,progress:r=>(r.gChests||0)+'/4 CHESTS / PROTECT FOOD / NO POTIONS'},
 robotron:{maxHits:0,clue:'Rescue all 37 humans across five waves: none lost, missed or converted; no hits, wipes or EMP.',met:r=>r.rSaved===37&&r.rSummary?.history.length===5&&r.rSummary.total===37&&r.rSummary.lost===0&&r.rSummary.missed===0&&r.rSummary.converted===0&&r.rSummary.empUsed===0,progress:r=>(r.rSaved||0)+'/37 HUMANS / PERFECT RESCUE / NO EMP'},
 tilt:{maxHits:3,clue:'Finish with 3 complete bumper circuits on one ball, no drains or overheats, at most 3 hits, no lives lost or wipes.',met:r=>(r.tCircuits||0)>=3&&r.tSummary?.drains===0&&r.tSummary.overheats===0&&r.tSummary.engineDown,progress:r=>(r.tCircuits||0)+'/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS'},
 halo:{maxHits:3,seconds:180,clue:'Extract in 180s with all 3 Marines rallied and each at 80/100 health or better; at most 3 player hits, no lives lost or wipes.',met:r=>r.hBoss&&r.hSummary?.marines.length===3&&r.hSummary.marines.every(m=>m.saved&&!m.dead&&m.hp>=H_MARINE_HEALTH*.8),progress:r=>(r.hMarines||0)+'/3 RALLIED / KEEP EACH AT 80/100 HP'},
 vault:{maxHits:0,clue:'Collect all 230 prizes with at least 3 seconds left on the Vault timer.',met:r=>r.prizes===230&&r.vaultPerfect&&r.vaultSecondsLeft>=3,progress:r=>r.prizes+'/230 PRIZES / FINISH WITH 3s LEFT'},
 house:{maxHits:0,seconds:90,clue:'Defeat all three phases in 90s, no hits or wipes, with every player on at least 3 lives before the jackpot.',met:r=>r.livesAtDefeat>=3,progress:r=>(r.livesAtDefeat??(coop.running?Math.min(...coop.players.filter(q=>q.connected).map(coopLife)):state.lives))+' MIN. LIVES / NEED 3 AT DEFEAT'}
};
const ROOMS={
 powder:{name:'POWDER KEG',short:'POWDER KEG',tier:2,theme:'powder',kind:'experiment',ports:[[0,'haunted'],[1,'train'],[2,'cross']],secret:'fusebox',clue:SECRET_RULES.powder.clue,challenge:'Blast open three powder magazines. Chain bombs through the brickwork. Defeat the Foreman with explosions.',spawn:'Fuse runners, powder moles and the Foreman',gun:'rapid',color:'#ecad75',pos:[570,135]},
 haunted:{name:'HAUNTED HOTEL',short:'HAUNTED HOTEL',tier:3,theme:'haunted',kind:'experiment',ports:[[0,'paint'],[1,'gauntlet']],secret:'lostfound',clue:SECRET_RULES.haunted.clue,challenge:'Weaken spirits, tether them, and drag them onto a glowing trap. Capture nine, then capture the Night Porter.',spawn:'Lobby wisps, possessed bellhops and the Night Porter',gun:'spread',color:'#b1d9bd',pos:[570,315]},
 paint:{name:'PAINT THE TOWN',short:'PAINT THE TOWN',tier:3,theme:'paint',kind:'experiment',ports:[[0,'drift'],[1,'tilt']],secret:'backlot',clue:SECRET_RULES.paint.clue,challenge:'Paint your routes. Stand on painted presses to claim all three. Paint beneath the Colour Director to expose its armor.',spawn:'Splattershot crew, Splat Rollers and the Colour Director',gun:'spread',color:'#f184b1',pos:[570,405]},
 drift:{name:'STAR DRIFT',short:'STAR DRIFT',tier:4,theme:'drift',kind:'experiment',ports:[[0,'train'],[1,'halo']],secret:'observatory',clue:SECRET_RULES.drift.clue,challenge:'Thrust, coast and brake. Break wreckage for salvage; deliver twelve pieces to the centre. Defeat the Collector.',spawn:'Scrap drones, salvage saucers and the Collector',gun:'laser',color:'#91bedc',pos:[350,495]},
 train:{name:'HIGH NOON',short:'HIGH NOON',tier:4,theme:'train',kind:'experiment',ports:[[0,'last'],[1,'vault']],secret:'mailcar',clue:SECRET_RULES.train.clue,challenge:'Aim at a roof and vault across. Recover three mail bags from the moving cars, then crack the Golden Engine.',spawn:'Rail bandits, Gatling carriages and the Golden Engine',gun:'spread',color:'#deb679',pos:[570,495]},

 robotron:{name:'ROBOTRON / LAST HUMAN',short:'ROBOTRON',tier:3,theme:'robotron',kind:'robotron',count:5,ports:[[0,'last'],[1,'geometry'],[2,'tilt']],secret:'sanctuary',clue:SECRET_RULES.robotron.clue,challenge:'Five full-screen robot waves. Touch humans to rescue them. Push indestructible Hulks away. Destroy factories and Brains. Shoot down enemy shots. T uses a rescue-powered EMP. Clear killable robots, then use the safe rescue window.',spawn:'Grunts, Hulks, Spheroids, Enforcers, Brains, Progs, Quarks, Tanks, and electrodes',gun:'rapid',color:'#ffac88',pos:[135,425],pattern:[0,1,2,3]},
 tilt:{name:'TILT / THE MILLION-DOLLAR MACHINE',short:'TILT',tier:3,theme:'tilt',kind:'tilt',count:9,ports:[[0,'last']],secret:'coinreturn',clue:SECRET_RULES.tilt.clue,challenge:'Use steel balls to break three target banks. T catches a nearby ball; T again launches it. All nine targets start multiball. Defeat the Tilt Engine with steel balls when its core is green. Rapid launches overheat the magnet.',spawn:'Coil mites, bank-shot sentries, ball thieves, and the Tilt Engine',color:'#edc48b',gun:'rapid',pos:[350,334],pattern:[1,3]},
 money:{name:'THE MONEY PIT',short:'MONEY PIT',tier:1,theme:'pit',count:44,ports:[[0,'motor']],secret:'fanclub',clue:SECRET_RULES.money.clue,challenge:'An infantry rush from doors that open in sequence.',spawn:'Grunts and runners · rotating doors',gun:'minigun',color:'#69e3d1',pos:[350,45],pattern:[0,1,2,3]},
 motor:{name:'MOTOR POOL',short:'MOTOR POOL',tier:2,theme:'motor',count:66,ports:[[0,'dead']],secret:'garage',clue:SECRET_RULES.motor.clue,challenge:'Jeeps and tanks cover a fast infantry push.',spawn:'Jeeps, tanks, runners · east and west',gun:'rapid',color:'#d6b46a',pos:[165,137],pattern:[1,3],vehicles:{9:'jeep',20:'tank',31:'jeep',42:'tank',53:'jeep',64:'tank'}},
 dead:{name:'DEAD AIR',short:'DEAD AIR',tier:2,theme:'zombie',count:88,ports:[[0,'rotor']],secret:'coldstore',clue:SECRET_RULES.dead.clue,challenge:'A zombie crowd. Fast hunters rush between heavy zombies.',spawn:'Zombies, hunters, brutes · all doors',gun:'flame',color:'#b8d983',pos:[535,137],pattern:[0,2,1,3]},
 rotor:{name:'ROTOR DOME',short:'ROTOR DOME',tier:3,theme:'rotor',count:78,ports:[[0,'cross']],secret:'hangar',clue:SECRET_RULES.rotor.clue,challenge:'Gunships circle the floor. Air-strike marks force you to move.',spawn:'Hueys, gunners, runners · north and south',gun:'minigun',color:'#8dcad7',pos:[135,245],pattern:[0,2],vehicles:{8:'helicopter',19:'helicopter',30:'helicopter',41:'helicopter',52:'helicopter',63:'helicopter',74:'helicopter'},hazard:'air'},
 cross:{name:'CROSSFIRE',short:'CROSSFIRE',tier:3,theme:'cross',count:80,ports:[[0,'furnace']],secret:'offcamera',clue:SECRET_RULES.cross.clue,challenge:'Opposite doors launch gun crews. Do not stay between them.',spawn:'Gunners, mines, grunts · paired doors',gun:'laser',color:'#c3a0e1',pos:[350,245],pattern:[1,3,0,2]},
 furnace:{name:'THE FURNACE',short:'FURNACE',tier:3,theme:'furnace',count:84,ports:[[0,'last']],secret:'coldfeed',clue:SECRET_RULES.furnace.clue,challenge:'Heavy zombies cross a floor with timed furnace blasts.',spawn:'Brutes, zombies, runners · east and south',gun:'flame',color:'#ffa16b',pos:[565,245],pattern:[1,2],hazard:'heat'},
 gauntlet:{name:'THE GAUNTLET',short:'GAUNTLET',tier:3,theme:'gauntlet',kind:'gauntlet',count:4,ports:[[0,'last'],[1,'geometry']],secret:'relicvault',clue:SECRET_RULES.gauntlet.clue,challenge:'Destroy four monster generators. Collect two keys and open the gold gate. Defeat the Hollow King. Food restores vitality; shots can destroy food. T uses a magic potion.',spawn:'Ghosts, grunts, demons, lobbers, sorcerers, Death, and the Hollow King',gun:'spread',color:'#d3c58c',pos:[135,334],pattern:[0,1,2,3]},
 geometry:{name:'WARS OF GEOMETRY',short:'WARS OF GEO',tier:3,theme:'geometry',count:100,ports:[[0,'last'],[1,'tilt']],challenge:'A neon vector arena. Dodge green squares. Pink squares split into three. Hit snake heads. Flank red shields. Shoot a black hole to start its pull; destroy it for a chain blast.',spawn:'Diamonds, wanderers, weavers, splitters, snakes, repulsors, black holes',gun:'spread',color:'#72dcff',pos:[565,334],pattern:[0,1,2,3]},
 last:{name:'LAST STAND',short:'LAST STAND',tier:4,theme:'last',count:96,ports:[[0,'vault']],secret:'sponsors',clue:SECRET_RULES.last.clue,challenge:'Vehicles, gun crews, and zombies attack together.',spawn:'Jeeps, Hueys, tanks, and infantry · all doors',gun:'rocket',color:'#f2a0ba',pos:[350,425],pattern:[0,1,2,3],vehicles:{7:'jeep',18:'helicopter',29:'tank',40:'jeep',51:'helicopter',62:'tank',73:'jeep',84:'helicopter',95:'tank'},hazard:'air'},
 vault:{name:'THE VAULT',short:'THE VAULT',tier:5,theme:'vault',kind:'bonus',ports:[[0,'house']],secret:'goldroom',clue:SECRET_RULES.vault.clue,challenge:'18 seconds. 230 prizes spread across the room. Sweep the floor, then use a door.',spawn:'No enemies · 230 separate prize positions',color:'#f4cf61',pos:[350,514]},
 house:{name:'THE HOUSE',short:'THE HOUSE',tier:6,theme:'boss',kind:'boss',ports:[[0,'finish']],secret:'winners',clue:SECRET_RULES.house.clue,challenge:'Three phases: twin cannons; spiral fire and marked strikes; core pulses and rams. Armor breaks at two-thirds and one-third health.',spawn:'The House plus infantry reinforcements',gun:'rocket',color:'#f26a8e',pos:[350,603]}
};

const SECRETS={
 fusebox:{name:'THE FUSE BOX',short:'FUSE BOX',parent:'powder',theme:'vault',kind:'secretBonus',color:'#ecad75',ports:[],challenge:'The demolition crew left its hazard pay here. Sweep the room, then return.'},
 lostfound:{name:'LOST AND FOUND',short:'LOST & FOUND',parent:'haunted',theme:'vault',kind:'secretBonus',color:'#b1d9bd',ports:[],challenge:'Unclaimed luggage from guests who never checked out. Take your share.'},
 backlot:{name:'THE BACKLOT',short:'THE BACKLOT',parent:'paint',theme:'vault',kind:'secretBonus',color:'#f184b1',ports:[],challenge:"Behind the finished mural: the sponsors' prize warehouse."},
 observatory:{name:'THE OBSERVATORY',short:'OBSERVATORY',parent:'drift',theme:'vault',kind:'secretBonus',color:'#91bedc',ports:[],challenge:"An abandoned observation deck, full of the last crew's valuables."},
 mailcar:{name:'THE PRIVATE MAIL CAR',short:'PRIVATE MAIL',parent:'train',theme:'vault',kind:'secretBonus',color:'#deb679',ports:[],challenge:'The most valuable cargo never appeared on the manifest. Collect it.'},

 sanctuary:{name:'THE HUMAN SANCTUARY',short:'SANCTUARY',parent:'robotron',theme:'vault',kind:'lounge',challenge:'A safe shelter for the rescued humans. Take the supplies and prizes. There is no timer. Return through the marked door.',spawn:'No enemies / 18 prizes / extra life, shield, and invulnerability',color:'#b0f8de'},
 coinreturn:{name:'THE COIN RETURN',short:'COIN RETURN',parent:'tilt',theme:'vault',kind:'secretBonus',challenge:'A hidden payout tray. Collect the gold before the timer ends.',spawn:'No enemies / 12-second gold sweep',color:'#f1ce8d'},
 relicvault:{name:'THE RELIC VAULT',short:'RELIC VAULT',parent:'gauntlet',theme:'vault',kind:'secretBonus',challenge:'The hidden royal treasury. Collect the gold before the 12-second timer ends.',spawn:'No enemies / timed relic treasury',color:'#e7d29e'},
 fanclub:{name:'THE FAN CLUB',short:'FAN CLUB',parent:'money',theme:'fan',count:18,gun:'spread',pattern:[0],challenge:'The front row fights back. Clear one door of fast fans.',spawn:'Runner groups · north door',color:'#99e4c3'},
 garage:{name:'SPARE PARTS',short:'SPARE PARTS',parent:'motor',theme:'motor',count:20,gun:'rapid',pattern:[1,3],vehicles:{4:'jeep',14:'tank'},challenge:'A small armed repair crew guards a parts cache.',spawn:'Jeeps, tanks, and grunts · side doors',color:'#dfc276'},
 coldstore:{name:'COLD STORAGE',short:'COLD STORAGE',parent:'dead',theme:'cold',count:24,gun:'flame',pattern:[0,2],challenge:'Heavy zombies guard a frozen prize shipment.',spawn:'Zombies and brutes · north and south',color:'#a2ded6'},
 hangar:{name:'HANGAR NINE',short:'HANGAR NINE',parent:'rotor',theme:'rotor',count:22,gun:'minigun',pattern:[0,1],vehicles:{3:'helicopter',12:'helicopter'},challenge:'Flight crews defend a hidden hangar.',spawn:'Hueys and gunners · north and east',color:'#86d2e4'},
 offcamera:{name:'OFF CAMERA',short:'OFF CAMERA',parent:'cross',theme:'cross',count:22,gun:'laser',pattern:[3],challenge:'A single firing line. Mines block the direct approach.',spawn:'Gunners and mines · west door',color:'#d8b3eb'},
 coldfeed:{name:'COLD FEED',short:'COLD FEED',parent:'furnace',theme:'cold',count:26,gun:'flame',pattern:[2,3],challenge:'Fast zombies rush the cooling room from two sides.',spawn:'Zombie hunters · south and west',color:'#91cfdc'},
 sponsors:{name:'SPONSOR SUITE',short:'SPONSOR SUITE',parent:'last',theme:'fan',count:28,gun:'rocket',pattern:[0,1,2,3],challenge:'Security has one last small-print clause. Clear the room.',spawn:'Gunners and runners · all doors',color:'#f2d798'},
 goldroom:{name:'THE GOLD ROOM',short:'GOLD ROOM',parent:'vault',theme:'vault',kind:'secretBonus',challenge:'A hidden reserve. Collect 40 gold bars before 12 seconds pass.',spawn:'No enemies · timed gold sweep',color:'#ffe39b'},
 winners:{name:'WINNER\'S LOUNGE',short:'WINNER LOUNGE',parent:'house',theme:'fan',kind:'lounge',challenge:'The private prize shelf. Take every gift, then leave by the door.',spawn:'No enemies · final fan gifts',color:'#b8ffe0'}
};
// These are the same spawn rules used by the game and the room editor.
// Mix rows: [enemy, weight, first slot]. Override rows: [enemy, slot, repeat every].
// Slots are zero-based internally and repeat with the room's spawn cycle.
const ORDINARY_SPAWN_MIXES={
 money:{mix:[['runner',18,15],['grunt',82,0]]},
 motor:{mix:[['runner',23,0],['gunner',12,0],['grunt',65,0]]},
 dead:{mix:[['zrunner',20,0],['zombie',80,0]],overrides:[['zbrute',12,13]]},
 rotor:{mix:[['gunner',30,0],['runner',22,0],['grunt',48,0]]},
 cross:{mix:[['gunner',43,0],['runner',20,0],['grunt',37,0]],overrides:[['mine',8,9]]},
 furnace:{mix:[['zrunner',21,0],['zombie',79,0]],overrides:[['zbrute',6,7]]},
 last:{mix:[['gunner',20,0],['runner',16,0],['mine',7,0],['zbrute',13,0],['zombie',19,0],['grunt',25,0]]},
 fanclub:{mix:[['runner',100,0]]},garage:{mix:[['grunt',100,0]]},
 coldstore:{mix:[['zombie',100,0]],overrides:[['zbrute',5,6]]},
 hangar:{mix:[['gunner',40,0],['grunt',60,0]]},
 offcamera:{mix:[['gunner',100,0]],overrides:[['mine',2,3]]},
 coldfeed:{mix:[['zrunner',100,0]]},
 sponsors:{mix:[['runner',100,0]],overrides:[['gunner',0,3]]}
};
const ROOM_EDITOR_ENEMIES={grunt:'Grunt',runner:'Runner',gunner:'Gunner',mine:'Mine',zombie:'Zombie',zrunner:'Zombie hunter',zbrute:'Zombie brute',jeep:'Jeep',tank:'Tank',helicopter:'Helicopter'};
const ROOM_EDITOR_ARENAS={pit:'Money Pit',motor:'Motor Pool',zombie:'Dead Air',rotor:'Rotor Dome',cross:'Crossfire',furnace:'Furnace',last:'Last Stand',fan:'Fan room',cold:'Cold storage'};
const ROOM_EDITOR_DOORS=['North','East','South','West'];
const ROOM_EDITOR_TABS=['room','layout','spawning','share'];
const ROOM_EDITOR_BOUNDS={l:12,r:948,t:22,b:538};
// To ship an exported edit, put its `room` object here under the original source ID.
// Local saves never write to these defaults or change a normal circuit run.
const SHIPPED_ROOM_BLUEPRINTS={};
const ROOM_BLUEPRINTS=Object.fromEntries(Object.entries(ORDINARY_SPAWN_MIXES).map(([id,s])=>{
 const r=ROOMS[id]||SECRETS[id],e=ENCOUNTERS[id];
 return [id,SHIPPED_ROOM_BLUEPRINTS[id]?{initialEnemies:[],...SHIPPED_ROOM_BLUEPRINTS[id],id,source:id}:{id,source:id,initialEnemies:[],name:r.name,arena:r.theme,color:r.color,weapon:r.gun||'none',entry:2,hazard:r.hazard||'none',hazardInterval:r.hazard==='heat'?5.2:6.8,supplies:true,supplyInterval:11.5,
  mode:'adaptive',duration:e.seconds,cap:e.cap,target:[...e.target],burst:e.burst,interval:e.interval,startDelay:.12,warning:.5,surge:true,adaptivePace:true,
  doors:[...r.pattern],doorMode:'cycle',doorBatch:id==='money'?5:1,avoidPlayer:true,cycle:r.count,
  mix:s.mix.map(([type,weight,from])=>({type,weight,from})),
  overrides:[...Object.entries(r.vehicles||{}).map(([at,type])=>({type,at:Number(at),every:0})),...(s.overrides||[]).map(([type,at,every])=>({type,at,every}))],
  waves:[{at:0,every:5,until:Math.min(30,e.seconds),type:'grunt',count:4,doors:[...r.pattern]}]}];
}));
const ROOM_EDITOR_KEY='bmbp-room-editor-v1';
const roomEditor={rooms:[],draft:null,selected:'money',baseline:'',returnTo:null,test:null,status:'',storageOK:true,tab:'room',undo:[],redo:[],historyKey:null,placed:-1,brush:{tool:'place',type:'grunt',formation:'single',count:5,spacing:60,snap:true},drag:null};
function roomSpawnPlan(id=circuit?.current){return roomEditor.test&&id==='money'&&devSessionAllowed()?roomEditor.test.plan:ROOM_BLUEPRINTS[id]||null;}
function roomSpawnProfile(id){const p=roomSpawnPlan(id);return p?{seconds:p.duration,target:p.target,cap:p.cap,burst:p.burst,interval:p.interval}:ENCOUNTERS[id]||ENCOUNTERS.money;}
function roomMixEnemy(plan,index,n){
 const slot=index%plan.cycle,override=plan.overrides.find(r=>slot>=r.at&&(r.every?(slot-r.at)%r.every===0:slot===r.at));
 if(override)return override.type;
 const pool=plan.mix.filter(r=>r.weight>0&&slot>=r.from),total=pool.reduce((sum,r)=>sum+r.weight,0);
 let threshold=0;for(const r of pool){threshold+=r.weight;if(n*total<threshold)return r.type;}
 return pool.at(-1)?.type||'grunt';
}
function roomScheduleStep(wave,plan){
 let live=hostileCount();const due=[];
 for(let i=0;i<plan.waves.length;i++){
  const row=plan.waves[i];
  while(wave.next[i]!==null&&wave.next[i]<=wave.elapsed+1e-7){
   due.push({row:i,at:wave.next[i],left:row.count,spawned:0});
   const next=wave.next[i]+row.every;
   wave.next[i]=row.every>0&&next<=row.until+1e-7?next:null;
  }
  if(wave.next[i]!==null&&wave.next[i]-wave.elapsed<=plan.warning)for(const side of row.doors){doors[side].warn=Math.max(doors[side].warn,.1);doors[side].timer=Math.max(doors[side].timer,.4);}
 }
 due.sort((a,b)=>a.at-b.at||a.row-b.row);wave.queue.push(...due);
 while(wave.queue.length&&live<plan.cap){
  const batch=wave.queue[0],row=plan.waves[batch.row],side=row.doors[batch.spawned%row.doors.length];
  spawnEnemy(row.type,side);state.spawned++;live++;batch.spawned++;batch.left--;
  if(!batch.left)wave.queue.shift();
 }
 if(wave.elapsed>=wave.duration-1e-7&&!wave.queue.length){wave.closed=true;state.caption='No more arrivals. Clear the remaining enemies.';state.captionT=4;}
}
let circuit=null,mapReturn='pause',mapSelection='money',abandonedRides=[];
function roomDef(id=circuit?.current){
 const original=ROOMS[id]||SECRETS[id]||ROOMS.money,plan=roomSpawnPlan(id);
 const base=plan?{...original,name:plan.name,short:plan.name.replace(/^THE /,'').slice(0,24),theme:plan.arena,color:plan.color,gun:plan.weapon==='none'?null:plan.weapon,hazard:plan.hazard==='none'?null:plan.hazard,pattern:plan.doors,count:plan.cycle}:original;
 if(roomEditor.test&&id==='money'){base.secret=null;base.clue='';base.challenge='Clear the room.';}
 if(!dev.active)return base;
 const patterns={all:[0,1,2,3],ns:[0,2],ew:[1,3],north:[0],east:[1],south:[2],west:[3]};return {...base,gun:dv('room.'+id+'.gun',base.gun),pattern:patterns[dv('room.'+id+'.doors','original')]||base.pattern};
}
function roomRecord(id=circuit.current){return circuit.records[id]||(circuit.records[id]={visited:false,cleared:false,gift:false,secretUnlocked:false,secretVisited:false,kills:0,vehicles:0,air:0,fire:0,chain:0,wipes:0,deaths:0,damageHits:0,continues:0,score:0,prizes:0,time:0});}
function initCircuit(demo=false){
 circuit={mode:CIRCUIT_MODE,current:'money',records:{},path:demo?[]:['money'],edges:[],entry:2,travel:null,doorLock:.8,hazardT:4,roomsCleared:0};

 abandonedRides=[];roomRecord('money').visited=!demo;mapSelection='money';
 if(!demo){makeFloor('pit');paintRoomFloor();}
}
function chooseRoomEnemy(id,index){
 const forced=dv('spawn.override','room')==='room'?dv('room.'+id+'.mix','room'):dv('spawn.override','room');if(forced!=='room'&&ENEMY_SPECS[forced]&&(!X_SPECS[forced]||X_ENEMY_THEME[forced]===id)&&(!GEO_SPECS[forced]||id==='geometry')&&(!T_SPECS[forced]||id==='tilt')&&(!R_SPECS[forced]||id==='robotron')&&(!H_SPECS[forced]||id==='halo'))return forced;
 const n=Math.random(),plan=roomSpawnPlan(id);
 if(plan)return roomMixEnemy(plan,index,n);
 return id==='geometry'?chooseGeoEnemy(index):'grunt';
}
function conditionMet(id){
 const r=roomRecord(id),rule=SECRET_RULES[id];
 return !!rule&&r.cleared&&r.deaths===0&&r.wipes===0&&r.continues===0&&
  r.damageHits<=rule.maxHits&&(!rule.seconds||r.time<=rule.seconds+1e-7)&&!!rule.met(r);
}
function clueStatus(id){
 const r=roomRecord(id),rule=SECRET_RULES[id];
 if(r.secretVisited)return 'VISITED';
 if(r.secretUnlocked)return r.cleared?'SECRET DOOR OPEN':'OPEN AFTER CLEAR';
 if(!rule)return '';
 if(r.secretChecked)return 'MISSED THIS RUN';
 if(r.deaths||r.wipes||r.continues||r.damageHits>rule.maxHits||rule.seconds&&r.time>rule.seconds+1e-7)return 'MISSED THIS RUN';
 return rule.progress(r)+' / '+r.damageHits+'/'+rule.maxHits+' HITS'+(rule.seconds?' / '+Math.ceil(r.time)+'/'+rule.seconds+'s':'');
}
function checkSecret(){
 if(!ROOMS[circuit.current]||!roomDef().secret)return;
 const r=roomRecord();
 if(!r.cleared||r.secretChecked)return;
 r.secretChecked=true;
 if(!r.secretUnlocked&&conditionMet(circuit.current)){
  r.secretUnlocked=true;state.caption='Secret found: '+SECRETS[roomDef().secret].name+'. Use the purple door.';state.captionT=5;
  floatText('SECRET FOUND',p.x,p.y-48,'#d2a2ef',1);audio.play('power');
 }
}
function portalList(){
 if(!circuit||!['exit','bonusEnd','secretExit','victoryExit'].includes(state.phase))return [];
 if(roomEditor.test)return [{side:0,to:'finish',label:'FINISH ROOM TEST',kind:'route'}];
 const id=circuit.current,cfg=roomDef(),rec=roomRecord();
 if(dev.active&&dev.tour?.active){const next=devTourNextId();return [{side:0,to:next,label:next==='finish'?'FINISH MAP TOUR':'NEXT TEST: '+roomDef(next).short,kind:'route'}];}
 if(SECRETS[id])return [{side:2,to:cfg.parent,label:'RETURN: '+ROOMS[cfg.parent].short,kind:'return'}];
 const next=circuitNext(id)||'finish',result=[{side:0,to:next,label:!CIRCUIT_ROUTE.includes(id)?'END ROOM TEST':next==='finish'?'CASH OUT':'NEXT: '+roomDef(next).short,kind:'route'}];
 if(cfg.secret&&rec.secretUnlocked&&!rec.secretVisited)result.push({side:3,to:cfg.secret,label:roomDef(cfg.secret).short,kind:'secret'});
 return result;
}
function hasOpenDoor(side){return portalList().some(port=>port.side===side);}
function doorReached(side){
 const d=doors[side];return side===0?p.y<=BOUNDS.t+4&&Math.abs(p.x-d.x)<36:side===1?p.x>=BOUNDS.r-4&&Math.abs(p.y-d.y)<36:side===2?p.y>=BOUNDS.b-4&&Math.abs(p.x-d.x)<36:p.x<=BOUNDS.l+4&&Math.abs(p.y-d.y)<36;
}
function clampPlayerToRoom(){p.x=clamp(p.x,BOUNDS.l,BOUNDS.r);p.y=clamp(p.y,BOUNDS.t,BOUNDS.b);}

function checkDoors(dt){
 circuit.doorLock=Math.max(0,circuit.doorLock-dt);
 if(circuit.doorLock>0||p.deadT>0||state.lives<=0)return;
 const port=portalList().find(q=>doorReached(q.side));
 if(port)transition(port.to,port.side);
}
function placeAtEntry(side){
 circuit.entry=side;circuit.doorLock=1;
 const pos=adaptive.kind?[{x:W/2,y:BOUNDS.t+35},{x:BOUNDS.r-35,y:H/2},{x:W/2,y:BOUNDS.b-35},{x:BOUNDS.l+35,y:H/2}][side]:[{x:480,y:113},{x:851,y:280},{x:480,y:445},{x:109,y:280}][side];p.x=pos.x;p.y=pos.y;
 if(p.vehicle){p.vehicle.x=p.x;p.vehicle.y=p.y;p.vehicle.vx=0;p.vehicle.vy=0;}
 p.invuln=Math.max(p.invuln,2.5);
}
function enterCircuitRoom(id,entrySide=2){
 if(id==='finish'){endRun(true);return;}
 state.roomBriefing=null;if(state.entrance)state.entrance.active=false;
 const from=circuit.current,cfg=roomDef(id),record=roomRecord(id),returning=record.cleared;if(isHalo()&&id!=='halo')hLeave();if(isPaint()&&id!=='paint')inkLeave();if(!X_IDS.includes(id))state.experiment=null;
 circuit.current=id;themePerkTransition(from,id);for(const q of coop.running?coop.players:[p]){q.hPickupSpot=null;}resetGeometry(cfg.theme==='geometry');state.encounter=null;circuit.entry=entrySide;circuit.hazardT=4;circuit.path.push(id);circuit.edges.push([from,id]);
 if(SECRETS[id]){roomRecord(cfg.parent).secretVisited=true;recordTeamSet('secrets',id);}
 record.visited=true;state.phaseT=0;state.round=(cfg.tier||ROOMS[cfg.parent]?.tier||1)-1;
 enemies=[];bullets=[];enemyBullets=[];pickups=[];particles=[];floaters=[];hazards=[];explosions=[];decals=[];flames=[];shotLines=[];sponsorGifts=[];boss=null;
 clearInputs();makeFloor(cfg.theme);paintRoomFloor();placeAtEntry(entrySide);if(cfg.theme==='gauntlet'&&returning)gInit(true);if(cfg.theme==='tilt'&&returning)tInit(true);if(cfg.theme==='robotron'&&returning)rInit(true);if(cfg.theme==='halo'&&returning)hInit(true);if(cfg.kind==='experiment'&&returning)xInit(true);
 doors.forEach(d=>{d.timer=0;d.warn=0;d.open=0;});
 if(returning){state.giftChosen=record.gift;state.phase=id==='house'?'victoryExit':id==='vault'?'bonusEnd':SECRETS[id]?'secretExit':'exit';announce('BACK TO '+cfg.short,'Use the north door to continue.','',2,'NORTH TO CONTINUE / Q FOR MAP');}
 else if(cfg.kind==='experiment')xInit();
 else if(cfg.kind==='halo')hStart();
 else if(cfg.kind==='robotron')rStart();
 else if(cfg.kind==='tilt')tStart();
 else if(cfg.kind==='gauntlet')gStart();
 else if(cfg.kind==='bonus')startVault();
 else if(cfg.kind==='boss')startBoss();
 else if(cfg.kind==='secretBonus'||cfg.kind==='lounge')startSecretPrizes();
 else startWave(state.round);
 if(!returning)arcadeShowRules(id);
 if(dev.active&&dev.tour?.active)devTourEntered(id);
 updateHUD(true);
}
function finishRoom(){
 const rec=roomRecord();if(rec.cleared)return;
 rec.cleared=true;circuit.roomsCleared++;recordTeamSet('rooms',circuit.current);checkSecret();
}
function finishPrizeRoom(){
 if(state.phase!=='bonus'&&state.phase!=='secretBonus')return;
 const isMain=circuit.current==='vault',perfect=pickups.length===0;
 if(isMain){roomRecord().vaultPerfect=perfect;roomRecord().vaultSecondsLeft=state.bonusT;}
 audio.stopVoice();state.bonusPerfect=perfect;state.phase=isMain?'bonusEnd':'secretExit';state.phaseT=0;circuit.doorLock=.6;
 if(perfect){addScore(10000);state.bonusValue+=10000;}
 pickups=[];finishRoom();
 announce(perfect?'CLEAN SWEEP!':'TIME IS MONEY',money(state.bonusValue)+' collected. Leave through a door.','prize',2.6,'THE TIMER DOES NOT MOVE YOU / USE A DOOR');
}
function startSecretPrizes(){
 const cfg=roomDef();state.phase=cfg.kind==='lounge'?'secretExit':'secretBonus';state.phaseT=0;state.bonusT=circuit.current==='coinreturn'?dv('room.coinreturn.bonus',12):dv('room.goldroom.bonus',12);state.bonusValue=0;state.lastCount=4;state.tenSecondCalled=false;
 const count=cfg.kind==='lounge'?18:40;
 for(let i=0;i<count;i++){const cols=cfg.kind==='lounge'?6:10;spawnPickup(cfg.kind==='lounge'?'gift':'gold',170+(i%cols)*(620/(cols-1)),153+Math.floor(i/cols)*77,9999);}
 if(circuit.current==='sanctuary'){spawnPickup('heart',380,410,9999);spawnPickup('invulnerability',480,410,9999);spawnPickup('shield',580,410,9999);}
 if(cfg.kind==='lounge')finishRoom();
 announce(cfg.name,cfg.challenge,'prize',2.8,cfg.kind==='lounge'?'YOUR PRIZES / LEAVE WHEN READY':'12 SECONDS / HIDDEN GOLD RESERVE');
}
function exitIdleAllowed(){
 return state.mode==='play'&&state.lives>0&&p.deadT<=0&&!document.hidden&&
  ['intermission','exit','secretExit','victoryExit','bonusEnd'].includes(state.phase)&&hostileCount()===0;
}
function exitIdlePrompt(){
 return state.phase==='intermission'&&!state.giftChosen?
  'Go! Take one sponsor gift. Then use an open door.':
  'Go! Take any remaining power-ups. Then use an open door.';
}
function updateExitIdle(dt){
 if(!exitIdleAllowed()){state.exitIdle=null;return;}
 let idle=state.exitIdle;
 if(!idle||idle.room!==circuit.current||idle.phase!==state.phase){
  state.exitIdle={room:circuit.current,phase:state.phase,x:p.x,y:p.y,
   prizes:state.prizes,elapsed:0,next:CLEAR_IDLE_SECONDS};return;
 }
 // Count actual movement, not held fire or a button pressed against a wall.
 if(Math.hypot(p.x-idle.x,p.y-idle.y)>.5||state.prizes!==idle.prizes){
  idle.x=p.x;idle.y=p.y;idle.prizes=state.prizes;idle.elapsed=0;idle.next=CLEAR_IDLE_SECONDS;
  audio.voiceQueue=audio.voiceQueue.filter(q=>q.name!=='idleGo');return;
 }
 idle.elapsed+=dt;
 if(idle.elapsed>=idle.next){
  // Retry a busy announcer after one second; never build a reminder queue.
  const called=audio.say('idleGo');
  if(called||muted||announcerVolume<=0){
   idle.next=idle.elapsed+CLEAR_IDLE_REPEAT_SECONDS;
   if(!called){state.caption=exitIdlePrompt();state.captionT=4;$('a11yStatus').textContent=state.caption;}
  }else idle.next=idle.elapsed+1;
 }
}
function updateCircuit(dt){
 if(!circuit||state.mode!=='play')return;
 const cfg=roomDef(),rec=roomRecord();
 if(!rec.cleared&&['combat','boss'].includes(state.phase)&&(!isX()||xData().ready<=0))rec.time+=dt;
 if(state.phase==='combat'&&cfg.hazard&&dv('spawn.hazards',true)){
  circuit.hazardT-=dt;
  if(circuit.hazardT<=0){
   const heat=cfg.hazard==='heat';
   for(let i=0;i<(heat?3:2);i++)hazards.push({x:heat?[240,480,720][i]:clamp(p.x+rnd(-95,95),150,810),y:heat?(Math.floor(rec.time/5)%2?185:375):clamp(p.y+rnd(-65,65),135,421),r:heat?48:35,t:1.65,max:1.65,dead:false});
   audio.play('warning');circuit.hazardT=dv('room.'+circuit.current+'.hazard',roomSpawnPlan()?.hazardInterval??(heat?5.2:6.8));
  }
 }
 if(isX())xStep(dt);if(isHalo())hStep(dt);if(isRobotron())rStep(dt);if(isTilt())tStep(dt);if(isGauntlet())gStep(dt);checkSecret();checkDoors(dt);updateExitIdle(dt);
}
function openMap(){
 if(!['play','pause','title','map'].includes(state.mode))return;
 if(state.mode==='map'){closeMap();return;}
 mapReturn=state.mode;mapSelection=circuitMain(circuit.current)||'money';
 state.mode='map';clearInputs();audio.stopVoice();setOverlay('mapOverlay');drawCircuitMap();$('mapClose').focus({preventScroll:true});
}
function closeMap(){
 if(state.mode!=='map')return;
 state.mode=mapReturn;clearInputs();setOverlay(mapReturn==='pause'?'pauseOverlay':mapReturn==='title'?'titleOverlay':null);
 if(mapReturn==='play'){audio.init();canvas.focus({preventScroll:true});}else $(mapReturn==='title'?'startBtn':'pauseMap').focus({preventScroll:true});
 updateHUD(true);
}
function escapeHTML(text){return String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function drawCircuitMap(){
 const cols=view.w<=480?2:3,cell=cols===2?180:220,width=cols*cell,rowHeight=96;
 const positions=CIRCUIT_ROUTE.map((id,i)=>{const row=Math.floor(i/cols),col=row%2?cols-1-i%cols:i%cols;return {id,x:cell*(col+.5),y:40+row*rowHeight};});
 const svg=$('circuitSvg');svg.setAttribute('viewBox','0 0 '+width+' '+(Math.ceil(positions.length/cols)*rowHeight-16));svg.classList.add('compact-map');
 svg.setAttribute('aria-label','One route through nine normal levels. Select a level for its rules and optional secret requirement.');
 $('mapHeading').textContent='CIRCUIT / 9 LEVELS';
 let edges='',nodes='';
 positions.forEach((q,i)=>{
  const cfg=ROOMS[q.id],rec=roomRecord(q.id),next=positions[i+1],active=circuit.path.length>0&&q.id===circuitMain(circuit.current),half=cell*.43;
  if(next){const used=circuit.edges.some(e=>e[0]===q.id&&e[1]===next.id),vertical=q.x===next.x,dir=next.x>q.x?1:-1;
   const x1=vertical?q.x:q.x+dir*half,y1=vertical?q.y+27:q.y,x2=vertical?next.x:next.x-dir*(half+5),y2=vertical?next.y-32:next.y;
   edges+='<path data-from="'+q.id+'" data-to="'+next.id+'" d="M '+x1+' '+y1+' L '+x2+' '+y2+'" class="map-link '+(used?'used':'')+'" marker-end="url(#routeArrow)"/>';
  }
  const status=active?(SECRETS[circuit.current]?'IN SECRET ROOM':'YOU ARE HERE'):rec.cleared?'CLEARED':rec.visited?'VISITED':'LEVEL '+(i+1);
  const secret=rec.secretVisited?'SECRET VISITED':rec.secretUnlocked?'SECRET OPEN':clueStatus(q.id)==='MISSED THIS RUN'?'SECRET MISSED':'SECRET LOCKED';
  nodes+='<g tabindex="0" role="button" data-room="'+q.id+'" aria-label="'+escapeHTML((i+1)+'. '+cfg.name+'. '+status+'. '+secret)+'" class="map-node '+(active?'current ':'')+(mapSelection===q.id?'selected':'')+'"><rect x="'+(q.x-half)+'" y="'+(q.y-27)+'" width="'+(half*2)+'" height="54" rx="4"/><text class="map-name" x="'+q.x+'" y="'+(q.y-5)+'" text-anchor="middle">'+escapeHTML((i+1)+'. '+cfg.short)+'</text><text class="map-status" x="'+(q.x-5)+'" y="'+(q.y+15)+'" text-anchor="middle">'+status+'</text>';
  nodes+='<path class="secret-dot '+(rec.secretUnlocked?'open':'')+'" d="M '+(q.x+half-14)+' '+(q.y+4)+' l 6 6 l -6 6 l -6 -6 Z"><title>'+escapeHTML(SECRETS[cfg.secret].name+' / '+secret)+'</title></path></g>';
 });
 svg.innerHTML='<defs><marker id="routeArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#89a7ad"/></marker></defs>'+edges+nodes;
 const cleared=CIRCUIT_ROUTE.filter(id=>circuit.records[id]?.cleared).length,secrets=CIRCUIT_ROUTE.filter(id=>circuit.records[id]?.secretVisited).length;
 $('circuitTrail').textContent=circuit.path.length&&circuitMain(circuit.current)?'LEVEL '+(CIRCUIT_ROUTE.indexOf(circuitMain(circuit.current))+1)+' OF 9 · '+cleared+'/9 CLEARED · '+secrets+' SECRETS VISITED':'ONE ROUTE · 9 NORMAL LEVELS · 9 OPTIONAL SECRETS';
 updateMapDetail();menuMapDetails();
}
function updateMapDetail(){
 const id=circuitMain(mapSelection)||'money',cfg=ROOMS[id],r=roomRecord(id),secret=SECRETS[cfg.secret];
 const status=r.secretVisited?'VISITED':r.secretUnlocked?'UNLOCKED · WEST PURPLE DOOR':r.visited?clueStatus(id):'LOCKED · MEET THE REQUIREMENT';
 $('mapDetail').innerHTML='<div class="map-room-title">'+(CIRCUIT_ROUTE.indexOf(id)+1)+'. '+cfg.name+'</div><p>'+cfg.challenge+'</p><p class="map-spawn">'+cfg.spawn+'</p>'+(ENCOUNTERS[id]?'<p class="small-print">'+ENCOUNTERS[id].seconds+' seconds of arrivals. Then clear the remaining enemies.</p>':'')+'<div class="map-secret"><strong>OPTIONAL SECRET: '+escapeHTML(secret.name)+'</strong><span>'+escapeHTML(cfg.clue)+'</span><span>Finish without losing a life, using a wipe or continuing. Meet the room requirement to open its west purple door.</span><span>Return here after the secret, then take the north door to continue the circuit.</span><span class="secret-state">'+escapeHTML(status)+'</span></div>';
}

function selectMapRoom(id){if(CIRCUIT_ROUTE.includes(id)){const fromNode=document.activeElement?.matches('[data-room]');mapSelection=id;drawCircuitMap();if(fromNode)document.querySelector('#circuitSvg [data-room="'+id+'"]')?.focus({preventScroll:true});if(view.w<=700)$('mapDetail').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}}
function paintRoomFloor(){
 if(!circuit||isGeoRoom()||isGauntlet()||isTilt()||isRobotron())return;const cfg=roomDef(),g=floorCanvas.getContext('2d'),col=cfg.color||ROOMS[cfg.parent]?.color||C.cyan;
 // Floor marks are paint, not hidden collision walls.
 g.save();g.globalAlpha=.12;rect(60,67,840,423,col,g);g.globalAlpha=.45;
 if(['motor','rotor'].includes(cfg.theme)){
  for(const x of[240,480,720]){g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.ellipse(x,277,64,64,0,0,TAU);g.stroke();pxText(cfg.theme==='rotor'?'H':'P',x,260,4,col,'center',false,g);}
  for(let y=110;y<470;y+=40){rect(388,y,3,18,col,g);rect(570,y,3,18,col,g);}
 }else if(cfg.theme==='cross'){
  for(let x=130;x<840;x+=48){rect(x,190,22,2,col,g);rect(x,368,22,2,col,g);}for(let y=120;y<450;y+=38){rect(327,y,2,18,col,g);rect(630,y,2,18,col,g);}
 }else if(cfg.theme==='furnace'){
  for(const x of[240,480,720])for(const y of[185,375]){rect(x-38,y-20,76,40,'#0c1720',g);for(let n=0;n<8;n++)rect(x-32+n*9,y-17,4,34,'#ad704d',g);}
 }else if(cfg.theme==='zombie'||cfg.theme==='cold'){
  for(let i=0;i<12;i++){const x=140+(i%6)*135,y=165+Math.floor(i/6)*215;rect(x-20,y-10,40,20,'#91a879',g);rect(x-4,y-16,8,32,'#596c55',g);}
 }else if(cfg.theme==='last'){
  for(const x of[160,720])for(let n=0;n<12;n++)rect(x+n*6,123+n*2,5,3,col,g);
 }
 g.globalAlpha=1;rect(88,86,220,19,'#14202bea',g);pxText(cfg.short,198,92,1,col,'center',false,g);g.restore();
}
function drawCircuitWorld(){
 if(state.mode==='title')return;
 for(const wr of abandonedRides){if(wr.room!==circuit.current)continue;upright(wr.x,wr.y,()=>{ctx.globalAlpha=.55;drawVehicle(wr,false);ctx.globalAlpha=1;pxText(Math.ceil(wr.ttl)+'S',wr.x,wr.y-43,1,C.gold,'center');});}
 for(const port of portalList()){
  const side=port.side,col=port.kind==='secret'?'#d2a2ef':C.cyan;
  const q=adaptive.kind?adaptiveExitPoint(side):[{x:480,y:92},{x:859,y:280},{x:480,y:463},{x:99,y:280}][side];
  ctx.globalAlpha=.13+.05*Math.sin(clock*4);ring(q.x,q.y,22,col,9);ctx.globalAlpha=1;
  const dx=[0,1,0,-1][side],dy=[-1,0,1,0][side];
  const x=q.x-dx*8,y=q.y-dy*8;
  line(x-dx*8-dy*6,y-dy*8+dx*6,x+dx*3,y+dy*3,col,3);line(x-dx*8+dy*6,y-dy*8-dx*6,x+dx*3,y+dy*3,col,3);
 }
}

// Extra combat and reward systems. All timers use game time, so a pause stops them.
function pickHost(pool){
 const options=HOST_POOLS[pool]||[pool];
 if(!hostDeck[pool]?.length)hostDeck[pool]=options.slice().sort(()=>Math.random()-.5);
 return hostDeck[pool].pop();
}
function hostLine(key,force=false){
 if(!HOST_LINES[key]||state.mode!=='play')return false;
 if(!force&&(state.t-state.lastHost<7||state.t<state.hostQuiet))return false;
 const accepted=audio.say(key,force);
 if(!accepted){
  if(!muted&&announcerVolume>0&&audio.ctx)return false;
  state.quip=HOST_LINES[key];state.quipT=4.4;state.caption=HOST_LINES[key];state.captionT=4.4;
 }
 state.lastHost=state.t;return true;
}
function creditEnemy(e){
 if(e.credited)return;e.credited=true;
 state.kills++;state.chain++;state.chainT=2.4;if(!e.claimable)recordBump('kills',1,recordPlayer(e.creditPid??p.pid??0));
 if(state.mode==='play')for(const q of coop.running?coop.players.filter(q=>q.connected):[p])if(q.record)q.record.stats.bestChain=Math.max(q.record.stats.bestChain,state.chain);
 if(circuit&&state.mode==='play'){const rec=roomRecord();rec.kills++;rec.chain=Math.max(rec.chain,state.chain);if(VEHICLE_TYPES.includes(e.type))rec.vehicles++;if(e.type==='helicopter')rec.air++;if(e.type.startsWith('z')&&e.killedBy==='fire')rec.fire++;}
 const old=state.mult;state.mult=Math.min(5,1+Math.floor(state.chain/10));
 if(old!==state.mult&&state.mode==='play'){floatText('x'+state.mult+' CASH',p.x,p.y-44,C.gold,2);audio.play('cash');}
 addScore(e.value*state.mult);
 if(state.mode==='play'&&state.kills%11===0)hostLine(pickHost(e.type.startsWith('z')?'zombies':'streak'));
}
function rayCircle(x,y,dx,dy,cx,cy,r){
 const ox=x-cx,oy=y-cy,b=ox*dx+oy*dy,c=ox*ox+oy*oy-r*r;
 if(c<=0)return 0;
 const disc=b*b-c;if(disc<0)return null;
 const t=-b-Math.sqrt(disc);return t>=0?t:null;
}
function rayWallDistance(x,y,dx,dy){
 // World bounds stay the same when the camera zooms or turns.
 let d=Math.hypot(BOUNDS.r-BOUNDS.l,BOUNDS.b-BOUNDS.t);
 if(dx>.0001)d=Math.min(d,(BOUNDS.r-x)/dx);else if(dx<-.0001)d=Math.min(d,(BOUNDS.l-x)/dx);
 if(dy>.0001)d=Math.min(d,(BOUNDS.b-y)/dy);else if(dy<-.0001)d=Math.min(d,(BOUNDS.t-y)/dy);
 return Math.max(0,isX()?xRaySurface(x,y,dx,dy,d,2).t:isGauntlet()?gRay(x,y,dx,dy,d):d);
}
function boardVehicle(e){
 if(e.dead||!e.claimable||p.vehicle||p.deadT>0||state.mode!=='play')return false;
 e.dead=true;creditEnemy(e);
 p.vehicle={type:e.type,hp:dv('vehicle.armor',1),maxHp:dv('vehicle.armor',1),ttl:dv('vehicle.time',60),entryInvulnT:dv('vehicle.entryProtection',VEHICLE_ENTRY_PROTECTION_SECONDS),entryInvulnMax:dv('vehicle.entryProtection',VEHICLE_ENTRY_PROTECTION_SECONDS),vx:0,vy:0,heading:e.heading,aim:p.aim,x:e.x,y:e.y,walk:0,flash:0,hit:0,shootT:1};
 p.x=clamp(e.x,BOUNDS.l,BOUNDS.r);p.y=clamp(e.y,BOUNDS.t,BOUNDS.b);p.r=18;p.fireT=0;
 recordBump('vehicles');audio.play('board');hostLine('boarded',true);spark(p.x,p.y,C.cyan,25,130);
 floatText(VEHICLE_STATS[e.type].label+' / '+p.vehicle.hp+' ARMOR',p.x,p.y-45,C.cyan,1);
 updateHUD(true);return true;
}
function leaveVehicle(destroyed=false){
 if(!p.vehicle||state.mode!=='play')return false;
 const old=p.vehicle;old.entryInvulnT=0;p.vehicle=null;p.r=10;p.fireT=.16;p.invuln=Math.max(p.invuln,destroyed?2:1.5);
 if(destroyed){decal(p.x,p.y,1);explode(p.x,p.y,46);hostLine('vehicleLost',true);floatText('EJECTED / KEEP MOVING',p.x,p.y-40,C.cyan,1);}
 else{abandonedRides.push({...old,x:p.x,y:p.y,room:circuit.current,claimable:false,hp:0,maxHp:1});spark(p.x,p.y,C.cyan,12,90);floatText('ON FOOT / TIMER RUNS',p.x,p.y-32,C.cyan,1);audio.play('click');}
 updateHUD(true);return true;
}
function offerSponsorGifts(){
 sponsorGifts=[];state.giftChosen=false;
 for(const q of coop.running?coop.players:[p]){
  const pool=Object.keys(BOOSTS);
  for(let index=0;index<3;index++){
   const type=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
   sponsorGifts.push({type,tier:rollBonusTier(bonusValue('luck',q)),owner:q.pid??0,index,x:480,y:280,bob:rnd(0,TAU),lock:.9,sponsor:SPONSORS[state.round%SPONSORS.length]});
  }
 }
 layoutSponsorGifts();
}
function chooseSponsorGift(gift){
 if(coop.running&&coop.role==='client'||state.phase!=='intermission'||state.giftChosen||!sponsorGifts.includes(gift)||gift.owner!==(p.pid??0)||gift.lock>0)return false;
 const delta=grantGiftStat(gift.type,gift.tier);state.prizes++;recordBump('gifts');
 if(gift.type==='ammo'||gift.type==='specialization')extendWeaponGift(p,p,false,delta,gift.type);
 // Consume only this contestant's choices before another collision or timeout.
 sponsorGifts=sponsorGifts.filter(item=>item.owner!==gift.owner);
 spark(gift.x,gift.y,BONUS_TIERS[gift.tier-1].color,28,150);
 const label='TIER '+gift.tier+' / '+giftDetail(gift.type,p,gift.tier);
 if(!coop.running||p.pid===coop.myId)announce(label,'Your bonus lasts for this run.','',2.6);
 else coopEvent('notice',{text:p.name+' / '+label});
 audio.say('powerup',true);audio.play('power');audio.crowd();
 if(!sponsorGifts.length){state.giftChosen=true;roomRecord().gift=true;state.phase=SECRETS[circuit.current]?'secretExit':'exit';state.phaseT=0;circuit.doorLock=.6;}
 refreshBoostPanel();updateHUD(true);return true;
}
function bonusRows(q=p){return Object.keys(BOOSTS).map(k=>'<div class="boost-row"><span>'+BOOSTS[k].stat+'</span><strong>'+bonusText(k,bonusValue(k,q))+'</strong></div>').join('');}
function refreshBonusHUD(){const q=coop.running?coopLocal():p;hudText('hudBonusSummary','BONUSES · '+(q.bonusCount||0));hudHTML('hudBonusTotals',bonusRows(q));}
function refreshBoostPanel(){
 $('runBoosts').innerHTML='<h3>'+escapeHTML(startingPerksEnabled()?STARTING_PERKS[state.perk]?.name||'LOADOUT':'STARTING PERKS DISABLED')+'</h3>'+(!startingPerksEnabled()?'<p>Themed room: use its room action. Earned sponsor stats stay active.</p>':'')+'<p>'+escapeHTML(isHalo()&&p.hGuns?p.hGuns.map(gun=>H_GUNS[gun.id].name+(currentPerk()==='F'?' LV '+hGunLevel(gun):'')+(hInfiniteAmmo()?' ∞':' / '+gun.ammo+' rounds')).join(' + '):specialWeaponLabel())+'</p><h3>YOUR BONUSES · '+(p.bonusCount||0)+(currentPerk()==='G'?' · NEXT GIFT ×2':'')+'</h3>'+bonusRows()+'<p>Bonuses stay through lives and continues. A new run resets them.</p>'+(p.vehicle?'<p>'+VEHICLE_STATS[p.vehicle.type].label+' · '+p.vehicle.hp+' armor hit left · '+Math.ceil(p.vehicle.ttl)+' seconds. E or B to leave.</p>':'');
}
function updateExpansion(dt){
 state.quipT=Math.max(0,state.quipT-dt);
 for(const gift of sponsorGifts){gift.lock=Math.max(0,gift.lock-dt);if(gift.lock<=0){const collector=coop.running?coopLiving().find(q=>q.pid===gift.owner&&dist(gift,q)<25):(p.deadT<=0&&dist(gift,p)<25?p:null);if(collector){if(coop.running)coopWith(collector,()=>chooseSponsorGift(gift));else chooseSponsorGift(gift);break;}}}
 for(const q of flames){q.t-=dt;const ox=q.x,oy=q.y;q.x+=q.vx*dt;q.y+=q.vy*dt;if(isGauntlet()&&!gVisible({x:ox,y:oy},q)||isX()&&!xVisible({x:ox,y:oy},q))q.t=0;q.vx*=.99;q.vy*=.99;}
 flames=flames.filter(q=>q.t>0&&q.x>56&&q.x<904&&q.y>63&&q.y<493);
 for(const q of shotLines)q.t-=dt;shotLines=shotLines.filter(q=>q.t>0);
 if(p.vehicle){p.vehicle.flash=Math.max(0,p.vehicle.flash-dt);p.vehicle.hit=Math.max(0,p.vehicle.hit-dt);if(!dv('vehicle.freezeTimer',false))p.vehicle.ttl=Math.max(0,p.vehicle.ttl-dt);if(p.vehicle.ttl<=0)leaveVehicle(true);}
 for(const ride of abandonedRides){if(!dv('vehicle.freezeTimer',false))ride.ttl-=dt;if(ride.ttl<=0&&ride.room===circuit.current){explode(ride.x,ride.y,46);decal(ride.x,ride.y,1);}}abandonedRides=abandonedRides.filter(v=>v.ttl>0);
}

function emitBullet(x,y,a,speed=150,type='normal',source='house'){if(!dv('enemy.fire',true)||source==='house'&&!dv('boss.attacks',true)||enemyBullets.length>190)return;speed*=dv('enemy.bulletSpeed',1)*(source==='house'?dv('boss.bulletSpeed',1):dv('enemy.'+source+'.bulletSpeed',1));enemyBullets.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,t:7,r:type==='big'?6:4,type,dead:false});}
function updatePlayer(dt,demo=false){if(!demo&&state.lives<=0)return;updateTimedProtection(dt);p.fireT=Math.max(0,p.fireT-dt);p.invuln=Math.max(0,p.invuln-dt);p.shield=Math.max(0,p.shield-dt);tickSpecialWeapons(dt);if(p.deadT>0){p.deadT-=dt;if(p.deadT<=0&&state.lives>0){let safe={x:480,y:350},rating=-1;for(const spot of(isGauntlet()?[{x:480,y:420},{x:100,y:350},{x:860,y:350},{x:240,y:350},{x:720,y:350}]:[{x:480,y:380},{x:220,y:290},{x:740,y:290},{x:480,y:170},{x:480,y:435}]).map(AP)){let near=400;for(const e of enemies)near=Math.min(near,dist(spot,e));if(boss&&!boss.dead)near=Math.min(near,dist(spot,boss)-boss.r);if(near>rating){rating=near;safe=spot;}}if(isGauntlet())safe=gSafe(safe.x,safe.y,p.r);if(isHalo())safe=hSafe(safe.x,safe.y,p.r);p.x=safe.x;p.y=safe.y;if(isX())xRescuePlayer(p);grantInvulnerability();spark(p.x,p.y,C.gold,22,130);}return;}
 if(demo){p.x=480+Math.sin(state.t*.65)*250;p.y=287+Math.sin(state.t*.97)*118;p.walk+=dt*10;p.moving=true;let target=null,near=Infinity;for(const e of enemies){const d=dist(e,p);if(d<near){near=d;target=e;}}if(target)firePlayer(aimFromPlayer(target.x,target.y),true);p.invuln=999;return;}
 recordAlive(dt);const v=inputVector();p.aim=v.angle;if(p.rollT>0)v.firing=false;if(isPaint())inkPlayerTick(dt,v);if(isHalo())hPlayerTick(dt,v);
 recordBump('distance',coop.running&&coop.role==='host'&&p.pid!==0?coopMoveHost(dt,v):stepPlayerMovement(dt,v));
 if(v.firing&&['combat','boss','intro','bossIntro'].includes(state.phase))firePlayer(v.angle);
}
// Authoritative movement and guest replay share the same integrator and collisions.
// Records, weapons, damage, pickups and room actions remain with the host callers.
function stepPlayerMovement(dt,v,{worldEffects=true}={}){
 p.aim=v.angle;
 let dx,dy;
 if(p.vehicle){
  const vehicle=p.vehicle,speed=dv('vehicle.'+vehicle.type+'.drive',VEHICLE_STATS[vehicle.type].drive);
  if(vehicle.type==='helicopter'){
   const tx=v.mx*speed,ty=v.my*speed,ax=tx-vehicle.vx,ay=ty-vehicle.vy,d=Math.hypot(ax,ay),limit=(Math.hypot(v.mx,v.my)>.04?720:900)*dt;
   if(d<=limit){vehicle.vx=tx;vehicle.vy=ty;}else{vehicle.vx+=ax/d*limit;vehicle.vy+=ay/d*limit;}
   dx=vehicle.vx*dt;dy=vehicle.vy*dt;
  }else{vehicle.vx=v.mx*speed;vehicle.vy=v.my*speed;dx=vehicle.vx*dt;dy=vehicle.vy*dt;}
 }else{
  const speed=((state.phase==='bonus'||state.phase==='secretBonus')?280:dv('player.speed',p.speed))*(1+bonusValue('speed'))*(isGauntlet()?gHero().speed:1);if(isX())({dx,dy}=xMotion(v,speed,dt));else{dx=v.mx*speed*dt;dy=v.my*speed*dt;}
  }
 if(p.rollT>0){dx=Math.cos(p.rollAim)*TACTICAL_ROLL_SPEED*dt;dy=Math.sin(p.rollAim)*TACTICAL_ROLL_SPEED*dt;}
 const recordX=p.x,recordY=p.y;if(isX())xMove(p,dx,dy,dt,worldEffects);else if(isHalo())hMove(p,dx,dy,false);else if(isGauntlet())gMove(p,dx,dy);else{p.x+=dx;p.y+=dy;}if(isTilt())tPushFromBumpers(p);const nx=p.x,ny=p.y;clampPlayerToRoom();
 if(p.vehicle){if(nx!==p.x)p.vehicle.vx=0;if(ny!==p.y)p.vehicle.vy=0;}
 p.moving=Math.hypot(dx,dy)>.03;
 if(p.moving){p.walk+=dt*13;if(p.vehicle){p.vehicle.heading=Math.atan2(dy,dx);p.vehicle.walk=p.walk;}}
 if(p.vehicle){p.vehicle.x=p.x;p.vehicle.y=p.y;p.vehicle.aim=p.aim;}
 return Math.hypot(p.x-recordX,p.y-recordY);
}
const grid=new Map(),cellSize=52;
function gridKey(x,y){return Math.floor(x/cellSize)+','+Math.floor(y/cellSize);}
function buildGrid(){grid.clear();for(const e of enemies){if(e.dead)continue;const key=gridKey(e.x,e.y);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(e);}}
function nearby(x,y){const out=[],cx=Math.floor(x/cellSize),cy=Math.floor(y/cellSize);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=grid.get((cx+i)+','+(cy+j));if(a)out.push(...a);}return out;}
function updateEnemies(dt,demo=false){
 buildGrid();
 for(const e of enemies){
  if(e.dead)continue;
  if(coop.running&&coop.role==='host')coopSwitch(coopNearest(e,e.claimable));
  e.hit=Math.max(0,e.hit-dt);e.spawn=Math.max(0,e.spawn-dt);e.ramT=Math.max(0,e.ramT-dt);e.walk+=dt*e.speed*.16;
  if(e.claimable){
   e.claimT-=dt;
   if(!p.vehicle&&p.deadT<=0&&dist(e,p)<e.r+p.r+9)boardVehicle(e);
   else if(e.claimT<=0){e.dead=true;creditEnemy(e);decal(e.x,e.y,1);spark(e.x,e.y,'#828879',8,50);}
   continue;
  }
  if(e.burnT>0){
   e.burnT=Math.max(0,e.burnT-dt);e.burnTick-=dt;
   if(e.burnTick<=0){e.burnTick=.2;damageEnemy(e,e.burnDmg*.2,false,'fire',e.burnOwner??0);if(e.dead||e.claimable)continue;}
   if(Math.random()<dt*12)spark(e.x+rnd(-8,8),e.y-rnd(2,16),'#ffad55',1,35);
  }
  if(!demo&&dv('sim.freezeAI',false))continue;if(isXEnemy(e)){xEnemyUpdate(e,dt);continue;}if(isHalo()&&isHEnemy(e)){hEnemyUpdate(e,dt);continue;}if(isRobotron()&&isREnemy(e)){rEnemyUpdate(e,dt);continue;}if(isTilt()&&isTEnemy(e)){tEnemyUpdate(e,dt);continue;}if(isGauntlet()&&isGEnemy(e)){gEnemyUpdate(e,dt);continue;}if(isGeoEnemy(e)){updateGeoEnemy(e,dt,demo);continue;}
  const dx=p.x-e.x,dy=p.y-e.y,len=Math.hypot(dx,dy)||1,aim=Math.atan2(dy,dx);
  let vx=dx/len,vy=dy/len,speed=e.speed;
  if(e.type==='jeep'||e.type==='helicopter'){
   const air=e.type==='helicopter',reach=air?254:196,side=Math.sin(e.seed)>0?1:-1;
   if(len<reach+55){vx=-dy/len*side;vy=dx/len*side;if(len<reach-70){vx-=dx/len*.7;vy-=dy/len*.7;}}
   if(!air){const wanted=Math.atan2(vy,vx);e.heading+=Math.atan2(Math.sin(wanted-e.heading),Math.cos(wanted-e.heading))*Math.min(1,dt*3.7);vx=Math.cos(e.heading);vy=Math.sin(e.heading);}
   else{e.heading+=Math.atan2(Math.sin(aim-e.heading),Math.cos(aim-e.heading))*Math.min(1,dt*2.4);speed*=.78+.22*Math.sin(state.t*1.4+e.seed);}
   e.shootT-=dt*ENEMY_FIRE_SCALE*dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1);
   if(e.shootT<.45*ENEMY_FIRE_SCALE*dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1)&&!e.lock){e.lock=true;e.tell=.45;e.aim=aim;}
   if(e.lock){e.tell-=dt;speed*=air?.65:.5;}else e.aim=aim;
   if(e.shootT<=0&&e.spawn<=0){
    if(!demo){for(const off of air?[-.13,0,.13]:[-.06,.06])emitBullet(e.x,e.y,e.aim+off,air?166:185,'normal',e.type);spark(e.x+Math.cos(e.aim)*22,e.y+Math.sin(e.aim)*22,C.pink,5,60);}
    e.shootT=air?2.6:2.05;e.lock=false;e.tell=0;
   }
  }else if(e.type==='gunner'||e.type==='tank'){
   e.shootT-=dt*ENEMY_FIRE_SCALE*dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1);const reach=e.type==='tank'?255:215;
   if(len<reach&&len>125){vx=-dy/len*Math.sin(e.seed+state.t)*.5;vy=dx/len*Math.sin(e.seed+state.t)*.5;}
   else if(len<125){vx=-dx/len*.4;vy=-dy/len*.4;}
   if(e.shootT<.48*ENEMY_FIRE_SCALE*dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1)&&!e.lock){e.lock=true;e.tell=.48;e.aim=aim;}
   if(e.lock){e.tell-=dt;speed*=.32;}else e.aim=aim;
   if(e.shootT<=0&&e.spawn<=0){
    if(!demo){if(e.type==='tank')for(const off of[-.18,0,.18])emitBullet(e.x,e.y,e.aim+off,140,'big',e.type);else emitBullet(e.x,e.y,e.aim,170,'normal',e.type);spark(e.x+Math.cos(e.aim)*20,e.y+Math.sin(e.aim)*20,C.pink,5,50);}
    e.shootT=e.type==='tank'?2.5:rnd(1.5,2.4);e.lock=false;e.tell=0;
   }
  }
  if(e.type==='runner'||e.type==='zrunner'){const side=Math.sin(state.t*(e.type==='zrunner'?4:5)+e.seed)*.28;vx+=-dy/len*side;vy+=dx/len*side;}
  if(e.type==='zombie'||e.type==='zbrute'){speed*=.76+Math.max(0,Math.sin(state.t*3+e.seed))*.36;e.aim=aim;}
  if(e.type==='mine'){
   if(len<85&&e.mineT<0){e.mineT=.9;e.speed=0;}
   if(e.mineT>=0){e.mineT-=dt;speed=0;if(e.mineT<=0){e.dead=true;explode(e.x,e.y,58,'#fa8bb8');decal(e.x,e.y,1);if(!demo){if(coop.running)coopAreaHit(e,62,true);else if(len<62&&p.vehicle?.type!=='helicopter')hitPlayer();}continue;}}
  }
  let sx=0,sy=0;
  for(const other of nearby(e.x,e.y)){
   if(other===e||other.dead||other.claimable||(other.type==='helicopter')!==(e.type==='helicopter'))continue;
   const ox=e.x-other.x,oy=e.y-other.y,d=Math.hypot(ox,oy),min=e.r+other.r+2;
   if(d>0&&d<min){const force=(min-d)/min;sx+=ox/d*force*75;sy+=oy/d*force*75;}
  }
  if(isGauntlet())gMove(e,(vx*speed+sx)*dt,(vy*speed+sy)*dt);else{e.x=clamp(e.x+(vx*speed+sx)*dt,BOUNDS.l-2,BOUNDS.r+2);e.y=clamp(e.y+(vy*speed+sy)*dt,BOUNDS.t-4,BOUNDS.b+4);}
  if(VEHICLE_TYPES.includes(e.type)&&e.hp<e.maxHp*.4&&Math.random()<dt*8)particles.push({x:e.x-5,y:e.y-9,vx:rnd(-10,10),vy:-25,t:.6,max:.6,c:'#839082',size:5,gravity:-12});
  if(len<e.r+p.r&&e.spawn<=.1&&!demo&&e.type!=='helicopter'&&p.vehicle?.type!=='helicopter'){
   if(p.vehicle&&e.ramT<=0){e.ramT=.25;damageEnemy(e,2.5*(1+bonusValue('damage')));if(!e.dead&&!e.claimable)hitPlayer();}
   else if(!p.vehicle)hitPlayer();
  }
 }
 enemies=enemies.filter(e=>!e.dead);buildGrid();
}
function splash(x,y,r,dmg,owner=p.pid??0){if(isX()){xSplash(x,y,r,dmg,owner);return;}explode(x,y,r);if(isRobotron())for(const shot of enemyBullets)if(!shot.dead&&Math.hypot(shot.x-x,shot.y-y)<r+shot.r)rClearShot(shot);if(isTilt())for(const b of tState().balls)if(b.held<0&&Math.hypot(b.x-x,b.y-y)<r+b.r){const n=norm(b.x-x,b.y-y);b.vx+=n.x*240;b.vy+=n.y*240;b.charge=Math.min(3,b.charge+1);b.owner=owner;}for(const e of enemies)if(!e.dead&&Math.hypot(e.x-x,e.y-y)<r+e.r&&(!isGauntlet()||gVisible({x,y},e)))damageEnemy(e,dmg,false,'normal',owner);if(boss&&!boss.dead&&Math.hypot(boss.x-x,boss.y-y)<r+boss.r)damageBoss(dmg);}
// The bonus scales blast area; square-root radius scaling keeps +100% = twice the area.
// Capture it on the shot so delayed blasts retain the firing contestant's benefit.
function rocketBlast(b){return dv('weapon.rocket.blast',61)*(1+.3*((b.weaponLevel||1)-1))*(b.blastScale||1);}
function updateBullets(dt){if(isX()){xBullets(dt);return;}if(isHalo()){hUpdateShots(dt);return;}for(const b of bullets){if(b.dead)continue;b.px=b.x;b.py=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.t-=dt;if(b.type==='rocket'&&Math.random()<.6)particles.push({x:b.px,y:b.py,vx:rnd(-10,10),vy:rnd(-10,10),t:.3,max:.3,c:'#84978a',size:4,gravity:0});if(isTilt())tShotWall(b);if(b.dead)continue;if(b.t<=0||b.x<BOUNDS.l-5||b.x>BOUNDS.r+5||b.y<BOUNDS.t-5||b.y>BOUNDS.b+5){if(b.type==='rocket')splash(clamp(b.x,AX(65),AX(895)),clamp(b.y,AY(75),AY(482)),rocketBlast(b)*48/61,b.damage*.8,b.owner??0);else spark(b.x,b.y,C.gold,3,80);b.dead=true;continue;}
 if(rBulletContact(b)||tBulletContact(b)||gBulletWall(b)||gFoodHit(b)||geoTailBlocks(b))continue;let hit=null;for(const e of b.type==='laser'?enemies:nearby(b.x,b.y)){if(e.dead||e.claimable||e.spawn>.34||b.hitIds.has(e.id))continue;if(Math.hypot(b.x-e.x,b.y-e.y)<e.r+b.r){hit=e;break;}}const bossHit=boss&&!boss.dead&&state.phase==='boss'&&!b.hitIds.has('boss')&&Math.hypot(b.x-boss.x,b.y-boss.y)<boss.r+b.r;if(hit||bossHit){state.hits++;if(b.type==='rocket'){b.dead=true;splash(b.x,b.y,rocketBlast(b),b.damage,b.owner??0);}else{if(hit){damageEnemy(hit,b.damage,false,'normal',b.owner??0);gMagicImpact(b,hit);b.hitIds.add(hit.id);}if(bossHit){damageBoss(b.damage);b.hitIds.add('boss');spark(b.x,b.y,'#ffc59a',5,90);}if(b.type!=='laser'||!dv('weapon.laser.pierce',true))b.dead=true;}}
 }bullets=bullets.filter(b=>!b.dead);const coopTargets=coop.running?coopLiving():null;for(const b of enemyBullets){if(b.dead)continue;b.px=b.x;b.py=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.t-=dt;if(isRobotron())rShotStep(b,dt);if(isTilt()&&b.type==='tiltBank')tShotWall(b,true);if(b.dead)continue;if(isGauntlet()&&gBulletWall(b))continue;if(b.t<=0||b.x<BOUNDS.l-5||b.x>BOUNDS.r+5||b.y<BOUNDS.t-5||b.y>BOUNDS.b+5){b.dead=true;continue;}if(coopTargets){const q=coopTargets.find(q=>Math.hypot(b.x-q.x,b.y-q.y)<q.r+b.r-2);if(q){b.dead=true;coopWith(q,()=>hitPlayer());}}else if(p.deadT<=0&&Math.hypot(b.x-p.x,b.y-p.y)<p.r+b.r-2){b.dead=true;hitPlayer();}}enemyBullets=enemyBullets.filter(b=>!b.dead);}
function houseChargeEnd(b){
 const d=b.chargeDir;let travel=510*.62;
 if(d.x>0)travel=Math.min(travel,(823-b.x)/d.x);
 else if(d.x<0)travel=Math.min(travel,(137-b.x)/d.x);
 if(d.y>0)travel=Math.min(travel,(397-b.y)/d.y);
 else if(d.y<0)travel=Math.min(travel,(135-b.y)/d.y);
 travel=Math.max(0,travel);return{x:b.x+d.x*travel,y:b.y+d.y*travel};
}
function fireHouseVolley(b){
 for(const lock of b.aimLocks){
  for(const off of[-.14,0,.14])emitBullet(lock.x,lock.y,lock.angle+off,145,'big');
  spark(lock.x,lock.y,C.gold,6,90);
 }
 b.aimLocks=[];b.shotT=dv('boss.volley',1.55);audio.play('rocket');
}
function fireHousePulse(b){
 // Two opposite gaps, each three slots wide. The warning locks the gap direction.
 const n=18;
 for(let i=0;i<n;i++){
  const offset=Math.min(i,n-i),opposite=Math.abs(i-n/2);
  if(offset<=1||opposite<=1)continue;
  emitBullet(b.x,b.y,b.gapAngle+i*TAU/n,155,'core');
 }
 b.ringT=dv('boss.pulse',3.6);b.recovery=Math.max(b.recovery,.7);audio.play('warning');
}
function updateBoss(dt){
 if(!boss||boss.dead||dv('sim.freezeAI',false))return;
 const b=boss;b.t+=dt;b.hit=Math.max(0,b.hit-dt);
 if(state.phase==='bossIntro'){b.y=71+Math.min(1,state.phaseT/3)*93;return;}
 if(state.phase!=='boss')return;
 b.combatT+=dt;
 if(b.transitionT>0){b.transitionT=Math.max(0,b.transitionT-dt);return;}
 b.phaseT+=dt;const fireScale=ENEMY_FIRE_SCALE*dv('enemy.frequency',1)*dv('boss.frequency',1)*houseTempo(b);b.shotT-=dt*fireScale;b.addsT-=dt*dv('boss.addRate',1);
 b.damageFxT-=dt;
 if(b.phase>1&&b.damageFxT<=0){
  const vent=bodyPoint(b,b.phase===3?34:-38,-32);
  spark(vent.x,vent.y,b.phase===3?'#ffa269':'#ba9278',b.phase===3?3:1,42);
  b.damageFxT=b.phase===3?.18:.55;
 }
 // Each phase replaces the previous pattern. Team size does not change it.
 let moving=true;
 if(b.phase===1){
  if(b.volleyTell>0){
   moving=false;b.volleyTell=Math.max(0,b.volleyTell-dt);
   if(b.volleyTell===0)fireHouseVolley(b);
  }else if(b.shotT<=0){
   moving=false;b.volleyTell=houseTell('boss.volleyTell',.52,b);
   b.aimLocks=[-1,1].map(side=>{
    const muzzle=bodyPoint(b,side*48,19);
    return{x:muzzle.x,y:muzzle.y,angle:Math.atan2(p.y-muzzle.y,p.x-muzzle.x)};
   });
  }
 }else if(b.phase===2){
  b.sweepAngle+=dt*dv('boss.spiralTurn',.86);b.mortarT-=dt*fireScale;
  if(b.shotT<=0){
   for(const off of[0,Math.PI])emitBullet(b.x,b.y,b.sweepAngle+off,138,'spiral');
   b.shotT=dv('boss.spiral',.24);
  }
  if(b.mortarT<=0&&dv('boss.attacks',true)){
   // Three separated marks. Never multiply this count by the player count.
   const x=clamp(p.x,210,750),y=clamp(p.y,148,415);
   for(const off of[-1,0,1]){
    if(hazards.length>=30)break;
    hazards.push({x:x+off*88,y:clamp(y+(off===0?-28:28),115,445),
     r:dv('boss.mortarRadius',36),t:houseTell('boss.mortarTell',1.5,b),max:houseTell('boss.mortarTell',1.5,b),dead:false,bossMark:true});
   }
   b.mortarT=dv('boss.mortar',4.1);audio.play('warning');
  }
 }else{
  b.ringT-=dt*fireScale;b.chargeT-=dt;b.recovery=Math.max(0,b.recovery-dt);
  if(b.tell>0){
   moving=false;b.tell=Math.max(0,b.tell-dt);
   if(b.tell===0){b.charge=.62;audio.play('rocket');}
  }else if(b.charge>0){
   moving=false;b.charge=Math.max(0,b.charge-dt);
   const end=b.chargeEnd||houseChargeEnd(b),left=Math.hypot(end.x-b.x,end.y-b.y),step=Math.min(left,dv('boss.ramSpeed',510)*dt);
   b.x=clamp(b.x+b.chargeDir.x*step,137,823);b.y=clamp(b.y+b.chargeDir.y*step,135,397);
   if(left<=step+.01)b.charge=0;
   if(b.charge===0){b.recovery=dv('boss.ramRest',1.2);state.shake=Math.max(state.shake,5);audio.play('boom');}
  }else if(b.coreTell>0){
   moving=false;b.coreTell=Math.max(0,b.coreTell-dt);
   if(b.coreTell===0)fireHousePulse(b);
  }else if(b.recovery>0){moving=false;}
  else if(b.ringT<=0){
   moving=false;b.coreTell=houseTell('boss.pulseTell',1.05,b);b.gapAngle=Math.atan2(p.y-b.y,p.x-b.x);audio.play('warning');
  }else if(b.chargeT<=0&&dv('boss.ram',true)){
   moving=false;b.tell=houseTell('boss.ramTell',1.15,b);b.chargeDir=norm(p.x-b.x,p.y-b.y);b.chargeEnd=houseChargeEnd(b);b.chargeT=dv('boss.ramGap',5.8);audio.play('warning');
  }
 }
 if(moving){
  const tx=480+Math.sin(b.t*(b.phase===2?.65:.52))*235;
  const ty=(b.phase===3?225:178)+Math.sin(b.t*.74)*37;
  b.x+=(tx-b.x)*dt*(b.phase===2?.6:.74)*dv('boss.move',1);b.y+=(ty-b.y)*dt*.55*dv('boss.move',1);
 }
 b.x=clamp(b.x,137,823);b.y=clamp(b.y,135,397);
 if(coop.running)coopAreaHit(b,b.r-5,false,true);else if(dist(b,p)<b.r+p.r-5)hitPlayer();
 if(b.addsT<=0&&dv('boss.adds',true)&&!dv('spawn.stop',false)&&b.combatT<dv('boss.addDuration',BOSS_REINFORCEMENT_SECONDS)){
  const count=Math.max(1,Math.round((b.phase===1?4:6)*dv('boss.addCount',1)));
  for(let i=0;i<count&&hostileCount()<200;i++)spawnEnemy(i%3===0?'runner':'grunt',i%4);
  b.addsT=b.phase===1?10:8;
 }
}
const NON_PRIZE_PICKUPS=new Set(['shield','invulnerability','nuke','heart','gFood','gPotion','gChest','gKey']),GAUNTLET_PICKUPS=new Set(['gKey','gFood','gPotion','gChest']),G_RANGED=new Set(['gDemon','gSorcerer','gLobber']);
function updateItems(dt){
 for(const item of pickups){
  item.t-=dt;if(item.t<=0){item.collected=true;continue;}
  const d=dist(item,p),normalMagnet=pickupRange();
  if(d<normalMagnet&&p.deadT<=0&&(!isGauntlet()||gVisible(item,p))&&(!isX()||xVisible(item,p))){const speed=state.phase==='jackpot'?420:285;const step=Math.min(d,speed*dt);item.x+=(p.x-item.x)/(d||1)*step;item.y+=(p.y-item.y)/(d||1)*step;}
  if(dist(item,p)<(p.vehicle?28:22)&&p.deadT<=0&&(!isGauntlet()||gVisible(item,p))&&(!isX()||xVisible(item,p)))collect(item);
 }
 pickups=pickups.filter(i=>!i.collected);
}
function updateEffects(dt){updateGeometryVisual(dt);if(isHalo())hFX(dt);if(isRobotron())rFX(dt);if(isTilt())tFXStep(dt);if(isGauntlet())gUpdateFX(dt);for(const q of particles){q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=q.gravity*dt;q.vx*=.985;}particles=particles.filter(q=>q.t>0);for(const f of floaters){f.t-=dt;f.y+=f.vy*dt;}floaters=floaters.filter(f=>f.t>0);for(const e of explosions)e.t+=dt;explosions=explosions.filter(e=>e.t<e.max);for(const h of hazards){h.t-=dt;if(h.t<=0){h.dead=true;explode(h.x,h.y,h.r,'#fc99a1');decal(h.x,h.y,1);if(coop.running)coopAreaHit(h,h.r,true);else if(dist(h,p)<h.r&&p.vehicle?.type!=='helicopter')hitPlayer();}}hazards=hazards.filter(h=>!h.dead);state.shake=Math.max(0,state.shake-dt*20);state.flash=Math.max(0,state.flash-dt);if(state.banner){state.banner.time-=dt;if(state.banner.time<=0)state.banner=null;}state.captionT-=dt;for(const d of doors){d.timer=Math.max(0,d.timer-dt);d.warn=Math.max(0,d.warn-dt);const exit=hasOpenDoor(doors.indexOf(d));const target=d.timer>0||exit?1:0;d.open+=(target-d.open)*Math.min(1,dt*9);}}
function updatePerkTimers(dt){
 if(!startingPerksEnabled())return;
 const rollCooling=p.rollCD>0;p.rollCD=Math.max(0,(p.rollCD||0)-dt);p.rollT=Math.max(0,(p.rollT||0)-dt);
 if(rollCooling&&p.rollCD<=1e-7){p.rollCD=0;if(currentPerk()==='H'&&p.deadT<=0){floatText('ROLL READY',p.x,p.y-34,C.gold,1);if(!coop.running||p.pid===coop.myId)$('a11yStatus').textContent='Tactical roll ready.';}}
 state.nukeCD=Math.max(0,(state.nukeCD||0)-dt);
 const cooling=(state.pullCD||0)>0;
 for(const key of ['pullCD','pullT','pullReadyT'])state[key]=Math.max(0,(state[key]||0)-dt);
 if(currentPerk()==='C'&&cooling&&state.pullCD<=0){
  state.pullReadyT=2.2;floatText('PULL READY',p.x,p.y-34,C.cyan,1.15);
  if(!coop.running||p.pid===coop.myId){state.caption='Pull is ready.';state.captionT=2.5;audio.play('power');}
 }
}
function update(dt){
 if(state.mode!=='play'&&state.mode!=='title')return;
 if(state.mode==='play'&&state.entrance?.active){arcadeEntranceStep(dt);arcadeHUD();return;}
 if(state.mode==='play'&&state.roomBriefing){state.roomBriefing.t+=dt;if(state.roomBriefing.t>=state.roomBriefing.duration)arcadeDismissRules();arcadeHUD();return;}
 state.arcadeInputLock=Math.max(0,(state.arcadeInputLock||0)-dt);
 if(state.freeze>0){state.freeze=Math.max(0,state.freeze-dt);return;}
 state.t+=dt;state.phaseT+=dt;
 if(coop.running){for(const q of coop.players)if(q.connected)coopWith(q,()=>updatePerkTimers(dt));}else updatePerkTimers(dt);
 if(state.chainT>0){state.chainT-=dt;if(state.chainT<=0){state.chain=0;state.mult=1;}}
 if(state.deathWait>0){
  // Shots already in flight can earn a life during the final death animation.
  state.deathWait=state.lives>0?0:Math.max(0,state.deathWait-dt);
  if(state.deathWait===0&&state.lives<=0){endRun(false);return;}
 }
 const demo=state.mode==='title';
 if(demo){
  updatePlayer(dt,true);if(enemies.length<24&&Math.random()<dt*5)spawnEnemy(Math.random()<.15?'runner':'grunt',irnd(0,3));
  updateEnemies(dt,true);updateBullets(dt);updateItems(dt);updateEffects(dt);return;
 }
 if(state.phase!=='transition')updatePlayer(dt);
 if(['combat','boss','intro','bossIntro','intermission','exit','secretExit','victoryExit'].includes(state.phase)){
  updateEnemies(dt);updateBoss(dt);updateBullets(dt);
 }else if(state.phase==='jackpot')updateBullets(dt);
 if(!['transition','intro','bonusEnd'].includes(state.phase))updateItems(dt);
 updateEffects(dt);updateExpansion(dt);updateCircuit(dt);
 switch(state.phase){
 case'intro':{
  const count=3-Math.floor(state.phaseT);if(count!==state.lastCount&&count>0){audio.play('count');state.lastCount=count;}
  if(state.phaseT>=3.2)startWave(0);break;
 }
 case'combat':{
  if(isX()||isHalo()||isGauntlet()||isTilt()||isRobotron())break;
  const cfg=roomDef(),plan=roomSpawnPlan();updateEncounter(dt);if(dv('spawn.supplies',plan?.supplies??true))state.supplyT-=dt;
  if(state.supplyT<=0&&dv('spawn.supplies',plan?.supplies??true)){
   const gun=state.waveDrop?randomGun():cfg.gun||'rapid';
   supply(gun);state.waveDrop=true;state.supplyT=dv('room.'+circuit.current+'.supply',plan?.supplyInterval??11.5);
  }
  if(state.encounter?.closed&&hostileCount()===0&&coopAnyAlive())clearWave();
  break;
 }
 case'intermission':case'exit':case'secretExit':case'victoryExit':case'bonusEnd':break;
 case'transition':{
  if(state.phaseT>1.25&&circuit.travel){const next=circuit.travel;circuit.travel=null;enterCircuitRoom(next.to,next.entry);}
  break;
 }
 case'bonus':case'secretBonus':{
  if(state.phaseT>1.8){
   const previousBonusT=state.bonusT;
   state.bonusT=Math.max(0,state.bonusT-dt);
   if(!state.tenSecondCalled&&previousBonusT>10&&state.bonusT<=10){state.tenSecondCalled=true;audio.say('tenSeconds',true);}
   if(state.bonusT<6&&Math.floor(state.bonusT)!==state.lastCount){state.lastCount=Math.floor(state.bonusT);audio.play('count');}
  }
  if(pickups.length===0||state.bonusT<=0)finishPrizeRoom();break;
 }
 case'bossIntro':
  if(state.phaseT>3.8){state.phase='boss';state.phaseT=0;announce('PHASE 1 / HOUSE SECURITY','Dodge the twin cannons. Take the weapon drops. Break through all three phases.','',2,'SECRET: 90s / NO HITS OR WIPES / ALL PLAYERS 3+ LIVES');}break;
 case'boss':
  if(dv('spawn.supplies',true))state.supplyT-=dt;
  if(state.supplyT<=0&&dv('spawn.supplies',true)){supply(randomGun());if(p.shield<1)supply('shield');state.supplyT=dv('room.house.supply',10);}break;
 case'bossDeath':{
  if(!boss)break;boss.deathT+=dt;boss.deathBoom-=dt;
  if(boss.deathBoom<=0){explode(boss.x+rnd(-55,55),boss.y+rnd(-44,44),rnd(24,55));boss.deathBoom=.15;}
  if(state.phaseT>2.9){
   explode(boss.x,boss.y,135);state.flash=.2;addScore(50000);state.kills++;
   for(let i=0;i<15;i++)spawnPickup(i%3===0?'gift':'gold',boss.x+rnd(-135,135),boss.y+rnd(-70,140),9999);
   boss=null;finishRoom();state.phase='jackpot';state.phaseT=0;
   announce('GRAND PRIZE: $50,000','The House is down. Take your winnings. Then use the cash-out door.','win',3.5,'ONE LAST GIFT / ONE LAST DOOR');audio.play('clear');
  }break;
 }
 case'jackpot':
  if(state.phaseT>3.8){state.phase='intermission';state.phaseT=0;state.giftChosen=false;offerSponsorGifts();announce('A GIFT FROM THE FANS','Pick one. Then walk through the cash-out door, or visit the secret lounge.','fanGift',2.7,'YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR');}
  break;
 }
}
function drawDoor(d,index){ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);const exit=hasOpenDoor(index);const col=exit?(portalList().find(q=>q.side===index)?.kind==='secret'?'#d2a2ef':C.cyan):d.timer>0||d.warn>0?C.pink:'#d3b355';rect(-51,-25,102,51,'#0a1720');rect(-49,-23,98,47,'#50646a');rect(-44,-20,88,39,'#071017');ctx.save();ctx.beginPath();ctx.rect(-44,-20,88,39);ctx.clip();for(const side of[-1,1]){const x=side===-1?-43-42*d.open:42*d.open;rect(x,-19,43,37,'#3b4c58');rect(x+2,-17,39,2,'#83928a');for(let y=-11;y<15;y+=7){rect(x+1,y,41,3,'#223743');rect(x+1,y+3,41,1,'#687c7c');}rect(side===-1?x+38:x+1,-19,3,37,col);}ctx.restore();for(let i=0;i<12;i++){rect(-48+i*8,20,7,5,i%2?'#15242c':'#b7a45a');rect(-48+i*8,-25,7,4,i%2?'#16242d':'#b7a45a');}rect(-49,-15,3,28,col);rect(46,-15,3,28,col);if(d.open>.3){ctx.globalAlpha=.15;rect(-43,24,86,17,exit?C.cyan:C.pink);ctx.globalAlpha=1;}for(const x of[-50,47]){rect(x,-22,3,3,'#bbbea4');rect(x,18,3,3,'#c2c2a5');}ctx.restore();}
function drawGun(x,y,a,color,muzzle=false,long=false){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(a);rect(-5,-5,long?34:28,10,'#08131c');rect(0,-4,long?24:20,7,'#798e8d');rect(2,-4,long?22:16,2,'#ced8be');rect(1,1,10,3,'#405760');rect(3,-3,6,4,color);rect(long?23:19,-3,5,6,'#1a2a35');rect(-1,3,5,6,'#182a35');if(muzzle){rect(long?28:24,-4,6,8,C.gold);rect(long?34:30,-2,5,4,'#fff6ca');}ctx.restore();}
function drawUnit(u,kind='grunt'){if(kind==='player'&&drawTacticalRoll(ctx,u))return;if(kind==='player'&&p.vehicle){drawPlayerVehicle();return;}const x=Math.round(u.x),y=Math.round(u.y),isPlayer=kind==='player';ellipse(x,y+12,isPlayer?17:16,6,'#08151d78');if(isPlayer){drawTimedProtection(ctx,p);ctx.strokeStyle=p.shield>0?C.cyan:'#62d4c177';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+11,19,8,0,0,TAU);ctx.stroke();if(p.deadT>0)return;if(p.shield>0){ctx.globalAlpha=.16;ellipse(x,y-3,25,29,C.cyan);ctx.globalAlpha=1;ring(x,y-3,27,'#82ffe677',2);for(let i=0;i<3;i++){const a=clock*2.7+i*TAU/3;rect(x+Math.cos(a)*27-2,y-3+Math.sin(a)*27-2,4,4,'#b9fff0');}}if(p.invuln>0&&timedProtection(p)<=0&&Math.floor(clock*18)%2===0)return;}
 if(VEHICLE_TYPES.includes(kind)){drawVehicle(u);return;}if(kind.startsWith('z')){drawZombie(u,kind);return;}if(kind==='mine'){drawMine(u);return;}const aiming=(isPlayer?p.aim:u.aim||0)+view.rotation;const bob=(isPlayer?p.moving:true)?Math.sin(u.walk*1.9)>.2?1:0:0;const moving=isPlayer?p.moving:true;const frame=moving?Math.floor(u.walk)%2:0;if((isPlayer||kind==='gunner')&&Math.sin(aiming)<0)drawActorGun(isPlayer,x+Math.cos(aiming)*8,y-2+Math.sin(aiming)*8,aiming,isPlayer?WEAPONS[p.weapon].color:'#bd87de',isPlayer&&p.fireT>WEAPONS[p.weapon].rate/(1+bonusValue('rate'))/specializationScale(p.weapon)-.03);
 const sprite=u.hit>0?spriteCache[kind+'White']:spriteCache[kind][frame];ctx.drawImage(sprite,x-16,y-22-bob,32,36);
 if(kind==='grunt'){ctx.save();ctx.translate(x+15,y-1);ctx.rotate(-.32+Math.sin(u.walk)*.26);rect(-2,-17,6,22,'#09191e');rect(-1,-16,4,18,'#846d48');rect(-2,-17,6,7,'#aaa085');rect(-1,-18,4,2,'#e0c39a');ctx.restore();}else if(kind==='runner'){rect(x-17,y-4,4,6,'#9e3d4c');rect(x+13,y-4,4,6,'#c06959');}
 if((isPlayer||kind==='gunner')&&Math.sin(aiming)>=0)drawActorGun(isPlayer,x+Math.cos(aiming)*8,y-2+Math.sin(aiming)*8,aiming,isPlayer?WEAPONS[p.weapon].color:'#bd87de',isPlayer&&p.fireT>WEAPONS[p.weapon].rate/(1+bonusValue('rate'))/specializationScale(p.weapon)-.03);
 if(isPlayer){rect(x-2,y-33,4,3,C.cyan);rect(x-1,y-30,2,2,C.cyan);if(!coop.running&&(state.t<8||state.phase==='demo'))pxText('P1',x,y-44,1,C.cyan,'center');}else if(u.maxHp>1&&u.hp<u.maxHp){rect(x-13,y-30,26,3,'#111b26');rect(x-13,y-30,26*u.hp/u.maxHp,3,C.pink);}}
function drawTank(u){const x=Math.round(u.x),y=Math.round(u.y),s=Math.floor(u.walk)%2*3;for(const side of[-1,1]){const tx=x+side*20-6;rect(tx-2,y-22,16,44,'#081821');rect(tx,y-21,12,42,'#46535a');for(let n=0;n<7;n++){rect(tx,y-19+n*6+s,12,2,'#9eaa9d');rect(tx+2,y-17+n*6+s,8,2,'#243842');}}rect(x-19,y-21,38,41,'#664936');rect(x-17,y-20,34,35,u.hit>0?'#ffffd4':'#a67544');rect(x-15,y-19,30,4,'#e5b46e');rect(x-13,y+9,26,7,'#4d4140');rect(x-13,y-10,26,21,'#c89755');rect(x-10,y-10,20,3,'#f5d296');rect(x-9,y-5,18,10,'#3b484b');rect(x-6,y-3,12,3,'#faac65');drawGun(x,y-1,u.aim+view.rotation,C.gold,u.shootT<.08,true);for(const xx of[-14,12])rect(x+xx,y+15,3,3,C.pink);if(u.hp<u.maxHp){rect(x-23,y-29,46,4,'#0c1720');rect(x-23,y-29,46*u.hp/u.maxHp,4,C.gold);}}
function drawActorGun(isPlayer,x,y,a,color,muzzle){
 if(!isPlayer||!['minigun','flame'].includes(p.weapon)){drawGun(x,y,a,color,muzzle);return;}
 drawHeavyGun(x,y,a,p.weapon,muzzle);
}
function drawHeavyGun(x,y,a,type,flash=false){
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(a);
 if(type==='minigun'){
  rect(-9,-8,17,16,'#07151d');rect(-7,-6,13,12,'#667b75');rect(-6,-5,10,3,'#b1c2a1');
  rect(4,-7,28,14,'#0a1720');
  const spin=Math.floor(clock*35)%3;
  for(let i=0;i<3;i++){rect(5,-5+i*4,25,3,i===spin?'#e6dcab':'#82968c');rect(6,-5+i*4,23,1,'#f0e8bf');}
  rect(23,-8,4,16,'#495d5b');rect(24,-7,2,14,'#c4c9a6');rect(30,-6,4,12,'#293e43');
  rect(-4,7,7,7,'#34474c');rect(-13,-5,5,10,'#ccab65');
  if(flash){rect(35,-6,6,12,'#ffc76c');rect(39,-3,11,6,'#fff1bd');rect(46,-1,5,2,'#ffffff');}
 }else{
  rect(-10,-9,17,18,'#081620');rect(-8,-7,12,14,'#9c613e');rect(-7,-6,4,12,'#d6a066');rect(-8,-3,12,3,'#354c4f');
  rect(4,-5,23,10,'#152a32');rect(5,-4,20,3,'#c0b38b');rect(21,-7,8,14,'#805a3a');rect(23,-5,4,10,'#e2ba7b');
  line(-5,9,11,13,'#080f17',4);line(11,13,20,6,'#0c1921',4);rect(27,-2,5,4,'#dca55b');
  rect(32,-1,3,2,'#ffbd61');if(flash){rect(32,-4,9,8,'#ff8c41');rect(34,-2,12,4,'#ffe7a1');}
 }
 ctx.restore();
}
function drawVehicle(u,friendly=false){
 if(u.type==='tank')drawTank(u);
 else if(u.type==='jeep')drawJeep(u,friendly);
 else drawHelicopter(u,friendly);
 const x=u.x,y=u.y;
 if(!friendly&&u.claimable){
  ctx.globalAlpha=.16;ellipse(x,y+13,33,16,C.cyan);ctx.globalAlpha=1;
  ring(x,y,29+Math.sin(clock*5)*2,C.cyan,2);
  rect(x-24,y-47,48,13,'#07211fed');pxText('BOARD',x,y-44,1,C.cyan,'center');
  pxText(Math.ceil(u.claimT)+'S',x,y+38,1,'#b6ffdb','center');
 }else if(!friendly&&u.type!=='tank'&&u.hp<u.maxHp){rect(x-22,y-42,44,3,'#0b1822');rect(x-22,y-42,44*u.hp/u.maxHp,3,C.gold);}
 if(friendly){
  ring(x,y+8,28,'#72ebca99',2);if(!coop.running)pxText('P1',x,y-44,1,C.cyan,'center');
  rect(x-5,y+33,10,5,'#18382f');if(u.hp>0)rect(x-4,y+34,8,3,C.cyan);
 }
}
function drawJeep(u,friendly=false){
 const x=Math.round(u.x),y=Math.round(u.y),angle=(u.heading||0)+view.rotation+Math.PI/2;
 ellipse(x,y+14,28,9,'#050f188c');
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 const base=u.hit>0?'#fff6c2':friendly?'#549277':'#77754c',light=friendly?'#a6d5a3':'#b6b176';
 for(const sx of[-1,1])for(const sy of[-1,1]){
  rect(sx*18-5,sy*14-7,10,15,'#08141c');rect(sx*18-3,sy*14-5,6,11,'#38454a');
  rect(sx*18-3,sy*14-4,6,2,'#7c887d');rect(sx*18-3,sy*14+3,6,2,'#7c887d');
 }
 rect(-17,-25,34,49,'#101b21');rect(-15,-23,30,44,base);rect(-14,-22,28,3,light);
 rect(-14,-21,4,16,light);rect(10,-21,4,16,'#555e47');rect(-9,-20,18,12,base);
 rect(-12,-8,24,4,'#172c31');rect(-11,-7,9,2,'#9bc1b5');rect(2,-7,9,2,'#78aca8');
 rect(-11,-3,22,19,'#1d3030');rect(-9,6,7,8,'#535d47');rect(2,6,7,8,'#535d47');
 rect(-12,-2,3,21,light);rect(9,-2,3,21,light);rect(-10,17,20,3,base);
 // Roll bar, open cabin, spare tire, and a visible driver.
 rect(-14,2,28,3,'#142829');rect(-13,2,26,1,light);rect(-10,-1,6,5,'#bb9e76');
 rect(-6,20,12,7,'#0c171d');rect(-4,21,8,5,'#59604c');rect(-2,22,4,3,'#a9ac83');
 rect(-18,-27,36,3,'#2a3b3f');rect(-13,-24,5,3,'#fff0ad');rect(8,-24,5,3,'#fff0ad');
 for(let i=0;i<5;i++)rect(-6+i*3,-25,1,4,'#18292b');
 rect(-13,20,4,2,friendly?C.cyan:C.pink);rect(9,20,4,2,friendly?C.cyan:C.pink);
 ctx.restore();
 // The turret aims independently of the body, like the twin-stick player.
 drawGun(x,y-2,u.aim+view.rotation,C.pink,friendly?u.flash>0:u.shootT<.08,true);
}
function drawHelicopter(u,friendly=false){
 const x=Math.round(u.x),y=Math.round(u.y),angle=(u.heading||0)+view.rotation;
 const bob=Math.sin(clock*5+(u.seed||0))*2,base=u.hit>0?'#fff6c2':friendly?'#5b9b78':'#737a4e',light=friendly?'#bad8a1':'#b8bc84';
 ellipse(x,y+17,31,10,'#050e1766');
 ctx.save();ctx.translate(x,y-7+bob);ctx.rotate(angle);
 // Long tail boom, bubble cockpit, twin skids, and one two-blade main rotor.
 rect(-35,-3,24,6,'#0a1921');rect(-34,-2,22,4,base);rect(-34,-2,18,1,light);
 rect(-33,-7,4,14,base);rect(-34,-8,6,3,light);
 line(-34,-9,-34,9,'#d3dbc08c',2);line(-39,0,-29,0,'#e2ddc18c',2);
 rect(-14,-12,30,25,'#0b1b22');rect(-15,-8,37,17,'#0a1720');
 rect(-13,-10,28,21,base);rect(-13,-9,23,3,light);rect(-14,-5,35,11,base);
 rect(12,-8,9,16,'#273d40');rect(15,-6,7,12,'#5c9b9c');rect(17,-5,4,6,'#b4e6cc');
 rect(10,-8,2,16,'#a9b381');rect(-8,-8,12,15,'#1d3a35');rect(-7,-7,10,13,'#3c6754');
 rect(-7,-6,5,10,'#8b9e65');rect(-3,-5,4,5,'#c2ac83');rect(2,-7,3,13,'#c0bc7c');
 rect(-15,-6,4,12,'#4e6142');rect(-12,7,23,3,'#455942');
 for(const side of[-1,1]){
  line(-7,side*9,-8,side*16,'#344b47',2);line(10,side*8,11,side*16,'#344b47',2);
  rect(-15,side*16-1,38,3,'#10232b');rect(-13,side*16-1,33,1,'#b7c3a1');
 }
 rect(-12,-14,16,4,'#4d5b41');rect(-11,-14,13,1,'#c3c48c');rect(-6,-4,5,8,'#162a2f');
 // Blade motion is bounded to the normal vehicle sprite footprint.
 ctx.save();ctx.translate(-4,0);ctx.rotate(clock*39);
 ctx.globalAlpha=.25;rect(-30,-3,60,6,'#d5ddc0');ctx.globalAlpha=.85;rect(-29,-1,58,2,'#a8b5a2');rect(-28,-1,7,2,'#f4e8a7');rect(22,-1,6,2,'#f4e8a7');ctx.globalAlpha=1;
 ctx.restore();rect(-7,-3,6,6,'#152830');rect(-6,-2,4,4,'#d1d2ab');
 rect(-14,8,3,2,friendly?C.cyan:C.pink);rect(9,-12,3,2,C.gold);
 ctx.restore();
 if(friendly?u.flash>0:u.shootT<.08){const a=u.aim+view.rotation;ctx.save();ctx.translate(x+Math.cos(a)*25,y+Math.sin(a)*25-5);ctx.rotate(a);rect(0,-3,9,6,C.gold);rect(4,-1,10,2,'#fff1bb');ctx.restore();}
}
function drawPlayerVehicle(){
 if(!p.vehicle||p.deadT>0)return;
 const v=p.vehicle;v.x=p.x;v.y=p.y;v.aim=p.aim;v.walk=p.walk;
 drawTimedProtection(ctx,p);ctx.save();if(p.invuln>0&&timedProtection(p)<=0&&Math.floor(clock*15)%2===0)ctx.globalAlpha=.7;
 drawVehicle(v,true);ctx.restore();
}
function drawZombie(u,kind){
 const x=Math.round(u.x),y=Math.round(u.y),big=kind==='zbrute',size=big?1.15:1,frame=Math.floor(u.walk)%2;
 ellipse(x,y+12,big?19:16,6,'#07151b8c');
 const bob=Math.sin(u.walk*1.5)>0?1:0,sprite=u.hit>0?spriteCache[kind+'White']:spriteCache[kind][frame];
 ctx.drawImage(sprite,x-16*size,y-22*size-bob,32*size,36*size);
 const a=(u.aim||Math.atan2(p.y-u.y,p.x-u.x))+view.rotation;
 for(const side of[-1,1]){
  const sx=x+side*13*size,sy=y-9*size;
  line(sx,sy,sx+Math.cos(a)*10,sy+Math.sin(a)*10,'#25372b',6);
  line(sx,sy,sx+Math.cos(a)*10,sy+Math.sin(a)*10,big?'#acb27a':'#929e6c',4);
  rect(sx+Math.cos(a)*11-2,sy+Math.sin(a)*11-2,4,4,'#c1c78e');
 }
 rect(x-3,y-17*size,2,2,'#ffe09a');rect(x+5,y-17*size,2,2,'#ffe09a');rect(x-1,y-12*size,6,2,'#45392f');
 if(big){rect(x-15,y-9,5,12,'#85966b');rect(x+12,y-9,5,12,'#85966b');rect(x-6,y+2,12,4,'#463f32');}
 if(u.hp<u.maxHp&&u.maxHp>2){rect(x-14,y-32,28,3,'#101c21');rect(x-14,y-32,28*u.hp/u.maxHp,3,'#b4d877');}
}
function drawSponsorGift(gift){
 if(gift.owner!==((coop.running?coopLocal():p).pid??0))return;
 const spec={...BOOSTS[gift.type],color:BONUS_TIERS[gift.tier-1].color},x=Math.round(gift.x),y=Math.round(gift.y+Math.sin(clock*3+gift.bob)*5-10);
 ellipse(x,gift.y+21,25,7,'#07151ca3');
 ctx.globalAlpha=.12;ctx.fillStyle=spec.color;ctx.beginPath();ctx.moveTo(x-25,y+21);ctx.lineTo(x-13,y-63);ctx.lineTo(x+13,y-63);ctx.lineTo(x+25,y+21);ctx.fill();ctx.globalAlpha=1;
 ring(x,gift.y+17,25,spec.color+'66',1);
 rect(x-21,y-21,42,42,'#07141ef0');rect(x-19,y-19,38,38,spec.color);rect(x-17,y-17,34,34,'#263d3b');
 rect(x-16,y-16,32,4,spec.color+'bb');rect(x-16,y+12,32,4,'#111f28');
 rect(x-22,y-9,44,5,spec.color);rect(x-3,y-20,6,39,spec.color);rect(x-11,y-26,9,6,spec.color);rect(x+2,y-26,9,6,spec.color);
 rect(x-12,y-11,24,22,'#142b31');pxText(spec.icon,x,y-7,spec.icon.length>1?1:2,spec.color,'center');
 for(const side of[-1,1]){rect(x+side*29,y-6+Math.sin(clock*3+side)*12,2,2,spec.color);}
 const font=Math.max(1,1.5/view.scale),row=Math.max(13,15/view.scale),half=Math.max(72,34*font);
 rect(x-half,y+29,half*2,2*row+7*font+8,'#0c1924e6');pxText('TIER '+gift.tier,x,y+33,font,spec.color,'center');pxText(spec.name,x,y+33+row,font,spec.color,'center');pxText(bonusText(gift.type,BOOSTS[gift.type].tiers[gift.tier-1]*(currentPerk()==='G'?2:1)),x,y+33+row*2,font,spec.color,'center');
}
function drawExpansionEffects(){
 for(const q of shotLines){ctx.globalAlpha=Math.min(.45,q.t/q.max*.45);line(q.x,q.y,q.ex,q.ey,q.color,1);ctx.globalAlpha=1;}
 for(const q of flames){
  const f=1-q.t/q.max,size=q.size*(.7+f*2.2);ctx.globalAlpha=Math.min(.78,q.t/.08);
  rect(q.x-size*.55,q.y-size*.55,size*1.1,size*1.1,f>.7?'#a94327':'#ff773c');
  rect(q.x-size*.35,q.y-size*.35,size*.7,size*.7,f>.65?'#ed7b36':'#ffc163');
  if(f<.55)rect(q.x-size*.18,q.y-size*.18,size*.36,size*.36,'#fff0b2');ctx.globalAlpha=1;
 }
 for(const e of enemies){if(e.dead||e.claimable||e.burnT<=0)continue;upright(e.x,e.y,()=>{for(let i=0;i<2;i++){const x=e.x+(i?8:-7),y=e.y-8-Math.sin(clock*17+e.id+i)*7;rect(x-3,y-4,6,10,'#f0803b');rect(x-1,y-6,3,9,'#ffd27b');}});}
}

function drawMine(u){const x=Math.round(u.x),y=Math.round(u.y),blink=Math.floor(clock*(u.mineT>=0?14:4))%2;rect(x-7,y-12,14,25,'#252633');rect(x-12,y-7,24,14,'#252633');rect(x-9,y-9,18,18,'#9a5b82');rect(x-7,y-7,14,14,'#554457');rect(x-3,y-3,6,6,blink?C.pink:'#f5cca3');for(let i=0;i<4;i++){const a=i*Math.PI/2;rect(x+Math.cos(a)*13-2,y+Math.sin(a)*13-2,4,4,'#c4b6b6');}if(u.mineT>=0){ring(x,y,60,'#f57a9c88',2);pxText('!',x,y-25,2,C.pink,'center');}}
function drawBoss(b){
 const x=Math.round(b.x),y=Math.round(b.y),rage=b.phase>=2,wreck=b.phase===3;
 const info=HOUSE_PHASES[b.phase-1]||HOUSE_PHASES[0];
 const body=b.hit>0?'#dcc597':wreck?'#584b4a':rage?'#976954':'#af9862',edge=wreck?'#ac8270':rage?'#df9e75':'#efcf88';
 ellipse(x,y+48,81,22,'#030c1499');if(b.dead&&Math.floor(clock*16)%3===0)return;
 for(const side of[-1,1]){
  const tx=x+side*58-13;
  rect(tx-3,y-48,30,106,'#08121c');rect(tx,y-48,24,103,wreck?'#3b464b':'#5b6869');
  for(let n=0;n<13;n++){
   const yy=y-44+n*7+Math.floor(b.t*(wreck?31:24))%7;
   if(wreck&&side===1&&n>5&&n<10){rect(tx+8,yy,8,4,'#141c25');continue;}
   rect(tx+1,yy,22,3,wreck?'#877969':'#a7ada0');rect(tx+2,yy+3,20,2,'#293a40');
  }
  rect(tx+5,y-46,3,98,'#22373c');rect(tx+18,y-46,2,98,'#d6c9a055');
 }
 rect(x-55,y-49,110,102,'#0a1821');rect(x-53,y-47,106,94,body);
 rect(x-49,y-51,98,9,edge);rect(x-53,y-39,7,71,edge);rect(x+47,y-39,6,70,'#5f524a');
 rect(x-47,y+39,94,10,'#5a4c43');rect(x-42,y-43,84,61,'#243435');
 rect(x-38,y-39,76,53,'#060f17');rect(x-36,y-37,72,49,rage?'#402936':'#253d3a');
 rect(x-34,y-35,68,45,rage?'#623742':'#355047');
 if(!wreck){
  // The intact face becomes a broken, angry display in phase two.
  const ey=rage?C.pink:'#baf2b1';
  rect(x-26,y-23,20,4,ey);rect(x+6,y-23,20,4,ey);
  rect(x-22,y-18,14,10,ey);rect(x+8,y-18,14,10,ey);
  rect(x-15,y-17,5,7,'#18282c');rect(x+10,y-17,5,7,'#18282c');
  rect(x-29,y-28,15,4,'#182d30');rect(x-16,y-25,11,4,'#182d30');
  rect(x+5,y-25,11,4,'#182d30');rect(x+15,y-28,14,4,'#182d30');
  rect(x-22,y,44,3,'#071821');rect(x-18,y+3,36,5,'#d1d6a3');
  for(let i=0;i<6;i++)rect(x-16+i*6,y+3,2,5,'#486456');
  for(let yy=y-34;yy<y+10;yy+=4)rect(x-33,yy,66,1,'#071b232a');
 }
 rect(x-30,y+22,60,13,wreck?'#281f27':'#283a3d');
 upright(x,y+25,()=>pxText(wreck?'CORE':rage?'BREACH':'HOUSE',x,y+25,1,edge,'center'));
 for(const side of[-1,1]){
  rect(x+side*39-4,y+20,8,14,'#57483c');rect(x+side*39-3,y+22,6,3,rage?C.pink:C.gold);
  if(b.phase===1){
   const target={x:p.x-b.x,y:p.y-b.y};
   const angle=Math.atan2(target.y-14,target.x-side*51);
   drawGun(x+side*51,y+14,angle,edge,b.volleyTell>.01&&b.volleyTell<.15,true);
  }else{
   // Broken cannon mounts make the weapon change visible.
   rect(x+side*51-10,y+9,20,13,'#14212a');rect(x+side*51-8,y+10,16,5,'#887666');
   line(x+side*58,y+17,x+side*65,y+30,'#40282b',3);
   if(!wreck){
    ring(x+side*48,y+14,10,'#e89070',3);
    for(let i=0;i<3;i++){
     const a=b.sweepAngle+i*TAU/3;
     rect(x+side*48+Math.cos(a)*8-2,y+14+Math.sin(a)*8-2,4,4,'#ffd1a0');
    }
   }
  }
 }
 for(const xx of[-48,45])for(const yy of[-42,35]){
  if(wreck&&xx>0&&yy<0)continue;
  rect(x+xx,y+yy,4,4,'#f2dbaa');rect(x+xx+1,y+yy+1,2,2,'#6e715e');
 }
 if(rage){
  // Cracked glass, removed armor, and exposed wires remain for the rest of the fight.
  line(x+12,y-37,x+3,y-24,'#101b23',4);line(x+3,y-24,x+12,y-11,'#101b23',4);
  line(x+3,y-24,x-10,y-20,'#ecaf8a',1);line(x+12,y-11,x+5,y+9,'#ecaf8a',2);
  line(x-34,y+6,x-20,y-4,'#111820',4);line(x-20,y-4,x-9,y+8,'#111820',2);
  rect(x-50,y-24,10,20,'#19242b');rect(x-48,y-20,4,12,'#724138');
  line(x-48,y-6,x-42,y+8,'#f29169',2);line(x-42,y+8,x-49,y+16,'#6c7381',2);
  rect(x+27,y+33,16,7,'#342a2a');rect(x-30,y-48,12,4,'#413330');
  rect(x-36,y+38,14,6,'#352b2b');
 }
 if(wreck){
  // The screen is gone. A hot core, broken tracks, and missing plates change the silhouette.
  rect(x-35,y-36,70,48,'#101820');rect(x-29,y-30,57,37,'#352630');
  const pulse=(Math.sin(b.t*9)+1)/2,coreY=y-10;
  ring(x,coreY,21,'#963d45',5);ring(x,coreY,15,'#f47961',4);
  ellipse(x,coreY,10+pulse*2,10+pulse*2,'#ffbe75');
  rect(x-6,coreY-7,12,14,'#fff0b1');rect(x-3,coreY-10,6,20,'#fff9d7');
  line(x-33,y-35,x-19,y-28,'#9bb5b0',3);line(x+33,y-34,x+24,y-24,'#718c91',4);
  line(x-31,y+10,x-24,y+2,'#9bb5b0',3);line(x+32,y+10,x+19,y+7,'#718c91',3);
  rect(x+38,y-44,15,25,'#101a23');rect(x+43,y-41,11,6,'#6c6b67');
  line(x+43,y-32,x+50,y-18,'#f09065',2);line(x+50,y-18,x+42,y-7,'#765346',3);
  rect(x+65,y+7,8,18,'#111c24');line(x+70,y+17,x+80,y+36,'#696453',5);
  line(x+80,y+36,x+70,y+46,'#4a4946',5);
  for(const side of[-1,1]){
   const h=9+Math.round((Math.sin(b.t*15+side)+1)*5),fx=x+side*40;
   rect(fx-4,y-48-h,8,h,'#cc5743');rect(fx-2,y-47-h*.72,4,h*.72,'#ffb966');
   rect(fx-1,y-49-h*.45,2,h*.45,'#fff0a7');
  }
 }
 if(rage){
  // Visual smoke only: drawing does not create objects or change the simulation.
  for(let i=0;i<(wreck?5:3);i++){
   const f=((b.t*(wreck?.72:.4)+i*.23)%1),sx=x+(wreck?37:-39)+Math.sin(i*2+f*4)*8,sy=y-45-f*38;
   ctx.globalAlpha=(1-f)*(wreck?.32:.2);
   ellipse(sx,sy,5+f*8,5+f*6,wreck?'#8d7b77':'#8c8d86');
  }ctx.globalAlpha=1;
 }
 if(b.transitionT>0){
  const r=84+Math.sin(b.t*20)*3;ctx.globalAlpha=.55;
  ring(x,y, r,info.color,2);ctx.globalAlpha=1;
  upright(x,y+68,()=>pxText('PHASE '+b.phase,x,y+68,1,info.color,'center'));
 }
}
function drawPickup(item){const x=Math.round(item.x),bob=Math.round(Math.sin(clock*4+item.bob)*3),y=Math.round(item.y+bob);if(item.t<3&&Math.floor(clock*9)%2===0)return;const type=item.type;if(type==='invulnerability'){drawInvulnerabilityPickup(ctx,x,y);return;}const weapon=WEAPONS[type];let color=weapon?weapon.color:type==='shield'||type==='nuke'?C.cyan:type==='heart'?C.pink:C.gold;ellipse(x,item.y+11,15,5,'#0c1c2499');if(weapon||type==='shield'||type==='nuke'){ctx.globalAlpha=.14;ellipse(x,y,23,23,color);ctx.globalAlpha=1;rect(x-17,y-17,34,34,'#0a1924');rect(x-16,y-16,32,2,color);rect(x-16,y+14,32,2,color);rect(x-16,y-14,2,28,color);rect(x+14,y-14,2,28,color);rect(x-13,y-13,26,26,'#1e3441');if(weapon){ctx.save();ctx.translate(x,y);ctx.rotate(-.42);rect(-12,-3,23,6,color);rect(-7,2,5,8,'#a0bcae');rect(-10,-5,12,3,'#d4eac4');if(type==='spread'){rect(6,-7,5,3,color);rect(6,5,5,3,color);}if(type==='rocket'){rect(5,-4,9,8,'#efae68');rect(11,-2,5,4,'#eddfb7');}if(type==='laser'){rect(-4,-2,19,3,'#ebffe9');rect(-7,-4,5,8,'#53cedd');}if(type==='minigun'){for(const sy of[-5,-1,3])rect(0,sy,16,2,'#fff0b0');rect(-10,-6,10,12,'#8f967d');rect(11,-6,3,12,'#d6cfa2');}if(type==='flame'){rect(-11,-8,8,15,'#b47047');rect(5,-4,7,8,'#ffbf76');rect(13,-2,5,4,'#ffe6a0');}ctx.restore();}else if(type==='shield'){ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-9,y-9);ctx.lineTo(x+9,y-9);ctx.lineTo(x+8,y+3);ctx.lineTo(x,y+11);ctx.lineTo(x-8,y+3);ctx.closePath();ctx.stroke();rect(x-1,y-5,2,10,'#c6fce1');}else{ring(x,y,9,color,2);pxText('X',x,y-4,1,color,'center',false);}pxText(weapon?type==='rocket'?'ROCKET':type==='flame'?'FLAME':type.toUpperCase():type==='shield'?'SHIELD':'WIPE',x,y+22,1,color,'center');}else{const img=ICONS[type]||ICONS.cash;ctx.drawImage(img,x-img.width,y-img.height, img.width*2,img.height*2);if(PRIZES[type]||type==='gold'){const shine=Math.sin(clock*4+item.bob);if(shine>.7){line(x+15,y-18,x+15,y-10,'#fff4b5',1);line(x+11,y-14,x+19,y-14,'#fff4b5',1);}}}}
function drawWarnings(){
 for(const h of hazards){
  const f=1-h.t/h.max;ctx.globalAlpha=.12+f*.15;ellipse(h.x,h.y,h.r,h.r,C.pink);ctx.globalAlpha=1;
  ring(h.x,h.y,h.r,'#ff819f',2);ring(h.x,h.y,Math.max(3,h.r*(1-f)),'#ffb4ba',1);
  line(h.x-10,h.y,h.x+10,h.y,C.pink,2);line(h.x,h.y-10,h.x,h.y+10,C.pink,2);
  if(h.bossMark)upright(h.x,h.y,()=>pxText('!',h.x,h.y-5,1,C.gold,'center'));
 }
 for(const e of enemies)if(e.tell>.02){
  ctx.globalAlpha=.4;ctx.setLineDash([6,7]);
  line(e.x,e.y,e.x+Math.cos(e.aim)*260,e.y+Math.sin(e.aim)*260,C.pink,2);
  ctx.setLineDash([]);ctx.globalAlpha=1;
 }
 if(!boss||boss.dead||state.phase!=='boss'||boss.transitionT>0)return;
 const b=boss;
 if(b.phase===1&&b.volleyTell>0){
  ctx.globalAlpha=.48;ctx.setLineDash([5,8]);
  for(const lock of b.aimLocks)line(lock.x,lock.y,lock.x+Math.cos(lock.angle)*430,lock.y+Math.sin(lock.angle)*430,'#edba73',2);
  ctx.setLineDash([]);ctx.globalAlpha=1;
 }
 if(b.phase===2){
  ctx.globalAlpha=.42;
  for(const off of[0,Math.PI]){
   const a=b.sweepAngle+off;line(b.x+Math.cos(a)*68,b.y+Math.sin(a)*68,b.x+Math.cos(a)*105,b.y+Math.sin(a)*105,'#f69b8b',3);
  }ctx.globalAlpha=1;
 }
 if(b.tell>0){
  const end=b.chargeEnd||houseChargeEnd(b),ex=end.x,ey=end.y;
  ctx.globalAlpha=.18;line(b.x,b.y,ex,ey,C.pink,104);
  ctx.globalAlpha=.85;ctx.setLineDash([12,9]);line(b.x,b.y,ex,ey,C.pink,2);ctx.setLineDash([]);ctx.globalAlpha=1;
  upright(ex,ey,()=>pxText('RAM',ex,ey-5,1,C.pink,'center'));
 }
 if(b.coreTell>0){
  const radius=83+Math.sin(clock*13)*3,halfGap=TAU/18*1.5;
  ctx.globalAlpha=.8;
  for(const off of[0,Math.PI]){
   const a=b.gapAngle+off;
   ctx.strokeStyle='#ff819f';ctx.lineWidth=3;
   ctx.beginPath();ctx.arc(b.x,b.y,radius,a+halfGap,a+Math.PI-halfGap);ctx.stroke();
   line(b.x+Math.cos(a)*(radius-6),b.y+Math.sin(a)*(radius-6),b.x+Math.cos(a)*(radius+35),b.y+Math.sin(a)*(radius+35),C.cyan,3);
  }ctx.globalAlpha=1;
  upright(b.x,b.y,()=>pxText('PULSE',b.x,b.y+76,1,C.pink,'center'));
 }
}
function drawShots(){for(const b of bullets){const len=b.type==='laser'?29:b.type==='rocket'?14:12,unit=norm(b.vx,b.vy);if(b.type==='tossed'){ctx.save();ctx.translate(Math.round(b.x),Math.round(b.y));ctx.rotate(b.angle+clock*12);const tc=WEAPONS[b.weaponKind]?.color||C.gold;rect(-11,-4,22,8,tc);rect(-6,4,7,5,'#b7c9bc');ctx.restore();}else if(b.type==='laser'){line(b.x-unit.x*len,b.y-unit.y*len,b.x,b.y,'#61ccef55',8*(b.r||3)/3);line(b.x-unit.x*len,b.y-unit.y*len,b.x,b.y,'#74ebf1',4*(b.r||3)/3);line(b.x-unit.x*len,b.y-unit.y*len,b.x,b.y,'#eaffec',2*(b.r||3)/3);}else if(b.type==='rocket'){ctx.save();ctx.translate(Math.round(b.x),Math.round(b.y));ctx.rotate(b.angle);rect(-12,-3,17,6,'#0e1a24');rect(-10,-2,12,4,'#e3dab2');rect(1,-2,4,4,'#e0834f');rect(-17,-2,7,4,C.gold);rect(-20,-1,4,2,'#ffefb3');ctx.restore();}else{line(b.x-unit.x*len,b.y-unit.y*len,b.x,b.y,'#1c2a31',6);line(b.x-unit.x*len,b.y-unit.y*len,b.x,b.y,b.type==='rapid'?'#ff9caf':'#f8d17b',4);rect(b.x-2,b.y-2,4,4,'#ffffd4');}}
 for(const b of enemyBullets){const color=b.type==='core'?'#ffbd70':b.type==='spiral'?'#f29acc':C.pink;ellipse(b.x,b.y,b.r+3,b.r+3,'#0a1527');rect(b.x-b.r,b.y-b.r+2,b.r*2,b.r*2-4,color);rect(b.x-b.r+2,b.y-b.r,b.r*2-4,b.r*2,color);rect(b.x-2,b.y-2,4,4,'#fff0c0');}}
function drawPerkEffects(){
 if(state.mode!=='play'||currentPerk()!=='C'||p.deadT>0)return;
 if(state.pullT>0){
  const f=clamp(state.pullT/dv('ability.pullFlash',PERK_PULL_FLASH),0,1);
  ctx.save();ctx.globalAlpha=.18*f;ellipse(p.x,p.y,dv('ability.pullRange',PERK_PULL_RANGE),dv('ability.pullRange',PERK_PULL_RANGE),'#69e3d1');
  ctx.globalAlpha=.95*f;ring(p.x,p.y,dv('ability.pullRange',PERK_PULL_RANGE),'#dfffe6',4);
  ctx.globalAlpha=.65*f;ring(p.x,p.y,Math.max(8,dv('ability.pullRange',PERK_PULL_RANGE)-5),C.cyan,2);
  ctx.restore();
 }
 if(state.pullReadyT>0){
  const f=clamp(state.pullReadyT/2.2,0,1),r=24+(1-f)*34+Math.sin(clock*10)*3;
  ctx.save();ctx.globalAlpha=.35+.35*f;ring(p.x,p.y,r,C.cyan,3);ring(p.x,p.y,r+9,'#dfffe6',1);ctx.restore();
 }
}
function drawEffects(){for(const e of explosions){const f=e.t/e.max;if(e.shock){ctx.globalAlpha=(1-f)*.7;ring(e.x,e.y,Math.max(8,e.r*f),e.color,Math.max(2,14*(1-f)));ctx.globalAlpha=1;continue;}const r=e.r*(.3+f*.9);ctx.globalAlpha=1-f;ring(e.x,e.y,r,'#f5ac62',Math.max(2,9*(1-f)));if(f<.6){ctx.globalAlpha=(1-f)*.9;ellipse(e.x,e.y,r*.8,r*.8,e.color);ellipse(e.x-3,e.y-3,r*.48,r*.48,'#fff1b4');}ctx.globalAlpha=1;}
 for(const q of particles){ctx.globalAlpha=Math.min(1,q.t/.13);rect(q.x,q.y,q.size,q.size,q.c);}ctx.globalAlpha=1;for(const f of floaters)if(!f.damage){ctx.globalAlpha=clamp(f.t/.25,0,1);upright(f.x,f.y,()=>pxText(f.text,f.x,f.y,f.size,f.color,'center'));}ctx.globalAlpha=1;}
function drawSurround(){if(isHalo()){hSurround();return;}
 if(isRobotron()){rect(0,0,view.w,view.h,'#070b15');return;}if(isTilt()){rect(0,0,view.w,view.h,'#0b181e');return;}if(isGauntlet()){rect(0,0,view.w,view.h,'#111a16');return;}
 if(isGeoRoom()){rect(0,0,view.w,view.h,'#02040d');return;}
 // Continue the studio floor to the edge on very wide or square screens.
 rect(0,0,view.w,view.h,'#10212c');
 const tile=Math.max(24,Math.round(32*view.scale));
 for(let y=0;y<view.h;y+=tile)for(let x=0;x<view.w;x+=tile){rect(x,y,tile-1,tile-1,(Math.floor(x/tile)+Math.floor(y/tile))%2?'#162832':'#142630');rect(x+3,y+3,2,2,'#304750');}
}
function fittedText(label,x,y,maxWidth,size=2,color=C.white,align='center'){
 const z=Math.min(size,maxWidth/Math.max(1,textWidth(String(label),1)));pxText(label,x,y,z,color,align);
}
function render(){adaptiveLayout();
 ctx.setTransform(view.dpr,0,0,view.dpr,0,0);ctx.globalAlpha=1;drawSurround();
 if(state.entrance?.active){arcadeDrawEntrance();arcadeHUD();return;}
 ctx.save();if(adaptive.kind&&adaptive.frame){const f=adaptive.frame;ctx.beginPath();ctx.rect(f.x,f.y,f.w,f.h);ctx.clip();}ctx.translate(view.cx,view.cy);ctx.rotate(view.rotation);ctx.scale(view.scale,view.scale);ctx.translate(-W/2,-H/2);
 if(fx&&state.shake>0)ctx.translate(Math.round(rnd(-state.shake,state.shake)*dv('fx.shake',1)),Math.round(rnd(-state.shake,state.shake)*dv('fx.shake',1)));
 if(isX()){xDrawWorld();}else if(isHalo()){hDrawWorld();}else if(isRobotron()){rDrawWorld();}else if(isTilt()){tDrawWorld();}else if(isGauntlet()){gDrawWorld();}else if(isGeoRoom()){drawGeometryWorld();}else{
 ctx.drawImage(floorCanvas,0,0);drawExtendedFloor();for(let i=0;i<doors.length;i++)drawDoor(doors[i],i);
 for(const d of decals){ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.rot);ellipse(0,0,d.size,d.size*.55,d.type?'#14232bbc':'#1c302e90');rect(-6,-1,4,3,'#374d46');rect(4,3,3,3,'#697665');rect(1,-7,2,3,'#738779');ctx.restore();}
 drawCircuitWorld();drawPerkEffects();drawWarnings();for(const item of pickups)upright(item.x,item.y,()=>drawPickup(item));for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 const drawables=enemies.filter(e=>!e.dead).map(e=>({kind:e.type,unit:e}));if(boss)drawables.push({kind:'boss',unit:boss});if(coop.running){for(const q of coop.players)if(q.connected&&q.lives>0&&q.deadT<=0)drawables.push({kind:'player',unit:q});}else if(p.deadT<=0||state.mode==='title')drawables.push({kind:'player',unit:p});
 drawables.sort((a,b)=>cameraDepth(a.unit)-cameraDepth(b.unit));
 for(const d of drawables){if(d.kind==='boss'){drawBoss(d.unit);continue;}upright(d.unit.x,d.unit.y,()=>{if(d.kind==='player'&&coop.running)coopDrawPlayer(d.unit);else drawUnit(d.unit,d.kind);});}
 drawShots();drawExpansionEffects();drawEffects();
 if(mouse.active&&state.mode==='play'&&!touch.used&&p.deadT<=0){const x=mouse.x,y=mouse.y;if(x>BOUNDS.l&&x<BOUNDS.r&&y>BOUNDS.t&&y<BOUNDS.b){ctx.globalAlpha=.75;line(x-8,y,x-3,y,C.cyan,1);line(x+3,y,x+8,y,C.cyan,1);line(x,y-8,x,y-3,C.cyan,1);line(x,y+3,x,y+8,C.cyan,1);rect(x-1,y-1,2,2,'#e8ffe6');ctx.globalAlpha=1;}}
 }
 drawDamageNumbers();ctx.restore();adaptiveMarkers();drawArenaHUD();drawExpansionHUD();drawCircuitHUD();drawTouch();arcadeHUD();
 if(geoPractice&&state.mode==='play'){ctx.save();ctx.fillStyle='#83a6c0';ctx.font='bold 9px "Courier New",monospace';ctx.textAlign='center';ctx.fillText('ROOM TEST / SCORES NOT SAVED',view.cx,view.h-view.safe.b-14);ctx.restore();}
 if(fx&&state.flash>0){ctx.globalAlpha=Math.min(.28,state.flash*1.4)*dv('fx.flash',1);rect(0,0,view.w,view.h,'#dfffe6');ctx.globalAlpha=1;}
}

let previousLives=-1;
// Keep unchanged HUD values from replacing text nodes on every refresh.
const hudMarkupCache=new WeakMap();
function hudText(target,text){const el=typeof target==='string'?$(target):target,value=String(text);if(el.textContent!==value){el.textContent=value;hudMarkupCache.delete(el);}}
function hudHTML(id,html){const el=$(id);if(hudMarkupCache.get(el)!==html){el.innerHTML=html;hudMarkupCache.set(el,html);}}
function hudHidden(target,hidden){const el=typeof target==='string'?$(target):target;if(el.hidden!==hidden)el.hidden=hidden;}
function updateHUD(force=false){
 refreshBonusHUD();
 arcadeHUD();hHUD();rHUD();tHUD();gHUD();document.body.classList.toggle('theme-perks-off',!startingPerksEnabled());document.body.dataset.mode=state.mode;document.body.classList.toggle('show-touch-hint',clock<touchHintUntil&&state.mode==='play');
 hudText('compactScore',money(state.score)+(state.mult>1?' ×'+state.mult:''));
 const protection=$('compactProtection'),power=p.invulnerabilityT||0,entry=p.vehicle?.entryInvulnT||0;hudHidden(protection,state.lives<=0||p.deadT>0||Math.max(power,entry)<=0);protection.dataset.kind=power>0?'pickup':'vehicle';hudText(protection,(power>0?'INVULNERABLE':'VEHICLE SAFE')+' / '+(Math.ceil((power>0?power:entry)*10-1e-6)/10).toFixed(1)+'s');
 hudText('compactLives',state.lives);$('compactLives').setAttribute('aria-label',state.lives+' lives');
 const storedText=currentPerk()==='B'&&p.storedWeapon?' / STORED '+(isPaint()?inkWeaponName(p.storedWeapon):WEAPONS[p.storedWeapon].name):'';
 if(!isHalo()||!p.hGuns||p.vehicle)hudText('compactWeapon',p.vehicle?VEHICLE_STATS[p.vehicle.type].label+' / '+Math.ceil(p.vehicle.ttl)+'s':specialWeaponLabel()+storedText);$('exitVehicle').hidden=!p.vehicle;
 $('compactWeapon').style.color=p.vehicle?C.cyan:WEAPONS[p.weapon].color;
 $('touchPulse').disabled=!canUsePerkAction();
 $('touchPulse').setAttribute('aria-label',!startingPerksEnabled()?'Starting perks are disabled in themed rooms':currentPerk()==='A'?'Use stored screen wipe':currentPerk()==='B'?'Throw equipped weapon and equip stored weapon':currentPerk()==='C'?'Instantly pull in items inside the flash range':STARTING_PERKS[state.perk]?.hint||'Perk action');
 const demo=state.mode==='title'||state.mode==='help'&&howReturn==='title',score=demo?0:state.score,lives=demo?3:state.lives;if(force||previousLives!==lives){previousLives=lives;$('lives').innerHTML=Array.from({length:Math.min(5,Math.max(3,lives))},(_,i)=>'<span class="life'+(i>=lives?' spent':'')+'" aria-hidden="true"></span>').join('')+(lives>5?'<span class="life-extra">+'+(lives-5)+'</span>':'');hudText('lifeLabel',lives+' '+(lives===1?'LIFE':'LIVES'));}
 hudText('score','$'+String(score).padStart(6,'0').replace(/\B(?=(\d{3})+(?!\d))/g,','));hudText('multiLabel',!demo&&state.mult>1?'×'+state.mult+' CASH':'');const w=demo?WEAPONS.blaster:WEAPONS[p.weapon];if(!isPaint()){hudText('weapon',w.name);$('weapon').style.color=w.color;}hudText('ammo',!demo&&p.weapon!=='blaster'&&currentPerk()!=='D'?Math.ceil(p.weaponT)+'s':'∞');$('ammo').style.color=w.color;$('weaponMeter').style.width=(demo||p.weapon==='blaster'||currentPerk()==='D'?100:Math.max(0,p.weaponT)/(p.weaponMax||BASE_WEAPON_SECONDS)*100)+'%';$('weaponMeter').style.background=w.color;const perkStatus=!startingPerksEnabled()?'STARTING PERKS OFF':currentPerk()==='A'?'WIPE '+state.nukes+'/'+wipeCapacity():currentPerk()==='B'?(p.storedWeapon?'STORED: '+(isPaint()?inkWeaponName(p.storedWeapon):WEAPONS[p.storedWeapon].name):'STORED: EMPTY'):currentPerk()==='C'?(state.pullCD>0?'PULL: '+state.pullCD.toFixed(1)+'s':'PULL: READY'):currentPerk()==='D'?'NO TIME LIMIT':currentPerk()==='E'?'SPECIALS '+(p.weaponSlots?.length||0)+'/3':currentPerk()==='F'?'SPECIALIST / LV '+specialistLevel():currentPerk()==='G'?'GIFTS ×2':currentPerk()==='H'?(p.rollT>0?'ROLL / INVULNERABLE':p.rollCD>0?'ROLL: '+p.rollCD.toFixed(1)+'s':'ROLL: READY'):'CHOOSE A PERK';hudText('bombsLabel',perkStatus);hudText('touchPulse',!startingPerksEnabled()?'PERKS OFF':currentPerk()==='A'?'USE WIPE':currentPerk()==='B'?'THROW + SWAP':currentPerk()==='C'?(state.pullCD>0?Math.ceil(state.pullCD)+'s':'PULL'):currentPerk()==='D'?'INFINITE':currentPerk()==='E'?'TRIPLE':currentPerk()==='F'?'SPECIALIST':currentPerk()==='G'?'GIFTS ×2':currentPerk()==='H'?(p.rollCD>0?p.rollCD.toFixed(1)+'s':'ROLL'):'PERK');
 if(room==='vault'){hudText('roundLabel','BONUS');hudText('round',Math.ceil(state.bonusT)+'s');}else if(room==='boss'){hudText('roundLabel','GRAND PRIZE');hudText('round','FINAL');}else{hudText('roundLabel','ROUND');hudHTML('round','0'+(state.round+1)+'<span style="font-size:11px;color:#77909b"> / MAP</span>');}
 $('routePit').className='route-segment '+(room==='pit'||room==='zombie'?'active':'done');$('routeVault').className='route-segment '+(room==='vault'?'active':room==='boss'?'done':'');$('routeBoss').className='route-segment '+(room==='boss'?(state.win?'done':'active'):'');hudText('timer',timeString(demo?0:state.t));hudText('titleBest',money(best));hudText('airLabel',state.mode==='pause'||state.mode==='help'?'PAUSED':state.mode==='end'?'OFF AIR':'ON AIR');let caption=state.caption;if(state.captionT<=0){caption=state.phase==='bonus'?'Grab the cash. Your time is running out.':state.phase==='boss'?'Watch the red marks. Grab the guns. Beat the House.':state.phase==='exit'?'The green door leads to the vault.':state.phase==='combat'?'Keep moving. Collect prizes. Do not get cornered.':state.mode==='title'?'The cameras are rolling. Make it worth watching.':state.win?'All prizes are fictional. The glory is real.':'Stay tuned. The next prize could be yours.';}hudText('caption',caption);$('pauseBtn').disabled=!['play','pause'].includes(state.mode);if(isPaint())inkHUD();}
function syncSettings(){$('geoGlow').checked=geoGlow;document.body.classList.toggle('hide-hud',!showHud);$('showHud').checked=showHud;$('touchAuto').checked=touchAuto;$('autoFullscreen').checked=autoFullscreen;document.body.classList.toggle('no-crt',!crt);$('crtBtn').setAttribute('aria-pressed',String(crt));$('soundBtn').setAttribute('aria-pressed',String(!muted));$('soundText').textContent=muted?'SOUND OFF':'SOUND ON';audio.setVolume();save();}
function toggleSound(){audio.init();muted=!muted;syncSettings();if(muted)audio.stopVoice();}
function pauseGame(){if(state.mode!=='play')return;refreshBoostPanel();$('pauseNote').textContent=roomDef().name+' · '+(state.phase==='combat'&&state.encounter?(state.encounter.closed?'Clear the remaining enemies.':incomingSeconds()+' seconds of arrivals left.')+' · ':'')+(roomDef().clue?'Secret: '+roomDef().clue:roomDef().challenge);state.mode='pause';clearInputs();audio.stopVoice();setOverlay('pauseOverlay');$('resumeBtn').focus({preventScroll:true});updateHUD(true);}
function resumeGame(){if(state.mode!=='pause')return;state.mode='play';clearInputs();audio.init();setOverlay(null);canvas.focus({preventScroll:true});updateHUD(true);}
function togglePause(){if(state.mode==='play')pauseGame();else if(state.mode==='pause')resumeGame();else if(state.mode==='map')closeMap();}
function openHow(){howReturn=state.mode;focusedBeforeModal=document.activeElement;if(state.mode==='play')clearInputs();state.mode='help';audio.stopVoice();setOverlay('howOverlay');$('closeHowBtn').focus({preventScroll:true});updateHUD(true);}
function closeHow(){state.mode=howReturn;setOverlay(howReturn==='title'?'titleOverlay':howReturn==='pause'?'pauseOverlay':null);if(focusedBeforeModal)focusedBeforeModal.focus({preventScroll:true});updateHUD(true);}
/* ONLINE CO-OP / VERSION 5
   The host owns physics, damage, pickups, room state, and score.
   Guests send bounded input only. No position or damage command is accepted.
   Control messages are reliable. Frequent state and input updates use a separate
   unordered data channel, so a lost update does not hold up later updates. */
const coopBase={startGame,resetRun,update,updatePlayer,updateEnemies,updateBoss,updateItems,updateExpansion,updateHUD,
 hitPlayer,useNuke,leaveVehicle,addScore,startBoss,continueGame,enterCircuitRoom,placeAtEntry,checkDoors,transition,
 chooseSponsorGift,openMap,closeMap,pauseGame,resumeGame,openHow,closeHow,endRun,render};
const COOP_LIFE_CLAIM_SECONDS=30;
function coopLifeWait(q=p){return Math.max(0,COOP_LIFE_CLAIM_SECONDS-(Number.isFinite(q.outSince)?state.t-q.outSince:0));}
function coopLifeDonor(q=p){
 let donor=null;
 for(const other of coop.players)if(other!==q&&other.connected&&other.deadT<=0&&coopLife(other)>1&&(!donor||coopLife(other)>coopLife(donor)||coopLife(other)===coopLife(donor)&&other.pid<donor.pid))donor=other;
 return donor;
}
function canClaimLife(q=p){return coop.running&&state.mode==='play'&&state.phase!=='transition'&&q.connected&&coopLife(q)<=0&&Number.isFinite(q.outSince)&&coopLifeWait(q)<=1e-7&&!!coopLifeDonor(q);}
function coopClaimLife(serial=p.outSerial){
 if(!canClaimLife()||!Number.isInteger(serial)||serial!==p.outSerial)return false;
 if(coop.role==='client')return coopSend(coop.hostLink,{t:'action',seq:++coop.actionSeq,action:'claimLife',outSerial:serial});
 if(coop.role!=='host')return false;
 const donor=coopLifeDonor();
 coopWith(donor,()=>{state.lives--;});
 state.lives=1;p.outSince=null;p.deadT=.85;p.invuln=4;p.vehicle=null;p.r=10;coopSave();
 const text='P'+(p.pid+1)+' CLAIMED A SPARE LIFE FROM P'+(donor.pid+1)+' / '+coopLife(donor)+' LEFT';
 coopNotice(text,5);coopEvent('notice',{text});audio.play('power');updateHUD(true);return true;
}
function coopReviveHUD(){
 const q=coopLocal(),visible=coop.running&&state.mode==='play'&&q.connected&&(coopLife(q)<=0||q.deadT>0);
 hudHidden('coopRevive',!visible);if(!visible)return;
 const returning=coopLife(q)>0,wait=coopLifeWait(q),donor=coopLifeDonor(q),button=$('coopClaimLife');
 hudText('coopReviveTitle',returning?'RETURNING IN '+Math.max(.1,Math.ceil(q.deadT*10)/10).toFixed(1)+'s':'OUT OF LIVES');
 hudText('coopReviveInfo',returning?'You get 6 seconds of protection when you return.':'You revive when the team enters the next room or reaches '+money(state.extraAt)+' for an extra life.');
 hudText('coopReviveTimer',returning?'':wait>1e-7?'Spare-life claim unlocks in '+Math.ceil(wait)+'s of play. A teammate must have 2 or more lives.':donor?'P'+(donor.pid+1)+' has '+coopLife(donor)+' lives. Claim one; they always keep at least one.':'Waiting for a living teammate with 2 or more lives.');
 button.hidden=returning;button.disabled=!canClaimLife(q);
 hudText('coopClaimLife',donor&&wait<=1e-7?'CLAIM P'+(donor.pid+1)+"'S SPARE LIFE · SPACE":'CLAIM A SPARE LIFE · SPACE');
}
const coopPersonal=['lives','nukes','nukeCD','perk','pullCD','pullT','pullReadyT'];
const coopBlankInput=()=>({mx:0,my:0,angle:0,firing:false});
function coopHealthScale(){return coop.running?Math.max(1,coop.players.filter(q=>q.connected).length):dv('test.healthScale',1);}
function coopLife(q){return q===p?state.lives:q.lives;}
function coopAnyAlive(){return coop.running?coop.players.some(q=>q.connected&&coopLife(q)>0):state.lives>0;}
function coopLiving(){return coop.running?coop.players.filter(q=>q.connected&&coopLife(q)>0&&q.deadT<=0):[p];}
function coopSave(){if(coop.running&&p)for(const k of coopPersonal)p[k]=state[k];}
function coopSwitch(q){if(!q||q===p)return;coopSave();p=q;for(const k of coopPersonal)state[k]=q[k]??(k==='perk'?'A':0);}
function coopWith(q,fn){const previous=p;coopSwitch(q);try{return fn();}finally{coopSwitch(previous);}}
function coopLocal(){return coop.players.find(q=>q.pid===coop.myId)||p;}
function coopNearest(from,boarding=false){const candidates=coopLiving().filter(q=>!boarding||!q.vehicle);let result=null,d=Infinity;
 for(const q of candidates){const v=dist(q,from);if(v<d){d=v;result=q;}}return result||coopLocal();}
function coopAreaHit(from,r,groundOnly=false,addRadius=false){for(const q of coopLiving())if((!groundOnly||q.vehicle?.type!=='helicopter')&&dist(q,from)<r+(addRadius?q.r:0))coopWith(q,()=>hitPlayer());}
function coopInputFor(q){if(q._motionInput)return {...q._motionInput};if(q.lives<=0||!q.connected||performance.now()-(q.inputAt||0)>350)return {...coopBlankInput(),angle:q.aim};return {...(q.input||coopBlankInput())};}
// Input commands describe one fixed simulation step, never a client-supplied position or duration.
// Resending the unacknowledged window repairs loss/reordering on the unreliable channel.
const COOP_INPUT_WINDOW=120;
function coopMotionKey(q){return [coop.runEpoch,circuit.current,state.mode,state.phase==='transition',(state.freeze||0)>0,!!state.entrance?.active,!!state.roomBriefing,(state.arcadeInputLock||0)>0,!!state.gClassChoice?.active,q.connected,q.lives>0,q.deadT>0,q.vehicle?.type||'foot'].join(':');}
function coopPrepareMotion(q,force=false){
 if(coop.role!=='host'||q.pid===0)return;
 const key=coopMotionKey(q);if(!force&&q._motionKey===key)return;
 q._motionKey=key;q.motionEpoch=(q.motionEpoch||0)+1;q.motionAck=0;q._motionQueue=new Map();q._motionCredit=0;q._motionInput=null;q._motionSteps=[];
}
function coopCleanInput(v){
 if(!v||![v.mx,v.my,v.angle].every(Number.isFinite)||typeof v.firing!=='boolean')return null;
 const n={mx:clamp(v.mx,-1,1),my:clamp(v.my,-1,1),angle:Math.atan2(Math.sin(v.angle),Math.cos(v.angle)),firing:v.firing},d=Math.hypot(n.mx,n.my);
 if(d>1){n.mx/=d;n.my/=d;}return n;
}
function coopAcceptMotion(q,msg){
 coopPrepareMotion(q);
 if(msg.motionEpoch!==q.motionEpoch||!Array.isArray(msg.commands)||msg.commands.length>COOP_INPUT_WINDOW)return false;
 const commands=[];let previous=0;
 for(const row of msg.commands){
  if(!Array.isArray(row)||row.length!==5||!Number.isInteger(row[0])||row[0]<=previous||row[0]>q.motionAck+COOP_INPUT_WINDOW)return false;
  const input=coopCleanInput({mx:row[1],my:row[2],angle:row[3],firing:row[4]});if(!input)return false;
  previous=row[0];commands.push({seq:row[0],...input});
 }
 for(const command of commands)if(command.seq>q.motionAck&&!q._motionQueue.has(command.seq))q._motionQueue.set(command.seq,command);
 if(commands.length)q.input={...commands[commands.length-1]};q.inputAt=performance.now();return true;
}
function coopTakeMotion(q,dt){
 coopPrepareMotion(q);q._motionCredit=Math.min(.1,(q._motionCredit||0)+dt);q._motionSteps=[];
 // A small, bounded catch-up spends only time previously missed while waiting for packets.
 const count=q._motionQueue.size>6?3:1;
 for(let i=0;i<count&&q._motionCredit+1e-8>=STEP;i++){
  const seq=q.motionAck+q._motionSteps.length+1,command=q._motionQueue.get(seq);if(!command)break;
  q._motionQueue.delete(seq);q._motionSteps.push(command);q._motionCredit-=STEP;
 }
 q._motionInput=q._motionSteps.at(-1)||{...coopBlankInput(),angle:q.aim};
}
function coopMoveHost(dt,v){
 const steps=p._motionSteps;if(!steps)return stepPlayerMovement(dt,v);
 let distance=0;for(let i=0;i<steps.length;i++){
  // updatePerkTimers already advanced the first step; catch-up advances the rest.
  if(i&&startingPerksEnabled())p.rollT=Math.max(0,(p.rollT||0)-STEP);
  distance+=stepPlayerMovement(STEP,steps[i]);
 }
 if(!steps.length){
  // An accepted roll keeps moving even if a later input packet has not arrived.
  if(p.rollT>0){p._motionCredit=Math.max(0,p._motionCredit-dt);return stepPlayerMovement(dt,v);}
  p.moving=false;
 }return distance;
}
function coopResetPrediction(epoch=null,ack=0){
 coop.prediction={epoch,seq:ack,ack,pending:[],accumulator:0,previous:null};coop.visualError={x:0,y:0};
}
function coopRenderPosition(q){
 if(coop.running&&coop.role==='client'&&!coop.rendering&&q?.pid===coop.myId){
  const e=coop.visualError||{x:0,y:0},prediction=coop.prediction,previous=prediction?.epoch===q.motionEpoch&&prediction.previous;
  const blend=clamp((prediction?.accumulator||0)/STEP,0,1);
  return {x:(previous?previous.x+(q.x-previous.x)*blend:q.x)+e.x,y:(previous?previous.y+(q.y-previous.y)*blend:q.y)+e.y};
 }return {x:q.x,y:q.y};
}
function coopCaptureMotion(dt,input){
 const prediction=coop.prediction;if(!prediction||prediction.epoch!==p.motionEpoch)return;
 prediction.accumulator=Math.min(.2,prediction.accumulator+dt);
 const v=coopCleanInput(input)||coopBlankInput();
 while(prediction.accumulator+1e-8>=STEP){
  prediction.accumulator-=STEP;if(prediction.pending.length>=COOP_INPUT_WINDOW){prediction.accumulator=0;break;}
  const command={seq:++prediction.seq,...v};prediction.pending.push(command);prediction.previous={x:p.x,y:p.y};coopPredict(STEP,command);
 }
}
function coopReconcileMotion(q,old,reset){
 const prediction=coop.prediction,ack=q.motionAck;
 if(reset||!prediction||prediction.epoch!==q.motionEpoch||!Number.isInteger(ack)||ack<prediction.ack||ack>prediction.seq){coopResetPrediction(q.motionEpoch,Number.isInteger(ack)?ack:0);return;}
 const shown=old?coopRenderPosition(old):q,previous=prediction.previous;
 prediction.pending=prediction.pending.filter(command=>command.seq>ack);prediction.ack=ack;
 if(q.lives>0&&q.deadT<=0&&!arcadeInputBlocked())for(const command of prediction.pending){prediction.previous={x:q.x,y:q.y};coopPredict(STEP,command,true);}
 if(!prediction.pending.length)prediction.previous=previous&&old?{x:previous.x+q.x-old.x,y:previous.y+q.y-old.y}:null;
 coop.visualError={x:0,y:0};const corrected=coopRenderPosition(q),dx=shown.x-corrected.x,dy=shown.y-corrected.y;
 coop.visualError=Math.hypot(dx,dy)<160?{x:dx,y:dy}:{x:0,y:0};
}
function coopPredictionWorld(fn){
 const saved=[];for(const q of boss?[...enemies,boss]:enemies){const pose=coopAuthoritativePosition(q);if(pose!==q){saved.push([q,q.x,q.y]);q.x=pose.x;q.y=pose.y;}}
 tLocal.coreClock=-1;try{return fn();}finally{for(const [q,x,y]of saved){q.x=x;q.y=y;}}
}
function coopSafeName(value){return String(value||'Contestant').replace(/[\x00-\x1f<>]/g,'').trim().slice(0,16)||'Contestant';}
function coopRandom(n=8){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',bytes=new Uint8Array(n);crypto.getRandomValues(bytes);return Array.from(bytes,b=>alphabet[b%alphabet.length]).join('');}
function coopCode(value){return String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);}
function coopStatus(text,error=false){$('coopStatus').textContent=text;$('coopStatus').classList.toggle('error',error);}
function coopNotice(text,seconds=4){coop.notice=text;coop.noticeUntil=performance.now()+seconds*1000;}
const coopEncoder=new TextEncoder();
function coopByteLength(str){return coopEncoder.encode(str).byteLength;}
function coopSend(link,message,fast=false,bytes){const dc=fast&&link?.fast?.readyState==='open'?link.fast:link?.control;
 if(!dc||dc.readyState!=='open'||dc.bufferedAmount>(fast?100000:350000))return false;
 try{const str=typeof message==='string'?message:JSON.stringify(message);if(str.length>65000)return false;bytes??=coopByteLength(str);if(bytes>65000)return false;dc.send(str);coop.stats.sent+=bytes;return true;}catch{return false;}}
function coopBroadcast(message,fast=false,bytes=null){const str=typeof message==='string'?message:JSON.stringify(message);bytes??=coopByteLength(str);for(const link of coop.links.values())if(link.accepted)coopSend(link,str,fast,bytes);}
function coopEvent(type,data){if(coop.role==='host'&&coop.running){coop.events.push({id:++coop.eventSerial,type,...data});if(coop.events.length>128)coop.events.shift();}}
function coopReadOptions(){
 const url=new URL($('coopSignal').value.trim()||'wss://0.peerjs.com/peerjs');
 if(!['ws:','wss:'].includes(url.protocol)||url.username||url.password)throw Error('Use a ws:// or wss:// signaling address.');
 if(location.protocol==='https:'&&url.protocol!=='wss:')throw Error('An HTTPS page needs a secure wss:// signaling server.');
 const ice=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}],turn=$('coopTurn').value.trim();
 if(turn){if(!/^turns?:[^\s]+$/i.test(turn))throw Error('Enter a valid turn: or turns: relay address.');ice.push({urls:turn,username:$('coopTurnUser').value.trim(),credential:$('coopTurnPass').value});}
 if($('coopRelayOnly').checked&&!turn)throw Error('Enter a TURN relay before you enable relay-only mode.');
 const relay=$('coopPrivateRelay').checked;if(relay&&url.hostname.endsWith('peerjs.com'))throw Error('Private relay mode needs your own server, not the public PeerJS service.');
 return {relay,signal:url.href,iceServers:ice,iceTransportPolicy:$('coopRelayOnly').checked?'relay':'all'};
}
function coopSignal(type,dst,payload){if(coop.ws?.readyState===1)coop.ws.send(JSON.stringify({type,dst,payload}));}
function coopLinkClose(link,quiet=false){if(!link||link.closed)return;link.closed=true;clearTimeout(link.timeout);try{link.control?.close();link.fast?.close();link.pc?.close();}catch{}
 if(coop.links.get(link.remote)===link)coop.links.delete(link.remote);if(coop.hostLink===link)coop.hostLink=null;
 if(!quiet&&!coop.closing)coopDisconnected(link);
}
function coopLinkActive(link){return !coop.closing&&!link.closed&&coop.links.get(link.remote)===link;}
function coopRetrySignal(){
 if(coop.role==='solo'||coop.closing||coop.signalReconnectTimer!==null)return;
 const session=coop.session,delay=Math.min(14000,3500*2**Math.min(coop.signalRetry++,2));
 coop.signalReconnectTimer=setTimeout(async()=>{
  coop.signalReconnectTimer=null;if(coop.session!==session||coop.role==='solo')return;
  try{await coopSocket(coop.peerId);}catch{
   if(coop.session!==session||coop.role==='solo')return;
   coopStatus('Connection service offline. Retrying automatically…',true);coopRetrySignal();
  }
 },delay);
}
function coopRetryHost(delay){
 if(coop.role!=='client'||!coop.running||coop.closing||coop.hostLink?.accepted||coop.reconnectTimer!==null)return;
 const session=coop.session;
 coop.reconnectTimer=setTimeout(async()=>{
  coop.reconnectTimer=null;if(coop.session!==session||coop.role!=='client'||!coop.running)return;
  if(!coop.signalReady){coopRetryHost();return;}
  if(coop.hostLink&&!coop.hostLink.closed)return;
  try{await coopConnectHost();}catch{
   if(coop.session!==session||coop.role!=='client'||!coop.running)return;
   if(coop.hostLink)coopLinkClose(coop.hostLink);else coopRetryHost();
  }
 },delay??Math.min(10000,2000*2**Math.min(coop.hostRetry++,3)));
}
function coopLinkTimeout(link,text){
 if(!coopLinkActive(link)||link.accepted)return;
 coopLinkClose(link);coopStatus(text,true);
 if(coop.role==='client'&&coop.running)coopWait('CONNECTION LOST',text+' Retrying automatically, or leave to return to solo play.');
}
function coopSocket(id){
 coop.cancelSocket?.();
 return new Promise((resolve,reject)=>{
  const session=coop.session;
  const options=coop.options,url=new URL(options.signal);url.searchParams.set('key','peerjs');url.searchParams.set('id',id);url.searchParams.set('token',coop.signalToken);url.searchParams.set('version','1.5.5');
  const ws=new WebSocket(url.href);coop.ws=ws;let settled=false,timeout;
  const current=()=>coop.session===session&&coop.ws===ws&&!coop.closing;
  const cancel=(reason='Connection canceled.')=>{
   clearTimeout(timeout);ws.onmessage=ws.onerror=ws.onclose=null;
   if(coop.ws===ws)coop.ws=null;if(coop.cancelSocket===cancel)coop.cancelSocket=null;
   if(!settled){settled=true;reject(Error(reason));}
   try{ws.close();}catch{}
  };
  const fail=text=>{if(!settled){settled=true;reject(Error(text));cancel();}};
  coop.cancelSocket=cancel;
  timeout=setTimeout(()=>fail('The signaling service did not respond. Check the connection settings or use a private server.'),14000);
  ws.onmessage=async event=>{
   if(!current()||typeof event.data!=='string'||event.data.length>100000)return;
   let message;try{message=JSON.parse(event.data);}catch{return;}
   if(!message||typeof message!=='object')return;
   if(message.type==='OPEN'){
    if(!settled){
     settled=true;clearTimeout(timeout);coop.signalReady=true;coop.signalRetry=0;
     if(coop.running&&coop.role==='client'){
      if(coop.options.relay)for(const link of [...coop.links.values()])coopLinkClose(link,true);
      clearTimeout(coop.reconnectTimer);coop.reconnectTimer=null;coopRetryHost(50);
     }
     resolve();
    }return;
   }
   if(message.type==='ID-TAKEN'||message.type==='ERROR'){fail(message.type==='ID-TAKEN'?'This room code is in use. Host a new show.':'The signaling server rejected the connection.');return;}
   if(message.type==='EXPIRE'){if(coop.role==='client'&&!coop.running)coopStatus('Room not found. Check the code and keep the host lobby open.',true);return;}
   try{await coopSignalMessage(message);}catch(err){console.warn('Co-op handshake:',err.message);}
  };
  ws.onerror=()=>fail('Cannot reach the signaling service. Check the internet connection or use a private server.');
  ws.onclose=()=>{
   const active=current(),ready=settled;cancel('The signaling connection closed before the room was ready.');if(!active)return;coop.signalReady=false;
   if(coop.options.relay){for(const link of [...coop.links.values()])coopLinkClose(link);}
   if(ready&&coop.role!=='solo'){coopNotice(coop.options.relay?'Private relay offline. Trying to reconnect.':'Connection service offline. Existing player links can continue.',6);coopRetrySignal();}
  };
 });
}
function coopRelayLink(remote){
 if(coop.links.has(remote))return coop.links.get(remote);
 const link={remote,id:'relay-'+remote,pc:null,control:null,fast:null,accepted:false,closed:false,pid:null,lastHeard:performance.now(),seq:-1,action:-1,count:0,countAt:performance.now()};
 const channel=label=>({label,readyState:'open',get bufferedAmount(){return coop.ws?.bufferedAmount||0;},send(str){if(coop.ws?.readyState!==1)throw Error('Relay disconnected');coopSignal('RELAY',remote,JSON.parse(str));},close(){this.readyState='closed';}});
 coop.links.set(remote,link);coopBindChannel(link,channel('bmbp-control'));coopBindChannel(link,channel('bmbp-state'));
 link.timeout=setTimeout(()=>coopLinkTimeout(link,'No relay response. Check that the private server and the host room are open.'),18000);
 return link;
}
function coopNewLink(remote,id,offerer){
 if(coop.links.has(remote))coopLinkClose(coop.links.get(remote),true);
 const pc=new RTCPeerConnection({iceServers:coop.options.iceServers,iceTransportPolicy:coop.options.iceTransportPolicy});
 const link={remote,id,pc,control:null,fast:null,accepted:false,closed:false,pid:null,lastHeard:performance.now(),seq:-1,action:-1,candidates:[],count:0,countAt:performance.now()};
 coop.links.set(remote,link);
 pc.onicecandidate=e=>{if(e.candidate&&coopLinkActive(link))coopSignal('CANDIDATE',remote,{connectionId:id,type:'data',candidate:e.candidate.toJSON()});};
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'||pc.connectionState==='closed')coopLinkClose(link);};
 pc.ondatachannel=e=>{if(coopLinkActive(link))coopBindChannel(link,e.channel);else e.channel.close();};
 link.timeout=setTimeout(()=>coopLinkTimeout(link,'No direct connection. Both players may need a TURN relay. See Connection settings.'),23000);
 if(offerer){coopBindChannel(link,pc.createDataChannel('bmbp-control',{ordered:true}));coopBindChannel(link,pc.createDataChannel('bmbp-state',{ordered:false,maxRetransmits:0}));}
 return link;
}
function coopBindChannel(link,dc){
 if(dc.label==='bmbp-control')link.control=dc;else if(dc.label==='bmbp-state')link.fast=dc;else{dc.close();return;}
 dc.onmessage=e=>{
  if(typeof e.data!=='string'||e.data.length>65000||link.closed)return;
  const now=performance.now();if(now-link.countAt>1000){link.count=0;link.countAt=now;}if(++link.count>240)return;
  const bytes=coopByteLength(e.data);if(bytes>65000)return;
  let msg;try{msg=JSON.parse(e.data);}catch{return;}if(!msg||typeof msg!=='object'||Array.isArray(msg))return;
  link.lastHeard=now;coop.stats.received+=bytes;
  try{coopMessage(link,msg);}catch(error){console.warn('Invalid co-op packet:',error.message);}
 };
 if(dc.label==='bmbp-control'){
  dc.onopen=()=>{if(coop.role==='client'&&coopLinkActive(link)){coop.hostLink=link;coopSend(link,{t:'hello',build:COOP_BUILD,name:coopSafeName($('coopName').value),token:coop.token});coopStatus('Connected. Waiting for the host to accept the player.');}};
  dc.onclose=()=>coopLinkClose(link);
 }
}
async function coopConnectHost(){
 if(coop.role!=='client'||!coop.signalReady)return;
 const remote='bmbp5-'+coop.code;if(coop.options.relay){const link=coopRelayLink(remote);coop.hostLink=link;link.control.onopen();return;}const link=coopNewLink(remote,'dc_'+coopRandom(12),true);coop.hostLink=link;
 const offer=await link.pc.createOffer();if(!coopLinkActive(link))return;
 await link.pc.setLocalDescription(offer);if(!coopLinkActive(link))return;
 coopSignal('OFFER',remote,{sdp:offer,type:'data',connectionId:link.id,label:'bmbp-control',metadata:{game:COOP_BUILD},reliable:true,serialization:'raw'});
}
async function coopSignalMessage(msg){
 if(msg.type==='RELAY'&&coop.options?.relay){
  if(typeof msg.src!=='string'||msg.src.length>100||!msg.payload||typeof msg.payload!=='object')return;
  let link=coop.links.get(msg.src);
  if(!link){if(coop.role!=='host'||msg.payload.t!=='hello'||coop.links.size>=8)return;link=coopRelayLink(msg.src);}
  link.control.onmessage({data:JSON.stringify(msg.payload)});return;
 }
 if(!['OFFER','ANSWER','CANDIDATE'].includes(msg.type)||typeof msg.src!=='string'||msg.src.length>100)return;
 const payload=msg.payload;if(!payload||typeof payload.connectionId!=='string'||payload.connectionId.length>80)return;
 let link=coop.links.get(msg.src);
 if(msg.type==='OFFER'){
  if(coop.role!=='host'||payload.metadata?.game!==COOP_BUILD||coop.links.size>=8)return;
   link=coopNewLink(msg.src,payload.connectionId,false);await link.pc.setRemoteDescription(payload.sdp);if(!coopLinkActive(link))return;
  const early=coop.pendingICE.get(link.id)||[];coop.pendingICE.delete(link.id);for(const candidate of early)try{await link.pc.addIceCandidate(candidate);}catch{}
   if(!coopLinkActive(link))return;const answer=await link.pc.createAnswer();if(!coopLinkActive(link))return;
   await link.pc.setLocalDescription(answer);if(!coopLinkActive(link))return;
  coopSignal('ANSWER',msg.src,{sdp:answer,type:'data',connectionId:link.id});
 }else if(msg.type==='ANSWER'){
   if(!link||link.id!==payload.connectionId||coop.role!=='client')return;await link.pc.setRemoteDescription(payload.sdp);if(!coopLinkActive(link))return;
  for(const c of link.candidates)try{await link.pc.addIceCandidate(c);}catch{}link.candidates=[];
 }else{
  if(!payload.candidate||typeof payload.candidate.candidate!=='string'||payload.candidate.candidate.length>2500)return;
  if(!link){if(coop.pendingICE.size>8)return;const q=coop.pendingICE.get(payload.connectionId)||[];if(q.length<32)q.push(payload.candidate);coop.pendingICE.set(payload.connectionId,q);return;}
  if(link.id!==payload.connectionId)return;
  if(link.pc.remoteDescription)await link.pc.addIceCandidate(payload.candidate);else if(link.candidates.length<32)link.candidates.push(payload.candidate);
 }
}
function coopReject(link,text){coopSend(link,{t:'reject',text});setTimeout(()=>coopLinkClose(link,true),150);}
function coopHello(link,msg){
 if(coop.role!=='host')return;
 if(link.accepted){
  // A relay session can resume before the host's link timeout expires.
  // The relay server verifies the sender; the game also requires its session token.
  const existing=coop.players.find(q=>q.pid===link.pid&&q.peer===link.remote);
  if(coop.options?.relay&&existing&&msg.token===existing.token&&msg.build===COOP_BUILD){
   coopSend(link,{t:'welcome',build:COOP_BUILD,pid:existing.pid,code:coop.code,running:coop.running});
   if(coop.running){existing.input=coopBlankInput();existing.inputAt=0;existing.invuln=Math.max(existing.invuln,3);coopPrepareMotion(existing,true);coopSend(link,{t:'start',epoch:coop.runEpoch});coopSend(link,coopSnapshot(true),false);}
   coopRoster();
  }
  return;
 }
 if(msg.build!==COOP_BUILD){coopReject(link,'Different game version. All players need the same online HTML file.');return;}
 if(typeof msg.token!=='string'||!/^[A-Z0-9]{24}$/.test(msg.token)){coopReject(link,'Invalid session. Leave and rejoin the room.');return;}
 let q=coop.players.find(q=>q.token===msg.token&&!q.forfeited);
 if(q&&q.connected){coopReject(link,'This player is already connected.');return;}
 if(!q&&coop.running){coopReject(link,'The show has started. New players can join the next lobby.');return;}
 if(!q){const pid=[1,2,3].find(id=>!coop.players.some(q=>q.pid===id&&q.connected));if(pid===undefined){coopReject(link,'The room is full. Four players maximum.');return;}
  coop.players=coop.players.filter(q=>q.pid!==pid);q={pid,name:coopSafeName(msg.name),token:msg.token,connected:true,ready:false,perk:'A',lives:3,nukes:0,nukeCD:0};coop.players.push(q);
 }
 q.connected=true;q.ready=coop.running||q.ready;q.peer=link.remote;q.input=coopBlankInput();q.inputAt=0;q.forfeited=false;if(coop.running)coopPrepareMotion(q,true);
 link.accepted=true;link.pid=q.pid;clearTimeout(link.timeout);
 coopSend(link,{t:'welcome',build:COOP_BUILD,pid:q.pid,code:coop.code,running:coop.running});
 if(coop.running){q.invuln=Math.max(q.invuln,3);coopRescale();coopSend(link,{t:'start',epoch:coop.runEpoch});coopSend(link,coopSnapshot(true),false);}
 coopRoster();coopNotice(q.name+' joined the show.');
}
function coopRosterData(){return coop.players.filter(q=>q.connected).sort((a,b)=>a.pid-b.pid).map(q=>({pid:q.pid,name:q.name,ready:!!q.ready,perk:cleanStartingPerk(q.perk),connected:true,lives:coopLife(q)}));}
function coopRoster(){if(coop.role==='host')coopBroadcast({t:'lobby',players:coopRosterData(),running:coop.running});coopLobbyUI();}
function coopMessage(link,msg){
 if(msg.t==='hello'){coopHello(link,msg);return;}
 if(coop.role==='host'){
  if(!link.accepted)return;const q=coop.players.find(q=>q.pid===link.pid);if(!q||!q.connected)return;
  if(msg.t==='input'){
   if(!coop.running||!Number.isInteger(msg.seq)||msg.seq<=link.seq||msg.seq>2147483647)return;
   if(!coopAcceptMotion(q,msg))return;link.seq=msg.seq;
  }else if(msg.t==='action'){
   if(!coop.running||state.mode!=='play'||!Number.isInteger(msg.seq)||msg.seq<=link.action)return;link.action=msg.seq;
   if(msg.action==='claimLife'){if(Number.isInteger(msg.outSerial))coopWith(q,()=>coopClaimLife(msg.outSerial));return;}
   if(q.lives<=0||q.deadT>0)return;
   coopWith(q,()=>{if(msg.action==='briefing-skip')arcadeDismissRules();else if(msg.action==='perk')usePerkAction();else if(msg.action==='bomb')coopBase.useNuke(false);else if(msg.action==='exitVehicle')coopBase.leaveVehicle(false);else if(msg.action==='gauntletPotion')gPotion();else if(msg.action==='tiltMagnet')tMagnet();else if(msg.action==='robotronEMP')rEMP();else if(typeof msg.action==='string'&&msg.action.startsWith('experiment-'))xAction(msg.action.slice(11));else if(typeof msg.action==='string'&&msg.action.startsWith('halo-'))hAction(msg.action.slice(5));});
  }else if(msg.t==='perk'&&!coop.running&&!coop.starting){
   if(typeof msg.perk!=='string'||!Object.hasOwn(STARTING_PERKS,msg.perk))return;
   if(q.perk!==msg.perk){q.perk=msg.perk;q.ready=false;coopRoster();}
  }else if(msg.t==='ready'&&!coop.running&&!coop.starting&&typeof msg.ready==='boolean'){q.ready=msg.ready;coopRoster();}
  else if(msg.t==='ping')coopSend(link,{t:'pong',at:msg.at});
  else if(msg.t==='bye'){q.forfeited=true;coopLinkClose(link);}
  return;
 }
 if(coop.role!=='client'||link!==coop.hostLink)return;
 if(msg.t==='reject'){
  const text=String(msg.text||'Cannot join this room.').slice(0,180);coopStatus(text,true);coopLinkClose(link,!coop.running);
  if(coop.running)coopWait('CONNECTION LOST',text+' Retrying automatically, or leave to return to solo play.');
  else{$('coopConnect').hidden=false;$('coopRoom').hidden=true;}return;
 }
 if(msg.t==='welcome'){
  if(msg.build!==COOP_BUILD||!Number.isInteger(msg.pid)||msg.pid<1||msg.pid>3)return;link.accepted=true;clearTimeout(link.timeout);clearTimeout(coop.reconnectTimer);coop.reconnectTimer=null;coop.hostRetry=0;coop.myId=msg.pid;coop.lastPacket=performance.now();
  $('coopRoomCode').textContent=coop.code;coopStatus('You are P'+(msg.pid+1)+'. Choose your starting perk, then select Ready.');$('coopConnect').hidden=true;$('coopRoom').hidden=false;
 }else if(!link.accepted)return;
 else if(msg.t==='lobby'){
  if(!Array.isArray(msg.players)||msg.players.length>4)return;
  if(!msg.running){coop.running=false;coop.players=msg.players.map(q=>({...q,name:coopSafeName(q.name),perk:cleanStartingPerk(q.perk)}));state.mode='lobby';coop.localMenu=null;audio.stopVoice();setOverlay('coopOverlay');$('coopWait').hidden=true;}
  coopLobbyUI();
 }else if(msg.t==='start'){coopBeginClient(msg.epoch);}
 else if(msg.t==='state')coopReceiveState(msg);
 else if(msg.t==='events'){if(Array.isArray(msg.events))coopReceiveEvents(msg.events.slice(0,128));}
 else if(msg.t==='pong'){if(Number.isFinite(msg.at))coop.ping=clamp(performance.now()-msg.at,0,3000);}
 else if(msg.t==='shutdown'){coop.running=false;coop.remoteMode='lost';coopLinkClose(link,true);state.mode='netwait';audio.stopVoice();audio.music(false);setOverlay(null);coopWait('HOST LEFT THE SHOW','The session has ended. Leave this game to host or join a new show.');}
}
function coopDisconnected(link){
 if(coop.role==='host'){
  const q=coop.players.find(q=>q.pid===link.pid);if(q){q.connected=false;q.input=coopBlankInput();q.inputAt=0;if(q.vehicle){abandonedRides.push({...q.vehicle,x:q.x,y:q.y,room:circuit.current});q.vehicle=null;q.r=10;}
   coopNotice(q.name+' disconnected.',6);if(coop.running)coopRescale();else coop.players=coop.players.filter(q=>q.connected);coopRoster();}
 }else if(coop.role==='client'){
  coop.lastPacket=0;coop.remoteMode='lost';clearInputs();state.mode=coop.running?'netwait':'lobby';audio.stopVoice();audio.music(false);
  if(coop.running)coopWait('CONNECTION LOST','Trying to reconnect. Keep this page open, or leave to return to solo play.');else coopStatus('Connection lost. Check the room code and relay settings.',true);
  coopRetryHost();
 }
}
function coopRescale(){const scale=coopHealthScale();for(const e of boss?[...enemies,boss]:enemies){if(e.dead||e.claimable)continue;const base=e.baseHp||e.maxHp/(e.hpScale||coop.health||1),ratio=clamp(e.hp/e.maxHp,0,1);e.baseHp=base;e.maxHp=base*scale;e.hp=e.maxHp*ratio;e.hpScale=scale;}coop.health=scale;}
function coopLobbyUI(){
 const connected=coop.players.filter(q=>q.connected);$('coopSeats').innerHTML=[0,1,2,3].map(id=>{const q=connected.find(q=>q.pid===id);return q?'<div class="coop-seat" style="--player-color:'+COOP_COLORS[id]+'"><i></i><b>P'+(id+1)+'</b><span>'+escapeHTML(q.name)+'<em class="coop-seat-perk">'+cleanStartingPerk(q.perk)+' / '+STARTING_PERKS[cleanStartingPerk(q.perk)].name+'</em></span><small>'+(id===0?'HOST':q.ready?'READY':'NOT READY')+'</small></div>':'<div class="coop-seat empty"><i></i>P'+(id+1)+'<small>OPEN SLOT</small></div>';}).join('');
 $('coopConnect').hidden=connected.length>0;$('coopRoom').hidden=connected.length===0;$('coopRoomCode').textContent=coop.code;
 $('coopStart').hidden=coop.role!=='host';$('coopReady').hidden=coop.role!=='client';const me=connected.find(q=>q.pid===coop.myId);
 $('coopPerk').value=cleanStartingPerk(me?.perk);$('coopPerk').disabled=!me||coop.running||coop.starting;
 $('coopPerkHint').textContent=STARTING_PERKS[cleanStartingPerk(me?.perk)].hint+' Themed rooms disable starting perks; earned sponsor stats stay.';
 $('coopReady').textContent=me?.ready?'READY / CLICK TO CANCEL':'READY';$('coopStart').disabled=connected.length<2||connected.some(q=>!q.ready);
 $('coopStart').textContent='START / '+connected.length+' PLAYERS';$('coopRule').textContent=coop.role==='host'?'Choose your perk and wait for every friend to select Ready.':'Choose your perk, then Ready. Changing your perk cancels Ready.';
 $('coopBack').textContent=connected.length?'LEAVE':'BACK';routeLobbySync();menuLobbySync();
}
function coopChoosePerk(perk){
 if(coop.running||coop.starting||typeof perk!=='string'||!Object.hasOwn(STARTING_PERKS,perk))return false;
 const me=coop.players.find(q=>q.pid===coop.myId&&q.connected);if(!me)return false;
 if(coop.role==='host'){me.perk=perk;coopRoster();return true;}
 if(coop.role==='client')return coopSend(coop.hostLink,{t:'perk',perk});
 return false;
}
function coopOpen(){if(coop.running)return;state.mode='lobby';clearInputs();audio.stopVoice();setOverlay('coopOverlay');$('coopWait').hidden=true;coopLobbyUI();$('coopName').focus({preventScroll:true});}
async function coopStartConnection(role){
 coopDisconnect(false);const session=coop.session;
 try{
  const options=coopReadOptions();if(!window.RTCPeerConnection&&!options.relay)throw Error('This browser needs private relay mode for online play. Solo play is still available.');
  const code=role==='host'?coopRandom(8):coopCode($('coopCode').value);
  if(code.length!==8)throw Error('Enter the eight-character room code from the host.');
  coop.options=options;coop.role=role;coop.code=code;coop.myId=role==='host'?0:-1;coop.closing=false;coop.signalToken=coopRandom(24);coop.peerId=role==='host'?'bmbp5-'+code:'bmbp5-guest-'+coopRandom(16);
  try{const key='bmbp5-session-'+code;coop.token=sessionStorage.getItem(key)||coopRandom(24);sessionStorage.setItem(key,coop.token);localStorage.setItem('bmbp5-name',coopSafeName($('coopName').value));}catch{coop.token=coopRandom(24);}
  coopStatus('Connecting to the room service…');$('coopHost').disabled=true;$('coopJoin').disabled=true;
  await coopSocket(coop.peerId);
  if(coop.session!==session||coop.role!==role)return;
  if(role==='host'){coop.players=[{pid:0,name:coopSafeName($('coopName').value),token:coop.token,connected:true,ready:true,perk:'A',lives:3,nukes:0,nukeCD:0}];coopLobbyUI();coopStatus('Share this code with up to three friends.');}
  else{coopStatus('Finding the host…');await coopConnectHost();}
 }catch(err){if(coop.session!==session)return;coopDisconnect(false);coopStatus(err.message,true);coopLobbyUI();}
 finally{if(coop.session===session){$('coopHost').disabled=false;$('coopJoin').disabled=false;}}
}
function coopFarewell(){if(coop.role==='host')coopBroadcast({t:'shutdown'});else if(coop.hostLink)coopSend(coop.hostLink,{t:'bye'});}
function coopDisconnect(toTitle=true){
 recordCheckpoint();records.run=null;
 coopResetPrediction();coopResetRemoteMotion();
 coop.closing=true;coop.session++;clearTimeout(coop.reconnectTimer);clearTimeout(coop.signalReconnectTimer);
 coop.reconnectTimer=coop.signalReconnectTimer=null;coop.hostRetry=coop.signalRetry=0;
 coopFarewell();
 for(const link of [...coop.links.values()])coopLinkClose(link,true);
 coop.cancelSocket?.();if(coop.ws){coop.ws.onclose=null;try{coop.ws.close();}catch{}coop.ws=null;}
 coop.role='solo';coop.running=false;coop.myId=0;coop.signalReady=false;coop.players=[];coop.pendingICE.clear();coop.events=[];coop.hostLink=null;coop.localMenu=null;coop.seenEpoch=-1;coop.notice='';coop.testInput=null;
 $('coopHost').disabled=false;$('coopJoin').disabled=false;$('coopWait').hidden=true;$('coopTeam').hidden=true;$('coopNotice').hidden=true;$('coopLeaveGame').hidden=true;$('continueBtn').disabled=false;$('againBtn').disabled=false;$('restartBtn').hidden=false;$('pauseHeading').textContent='BROADCAST PAUSED';if($('coopEndLeave'))$('coopEndLeave').hidden=true;audio.stopVoice();audio.music(false);
 if(toTitle){coopBase.resetRun(true);setOverlay('titleOverlay');$('startBtn').focus({preventScroll:true});updateHUD(true);}coop.closing=false;
}
function coopBack(){coopDisconnect(true);}
function coopMakePlayers(old){
 state.recordMode='coop';
 const template={...p,vehicle:null};coop.players=old.filter(q=>q.connected).map(q=>({...template,weaponSlots:[],giftBonus:{},bonuses:{},bonusCount:0,themeOriginal:null,record:recordRunProgress(),lifeMs:0,pid:q.pid,name:q.name,token:q.token,peer:q.peer,connected:true,ready:true,perk:cleanStartingPerk(q.perk),lives:3,nukes:cleanStartingPerk(q.perk)==='A'?dv('ability.wipeCapacity',1):0,nukeCD:0,pullCD:0,pullT:0,pullReadyT:0,invuln:4,deadT:0,outSince:null,outSerial:0,input:coopBlankInput(),inputAt:0,vehicle:null}));
 p=coop.players.find(q=>q.pid===coop.myId)||coop.players[0];state.teamSeats=coop.players.length;for(const k of coopPersonal)state[k]=p[k];coop.health=coopHealthScale();
}
function coopStartMatch(){
 if(coop.role!=='host'||coop.players.filter(q=>q.connected).length<2||coop.players.some(q=>q.connected&&!q.ready))return;
 const roster=coop.players.slice();coop.starting=true;coop.running=false;coopBase.startGame();if(state.mode==='perk')finishPerkSelection(cleanStartingPerk(roster.find(q=>q.pid===coop.myId)?.perk));coop.running=true;coop.starting=false;coop.runEpoch++;coop.frameSeq=0;coop.teamWipeT=0;coop.events=[];coop.eventSerial=0;coopMakePlayers(roster);arcadePositionContestants(0);coop.notice='';
 for(const link of coop.links.values()){link.seq=-1;link.action=-1;}
 coopBroadcast({t:'start',epoch:coop.runEpoch});coopBroadcast(coopSnapshot(true));coopEvent('voice',{name:'intro',force:true});$('coopLeaveGame').hidden=false;coopSave();updateHUD(true);
}
function coopBeginClient(epoch){
 if(coop.role!=='client')return;
 coopResetPrediction();coopResetRemoteMotion();
 if(coop.seenEpoch!==epoch){coop.running=false;coopBase.resetRun(false);state.perk='A';audio.resetVoice();audio.resetMusic();coop.inputSeq=0;coop.actionSeq=0;coop.lastEvent=0;coop.lastSnapshot=0;coop.seenEpoch=epoch;}
 coop.players=coop.players.map(q=>({...p,...q,x:480+(q.pid-1.5)*38,y:350,vehicle:null,perk:cleanStartingPerk(q.perk),lives:q.lives??3,nukes:cleanStartingPerk(q.perk)==='A'?1:0,nukeCD:0,pullCD:0,pullT:0,pullReadyT:0,deadT:0}));p=coop.players.find(q=>q.pid===coop.myId)||p;for(const k of coopPersonal)state[k]=p[k];coop.running=true;coop.runEpoch=epoch;coop.localMenu=null;coop.remoteMode='play';coop.lastPacket=performance.now();state.mode='play';setOverlay(null);$('coopWait').hidden=true;$('coopLeaveGame').hidden=false;audio.init();enterImmersive();canvas.focus({preventScroll:true});
}
function coopPackObject(q,omit=[]){const result={};for(const [key,value]of Object.entries(q)){if(key.startsWith('_')||omit.includes(key)||value instanceof Set||typeof value==='function')continue;if(typeof value==='number')result[key]=Math.round(value*1000)/1000;else result[key]=value;}return result;}
const COOP_FIELDS={
 enemies:'id type x y hp maxHp speed r value walk hit shootT tell aim heading dead spawn seed mineT burnT burnTick burnDmg claimRolled claimable claimT credited ramT lock hpScale baseHp gvx gvy geoAge geoDash geoTurn geoActive geoEat geoOwner geoTail gAge gPhase gPause gKind gKey gSource gAction gWindup gVX gVY gSummon tAge tPhase tOpen tPause tCarry tTell tAttack tOwner rAge rStun rDX rDY rMade rSpawnT rTarget rHuman hShield hShieldMax hRegenT hStun hAge hFear hReveal hNails hNailT hAction hTimer hRecover hAim hDashX hDashY hPhase hPhaseT hEnraged hPartner hDodgeCD hLeader hBurst hBurstT hGrenadeT hEvade xAge xPhase xPause xWeak xHeld xCapture xHitCD xCar xOpen xWindup xVX xVY'.split(' '),
 bullets:'x y vx vy angle type t r gHero hKind hWeapon hThrown weaponKind weaponLevel tBounces inkKind'.split(' '),enemyBullets:'x y vx vy type t r rAge rBounces rSpeed hKind hSpeed inkKind'.split(' '),
 pickups:'id type x y t max bob collected'.split(' '),flames:'x y vx vy t max size seed'.split(' '),particles:'x y vx vy t max c size gravity'.split(' ')
};
// The type stays at index 1; each enemy carries common fields plus its own room's fields.
const coopEnemyCommon=COOP_FIELDS.enemies.slice(0,COOP_FIELDS.enemies.indexOf('gvx'));
const COOP_ENEMY_FIELDS=Object.fromEntries([
 ['geometry','gvx','gAge'],['gauntlet','gAge','tAge'],['tilt','tAge','rAge'],['robotron','rAge','hShield'],['halo','hShield','xAge'],['experiment','xAge',null]
].map(([room,first,last])=>[room,[...coopEnemyCommon,...COOP_FIELDS.enemies.slice(COOP_FIELDS.enemies.indexOf(first),last?COOP_FIELDS.enemies.indexOf(last):undefined)]]));
function coopRowFields(fields,type){
 if(fields!==COOP_FIELDS.enemies)return fields;
 if(Object.hasOwn(X_SPECS,type))return COOP_ENEMY_FIELDS.experiment;
 if(Object.hasOwn(GEO_SPECS,type))return COOP_ENEMY_FIELDS.geometry;
 if(Object.hasOwn(G_SPECS,type))return COOP_ENEMY_FIELDS.gauntlet;
 if(Object.hasOwn(T_SPECS,type))return COOP_ENEMY_FIELDS.tilt;
 if(Object.hasOwn(R_SPECS,type))return COOP_ENEMY_FIELDS.robotron;
 if(Object.hasOwn(H_SPECS,type))return COOP_ENEMY_FIELDS.halo;
 return coopEnemyCommon;
}
function coopPackRows(rows,fields){return rows.map(q=>{const row=coopRowFields(fields,q.type).map(k=>typeof q[k]==='number'?Math.round(q[k]*100)/100:(q[k]??null));while(row.length&&row[row.length-1]===null)row.pop();return row;});}
function coopUnpackRows(rows,fields){return rows.map(row=>{const keys=coopRowFields(fields,row[1]),q={};for(let i=0;i<row.length;i++)q[keys[i]]=row[i];return q;});}
function coopSnapshot(full=false){
 coopSave();
 for(const q of coop.players)coopPrepareMotion(q);
 const omit=['token','peer','input','inputAt','forfeited'];
 const records=full||state.mode!=='play'||coop.frameSeq%10===0?omit:[...omit,'record'];
 // sentAt timestamps the completed pose, not a potentially delayed send callback.
 const msg={t:'state',seq:++coop.frameSeq,epoch:coop.runEpoch,sentAt:coop._poseAt??performance.now(),serverMode:state.mode,world:coopPackObject(state,['exitIdle']),players:coop.players.map(q=>coopPackObject(q,records)),
 circuit,room,doors:doors.map(d=>[d.open,d.timer,d.warn]),enemies:coopPackRows(enemies,COOP_FIELDS.enemies),boss,
 bullets:coopPackRows(bullets,COOP_FIELDS.bullets),enemyBullets:coopPackRows(enemyBullets,COOP_FIELDS.enemyBullets),pickups:coopPackRows(pickups,COOP_FIELDS.pickups),
 gifts:sponsorGifts,rides:abandonedRides,flames:coopPackRows(flames.slice(-80),COOP_FIELDS.flames),lines:shotLines,explosions:explosions.slice(-35),floaters:floaters.slice(-22),hazards,
 particles:coopPackRows(particles.slice(-85),COOP_FIELDS.particles),decals:decals.slice(-65),music:audio.track.currentTime||0};
 // Keep each unreliable SCTP message well below the 64 KiB receive limit.
 let str=JSON.stringify(msg),bytes=coopByteLength(str);
 if(bytes>57000){msg.particles=[];msg.flames=msg.flames.slice(-35);msg.decals=[];msg.floaters=msg.floaters.slice(-12);str=JSON.stringify(msg);bytes=coopByteLength(str);}
 if(bytes>62000){msg.particles=[];msg.flames=[];msg.decals=[];msg.floaters=[];str=JSON.stringify(msg);bytes=coopByteLength(str);}
 coop.packetBytes=bytes;return str;
}
// Remote presentation follows a short host-time buffer. Gameplay queries can
// still read the latest authoritative pose while x/y are used for drawing.
function coopAuthoritativePosition(q){return q?.pid===coop.myId?q:q?._coopMotionPose||q;}
function coopResetRemoteMotion(){
 for(const list of [coop.players,enemies,pickups,boss?[boss]:[]])for(const q of list){
  const pose=q._coopMotionPose;if(pose){q.x=pose.x;q.y=pose.y;delete q._coopMotionPose;}
 }
 coop._remoteMotion=null;
}
function coopMotionEntities(world){
 const result=[];
 const add=(q,kind,id,phase)=>{if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||!(Number.isFinite(id)||typeof id==='string'&&id.length<100))return;result.push({q,key:kind+':'+id,phase});};
 for(const q of world.players||[])if(q.pid!==coop.myId)add(q,'player',q.pid,[q.connected!==false,q.lives>0,q.deadT>0,q.vehicle?.type||'',q.rollT>0].join('/'));
 for(const q of world.enemies||[])add(q,'enemy',q.id,q.type+'/'+!!q.dead+'/'+!!q.claimable);
 for(const q of world.pickups||[])add(q,'pickup',q.id,q.type);
 if(world.boss)add(world.boss,'boss',world.boss.id??'house',(world.boss.type||'house')+'/'+!!world.boss.dead+'/'+world.boss.phase);
 return result;
}
function coopRememberMotion(msg,reset=false){
 if(!Number.isFinite(msg?.sentAt))return false;
 const now=performance.now(),at=msg.sentAt;
 if(reset)coopResetRemoteMotion();
 let motion=coop._remoteMotion;
 // Reordered packets cannot pull the display clock backwards. A long outage
 // discards old interpolation segments instead of showing a delayed catch-up.
 if(motion&&at<motion.latest)return false;
 // Pose-clock gaps and render backlog can grow while usable snapshots keep arriving.
 // Discard history only after actual arrival silence; live bursts retain the active segment.
 if(!motion||now-motion.arrived>750){
  const time=motion?Math.max(motion.time,at-100):at-100;
  motion=coop._remoteMotion={time,latest:at,arrived:now,elapsed:0,tracks:new Map()};
 }
 motion.latest=at;motion.arrived=now;motion.elapsed=0;
 const present=new Set();
 for(const {q,key,phase}of coopMotionEntities(msg)){
  present.add(key);let track=motion.tracks.get(key);const previous=track?.samples.at(-1);
  const jump=previous&&Math.hypot(q.x-previous.x,q.y-previous.y)>Math.max(90,(at-previous.at)*.8);
  if(!track||track.phase!==phase||jump)track={phase,samples:[]};
  const pose={x:q.x,y:q.y,at,key};q._coopMotionPose=pose;
  if(track.samples.at(-1)?.at===at)track.samples.pop();
  track.samples.push(pose);
  // Preserve both endpoints of the visible segment while bounding future samples.
  while(track.samples.length>2&&track.samples[1].at<=motion.time)track.samples.shift();
  while(track.samples.length>8)track.samples.splice(2,1);
  motion.tracks.set(key,track);
 }
 for(const key of motion.tracks.keys())if(!present.has(key))motion.tracks.delete(key);
 return true;
}
function coopInterpolateMotion(dt){
 const motion=coop._remoteMotion;if(!motion||coop.role!=='client'||!coop.running)return;
 const elapsed=clamp(Number.isFinite(dt)?dt:0,0,.25)*1000;motion.elapsed+=elapsed;
 const target=motion.latest+Math.min(100,motion.elapsed)-100;
 const rate=clamp(1+(target-motion.time-elapsed)/500,.9,1.15);
 motion.time=Math.min(motion.latest,motion.time+elapsed*rate);
 for(const {q,key}of coopMotionEntities({players:coop.players,enemies,pickups,boss})){
  const samples=motion.tracks.get(key)?.samples,raw=q._coopMotionPose;
  if(!samples?.length||!raw||raw.at!==samples.at(-1).at)continue;
  let before=samples[0],after=before;
  for(let i=1;i<samples.length;i++){after=samples[i];if(after.at>=motion.time)break;before=after;}
  const blend=after.at>before.at?clamp((motion.time-before.at)/(after.at-before.at),0,1):0;
  q.x=before.x+(after.x-before.x)*blend;q.y=before.y+(after.y-before.y)*blend;
 }
}
function coopInventoryValid(q){
 if(!q||typeof q!=='object')return false;
 if(q.weapon!==undefined&&!Object.hasOwn(WEAPONS,q.weapon))return false;
 const slots=q.weaponSlots,validSlots=slots===undefined||Array.isArray(slots)&&slots.length<=3&&new Set(slots.map(slot=>slot?.type)).size===slots.length&&slots.every(slot=>slot&&Object.hasOwn(WEAPONS,slot.type)&&slot.type!=='blaster'&&['t','max','fireT'].every(key=>Number.isFinite(slot[key])&&slot[key]>=0));
 const guns=q.hGuns,validGuns=!guns||Array.isArray(guns)&&guns.length>=1&&guns.length<=3&&guns.every(gun=>gun&&Object.hasOwn(H_GUNS,gun.id)&&Number.isFinite(gun.ammo)&&gun.ammo>=0&&(gun.level===undefined||Number.isInteger(gun.level)&&gun.level>=1&&gun.level<=3))&&Number.isInteger(q.hSlot)&&q.hSlot>=0&&q.hSlot<guns.length;
 const validRoll=['rollCD','rollT','rollAim'].every(k=>q[k]===undefined||Number.isFinite(q[k]))&&(q.rollCD===undefined||q.rollCD>=0&&q.rollCD<=TACTICAL_ROLL_COOLDOWN)&&(q.rollT===undefined||q.rollT>=0&&q.rollT<=TACTICAL_ROLL_SECONDS);
 const validOriginal=['inkOriginal','hOriginal','themeOriginal'].every(key=>{const original=q[key];return !original||typeof original==='object'&&!original.inkOriginal&&!original.hOriginal&&!original.themeOriginal&&Object.hasOwn(WEAPONS,original.weapon)&&coopInventoryValid(original);});
 const validGifts=q.giftBonus===undefined||q.giftBonus&&typeof q.giftBonus==='object'&&!Array.isArray(q.giftBonus)&&Object.entries(q.giftBonus).every(([key,value])=>Object.hasOwn(BOOSTS,key)&&Number.isInteger(value)&&value>=0&&value<=1000);
 const validBonuses=q.bonuses===undefined||q.bonuses&&typeof q.bonuses==='object'&&!Array.isArray(q.bonuses)&&Object.entries(q.bonuses).every(([key,value])=>Object.hasOwn(BOOSTS,key)&&Number.isFinite(value)&&value>=0&&value<=(key==='luck'?100:100000));
 const validCount=q.bonusCount===undefined||Number.isInteger(q.bonusCount)&&q.bonusCount>=0&&q.bonusCount<=100000;
 return validBonuses&&validCount&&validGifts&&validRoll&&validOriginal&&validSlots&&validGuns&&(q.weaponLevel===undefined||Number.isInteger(q.weaponLevel)&&q.weaponLevel>=1&&q.weaponLevel<=3);
}
// Guests must accept every world the host can legitimately produce: boss reinforcements spawn while
// hostileCount()<200 and claimable corpses stay in the array, so the enemy cap sits above that.
const COOP_LIMITS={enemies:240,bullets:800,enemyBullets:220,pickups:350,gifts:12,rides:12,flames:160,lines:24,explosions:60,floaters:40,hazards:40,particles:150,decals:140};
function coopReceiveState(msg){
 if(msg.epoch!==coop.runEpoch||!Number.isInteger(msg.seq)||msg.seq<=coop.lastSnapshot||!msg.world||!msg.circuit||!Array.isArray(msg.players)||msg.players.length<1||msg.players.length>4)return;
 if(!Number.isFinite(msg.sentAt)||coop._remoteMotion&&msg.sentAt<coop._remoteMotion.latest)return;
 if(!(ROOMS[msg.circuit.current]||SECRETS[msg.circuit.current])||msg.players.some(q=>!coopInventoryValid(q))||!xSnapshotValid(msg))return;
 const limits=COOP_LIMITS;
 for(const [key,max]of Object.entries(limits))if(!Array.isArray(msg[key])||msg[key].length>max)return;
 if(msg.gifts.some(gift=>!gift||!Object.hasOwn(BOOSTS,gift.type)||!Number.isInteger(gift.tier)||gift.tier<1||gift.tier>5||!msg.players.some(q=>q.pid===gift.owner)||!Number.isInteger(gift.index)||gift.index<0||gift.index>2||!['x','y','bob','lock'].every(k=>Number.isFinite(gift[k])))||new Set(msg.gifts.map(gift=>gift.owner+':'+gift.index)).size!==msg.gifts.length)return;
 for(const [key,fields]of Object.entries(COOP_FIELDS)){if(msg[key].some(row=>!Array.isArray(row)||row.length>coopRowFields(fields,row[1]).length||row.length<4))return;msg[key]=coopUnpackRows(msg[key],fields);}
 const mine=msg.players.find(q=>q.pid===coop.myId);if(!mine||!Number.isFinite(mine.x)||!Number.isFinite(mine.y)||!Object.hasOwn(WEAPONS,mine.weapon))return;
 if(coop.myId>0&&(!Number.isInteger(mine.motionEpoch)||mine.motionEpoch<1||!Number.isInteger(mine.motionAck)||mine.motionAck<0||mine.motionAck>2147483647))return;
 const changed=circuit.current!==msg.circuit.current||state.phase==='transition'&&msg.world.phase!=='transition',oldPlayers=coop.players;
 const oldLocal=coopLocal(),resetMotion=changed||coop.remoteMode!==msg.serverMode||oldLocal?.motionEpoch!==mine.motionEpoch;
 coopRememberMotion(msg,changed||coop.remoteMode!==msg.serverMode);
 coop.lastSnapshot=msg.seq;coop.lastPacket=performance.now();coop.stats.snapshots++;coop.remoteMode=msg.serverMode;
 const oldMode=state.mode;state={...msg.world};circuit=msg.circuit;room=msg.room;adaptivePrepare(room);
 coop.players=msg.players.map(q=>{q.name=coopSafeName(q.name);const old=oldPlayers.find(a=>a.pid===q.pid);
  if(q.record===undefined&&old?.record)q.record=old.record;
  return q;});
 p=coopLocal();for(const k of coopPersonal)state[k]=p[k];
 enemies=msg.enemies;boss=msg.boss;bullets=msg.bullets;enemyBullets=msg.enemyBullets;pickups=msg.pickups;
 sponsorGifts=msg.gifts;abandonedRides=msg.rides;flames=msg.flames;shotLines=msg.lines;explosions=msg.explosions;floaters=msg.floaters;hazards=msg.hazards;particles=msg.particles;decals=msg.decals;
 msg.doors?.forEach((d,i)=>{if(doors[i]){doors[i].open=d[0];doors[i].timer=d[1];doors[i].warn=d[2];}});
 coopReconcileMotion(p,oldLocal,resetMotion);coopInterpolateMotion(0);
 if(changed){makeFloor(room);paintRoomFloor();clearInputs();coop.lastLocalInput=coopBlankInput();}
 if(msg.serverMode==='end'&&!(coop.localMenu==='records'&&records.returnMode==='end'))coop.localMenu=null;
 if(coop.localMenu){state.mode=coop.localMenu;}else if(msg.serverMode==='play'){state.mode='play';if(oldMode!=='play'){setOverlay(null);$('coopWait').hidden=true;}}
 else if(msg.serverMode==='end'){state.mode='end';if(oldMode!=='end')coopEndUI();}
 else{state.mode='netwait';if(oldMode!=='netwait')setOverlay(null);coopWait('HOST PAUSED','The host opened a menu or map. Your team is safe until the host returns.');}
 if(coop.localMenu||state.mode==='play'||state.mode==='end')$('coopWait').hidden=true;
 recordObserveClient();
 if(!coop.localMenu&&state.mode==='play'&&Number.isFinite(msg.music)&&Math.abs(audio.track.currentTime-msg.music)>2)try{audio.track.currentTime=msg.music;}catch{}
}
function coopReceiveEvents(events){
 for(const e of events){if(!e||!Number.isInteger(e.id)||e.id<=coop.lastEvent)continue;coop.lastEvent=e.id;
  if(coop.localMenu||state.mode==='netwait')continue;
  if(e.type==='geoBurst'&&isGeoRoom()&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.radius)&&GEO_SPECS[e.shape])geoBurst(e.x,e.y,GEO_COLORS[e.shape],clamp(e.radius,10,100),e.shape,Number.isFinite(e.angle)?e.angle:0,e.seed>>>0,false);
  else if(e.type==='hSound'&&isHalo()&&[...Object.keys(H_GUNS),'overcharge','melee','reload'].includes(e.sound))hSound(e.sound,false);
  else if(e.type==='rEMP'&&isRobotron()&&Number.isFinite(e.x)&&Number.isFinite(e.y))rRing(e.x,e.y,'#9efffb',1000,.75,false);
  else if(e.type==='rRing'&&isRobotron()&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&/^#[0-9a-fA-F]{6}$/.test(e.color))rRing(e.x,e.y,e.color,clamp(e.radius||80,1,1000),clamp(e.life||.4,.05,3),false);
  else if(e.type==='hBurst'&&isHalo()&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&/^#[0-9a-fA-F]{6}$/.test(e.color))hBurst(e.x,e.y,e.color,clamp(e.power||1,.1,4),false);
  else if(e.type==='rBurst'&&isRobotron()&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&/^#[0-9a-fA-F]{6}$/.test(e.color))rBurst(e.x,e.y,e.color,clamp(e.power||1,.1,4),false);
  else if(e.type==='tBurst'&&isTilt()&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&/^#[0-9a-fA-F]{6}$/.test(e.color)){tBurst(e.x,e.y,e.color,clamp(e.power||1,.1,4),false);const bumper=T_BUMPERS.findIndex(s=>Math.abs(s.x-e.x)<2&&Math.abs(s.y-e.y)<2);if(bumper>=0)tLocal.bumperFlash[bumper]=.2;}
  else if(e.type==='gBurst'&&isGauntlet()&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&/^#[0-9a-fA-F]{6}$/.test(e.color))gBurst(e.x,e.y,e.color,clamp(e.power||1,.1,4),false);
  else if(e.type==='voice'&&typeof e.name==='string')audio.say(e.name,!!e.force);
  else if(e.type==='sound'&&typeof e.name==='string')audio.play(e.name);
  else if(e.type==='stopVoice')audio.stopVoice();
  else if(e.type==='notice'&&typeof e.text==='string')coopNotice(e.text.slice(0,150),4);
 }
}
function coopEndUI(){
 $('endEyebrow').textContent=state.win?'BROADCAST COMPLETE':'TEAM DOWN';$('endHeading').textContent=state.win?'YOU BROKE THE BANK.':'OFF THE AIR.';
 $('endScore').textContent=money(state.score);$('endKills').textContent=state.kills;$('endPrizes').textContent=state.prizes;$('endTime').textContent=timeString(state.t);
 $('endRankLabel').textContent='ONLINE TEAM';$('endRank').textContent=coop.players.filter(q=>q.connected).length+' PLAYERS';
 $('continueBtn').style.display=!state.win&&state.continues>0?'flex':'none';$('continueBtn').disabled=true;$('continueBtn').textContent='WAITING FOR HOST / '+state.continues+' CREDITS';
 $('againBtn').disabled=true;$('againBtn').textContent='HOST CONTROLS THE NEXT SHOW';$('endNote').textContent='The host can continue or return the team to the lobby.';
 setOverlay('endOverlay');
 let leave=$('coopEndLeave');if(!leave){leave=document.createElement('button');leave.id='coopEndLeave';leave.className='secondary coop-menu-link';leave.textContent='LEAVE ONLINE GAME';leave.onclick=()=>coopDisconnect(true);$('endNote').after(leave);}leave.hidden=false;
}
function coopWait(title,text){$('coopWaitTitle').textContent=title;$('coopWaitText').textContent=text;$('coopWait').hidden=false;}
function coopWireTick(){
 if(coop.role==='solo')return;const now=performance.now();
 if(coop.ws?.readyState===1&&now-coop.lastPing>4500){coop.ws.send(JSON.stringify({type:'HEARTBEAT'}));coop.lastPing=now;}
 if(coop.role==='host'){
  for(const link of [...coop.links.values()])if(link.accepted&&now-link.lastHeard>12000)coopLinkClose(link);
  if(coop.running){const packet=coopSnapshot();coopBroadcast(packet,true,coop.packetBytes);if(coop.events.length)coopBroadcast({t:'events',events:coop.events.splice(0,128)});}
 }else if(coop.hostLink?.accepted){
  if(now-(coop.lastProbe||0)>1000){coop.lastProbe=now;coopSend(coop.hostLink,{t:'ping',at:now});}
  if(coop.running){const prediction=coop.prediction;coopSend(coop.hostLink,{t:'input',seq:++coop.inputSeq,motionEpoch:prediction?.epoch,commands:(prediction?.pending||[]).map(q=>[q.seq,q.mx,q.my,q.angle,q.firing])},true);}
 }
}
function coopFrame(dt,elapsed=dt){
 if(!coop.running)return;
 if(coop.role==='client'){
  const now=performance.now();if(coop.lastPacket&&now-coop.lastPacket>3500&&state.mode==='play'){clearInputs();state.mode='netwait';coopWait('WAITING FOR THE HOST','No recent game update. Controls will return when the connection recovers.');}
  // Snapshot timestamps follow wall time, independently of the physics frame cap.
  coopInterpolateMotion(elapsed);
  if(state.mode==='play'){
   coop.lastLocalInput=document.hidden?coopBlankInput():coop.testInput||inputVector();
   if(p.lives>0&&p.deadT<=0&&state.phase!=='transition'&&!(state.freeze>0)&&!arcadeInputBlocked())coopCaptureMotion(dt,coop.lastLocalInput);
   if(coop.visualError){const decay=Math.exp(-dt*14);coop.visualError.x*=decay;coop.visualError.y*=decay;}
   for(const b of [...bullets,...enemyBullets]){b.x+=b.vx*dt;b.y+=b.vy*dt;}
   for(const b of flames){b.x+=b.vx*dt;b.y+=b.vy*dt;b.t=Math.max(0,b.t-dt);}
   for(const e of explosions)e.t=Math.min(e.max,e.t+dt);
   for(const q of shotLines)q.t=Math.max(0,q.t-dt);
   updateGeometryVisual(dt);if(isHalo())hFX(dt);if(isRobotron())rFX(dt);if(isTilt())tFXStep(dt);if(isGauntlet())gUpdateFX(dt);
  }else{coop.lastLocalInput=coopBlankInput();if(coop.localMenu&&coop.remoteMode==='play'&&p.lives>0&&p.deadT<=0&&!(state.freeze>0))coopCaptureMotion(dt,coop.lastLocalInput);}
 }
}
function coopPredict(dt,v,replay=false){
 if(arcadeInputBlocked())return 0;
 // The host advances roll time in updatePerkTimers before moving the player.
 if(startingPerksEnabled())p.rollT=Math.max(0,(p.rollT||0)-dt);
 const distance=coopPredictionWorld(()=>stepPlayerMovement(dt,v,{worldEffects:false}));
 if(replay)return distance;
 p.fireT=Math.max(0,p.fireT-dt);if(v.firing&&!(p.rollT>0)&&p.fireT<=0&&['combat','boss','intro','bossIntro'].includes(state.phase)){const gun=p.vehicle?VEHICLE_STATS[p.vehicle.type].gun:p.weapon;p.fireT=WEAPONS[gun].rate/(1+bonusValue('rate'))/specializationScale(gun);if(p.vehicle)p.vehicle.flash=.05;}
 return distance;
}
function coopAction(action){if(coop.role==='client'&&coop.running&&state.mode==='play')return coopSend(coop.hostLink,{t:'action',seq:++coop.actionSeq,action});return false;}
function coopDrawPlayer(q){
 const old=p,oldColor=C.cyan;p=q;C.cyan=COOP_COLORS[q.pid]||oldColor;
 ctx.save();drawUnit(q,'player');ctx.restore();
 const color=COOP_COLORS[q.pid],x=Math.round(q.x),y=Math.round(q.y),label='P'+(q.pid+1)+(q.pid===coop.myId?' / YOU':'');
 ring(x,y+12,20,color,1.5);pxText(label,x,y-(q.vehicle?51:43),1,color,'center');
 p=old;C.cyan=oldColor;
}
function coopUpdateTeam(){
 coopReviveHUD();
 if(!coop.running){hudHidden('coopTeam',true);return;}
 hudHidden('coopTeam',false);hudHTML('coopTeam',coop.players.filter(q=>q.connected).map(q=>'<span style="--player-color:'+COOP_COLORS[q.pid]+'"><b>P'+(q.pid+1)+'</b> '+(coopLife(q)>0?coopLife(q)+'♥':'OUT')+'</span>').join(''));
 let text='';if(coop.role==='host'&&coop.players.filter(q=>q.connected).length===1)text='FRIENDS DISCONNECTED / 1× ENEMY HP';
 if(state.mode==='play'&&coopLife(coopLocal())<=0)text='';
 if(state.mode==='play'&&portalList().length){const living=coopLiving(),ready=living.filter(q=>coopAtDoor(q)!==null);if(ready.length)text=ready.length+'/'+living.length+' AT EXIT / ALL SURVIVORS USE THE SAME DOOR';}
 if(coop.notice&&performance.now()<coop.noticeUntil)text=coop.notice;
 $('coopNotice').hidden=!text;$('coopNotice').textContent=text;
}
function coopAtDoor(q){return coopWith(q,()=>{const port=portalList().find(port=>doorReached(port.side));return port?port.side:null;});}
function coopReturnLobby(){
 if(coop.role!=='host')return;coop.running=false;coop.players=coop.players.filter(q=>q.connected).map(q=>({...q,ready:q.pid===0}));state.mode='lobby';clearInputs();audio.stopVoice();audio.music(false);setOverlay('coopOverlay');$('coopWait').hidden=true;coopRoster();coopStatus('The show is back in the lobby. Ready up for a new run.');
}
function coopSetupUI(){
 const defaults=window.BMBP_NETWORK_DEFAULTS;if(defaults&&typeof defaults.signal==='string'){$('coopSignal').value=defaults.signal;$('coopPrivateRelay').checked=!!defaults.relay;}
 try{$('coopName').value=localStorage.getItem('bmbp5-name')||'Contestant';}catch{$('coopName').value='Contestant';}
 $('coopOpen').onclick=coopOpen;$('coopHost').onclick=()=>{audio.init();coopStartConnection('host');};$('coopJoin').onclick=()=>{audio.init();coopStartConnection('client');};
 $('coopBack').onclick=coopBack;$('coopLeave').onclick=()=>coopDisconnect(true);$('coopLeaveGame').onclick=()=>coopDisconnect(true);$('coopWaitLeave').onclick=()=>coopDisconnect(true);
 $('coopPerk').onchange=e=>{if(!coopChoosePerk(e.target.value))coopLobbyUI();};
 $('coopStart').onclick=coopStartMatch;$('coopReady').onclick=()=>{const q=coop.players.find(q=>q.pid===coop.myId);if(q)coopSend(coop.hostLink,{t:'ready',ready:!q.ready});};
 $('coopCode').oninput=e=>{e.target.value=coopCode(e.target.value);};
 $('coopCopy').onclick=async()=>{try{await navigator.clipboard.writeText(coop.code);coopStatus('Room code copied. Send it to your friends.');}catch{coopStatus('Room code: '+coop.code+'. Select and copy the code.');}};
 setInterval(coopWireTick,50);
 window.addEventListener('pagehide',()=>{coopFarewell();});
}
// PLAYER RECORDS. Per-browser counters only increase. Cloud retries merge by maximum
// per stream, then sum distinct streams: no double counting or last-writer data loss.
const RECORD_SUM=['runs','wins','aliveMs','deaths','kills','shots','pickups','wipes','vehicles','gifts','continues','prizeValue','winnings','distance'];
const RECORD_MAX=['bestSolo','bestCoop','longestLifeMs','bestChain'];
const RECORD_KEY='bmbp-records-v1';
const recordUUID=()=>typeof crypto.randomUUID==='function'?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(Number(c)^crypto.getRandomValues(new Uint8Array(1))[0]&15>>Number(c)/4).toString(16));
const recordIdOK=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
const recordNumber=n=>Number.isFinite(n)?Math.floor(clamp(n,0,9e12)):0;
const recordAwards=[
 {id:'firstPrize',name:'A fabulous prize!',detail:'Pick up your first merchandise prize.',goal:1,value:r=>Object.values(r.prizes).reduce((a,b)=>a+b,0)},
 {id:'toast',name:'Breakfast club',detail:'Take home 10 toasters.',goal:10,value:r=>r.prizes.toaster},
 {id:'car',name:'A brand new car!',detail:'Find the rare car prize.',goal:1,value:r=>r.prizes.car},
 {id:'home',name:'House furnished',detail:'Collect a dishwasher, fridge, and couch.',goal:3,value:r=>['dishwasher','fridge','couch'].filter(k=>r.prizes[k]>0).length},
 {id:'collector',name:'Everything must go',detail:'Find all 12 merchandise prizes.',goal:12,value:r=>Object.values(r.prizes).filter(n=>n>0).length},
 {id:'kills',name:'Ratings through the roof',detail:'Kill 1,000 enemies.',goal:1000,value:r=>r.stats.kills},
 {id:'deaths',name:'Still under warranty',detail:'Lose 25 lives. Keep coming back.',goal:25,value:r=>r.stats.deaths},
 {id:'airtime',name:'Regular programming',detail:'Spend 30 minutes alive on air.',goal:1800000,value:r=>r.stats.aliveMs},
 {id:'survivor',name:'Uninterrupted broadcast',detail:'Stay alive for 3 minutes in one life.',goal:180000,value:r=>r.stats.longestLifeMs},
 {id:'secret',name:'Backstage pass',detail:'Discover 3 different secret rooms.',goal:3,value:r=>Object.values(r.secrets).filter(Boolean).length},
 {id:'driver',name:'Company car',detail:'Board 10 enemy vehicles.',goal:10,value:r=>r.stats.vehicles},
 {id:'winner',name:'You broke the bank',detail:'Cash out after beating the House.',goal:1,value:r=>r.stats.wins}
];
function recordEmpty(){return{stats:Object.fromEntries([...RECORD_SUM,...RECORD_MAX].map(k=>[k,0])),prizes:{},rooms:{},secrets:{},achievements:{}};}
function recordClean(value){
 const result=recordEmpty();if(!value||typeof value!=='object')return result;
 const allowed={stats:[...RECORD_SUM,...RECORD_MAX],prizes:Object.keys(PRIZES),rooms:[...Object.keys(ROOMS),...Object.keys(SECRETS)],secrets:Object.keys(SECRETS),achievements:recordAwards.map(a=>a.id)};
 for(const [section,keys]of Object.entries(allowed))for(const key of keys)result[section][key]=Math.min(['rooms','secrets','achievements'].includes(section)?1:9e12,recordNumber(value[section]?.[key]));
 return result;
}
function recordMerge(a,b){const merged=recordClean(a),next=recordClean(b);for(const section of Object.keys(merged))for(const key of Object.keys(next[section]))merged[section][key]=Math.max(merged[section][key]||0,next[section][key]);return merged;}
const records={rows:{},streams:{},acks:{},teams:{},teamAcks:{},user:null,profile:null,client:null,initPromise:null,busy:false,epoch:0,run:null,tab:'stats',returnMode:'title',focus:null,storageOK:true,renderSignature:'',observedEnd:'',status:'Progress saves on this device.',error:false,boardRequest:0};
// A team show is one shared result. Every contestant who played it sends their own
// membership, so a board row can never name somebody who was not there.
const RECORD_TEAM_LIMIT=40;
function recordTeamClean(value){
 const result={};if(!value||typeof value!=='object')return result;
 for(const [id,entry]of Object.entries(value)){
  if(Object.keys(result).length>=RECORD_TEAM_LIMIT)break;
  if(!recordIdOK(id)||!entry||typeof entry!=='object')continue;
  const score=recordNumber(entry.score),seats=Math.floor(clamp(recordNumber(entry.seats),2,4));
  if(score>0)result[id]={score,seats,won:!!entry.won};
 }
 return result;
}
function recordTeamMerge(a,b){
 const merged=recordTeamClean(a);
 for(const [id,entry]of Object.entries(recordTeamClean(b))){
  const old=merged[id];
  merged[id]=old?{score:Math.max(old.score,entry.score),seats:Math.max(old.seats,entry.seats),won:old.won||entry.won}:entry;
 }
 const ids=Object.keys(merged);
 for(const id of ids.slice(0,Math.max(0,ids.length-RECORD_TEAM_LIMIT)))delete merged[id];
 return merged;
}
function recordTeamRun(){
 if(state.recordMode!=='coop'||!(state.teamSeats>=2))return;
 const id=state.recordId,score=recordNumber(state.score);
 if(!recordIdOK(id)||score<=0)return;
 records.teams=recordTeamMerge(records.teams,{[id]:{score,seats:state.teamSeats,won:!!state.win}});
}
function recordRead(){
 try{
  const saved=JSON.parse(localStorage.getItem(RECORD_KEY)||'{}');
  if(!saved||saved.version!==1||!saved.rows||typeof saved.rows!=='object')return;
  records.teams=recordTeamMerge(records.teams,saved.teams);
  for(const [id,row]of Object.entries(saved.rows)){
   if(!recordIdOK(id)||!row||!(row.owner==='guest'||recordIdOK(row.owner)))continue;
   const old=records.rows[id];
   records.rows[id]={owner:old?.owner&&old.owner!=='guest'?old.owner:row.owner,progress:recordMerge(old?.progress,row.progress)};
  }
 }catch{records.storageOK=false;}
}
function recordPersist(){
 recordRead();try{localStorage.setItem(RECORD_KEY,JSON.stringify({version:1,rows:records.rows,teams:records.teams}));records.storageOK=true;}catch{records.storageOK=false;}
}
function recordOwner(){return records.user?.id||'guest';}
function recordStream(){
 const owner=recordOwner();let id=records.streams[owner];
 if(!id||records.rows[id]?.owner!==owner){id=recordUUID();records.streams[owner]=id;records.rows[id]={owner,progress:recordEmpty()};}
 return id;
}
function recordTotals(owner=recordOwner()){
 const total=recordEmpty();
 for(const row of Object.values(records.rows))if(row.owner===owner){
  const data=recordClean(row.progress);
  for(const key of RECORD_SUM)total.stats[key]+=data.stats[key];
  for(const key of RECORD_MAX)total.stats[key]=Math.max(total.stats[key],data.stats[key]);
  for(const [key,n]of Object.entries(data.prizes))total.prizes[key]=(total.prizes[key]||0)+n;
  for(const section of ['rooms','secrets','achievements'])for(const [key,n]of Object.entries(data[section]))total[section][key]=Math.max(total[section][key]||0,n);
 }
 return recordClean(total);
}
function recordRunProgress(){const data=recordEmpty();data.stats.runs=1;return data;}
function recordBegin(){
 if(geoPractice||dev.active||roomEditor.test){records.run=null;p.record=null;return;}
 p.record=recordRunProgress();p.lifeMs=0;state.recordId=recordUUID();state.recordMode=coop.starting||coop.role==='host'?'coop':'solo';state.teamSeats=0;
 records.run=coop.role==='client'?null:{id:state.recordId,device:recordStream(),last:recordEmpty()};
 if(records.run)recordCheckpoint();
}
function recordPlayer(pid){return coop.running?coop.players.find(q=>q.pid===pid)||p:p;}
function recordBump(key,n=1,q=p){if(state.mode==='play'&&q?.record)q.record.stats[key]=(q.record.stats[key]||0)+n;}
function recordTeamSet(section,key){if(state.mode!=='play')return;for(const q of coop.running?coop.players.filter(q=>q.connected):[p])if(q.record)q.record[section][key]=1;}
function recordAlive(dt){
 if(state.mode!=='play'||!p.record||p.deadT>0||state.lives<=0)return;
 const ms=dt*1000;p.lifeMs=(p.lifeMs||0)+ms;recordBump('aliveMs',ms);
 p.record.stats.longestLifeMs=Math.max(p.record.stats.longestLifeMs,p.lifeMs);
}
function recordCheckpoint(){if(dev.active||state?.devTest)return;
 if(!records.run||!state?.recordId||state.recordId!==records.run.id)return;
 const q=coop.running?coopLocal():p;if(!q?.record)return;
 recordRead();const row=records.rows[records.run.device];if(!row)return;
 const now=recordClean(q.record),before=records.run.last;
 now.stats.winnings=recordNumber(state.score);now.stats[state.recordMode==='coop'?'bestCoop':'bestSolo']=recordNumber(state.score);
 now.stats.continues=recordNumber(state.usedContinues);now.stats.wins=state.win?1:0;
 // Counters use a per-run baseline, so continues, repeated endings and saves are idempotent.
 for(const key of RECORD_SUM)row.progress.stats[key]=(row.progress.stats[key]||0)+Math.max(0,now.stats[key]-before.stats[key]);
 for(const key of RECORD_MAX)row.progress.stats[key]=Math.max(row.progress.stats[key]||0,now.stats[key]);
 for(const [key,n]of Object.entries(now.prizes))row.progress.prizes[key]=(row.progress.prizes[key]||0)+Math.max(0,n-(before.prizes[key]||0));
 for(const section of ['rooms','secrets'])for(const [key,n]of Object.entries(now[section]))row.progress[section][key]=Math.max(row.progress[section][key]||0,n);
 records.run.last=recordMerge(before,now);
 if(state.mode==='end')recordTeamRun();
 const total=recordTotals(row.owner),unlocked=[];
 for(const award of recordAwards)if(!total.achievements[award.id]&&(award.value(total)||0)>=award.goal){row.progress.achievements[award.id]=1;unlocked.push(award.name);}
 recordPersist();
 if(unlocked.length&&state.mode==='play'){
  $('recordToast').innerHTML='<b>ACHIEVEMENT UNLOCKED</b>'+escapeHTML(unlocked[0])+(unlocked.length>1?' + '+(unlocked.length-1)+' more':'');
  $('recordToast').hidden=false;clearTimeout(records.toastTimer);records.toastTimer=setTimeout(()=>$('recordToast').hidden=true,4500);
 }
}
function recordObserveClient(){
 if(!recordIdOK(state.recordId)||!coopLocal()?.record)return;
 if(!records.run||records.run.id!==state.recordId)records.run={id:state.recordId,device:recordStream(),last:recordEmpty()};
 const endKey=state.mode==='end'?state.recordId+':'+(state.usedContinues||0):'';if(endKey&&records.observedEnd!==endKey){records.observedEnd=endKey;recordCheckpoint();void recordSync();}
}
function recordDuration(ms){const seconds=Math.floor(ms/1000),hours=Math.floor(seconds/3600);return hours?hours+'h '+Math.floor(seconds%3600/60)+'m':Math.floor(seconds/60)+'m '+seconds%60+'s';}
function recordStatus(text,error=false){records.status=text;records.error=error;recordRenderAccount();}
function recordRenderAccount(){
 $('recordIdentity').textContent=records.user?(records.profile?.arcade_name||'SIGNED-IN CONTESTANT'):'LOCAL CONTESTANT';
 $('recordSync').textContent=records.storageOK?records.status:'Browser storage is unavailable. Progress lasts only for this open page.';
 $('googleLogin').hidden=!!records.user;$('googleLogin').disabled=!records.client||records.busy;
 $('googleLogout').hidden=!records.user;$('googleLogout').disabled=records.busy;
 $('recordRetry').hidden=!records.error;$('recordProfile').hidden=!records.user;
 menuPassSync();
 $('recordPrivacy').textContent=records.user?'Only your chosen arcade name and best scores are public when you join the leaderboard. Google details stay private.':records.returnMode==='pause'?'Sign-in returns to the title screen. This run’s stats are saved before you leave.':'Sign in to carry your stats, collection, and achievements between devices.';
}
function recordRender(){
 recordRead();recordRenderAccount();const data=recordTotals(),s=data.stats,n=v=>Math.floor(v||0).toLocaleString('en-US');
 const groups=[
  ['SHOW HISTORY',[['Shows started',n(s.runs)],['House victories',n(s.wins)],['Longest life',recordDuration(s.longestLifeMs)],['Continues used',n(s.continues)]]],
  ['COMBAT',[['Shots fired',n(s.shots)],['Best kill chain',n(s.bestChain)],['Screen wipes used',n(s.wipes)],['Vehicles boarded',n(s.vehicles)],['Distance travelled',n(s.distance)+' px']]],
  ['WINNINGS + PRIZES',[['Best solo show',money(s.bestSolo)],['Best co-op team show',money(s.bestCoop)],['Lifetime winnings',money(s.winnings)],['Prize shelf value',money(s.prizeValue)],['Toasters taken home',n(data.prizes.toaster)]]],
  ['CIRCUIT PROGRESS',[['Levels cleared',CIRCUIT_ROUTE.filter(id=>data.rooms[id]).length+' / '+CIRCUIT_ROUTE.length],['Secrets discovered',CIRCUIT_ROUTE.filter(id=>data.secrets[ROOMS[id].secret]).length+' / '+CIRCUIT_ROUTE.length],['Pickups grabbed',n(s.pickups)],['Sponsor gifts chosen',n(s.gifts)]]]
 ];
 const signature=JSON.stringify(data);if(records.renderSignature!==signature){records.renderSignature=signature;$('recordStats').innerHTML='<div class="record-hero">'+[['TIME ALIVE',recordDuration(s.aliveMs)],['TIMES KILLED',n(s.deaths)],['ENEMIES KILLED',n(s.kills)],['PRIZE TYPES',Object.values(data.prizes).filter(v=>v>0).length+' / 12']].map(([label,value])=>'<div><b>'+value+'</b><span>'+label+'</span></div>').join('')+'</div><div class="menu-record-groups">'+groups.map(([title,stats])=>'<section><h3 class="menu-panel-title">'+title+'</h3><dl class="record-stat-list">'+stats.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl></section>').join('')+'</div><details class="menu-details"><summary>How stats are counted</summary><p>Stats count active play, including co-op. Kills, lives, shots and pickups are yours; winnings, room discoveries and kill chains are shared in co-op. Menus, time waiting to respawn and the title demo do not add time alive. Boarding a vehicle counts separately from killing it.</p></details>';
 $('recordPrizes').innerHTML=Object.entries(PRIZES).map(([key,prize])=>'<article class="record-prize '+(prize.rare?'rare ':'')+(data.prizes[key]?'':'uncollected')+'"><img alt="" src="'+ICONS[key].toDataURL()+'"><h3>'+escapeHTML(prize.name)+'</h3><p>'+money(prize.value)+' each</p>'+(prize.rare?'<span class="prize-tag">RARE · 1% OF PRIZE DROPS</span>':'')+'<strong>'+(data.prizes[key]?n(data.prizes[key])+' COLLECTED':'NOT FOUND YET')+'</strong></article>').join('');
 $('recordAchievements').innerHTML=recordAwards.map(award=>{const value=award.value(data)||0,done=!!data.achievements[award.id]||value>=award.goal;return'<article class="record-achievement '+(done?'unlocked':'')+'"><h3>'+escapeHTML(award.name)+'</h3><p>'+award.detail+'</p><progress aria-label="'+escapeHTML(award.name)+'" max="'+award.goal+'" value="'+Math.min(award.goal,value)+'"></progress><p><strong>'+(done?'UNLOCKED':Math.min(100,Math.floor(value/award.goal*100))+'% COMPLETE')+'</strong></p></article>';}).join('');}
 for(const [tab,id]of Object.entries({stats:'recordStats',prizes:'recordPrizes',achievements:'recordAchievements',leaderboard:'recordLeaderboard',account:'recordAccount'}))if($(id))$(id).hidden=records.tab!==tab;
 for(const button of document.querySelectorAll('[data-record-tab]'))button.setAttribute('aria-pressed',String(button.dataset.recordTab===records.tab));
 const accountTab=$('recordAccountTab');if(accountTab){accountTab.classList.toggle('menu-needs-attention',!!records.error);accountTab.title=records.error?'Account: cloud sync needs attention':'Account and cloud saves';}
 $('recordFootnote').textContent=coop.running&&coop.role==='client'?'Your team is still playing while this record is open.': 'Lifetime stats, discoveries, and achievements survive new runs. Sponsor boosts last for their current run.';
}
function openRecords(){
 if(!['title','pause','end','play'].includes(state.mode))return;
 recordCheckpoint();records.returnMode=state.mode;records.focus=document.activeElement;
 if(coop.running&&coop.role==='client')coop.localMenu='records';
 state.mode='records';clearInputs();audio.stopVoice();setOverlay('recordsOverlay');recordRender();$('recordsClose').focus({preventScroll:true});
 void recordSync();if(records.tab==='leaderboard')void recordBoard();
}
function closeRecords(){
 if(state.mode!=='records')return;const mode=records.returnMode;
 if(coop.running&&coop.role==='client'){coop.localMenu=mode==='pause'?'pause':null;state.mode=coop.remoteMode==='end'?'end':mode;}else state.mode=mode;
 clearInputs();setOverlay(state.mode==='title'?'titleOverlay':state.mode==='pause'?'pauseOverlay':state.mode==='end'?'endOverlay':null);
 (records.focus?.isConnected?records.focus:canvas).focus({preventScroll:true});updateHUD(true);
}
async function recordInit(){
 if(records.initPromise)return records.initPromise;
 records.initPromise=(async()=>{
  if(location.protocol==='file:'){recordStatus('Offline copy · your record saves here. Google sign-in is available on the hosted game.');return;}
  try{
   const response=await fetch('/cloud-config.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!response.ok)throw new Error('config');
   const config=await response.json();if(!config.enabled){recordStatus('Your record saves here. Google sign-in is not connected on this copy yet.');return;}
   const {createClient}=await import('/cloud-client.js');
   records.client=createClient(config.url,config.key,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true},global:{fetch:(url,options={})=>fetch(url,{...options,signal:options.signal||AbortSignal.timeout(12000)})}});
   records.client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>{void recordAuth(session);},0);});
   const {data,error}=await records.client.auth.getSession();if(error)throw error;await recordAuth(data.session);
   if(new URL(location.href).searchParams.has('code')){const clean=new URL(location.href);clean.searchParams.delete('code');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
  }catch{recordStatus('Could not connect to player records. Your progress is kept here; retry when online.',true);records.initPromise=null;}
 })();return records.initPromise;
}
async function recordAuth(session){
 const user=session?.user||null;if(records.user?.id===user?.id){if(!user)recordRenderAccount();return;}
 recordCheckpoint();records.epoch++;records.user=user;records.profile=null;records.acks={};
 if(user){
  recordRead();for(const row of Object.values(records.rows))if(row.owner==='guest')row.owner=user.id;
  recordPersist();recordStatus('Signed in · syncing your player record…');
  await recordSync();
  try{if(sessionStorage.getItem('bmbp-open-record')){sessionStorage.removeItem('bmbp-open-record');if(state.mode==='title')openRecords();}}catch{}
 }else recordStatus('Signed out · new runs save as a local contestant.');
 if(state.mode==='records')recordRender();
}
async function recordFetchDevices(owner){
 const rows=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await records.client.from('bmbp_devices').select('device_id,progress').eq('player_id',owner).order('device_id').range(offset,offset+499);
  if(error)return{data:null,error};rows.push(...data);if(data.length<500)return{data:rows,error:null};
 }
}
async function recordSync(){
 if(!records.client||!records.user||records.busy)return;
 records.busy=true;recordRenderAccount();const epoch=records.epoch,owner=records.user.id;
 try{
  recordCheckpoint();
  const [{data:remote,error},{data:profiles,error:profileError}]=await Promise.all([
   recordFetchDevices(owner),
   records.client.from('bmbp_players').select('arcade_name,listed').eq('id',owner)
  ]);
  if(error||profileError)throw error||profileError;if(epoch!==records.epoch)return;
  for(const row of remote||[]){if(!recordIdOK(row.device_id))continue;const clean=recordClean(row.progress);records.acks[row.device_id]=JSON.stringify(clean);records.rows[row.device_id]={owner,progress:recordMerge(records.rows[row.device_id]?.progress,clean)};}
  records.profile=profiles?.[0]||null;
  for(const [id,row]of Object.entries(records.rows)){
   if(row.owner!==owner)continue;const payload=recordClean(row.progress),signature=JSON.stringify(payload);
   if(signature===records.acks[id])continue;if(epoch!==records.epoch)return;
   const {data,error}=await records.client.rpc('bmbp_save_progress',{expected_player:owner,device:id,progress:payload});
   if(error)throw error;if(epoch!==records.epoch)return;
   records.rows[id]={owner,progress:recordMerge(records.rows[id]?.progress,data)};records.acks[id]=JSON.stringify(recordClean(data));
  }
  for(const [id,entry]of Object.entries(records.teams)){
   const signature=JSON.stringify(entry);if(records.teamAcks[id]===signature)continue;
   if(epoch!==records.epoch)return;
   const {error:teamError}=await records.client.rpc('bmbp_save_team_run',{expected_player:owner,run:id,score:entry.score,players:entry.seats,won:entry.won});
   if(teamError)throw teamError;if(epoch!==records.epoch)return;
   records.teamAcks[id]=signature;
  }
  if(!records.profile)records.profile={arcade_name:'CONTESTANT '+owner.slice(0,4).toUpperCase(),listed:false};
  if(document.activeElement!==$('recordName'))$('recordName').value=records.profile.arcade_name;
  if(document.activeElement!==$('recordPublic'))$('recordPublic').checked=records.profile.listed;
  recordPersist();recordStatus('Cloud record synced · offline play will sync when you return.');
 }catch{if(epoch===records.epoch)recordStatus('Sync is waiting. Your progress is kept here; retry when online.',true);}
 finally{records.busy=false;recordRenderAccount();if(state.mode==='records')recordRender();if(epoch!==records.epoch&&records.user)void recordSync();}
}
async function recordLogin(){
 if(!records.client)return;recordCheckpoint();recordPersist();
 try{
  sessionStorage.setItem('bmbp-open-record','1');
  const {error}=await records.client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,scopes:'openid email profile'}});
  if(error)throw error;
 }catch{recordStatus('Google sign-in did not start. Retry when you are online.',true);}
}
async function recordLogout(){
 recordCheckpoint();await recordSync();
 const {error}=await records.client.auth.signOut({scope:'local'});
 if(error){recordStatus('Could not sign out. Try again.',true);return;}await recordAuth(null);
}
async function recordSaveProfile(event){
 event.preventDefault();if(!records.user||!records.client)return;
 const name=$('recordName').value.trim();if(!/^[A-Za-z0-9 _.-]{2,20}$/.test(name)){recordStatus('Choose 2–20 letters, numbers, spaces, dots, dashes, or underscores.',true);return;}
 const epoch=records.epoch,{data,error}=await records.client.rpc('bmbp_set_profile',{expected_player:records.user.id,arcade_name:name,listed:$('recordPublic').checked});
 if(epoch!==records.epoch)return;if(error){recordStatus('Your arcade name could not be saved. Try again.',true);return;}
 records.profile=data;recordStatus('Arcade name saved. '+(data.listed?'Your best scores are on the leaderboard.':'Your scores are private.'));recordRender();if(records.tab==='leaderboard')void recordBoard();
}
async function recordJoinBoard(){
 if(!records.client||!records.user||!records.profile)return;
 const {data,error}=await records.client.rpc('bmbp_set_profile',{expected_player:records.user.id,arcade_name:records.profile.arcade_name,listed:true});
 if(error){recordStatus('Your name could not be added. Try again.',true);return;}
 records.profile=data;recordStatus('You are on the leaderboard. Team shows you played now name you.');
 recordRender();void recordBoard();
}
async function recordBoard(){
 const request=++records.boardRequest,mode=$('recordBoardMode').value,team=mode==='coop';$('recordBoardRows').textContent='';
 $('recordBoardWho').textContent=team?'TEAM':'CONTESTANT';
 $('recordBoardNote').textContent=team
  ?'One row for each team’s best show, naming the contestants who played it. A teammate who keeps their scores private is counted but never named. Continues are allowed.'
  :'One best score per contestant. Continues are allowed.';
 $('recordBoardJoin').hidden=!(records.user&&records.profile&&!records.profile.listed);
 if(!records.client){
  const best=recordTotals().stats[team?'bestCoop':'bestSolo'];
  $('recordBoardStatus').textContent='The global leaderboard is not connected on this copy yet. '+(best?'Your local best is below.':'Play a show to set your first local score.');
  if(best)$('recordBoardRows').innerHTML='<tr><td>—</td><td>'+(team?'YOUR TEAM · THIS DEVICE':'YOU · THIS DEVICE')+'</td><td>'+money(best)+'</td></tr>';return;
 }
 $('recordBoardStatus').textContent='Tuning in to the leaderboard…';
 try{
  const {data,error}=await records.client.rpc('bmbp_leaderboard',{board:mode});if(error)throw error;if(request!==records.boardRequest)return;
  const rows=Array.isArray(data)?data:[];
  $('recordBoardStatus').textContent=rows.length?(team?'Top 50 team shows · all time':'Top 50 contestants · all time')
   :team?'No team shows on this board yet. Play a show with friends and set the first one.'
   :'No scores on this board yet. Join the leaderboard and set the first one.';
  $('recordBoardRows').innerHTML=rows.map(row=>'<tr class="'+(row.is_you?'record-me':'')+'"><td>'+recordNumber(row.rank)+'</td><td>'+escapeHTML(row.arcade_name)+(row.is_you?' · YOU':'')+'</td><td>'+money(recordNumber(row.score))+'</td></tr>').join('');
 }catch{if(request===records.boardRequest)$('recordBoardStatus').textContent='The leaderboard is unavailable right now. Try Refresh when you are online.';}
}
function recordSetup(){
 recordRead();
 if(!Object.keys(records.rows).length&&best>0){const id=recordStream();records.rows[id].progress.stats.bestSolo=best;recordPersist();}
 for(const [parent,id]of [['.title-card','titleRecords'],['#pauseOverlay .modal-card','pauseRecords'],['#endOverlay .modal-card','endRecords']]){
  const button=document.createElement('button');button.id=id;button.className='secondary record-launch';button.textContent='PLAYER RECORD + LEADERBOARD';button.addEventListener('click',openRecords);
  const target=document.querySelector(parent);target.insertBefore(button,target.querySelector('.card-bottom')||target.querySelector('#restartBtn')||target.querySelector('#endNote'));
 }
 const toast=document.createElement('div');toast.id='recordToast';toast.className='record-toast';toast.hidden=true;toast.setAttribute('role','status');document.querySelector('.screen-wrap').append(toast);
 $('recordsClose').onclick=closeRecords;$('googleLogin').onclick=()=>{void recordLogin();};$('googleLogout').onclick=()=>{void recordLogout().catch(()=>recordStatus('Could not sign out. Try again.',true));};
 $('recordProfile').onsubmit=event=>{void recordSaveProfile(event).catch(()=>recordStatus('Profile could not be saved. Try again.',true));};
 $('recordRetry').onclick=()=>{if(records.client)void recordSync();else void recordInit();};
 for(const button of document.querySelectorAll('[data-record-tab]'))button.onclick=()=>{recordCheckpoint();records.tab=button.dataset.recordTab;recordRender();if(records.tab==='leaderboard')void recordBoard();};
 $('recordBoardRefresh').onclick=()=>{void recordBoard();};$('recordBoardMode').onchange=()=>{void recordBoard();};
 $('recordBoardJoin').onclick=()=>{void recordJoinBoard().catch(()=>recordStatus('Your name could not be added. Try again.',true));};
 window.addEventListener('keydown',event=>{
  if(state.mode!=='records'||event.code==='Tab')return;
  if(event.code==='Escape'){event.preventDefault();closeRecords();}
  event.stopImmediatePropagation();
 },true);
 setInterval(()=>{recordCheckpoint();if(state.mode==='records')recordRender();},5000);
 setInterval(()=>{void recordSync();},30000);
 window.addEventListener('pagehide',()=>{recordCheckpoint();recordPersist();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){recordCheckpoint();void recordSync();}});
 window.addEventListener('online',()=>{if(records.client)void recordSync();else void recordInit();});
 window.addEventListener('storage',event=>{if(event.key===RECORD_KEY){recordRead();if(state.mode==='records')recordRender();}});
 void recordInit();
}
// One authoritative simulation; context switches keep each player's inventory separate.
update=function(dt){
 if(coop.role==='client'&&coop.running)return;
 if(!coop.running)return coopBase.update(dt);
 coopSwitch(coopLocal());
 for(const q of coop.players)coopPrepareMotion(q);
 coopBase.update(dt);coopSwitch(coopLocal());coopSave();
 for(const q of coop.players)coopPrepareMotion(q);
 if(state.mode==='play'){if(!coopAnyAlive()){coop.teamWipeT+=dt;if(coop.teamWipeT>=1.1)endRun(false);}else coop.teamWipeT=0;}
};
updatePlayer=function(dt,demo=false){
 if(!coop.running||demo)return coopBase.updatePlayer(dt,demo);
 for(const q of coop.players)if(q.connected&&coopLife(q)>0)coopWith(q,()=>{
  if(q.pid!==0)coopTakeMotion(q,dt);coopBase.updatePlayer(dt,false);
  if(q._motionSteps?.length)q.motionAck=q._motionSteps.at(-1).seq;
  q._motionInput=null;
 });
};
updateEnemies=function(dt,demo=false){const old=p;try{return coopBase.updateEnemies(dt,demo);}finally{if(coop.running)coopSwitch(old);}};
updateBoss=function(dt){if(coop.running&&boss)return coopWith(coopNearest(boss),()=>coopBase.updateBoss(dt));return coopBase.updateBoss(dt);};
updateItems=function(dt){
 if(!coop.running)return coopBase.updateItems(dt);
 for(const item of pickups){item.t-=dt;if(item.t<=0){item.collected=true;continue;}const q=coopLiving().filter(q=>dist(item,q)<Math.max(pickupRange(q),q.vehicle?28:22)&&(!isGauntlet()||gVisible(item,q))&&(!isX()||xVisible(item,q))).sort((a,b)=>dist(item,a)-dist(item,b))[0];if(!q)continue;
  coopWith(q,()=>{const d=dist(item,p),magnet=pickupRange();
   if(d<magnet&&(!isGauntlet()||gVisible(item,p))&&(!isX()||xVisible(item,p))){const step=Math.min(d,(state.phase==='jackpot'?420:285)*dt);item.x+=(p.x-item.x)/(d||1)*step;item.y+=(p.y-item.y)/(d||1)*step;}
   if(dist(item,p)<(p.vehicle?28:22)&&(!isGauntlet()||gVisible(item,p))&&(!isX()||xVisible(item,p)))collect(item);
  });
 }pickups=pickups.filter(i=>!i.collected);
};
updateExpansion=function(dt){
 coopBase.updateExpansion(dt);if(!coop.running)return;
 for(const q of coop.players)if(q!==p&&q.connected&&q.vehicle)coopWith(q,()=>{if(!dv('vehicle.freezeTimer',false))p.vehicle.ttl=Math.max(0,p.vehicle.ttl-dt);p.vehicle.flash=Math.max(0,p.vehicle.flash-dt);if(p.vehicle.ttl<=0)coopBase.leaveVehicle(true);});
};
hitPlayer=function(amount=25){if(coop.running&&(!p.connected||state.lives<=0))return;const lives=state.lives;coopBase.hitPlayer(amount);if(coop.running){coopSave();if(state.lives<lives){coopEvent('notice',{text:'P'+(p.pid+1)+' DOWN / '+state.lives+' LIVES LEFT'});if(state.lives<=0){p.deadT=999;p.vehicle=null;if(!Number.isFinite(p.outSince)){p.outSince=state.t;p.outSerial=(p.outSerial||0)+1;}}}}};
useNuke=function(fromPickup=false){if(coop.running&&coop.role==='client')return coopAction('bomb');return coopBase.useNuke(fromPickup);};
leaveVehicle=function(destroyed=false){if(coop.running&&coop.role==='client')return coopAction('exitVehicle');return coopBase.leaveVehicle(destroyed);};
addScore=function(n){const before=state.extraAt,oldLives=state.lives;coopBase.addScore(n);if(coop.running&&coop.role==='host'){const extra=Math.round((state.extraAt-before)/EXTRA_LIFE_SCORE);if(extra>0){coopSave();for(const q of coop.players)if(q!==p&&q.connected){q.lives+=extra;if(q.deadT>10){q.deadT=.85;q.invuln=4;q.outSince=null;}}if(oldLives<=0&&state.lives>0){p.deadT=.85;p.invuln=4;p.outSince=null;}}}};
placeAtEntry=function(side){
 if(!coop.running)return coopBase.placeAtEntry(side);
 const group=coop.players.filter(q=>q.connected);
 for(let i=0;i<group.length;i++)coopWith(group[i],()=>{if(state.lives<=0){state.lives=1;p.deadT=0;p.outSince=null;resetWeaponInventory();p.vehicle=null;p.r=10;grantInvulnerability();}coopBase.placeAtEntry(side);const offset=(i-(group.length-1)/2)*32;if(side%2===0)p.x+=offset;else p.y+=offset;});
};
startBoss=function(){coopBase.startBoss();if(coop.running){for(const q of coop.players)if(q!==p&&q.connected)coopWith(q,()=>{p.invuln=5;p.shield=Math.max(p.shield,5);p.deadT=0;resetWeaponInventory('spread');state.nukes=currentPerk()==='A'?Math.min(state.nukes,wipeCapacity()):0;});}};
checkDoors=function(dt){
 if(!coop.running)return coopBase.checkDoors(dt);
 if(coop.role!=='host')return;circuit.doorLock=Math.max(0,circuit.doorLock-dt);if(circuit.doorLock>0)return;
 const all=coop.players.filter(q=>q.connected&&coopLife(q)>0);if(!all.length||all.some(q=>q.deadT>0))return;
 const side=coopAtDoor(all[0]);if(side===null||!all.every(q=>coopAtDoor(q)===side))return;
 const port=portalList().find(q=>q.side===side);if(port)coopWith(all[0],()=>coopBase.transition(port.to,side));
};
chooseSponsorGift=function(gift){return coopBase.chooseSponsorGift(gift);};
continueGame=function(){
 if(coop.running&&coop.role==='client')return;
 if(!coop.running)return coopBase.continueGame();
 if(state.mode!=='end'||state.win||state.continues<=0)return;coopBase.continueGame();coop.teamWipeT=0;
 for(const q of coop.players)if(q!==p&&q.connected)coopWith(q,()=>{state.lives=3;state.nukes=selectedPerk()==='A'?state.nukes:0;state.nukeCD=0;p.vehicle=null;p.r=10;p.deadT=0;p.outSince=null;grantInvulnerability();p.invuln=4;p.shield=6;resetWeaponInventory('spread');p.x=480+(p.pid-1)*38;p.y=408;if(isHalo()){hPlayerInit(p,true);Object.assign(p,hSafe(p.x,p.y,p.r));}});
 coopSave();coopBroadcast(coopSnapshot());
};
startGame=function(){if(coop.running){if(coop.role==='host')coopReturnLobby();return;}if(coop.role!=='solo')return;return coopBase.startGame();};
endRun=function(won){coopBase.endRun(won);if(coop.running&&coop.role==='host'){coopSave();coopBroadcast(coopSnapshot());$('againBtn').textContent='RETURN TEAM TO LOBBY';}};
openMap=function(){if(coop.running&&coop.role==='client'){if(state.mode==='map'){closeMap();return;}if(!['play','pause'].includes(state.mode))return;coop.localMenu='map';}coopBase.openMap();if(coop.running){const note=document.querySelector('.map-instruction');note.textContent=coop.role==='host'?'The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.':'Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit.';}};
closeMap=function(){if(coop.running&&coop.role==='client')coop.localMenu=mapReturn==='pause'?'pause':null;coopBase.closeMap();};
pauseGame=function(){
 if(coop.running&&coop.role==='client'){if(state.mode!=='play')return;coop.localMenu='pause';}
 coopBase.pauseGame();if(coop.running){$('pauseHeading').textContent=coop.role==='host'?'TEAM PAUSED':'SETTINGS';$('pauseNote').textContent=coop.role==='host'?'The whole team is paused. Keep this tab open.':'The game is still live. Your player can be hit while this menu is open.';$('restartBtn').hidden=coop.role==='client';$('coopLeaveGame').hidden=false;}
};
resumeGame=function(){if(coop.running&&coop.role==='client')coop.localMenu=null;coopBase.resumeGame();};
openHow=function(){if(coop.running&&coop.role==='client')coop.localMenu='help';coopBase.openHow();};
closeHow=function(){if(coop.running&&coop.role==='client')coop.localMenu=howReturn==='pause'?'pause':null;coopBase.closeHow();};
updateHUD=function(force=false){coopBase.updateHUD(force);coopUpdateTeam();};
const coopSay=audio.say.bind(audio),coopSound=audio.play.bind(audio),coopStopVoice=audio.stopVoice.bind(audio);let coopSoundAt={};
audio.say=function(name,force=false){coopEvent('voice',{name,force});return coopSay(name,force);};
audio.play=function(name){if(coop.running&&coop.role==='host'){const now=performance.now();if(now-(coopSoundAt[name]||0)>65){coopSoundAt[name]=now;coopEvent('sound',{name});}}return coopSound(name);};
audio.stopVoice=function(){coopEvent('stopVoice',{});return coopStopVoice();};

// GAUNTLET / THE HOLLOW KEEP
// Original dungeon art and rules. The existing game owns controls, lives, perks and rewards.
const G_SPECS={gGrunt:[2,61,11,160],gGhost:[1,76,10,130],gDemon:[3,49,12,320],gLobber:[3,42,12,360],gSorcerer:[4,55,12,450],gDeath:[20,65,13,1200],gGenerator:[24,0,18,1000],gWarden:[850,55,27,8500]};
const G_NAMES={gGrunt:'Dungeon grunt',gGhost:'Restless ghost',gDemon:'Ember demon',gLobber:'Bone lobber',gSorcerer:'Veiled sorcerer',gDeath:'Death',gGenerator:'Monster generator',gWarden:'The Hollow King'};
const G_HEROES={warrior:{name:'WARRIOR',weapon:'THROWN AXES',color:'#f3b564',hp:120,speed:.95,rate:.27,damage:3.1,shotSpeed:445,desc:'Heavy axes. 120 vitality. Strong single hits.'},valkyrie:{name:'VALKYRIE',weapon:'PIERCING SPEARS',color:'#9be9ee',hp:100,speed:1,rate:.22,damage:1.9,shotSpeed:650,desc:'Spears pass through enemies. 100 vitality.'},wizard:{name:'WIZARD',weapon:'ARCANE BOLTS',color:'#b59dff',hp:90,speed:1,rate:.23,damage:1.9,shotSpeed:430,desc:'Bolts burst on impact. 90 vitality.'},elf:{name:'ELF',weapon:'TWIN ARROWS',color:'#b8e685',hp:90,speed:1.16,rate:.16,damage:1,shotSpeed:740,desc:'Two fast arrows per shot. 90 vitality. Fast movement.'}};
const G_WALLS=[
 {x:288,y:144,w:32,h:96},{x:288,y:320,w:32,h:80},
 {x:640,y:144,w:32,h:96},{x:640,y:320,w:32,h:80},
 {x:336,y:80,w:112,h:32},{x:512,y:80,w:112,h:32},
 {x:336,y:112,w:32,h:64},{x:336,y:240,w:32,h:64},
 {x:592,y:112,w:32,h:64},{x:592,y:240,w:32,h:64},
 {x:368,y:272,w:80,h:32},{x:512,y:272,w:80,h:32},
 {x:112,y:272,w:112,h:24},{x:736,y:272,w:112,h:24}
];
const G_GATES=[{x:448,y:272,w:64,h:32,key:'gate'},{x:336,y:176,w:32,h:64,key:'flanks'},{x:592,y:176,w:32,h:64,key:'flanks'},{x:448,y:80,w:64,h:32,key:'crown'}];
const G_SOURCES=[{x:176,y:176,type:'gGhost',key:false},{x:176,y:384,type:'gGrunt',key:true},{x:784,y:176,type:'gDemon',key:false},{x:784,y:384,type:'gLobber',key:true}];
const G_TORCHES=[[80,96],[272,128],[320,256],[688,128],[880,96],[272,416],[688,416],[400,116],[560,116],[80,458],[880,458]];
const G_TELEPORTS=[{x:112,y:128,to:1},{x:848,y:432,to:0}];
const gRuntime={fields:new Map(),fieldT:0,walls:null,wallKey:'',fx:[],potionPad:false};
function isGauntlet(){return room==='gauntlet';}
function gState(){return isGauntlet()?state.gauntlet:null;}
function isGEnemy(e){return !!G_SPECS[e.type];}
function gHero(q=p){return G_HEROES[q.gHero]||G_HEROES.warrior;}
function gWalls(){
 const g=gState(),key=g?[g.gate,g.flanks,g.crown].join(','):'closed';
 if(gRuntime.wallKey!==key||!gRuntime.walls){gRuntime.wallKey=key;gRuntime.walls=[...G_WALLS,...G_GATES.filter(w=>!g?.[w.key])];gRuntime.fields.clear();}
 return gRuntime.walls;
}
function gIntersects(x,y,r,w){const nx=clamp(x,w.x,w.x+w.w),ny=clamp(y,w.y,w.y+w.h);return (x-nx)**2+(y-ny)**2<r*r;}
function gBlocked(x,y,r=10){return x<BOUNDS.l||x>BOUNDS.r||y<BOUNDS.t||y>BOUNDS.b||gWalls().some(w=>gIntersects(x,y,r,w));}
function gSafe(x,y,r=10){
 x=clamp(x,BOUNDS.l+r/4,BOUNDS.r-r/4);y=clamp(y,BOUNDS.t+r/4,BOUNDS.b-r/4);
 if(!gBlocked(x,y,r))return{x,y};
 for(let rad=8;rad<900;rad+=8)for(let k=0;k<20;k++){const a=k*TAU/20,nx=x+Math.cos(a)*rad,ny=y+Math.sin(a)*rad;if(!gBlocked(nx,ny,r))return{x:nx,y:ny};}
 return{x:480,y:420};
}
function gMove(q,dx,dy,ghost=false){
 if(ghost){q.x=clamp(q.x+dx,BOUNDS.l,BOUNDS.r);q.y=clamp(q.y+dy,BOUNDS.t,BOUNDS.b);return;}
 const r=q.r||10,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/7));dx/=steps;dy/=steps;
 for(let i=0;i<steps;i++){if(!gWalls().some(w=>gIntersects(q.x+dx,q.y,r,w)))q.x+=dx;if(!gWalls().some(w=>gIntersects(q.x,q.y+dy,r,w)))q.y+=dy;}
 if(q===p)clampPlayerToRoom();else{q.x=clamp(q.x,BOUNDS.l,BOUNDS.r);q.y=clamp(q.y,BOUNDS.t,BOUNDS.b);}
 // Spawn, resize and test jumps can place a unit inside a wall. Recover once, without crossing it during normal movement.
 if(gWalls().some(w=>gIntersects(q.x,q.y,r,w)))Object.assign(q,gSafe(q.x,q.y,r));
}
function gRay(x,y,dx,dy,limit=2000,pad=0){
 let nearest=limit;
 for(const w of gWalls()){
  let lo=0,hi=nearest;
  if(Math.abs(dx)<.00001){if(x<w.x-pad||x>w.x+w.w+pad)lo=Infinity;}else{let t1=(w.x-pad-x)/dx,t2=(w.x+w.w+pad-x)/dx;if(t1>t2){const t=t1;t1=t2;t2=t;}lo=Math.max(lo,t1);hi=Math.min(hi,t2);}
  if(lo!==Infinity){if(Math.abs(dy)<.00001){if(y<w.y-pad||y>w.y+w.h+pad)lo=Infinity;}else{let t1=(w.y-pad-y)/dy,t2=(w.y+w.h+pad-y)/dy;if(t1>t2){const t=t1;t1=t2;t2=t;}lo=Math.max(lo,t1);hi=Math.min(hi,t2);}}
  if(lo<=hi&&hi>=0)nearest=Math.min(nearest,Math.max(0,lo));
 }
 return nearest;
}
function gVisible(a,b,pad=0){const d=dist(a,b);return d<.01||gRay(a.x,a.y,(b.x-a.x)/d,(b.y-a.y)/d,d,pad)>=d-.1;}
function gFlow(q,target){
 if(gVisible(q,target,q.r+1))return Math.atan2(target.y-q.y,target.x-q.x);
 const cell=16,nx=60,ny=34,ox=0,oy=10,tx=clamp(Math.floor((target.x-ox)/cell),0,nx-1),ty=clamp(Math.floor((target.y-oy)/cell),0,ny-1),key=tx+','+ty+','+(q.r>18?1:0);
 let f=gRuntime.fields.get(key);
 if(!f){
  const size=nx*ny,d=new Int16Array(size);d.fill(-1);const todo=new Int16Array(size);let start=tx+ty*nx;
  const radius=q.r>18?28:13;
  const pass=i=>!gBlocked(ox+(i%nx)*cell+8,oy+Math.floor(i/nx)*cell+8,radius);
  if(!pass(start)){let best=Infinity;for(let i=0;i<size;i++)if(pass(i)){const dd=(i%nx-tx)**2+(Math.floor(i/nx)-ty)**2;if(dd<best){best=dd;start=i;}}}
  let head=0,tail=0;todo[tail++]=start;d[start]=0;
  while(head<tail){const i=todo[head++],cx=i%nx,cy=Math.floor(i/nx);for(const [xx,yy]of[[cx-1,cy],[cx+1,cy],[cx,cy-1],[cx,cy+1]]){if(xx<0||xx>=nx||yy<0||yy>=ny)continue;const k=xx+yy*nx;if(d[k]<0&&pass(k)){d[k]=d[i]+1;todo[tail++]=k;}}}
  f=d;gRuntime.fields.set(key,f);
 }
 const x=clamp(Math.floor((q.x-ox)/cell),0,nx-1),y=clamp(Math.floor((q.y-oy)/cell),0,ny-1);let best=Infinity,result=null;
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const xx=x+i,yy=y+j;if(xx<0||xx>=nx||yy<0||yy>=ny||f[xx+yy*nx]<0)continue;
  const to={x:ox+xx*cell+8,y:oy+yy*cell+8};if(!gVisible(q,to,q.r+1))continue;
  const cost=f[xx+yy*nx]*cell+dist(q,to);if(cost<best){best=cost;result=to;}
 }
 return result?Math.atan2(result.y-q.y,result.x-q.x):Math.atan2(target.y-q.y,target.x-q.x);
}
function gSetHero(q,id,refill=false){
 if(!G_HEROES[id])id='warrior';const ratio=q.gHPMax?clamp(q.gHP/q.gHPMax,0,1):1;
 q.gHero=id;q.gHPMax=G_HEROES[id].hp*dv('gnt.vitalityScale',1);q.gHP=refill?q.gHPMax:q.gHPMax*ratio;q.gChosen=true;
}
function gInitEnemy(e){
 e.gAge=0;e.gPhase=1;e.gAction='';e.gWindup=0;e.gVX=0;e.gVY=0;e.gSummon=5;e.gPause=0;
 if(e.type==='gGenerator'){e.speed=0;e.gKind='gGrunt';e.shootT=2;}
 if(e.type==='gWarden'){e.shootT=1.7;e.gSummon=7;}
}
function gSpawn(type,x,y,extra={}){
 const e=spawnEnemy(type,2);Object.assign(e,gSafe(x,y,e.r),extra);e.spawn=.8;return e;
}
function gDrop(type,x,y,ttl=9999){const item=spawnPickup(type,x,y,ttl);Object.assign(item,gSafe(x,y,12));return item;}
function gInit(returning=false){
 state.gauntlet={time:0,stage:returning?'clear':'seals',destroyed:0,keys:0,gate:returning,flanks:returning,crown:returning,chests:0,foodLost:0,kills:0,reaperT:28,supplyT:11,bossDead:returning,teleports:0,trapT:0,tipT:0,rev:0};
 gRuntime.fields.clear();gRuntime.wallKey='';gRuntime.fx=[];
 if(returning){state.gauntlet.destroyed=4;return;}
 for(const q of coop.running?coop.players:[p]){gSetHero(q,dv('gnt.hero','warrior'),true);q.gChosen=dev.active;q.gChoiceLeft=10;q.gPotions=dv('gnt.startPotions',1);q.gPotionCD=0;q.gTeleCD=0;}
}
function gStart(){
 gInit();state.phase='combat';state.phaseT=0;state.encounter=null;state.giftChosen=false;state.chain=0;state.chainT=0;state.mult=1;
 for(let i=0;i<G_SOURCES.length;i++){const s=G_SOURCES[i];gSpawn('gGenerator',s.x,s.y,{gKind:s.type,gKey:s.key,gSource:i,shootT:1.8+i*.45});}
 for(const [x,y]of[[240,176],[720,176],[240,368],[720,368]])gDrop('gFood',x,y);
 for(const [x,y]of[[112,224],[240,432],[720,432],[848,224]])gDrop('gChest',x,y);
 gDrop('gPotion',432,360);gDrop('gPotion',528,360);gDrop('invulnerability',480,136);
 gDrop('gFood',480,224);gDrop('spread',480,392,40);
 const players=coop.running?coop.players:[p];players.forEach((q,i)=>{q.x=480+(i-(players.length-1)/2)*26;q.y=454;q.invuln=Math.max(q.invuln,2.5);});
 for(const [i,s]of G_SOURCES.entries())for(let j=0;j<2;j++)gSpawn(i===2?'gSorcerer':s.type,s.x+(j?40:-40),s.y+44);
 if(dv('gnt.startStage','dungeon')==='boss')gSkipToBoss();
 announce('THE GAUNTLET','Destroy four generators. Take two keys to the gold gate. Defeat the Hollow King.','',3.4,'4 GENERATORS / 2 KEYS / 1 KING');audio.play('go');
}
function gSkipToBoss(){
 const g=gState();if(!g)return;
 enemies=[];enemyBullets=[];hazards=[];pickups=pickups.filter(i=>!['gKey','gFood','gChest','gPotion'].includes(i.type));
 g.destroyed=4;g.keys=0;g.gate=true;g.flanks=true;g.crown=false;g.stage='seals';g.bossDead=false;
 gDrop('gFood',240,368);gDrop('gFood',720,368);gDrop('gPotion',432,360);gDrop('gPotion',528,360);
 p.x=480;p.y=376;p.invuln=2.5;gAwaken();
}
function gAwaken(){
 const g=gState();if(!g||g.stage==='king'||g.bossDead||g.destroyed<4||!g.gate)return;
 g.stage='king';g.flanks=true;g.rev++;gRuntime.fields.clear();
 const king=gSpawn('gWarden',480,180);king.spawn=2;king.gPause=2;
 gBurst(480,180,'#c8a4ff',2);announce('THE HOLLOW KING','The side gates are open. Move away from the marked attacks.','',3,'PHASE 1 / THE CROWN AWAKES');audio.play('warning');
}
function gBurst(x,y,color='#d5b06b',power=1,send=true){
 const count=Math.round((fx?24:8)*power*dv('gnt.particles',1));
 for(let i=0;i<count;i++){const a=Math.random()*TAU,v=rnd(30,180)*Math.sqrt(power);gRuntime.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rnd(.3,.85),max:.85,color,spin:rnd(-8,8),angle:rnd(0,TAU),size:rnd(1.5,4.5),kind:i%4});}
 gRuntime.fx.push({x,y,life:.5,max:.5,color,kind:4,size:36*power});
 if(gRuntime.fx.length>dv('gnt.particleCap',650))gRuntime.fx.splice(0,gRuntime.fx.length-dv('gnt.particleCap',650));
 if(send&&coop.running&&coop.role==='host')coopEvent('gBurst',{x,y,color,power});
}
function gUpdateFX(dt){
 for(const q of gRuntime.fx){q.life-=dt;if(q.kind===4)continue;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=Math.exp(-3*dt);q.vy*=Math.exp(-3*dt);q.angle+=q.spin*dt;}
 gRuntime.fx=gRuntime.fx.filter(q=>q.life>0);
}
function gDamageFilter(e,damage,kind,owner){
 if(!isGauntlet()||!isGEnemy(e))return false;
 if(e.type==='gDeath'&&!['magic','nuke','gauntletFinish'].includes(kind)){
  if(e.hit<=0){e.hit=.12;spark(e.x,e.y,'#bca4e9',3,50);if((gState().tipT||0)<=0){floatText('USE A POTION / T',e.x,e.y-27,'#d8b6ff',1);gState().tipT=3;}}
  return true;
 }
 if(e.type==='gWarden'&&e.gPause>0&&kind!=='gauntletFinish'){spark(e.x,e.y,'#e8d2ff',2,40);return true;}
 return false;
}
function gDeath(e,noDrop,kind,owner){
 const g=gState();if(!g)return;
 g.kills++;const color=e.type==='gGhost'?'#a2e6d5':e.type==='gDemon'?'#ffac68':e.type==='gSorcerer'||e.type==='gDeath'?'#b996ff':e.type==='gGenerator'?'#82ddbb':'#d0b592';
 gBurst(e.x,e.y,color,e.type==='gGenerator'?1.8:e.type==='gWarden'?4:1);
 if(e.type==='gGenerator'){
  if(e.gSource!==undefined){g.destroyed=Math.min(4,g.destroyed+1);if(e.gKey)gDrop('gKey',e.x,e.y);}
  gDrop('gPotion',e.x+25,e.y);gDrop('gold',e.x-22,e.y,60);
  floatText('GENERATOR DOWN',e.x,e.y-30,'#bcf2c3',1);audio.play('boom');g.rev++;
  if(g.destroyed>=4){state.caption='All generators destroyed. Take two keys to the gold gate.';state.captionT=5;}
  return;
 }
 if(e.type==='gWarden'){
  g.bossDead=true;g.stage='clear';g.crown=true;g.flanks=true;g.gate=true;g.rev++;roomRecord().gChests=g.chests;roomRecord().gSummary={bossDead:true,foodLost:g.foodLost,potionsUsed:g.potionsUsed||0};
  for(const a of [...enemies])if(!a.dead&&a!==e)damageEnemy(a,100000,true,'gauntletFinish',owner);
  enemies=enemies.filter(a=>!a.dead);enemyBullets=[];hazards=[];audio.play('clear');state.shake=fx?9:0;
  clearWave();announce('THE CROWN IS BROKEN','The dungeon is clear. Take a sponsor gift, then choose your exit.','',3.2,'THE GAUNTLET / CONQUERED');return;
 }
 if(noDrop||kind==='gauntletFinish')return;
 const n=Math.random();if(n<dv('gnt.foodDrop',.045))gDrop('gFood',e.x,e.y,45);else if(n<dv('gnt.foodDrop',.045)+dv('gnt.potionDrop',.025))gDrop('gPotion',e.x,e.y,50);else if(n<.32)gDrop(Math.random()<.25?'gold':'cash',e.x,e.y,25);
 if(Math.random()<.025)gDrop(randomGun(),e.x,e.y,30);
}
function gCollect(item){
 if(!isGauntlet()||!['gKey','gPotion','gFood','gChest'].includes(item.type))return false;
 if(item.collected||state.mode!=='play'||p.deadT>0||state.lives<=0||state.phase==='transition')return true;
 const g=gState();if(!g)return true;
 if(item.type==='gPotion'&&(p.gPotions||0)>=dv('gnt.potionCap',3))return true;
 if(item.type==='gFood'&&p.gHP>=p.gHPMax)return true;
 item.collected=true;state.prizes++;roomRecord().prizes++;recordBump('pickups');let text='',color='#e8c778';
 if(item.type==='gKey'){g.keys++;text='KEY '+g.keys+'/2';audio.play('cash');}
 if(item.type==='gPotion'){p.gPotions=Math.min(dv('gnt.potionCap',3),(p.gPotions||0)+1);text='POTION / T';color='#b69cff';audio.play('power');}
 if(item.type==='gFood'){const heal=Math.min(dv('gnt.foodHeal',40),p.gHPMax-p.gHP);p.gHP+=heal;text='FOOD +'+Math.ceil(heal);color='#bbdf93';audio.play('power');}
 if(item.type==='gChest'){g.chests++;roomRecord().gChests=g.chests;addScore(prizePayout(dv('gnt.chestValue',2500)));text='TREASURE +'+money(prizePayout(dv('gnt.chestValue',2500)));audio.play('cash');gBurst(item.x,item.y,'#f5cd6e',1.4);if(g.chests===4)checkSecret();}
 floatText(text,item.x,item.y-24,color,1);spark(item.x,item.y,color,9,70);updateHUD(true);return true;
}
function gPotion(){
 if(arcadeInputBlocked()||p.rollT>0)return false;
 if(!isGauntlet()||state.mode!=='play'||state.phase!=='combat'||p.deadT>0||state.lives<=0)return false;
 if(coopAction('gauntletPotion'))return true;
 if((p.gPotions||0)<=0){floatText('FIND A POTION',p.x,p.y-34,'#b7a1df',1);return false;}
 if(p.gPotionCD>0)return false;
 if(!dv('player.infiniteAbility',false))p.gPotions--;p.gPotionCD=.6;gState().potionsUsed=(gState().potionsUsed||0)+1;
 const radius=dv('gnt.potionRadius',300),damage=dv('gnt.potionDamage',22),owner=p.pid??0;
 for(const e of [...enemies])if(!e.dead&&dist(e,p)<=radius+e.r)damageEnemy(e,e.type==='gDeath'?100000:damage,false,'magic',owner);
 enemyBullets=enemyBullets.filter(b=>dist(b,p)>radius);hazards=hazards.filter(h=>dist(h,p)>radius);
 gBurst(p.x,p.y,'#c6a3ff',2);explosions.push({x:p.x,y:p.y,r:radius,t:0,max:.6,color:'#c6a3ff',shock:true});
 p.invuln=Math.max(p.invuln,.45);floatText('ARCANE PURGE',p.x,p.y-32,'#d5c3ff',1.4);audio.play('nuke');updateHUD(true);return true;
}
function gAbsorbHit(amount=25){
 if(!gState()||!['combat','intro'].includes(state.phase)||state.mode!=='play'||p.deadT>0||state.lives<=0||p.invuln>0||timedProtection(p)>0||p.shield>0||p.vehicle||dv('player.god',false))return false;
 if(!Number.isFinite(p.gHP))gSetHero(p,dv('gnt.hero','warrior'),true);
 p.gHP=Math.max(0,p.gHP-amount*dv('gnt.damageTaken',1));
 if(p.gHP<=0){p.gHP=p.gHPMax;return false;}
 p.invuln=dv('gnt.hitGrace',.65);state.shake=fx?3:0;gBurst(p.x,p.y,'#f2b883',.35);audio.play('hit');floatText('-'+Math.round(amount*dv('gnt.damageTaken',1)),p.x,p.y-24,'#ffaaa0',1);return true;
}
function gFire(a,demo=false){
 const h=gHero(),power=(1+bonusValue('damage'))*dv('player.damage',1)*dv('gnt.'+p.gHero+'.damage',h.damage);
 p.fireT=dv('gnt.'+p.gHero+'.interval',h.rate)/(1+bonusValue('rate'))/dv('player.fireRate',1);p.aim=a;
 for(const off of p.gHero==='elf'?[-.045,.045]:[0]){
  const angle=a+off,v=dv('gnt.'+p.gHero+'.shotSpeed',h.shotSpeed),start=Math.min(17,gRay(p.x,p.y,Math.cos(angle),Math.sin(angle),17,3));
  bullets.push({owner:p.pid??0,x:p.x+Math.cos(angle)*start,y:p.y+Math.sin(angle)*start,px:p.x,py:p.y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,angle,type:p.gHero==='valkyrie'?'laser':'blaster',gHero:p.gHero,t:2,r:p.gHero==='warrior'?6:4,damage:power,hitIds:new Set(),dead:false});
 }
 if(!demo){state.shots++;recordBump('shots');}audio.play(p.gHero==='wizard'?'laser':'shot');
}
function gBulletWall(b){
 if(!isGauntlet())return false;
 const ox=b.px??b.x,oy=b.py??b.y,d=Math.hypot(b.x-ox,b.y-oy);if(!d)return false;
 const t=gRay(ox,oy,(b.x-ox)/d,(b.y-oy)/d,d,b.r||2);
 if(t<d-.001){b.x=ox+(b.x-ox)/d*Math.max(0,t-.3);b.y=oy+(b.y-oy)/d*Math.max(0,t-.3);b.dead=true;
  if(b.type==='rocket')splash(b.x,b.y,rocketBlast(b),b.damage*.8,b.owner??0);else spark(b.x,b.y,b.gHero?G_HEROES[b.gHero].color:'#e9c584',3,60);return true;}
 return false;
}
function gBreakFood(item){if(!gState()||item.collected||!dv('gnt.breakableFood',true))return;item.collected=true;gState().foodLost++;gBurst(item.x,item.y,'#cd9a59',.5);floatText('FOOD DESTROYED',item.x,item.y-20,'#ecb784',.9);audio.play('hit');}
function gFoodHit(b){
 if(!gState()||!dv('gnt.breakableFood',true))return false;
 for(const i of pickups)if(i.type==='gFood'&&!i.collected){const ox=b.px??b.x,oy=b.py??b.y,dx=b.x-ox,dy=b.y-oy,t=clamp(((i.x-ox)*dx+(i.y-oy)*dy)/(dx*dx+dy*dy||1),0,1);if(Math.hypot(i.x-ox-t*dx,i.y-oy-t*dy)<(b.r||3)+10){gBreakFood(i);b.dead=true;return true;}}
 return false;
}
function gMagicImpact(b,hit){
 if(b.gHero!=='wizard'||!gState())return;
 for(const e of enemies)if(e!==hit&&!e.dead&&dist(e,b)<42+e.r&&gVisible(b,e))damageEnemy(e,b.damage*.55,false,'normal',b.owner??0);
 gBurst(b.x,b.y,'#b59dff',.45);
}
function gAttack(e,type){
 const a=e.aim;if(type==='gDemon'){for(const da of[-.14,0,.14])emitBullet(e.x,e.y,a+da,156,'ember',type);}
 else if(type==='gSorcerer'){for(const da of[-.25,.25])emitBullet(e.x,e.y,a+da,177,'arcane',type);}
 else if(type==='gLobber'){
  const pos=gSafe(clamp(p.x+rnd(-18,18),110,850),clamp(p.y+rnd(-18,18),110,450),10);
  if(hazards.length<30)hazards.push({...pos,r:dv('gnt.lobRadius',33),t:dv('gnt.lobWarning',1.3),max:dv('gnt.lobWarning',1.3),dead:false,gnt:true});
 }
 spark(e.x,e.y,'#ffc28a',4,60);
}
function gEnemyUpdate(e,dt){
 const g=gState();if(!g)return;e.gAge=(e.gAge||0)+dt;e.gPause=Math.max(0,(e.gPause||0)-dt);
 if(e.spawn>0)return;
 const target=p,range=dist(e,target),aim=Math.atan2(target.y-e.y,target.x-e.x),freq=dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1);
 if(e.type==='gGenerator'){
  if(dv('spawn.stop',false)||!dv('gnt.generators',true)||g.stage!=='seals')return;
  e.shootT-=dt*dv('spawn.rate',1);if(e.shootT<=0){e.shootT=dv('gnt.genInterval',3.2);const cap=Math.min(coop.running?70:120,dv('gnt.cap',65));
   for(let i=0;i<dv('gnt.genBurst',2)&&enemies.filter(x=>!x.dead).length<cap;i++){
    const a=rnd(0,TAU),s=gSafe(e.x+Math.cos(a)*35,e.y+Math.sin(a)*35,13);if((coop.running?coopLiving():[p]).some(q=>dist(q,s)<58))continue;
    const override=dv('gnt.mix','original'),type=override!=='original'?override:(Math.random()<.13?'gSorcerer':e.gKind||'gGrunt');gSpawn(type,s.x,s.y);gBurst(s.x,s.y,'#93cdb0',.18);
   }
  }return;
 }
 if(e.type==='gWarden'){gKing(e,dt);return;}
 const canSee=e.type==='gLobber'||gVisible(e,target,2);let a=e.type==='gGhost'||e.type==='gDeath'?aim:gFlow(e,target),speed=e.speed;
 const ranged=G_RANGED.has(e.type);
 if(ranged&&range<245&&range>110&&canSee)speed*=.12;
 if(e.type==='gSorcerer'){
  e.gSummon=(e.gSummon||0)-dt;if(e.gSummon<=0){e.gSummon=dv('gnt.teleportGap',8);if(range<175){for(let n=0;n<10;n++){const angle=rnd(0,TAU),pos=gSafe(e.x+Math.cos(angle)*105,e.y+Math.sin(angle)*105,e.r);if(dist(pos,target)>110&&dist(pos,e)>45){gBurst(e.x,e.y,'#b8a2ff',.4);e.x=pos.x;e.y=pos.y;e.spawn=.6;gBurst(e.x,e.y,'#b8a2ff',.4);break;}}}}
 }
 if(ranged){
  e.shootT-=dt*freq;
  if(e.shootT<=.65&&!e.lock&&canSee&&dv('enemy.fire',true)){e.lock=true;e.tell=.65;e.aim=aim;}
  if(e.lock){e.tell=Math.max(0,e.tell-dt);speed*=.25;}
  if(e.shootT<=0){if(canSee&&dv('enemy.fire',true))gAttack(e,e.type);e.shootT=e.type==='gLobber'?3.6:e.type==='gDemon'?2.4:3;e.lock=false;e.tell=0;}
 }else e.aim=aim;
 let sx=0,sy=0;for(const other of nearby(e.x,e.y)){if(other===e||other.dead||other.type==='gGenerator')continue;const d=dist(e,other),min=e.r+other.r+2;if(d>0&&d<min){sx+=(e.x-other.x)/d*(min-d)*2;sy+=(e.y-other.y)/d*(min-d)*2;}}
 gMove(e,(Math.cos(a)*speed+sx)*dt,(Math.sin(a)*speed+sy)*dt,e.type==='gGhost'||e.type==='gDeath');
 if(dist(e,target)<e.r+target.r&&target.deadT<=0){if(p.vehicle&&e.ramT<=0){e.ramT=.3;damageEnemy(e,3);if(!e.dead)hitPlayer();}else if(!p.vehicle)hitPlayer(e.type==='gDeath'?45:25);if(e.type==='gGhost'&&!e.dead)damageEnemy(e,100,true);}
}
function gKing(e,dt){
 if(e.gPause>0)return;
 const phase=e.hp>e.maxHp*2/3+.001?1:e.hp>e.maxHp/3+.001?2:3;
 if(phase>e.gPhase){e.gPhase=phase;e.gPause=1.4;e.gAction='';e.tell=0;e.shootT=1.7;e.gSummon=5;enemyBullets=[];hazards=[];gBurst(e.x,e.y,'#d6b5ff',2);announce('THE HOLLOW KING / '+phase,['','', 'THE CURSE SPREADS','THE LAST CROWN'][phase],'',2.3,phase===2?'DODGE THE RUNE MARKS':'DODGE THE CHARGE');return;}
 if(dv('gnt.holdKing',false)&&e.hp<e.maxHp*.04)e.hp=e.maxHp*.04;
 const aim=Math.atan2(p.y-e.y,p.x-e.x),d=dist(e,p);e.aim=aim;
 if(e.gAction==='charge'){
  e.gWindup-=dt;if(e.gWindup>0){e.tell=e.gWindup;return;}
  const before={x:e.x,y:e.y};gMove(e,e.gVX*dt,e.gVY*dt);e.gPause=0;e.gChargeT=Math.max(0,(e.gChargeT||0)-dt);
  if(dist(before,e)<1||e.gChargeT<=0){e.gAction='';e.gPause=.75;e.tell=0;e.shootT=2;gBurst(e.x,e.y,'#f0b46f',1.2);}if(dist(e,p)<e.r+p.r)hitPlayer(38);return;
 }
 if(d>120){const move=gFlow(e,p);gMove(e,Math.cos(move)*e.speed*dt,Math.sin(move)*e.speed*dt);}
 e.shootT-=dt*dv('enemy.frequency',1)*dv('enemy.gWarden.frequency',1);e.tell=e.shootT<.7?Math.max(0,e.shootT):0;
 if(e.shootT<=0){
  e.shootT=dv('gnt.kingAttack',1.9)/(1+(phase-1)*.18);e.tell=0;
  if(dv('enemy.fire',true)){
   if(phase===1){for(let k=-3;k<=3;k++)emitBullet(e.x,e.y,aim+k*.19,195,'royal','gWarden');}
   else{const n=phase===3?24:20;for(let i=0;i<n;i++){const a=i*TAU/n+(e.gAge||0)*.25;emitBullet(e.x,e.y,a,phase===3?205:165,'arcane','gWarden');}
    if(hazards.length<25)for(let i=0;i<3;i++){const pos=gSafe(p.x+rnd(-90,90),p.y+rnd(-75,75),10);hazards.push({...pos,r:32,t:1.4,max:1.4,dead:false,gnt:true});}
   }
  }
  if(phase===3&&dv('gnt.kingCharge',true)&&d>85&&gVisible(e,p,e.r)){e.gAction='charge';e.gWindup=.95;e.gVX=Math.cos(aim)*385;e.gVY=Math.sin(aim)*385;e.gChargeT=.65;e.aim=aim;e.tell=.95;}
 }
 if(e.gAction!=='charge')e.gSummon-=dt;
 if(e.gSummon<=0&&dv('gnt.kingAdds',true)){e.gSummon=dv('gnt.kingSummonGap',7);for(let i=0;i<phase*2+2&&enemies.filter(q=>!q.dead).length<Math.min(100,dv('gnt.cap',65));i++)gSpawn(phase===3?(i%3?'gGhost':'gSorcerer'):phase===2?(i%2?'gDemon':'gGrunt'):'gGrunt',e.x+rnd(-70,70),e.y+rnd(-70,70));}
 if(dist(e,p)<e.r+p.r)hitPlayer(35);
}
function gStep(dt){
 const g=gState();if(!g)return;if(state.mode!=='play')return;
 g.time+=dt;g.tipT=Math.max(0,g.tipT-dt);gRuntime.fieldT-=dt;if(gRuntime.fieldT<=0){gRuntime.fieldT=.25;gRuntime.fields.clear();}
 if(state.phase!=='combat')return;
 const players=coop.running?coopLiving():[p];
 for(const q of players){
  q.gPotionCD=Math.max(0,(q.gPotionCD||0)-dt);q.gTeleCD=Math.max(0,(q.gTeleCD||0)-dt);if(q.deadT>0)continue;
  if(!Number.isFinite(q.gHP))gSetHero(q,dv('gnt.hero','warrior'),true);
  if(dv('gnt.drain',.35)>0&&q.invuln<=0&&!(q.rollT>0)&&timedProtection(q)<=0&&!q.vehicle&&!dv('player.god',false)){
   q.gHP=Math.max(.1,q.gHP-dv('gnt.drain',.35)*dt);
  }
  if(!q.gChosen&&g.time>.35&&q.moving&&!q.vehicle){let i=0;for(const [id,h]of Object.entries(G_HEROES)){const sx=384+i++*64;if(Math.hypot(q.x-sx,q.y-440)<20){gSetHero(q,id,true);floatText(h.name,q.x,q.y-30,h.color,1.3);gBurst(q.x,q.y,h.color,1);audio.play('power');break;}}}
  if(q.gTeleCD<=0&&dv('gnt.teleports',true))for(const portal of G_TELEPORTS)if(dist(q,portal)<18){const to=G_TELEPORTS[portal.to];gBurst(q.x,q.y,'#b99cf5',.65);Object.assign(q,{x:to.x,y:to.y,gTeleCD:2.4});q.invuln=Math.max(q.invuln,.6);gBurst(q.x,q.y,'#b99cf5',.65);g.teleports++;break;}
  if(!g.gate&&Math.hypot(q.x-480,q.y-323)<42){
   if(g.keys>=2){g.keys-=2;g.gate=true;g.rev++;gBurst(480,288,'#efce87',2);audio.play('clear');announce('THE GOLD GATE IS OPEN','Destroy all four generators to break the royal ward.','',2,'ENTER THE INNER KEEP');}
   else if(g.tipT<=0){g.tipT=3;floatText('GATE NEEDS 2 KEYS',480,321,'#f2cf7e',1);}
  }
  if(dv('gnt.traps',true)&&!q.vehicle&&q.invuln<=0&&timedProtection(q)<=0)for(let i=0;i<3;i++){const t=gTrap(i);if(t.active&&q.x>t.x-q.r&&q.x<t.x+t.w+q.r&&q.y>t.y-q.r&&q.y<t.y+t.h+q.r){if(coop.running)coopWith(q,()=>hitPlayer(28));else hitPlayer(28);}}
 }
 if(g.destroyed>=4&&g.gate)gAwaken();
 if(!dv('spawn.stop',false)&&g.stage==='seals'){
  g.reaperT-=dt;if(g.reaperT<=0&&g.destroyed>=2&&dv('gnt.reaper',true)&&!enemies.some(e=>e.type==='gDeath'&&!e.dead)){g.reaperT=dv('gnt.reaperGap',36);gSpawn('gDeath',p.x<480?840:120,p.y<280?440:120);gDrop('gPotion',480,360,60);announce('DEATH WALKS THE KEEP','Normal shots do not harm Death. Use a potion or a screen wipe.','',2.5,'T / POTION');}
 }
 if(dv('spawn.supplies',true)){g.supplyT-=dt;if(g.supplyT<=0){g.supplyT=dv('gnt.supply',14);const pos=gSafe(p.x+rnd(-80,80),p.y+rnd(-65,65));gDrop(randomGun(),pos.x,pos.y,30);}}
}
const G_TRAPS=[{x:232,y:264,w:48,h:32},{x:680,y:264,w:48,h:32},{x:440,y:336,w:80,h:24}];
function gTrap(i){
 const g=gState(),cycle=dv('gnt.trapCycle',5.6),t=((g?.time||0)+i*1.75)%cycle;
 return{...G_TRAPS[i],active:state.phase==='combat'&&dv('gnt.traps',true)&&t>cycle-.8,warn:state.phase==='combat'&&dv('gnt.traps',true)&&t>cycle-1.8};
}

// Draw the keep with local canvas shapes. No remote textures or copied sprites.
const gTorch=document.createElement('canvas');gTorch.width=gTorch.height=192;
{const c=gTorch.getContext('2d'),grad=c.createRadialGradient(96,96,0,96,96,96);grad.addColorStop(0,'#ffcc753b');grad.addColorStop(.28,'#dc9a4924');grad.addColorStop(1,'#dc7a2300');c.fillStyle=grad;c.fillRect(0,0,192,192);}
function gPath(points,fill,stroke=null,width=1,c=ctx){c.beginPath();points.forEach((pt,i)=>i?c.lineTo(pt[0],pt[1]):c.moveTo(pt[0],pt[1]));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
function gRune(x,y,r,color,t=0,c=ctx){
 c.save();c.translate(x,y);c.rotate(t);c.strokeStyle=color;c.lineWidth=1.4;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
 for(let i=0;i<6;i++){const a=i*TAU/6;c.beginPath();c.moveTo(Math.cos(a)*r*.65,Math.sin(a)*r*.65);c.lineTo(Math.cos(a)*r*.91,Math.sin(a)*r*.91);c.stroke();}
 gPath([[0,-r*.59],[r*.5,r*.25],[-r*.5,r*.25]],null,color,1.3,c);gPath([[0,r*.59],[r*.5,-r*.25],[-r*.5,-r*.25]],null,color,1.3,c);c.restore();
}
function gPaintFloor(){
 const c=floorCanvas.getContext('2d'),rand=geoRandom(19585);c.clearRect(0,0,W,H);c.fillStyle='#141717';c.fillRect(0,0,W,H);
 for(let y=64;y<492;y+=32)for(let x=56;x<904;x+=32){
  const v=rand(),col=v<.2?'#343a36':v<.65?'#3b4039':'#414439';c.fillStyle='#171e1d';c.fillRect(x,y,32,32);c.fillStyle=col;c.fillRect(x+1,y+1,30,30);
  c.fillStyle='#565b492c';c.fillRect(x+2,y+2,28,2);c.fillStyle='#1c252446';c.fillRect(x+2,y+29,29,2);
  if(rand()<.18){c.strokeStyle='#252d29';c.lineWidth=1;c.beginPath();c.moveTo(x+9,y+2);c.lineTo(x+13,y+11);c.lineTo(x+8,y+17);c.stroke();}
  if(rand()<.25){c.fillStyle='#73785328';c.fillRect(x+rand()*22+3,y+rand()*22+3,3,2);}
 }
 // Worn ceremonial carpet and inlaid rings.
 c.fillStyle='#471f2c';c.fillRect(378,122,204,137);c.strokeStyle='#ae855533';c.lineWidth=4;c.strokeRect(383,127,194,127);
 c.fillStyle='#782e393d';for(let y=129;y<249;y+=9)c.fillRect(386,y,188,3);
 gRune(480,192,51,'#d3b16d66',0,c);gRune(480,392,43,'#81987e36',0,c);
 for(const s of G_SOURCES){c.fillStyle='#10191860';c.beginPath();c.ellipse(s.x,s.y+8,55,31,0,0,TAU);c.fill();gRune(s.x,s.y,37,'#62958044',0,c);}
 for(let i=0;i<90;i++){
  const x=70+rand()*815,y=87+rand()*386;if(x>330&&x<630&&y<300)continue;
  if(rand()<.5){c.fillStyle='#54634355';c.fillRect(x,y,rand()*8+2,2);c.fillRect(x+2,y-2,2,5);}else{c.fillStyle='#77736455';c.fillRect(x,y,3,2);}
 }
 c.save();c.globalAlpha=.34;for(const [x,y]of[[98,362],[856,155],[248,113],[691,469]]){c.fillStyle='#bdaf8a';c.fillRect(x-3,y-3,6,6);c.fillStyle='#252820';c.fillRect(x-2,y-1,1,2);c.fillRect(x+1,y-1,1,2);c.fillStyle='#aaa388';c.fillRect(x-10,y+8,14,2);}c.restore();
}
function gStone(w,outer=false){
 const {x,y,w:width,h:height}=w;rect(x+6,y+8,width,height,'#060d0bc9');rect(x,y,width,height,'#202727');
 ctx.save();ctx.beginPath();ctx.rect(x,y,width,height);ctx.clip();
 for(let row=0;row<Math.ceil(height/16);row++)for(let xx=x-(row%2?16:0);xx<x+width;xx+=32){
  const top=y+row*16;rect(xx+1,top+1,30,14,outer?'#4b5045':'#596050');rect(xx+2,top+2,28,2,outer?'#767765':'#8a8c70');rect(xx+2,top+13,28,2,'#303a32');line(xx+30,top+2,xx+30,top+13,'#363e33',1);
 }
 ctx.restore();line(x,y,x+width,y,'#adb19788',1);rect(x,y+height-5,width,5,'#2a352e');
}
function gDrawGate(w,open){
 if(open)return;const t=(gState()?.time||0),color=w.key==='gate'?'#d4ae59':w.key==='crown'?'#a4acc0':'#8c75b2';
 rect(w.x+4,w.y+5,w.w,w.h,'#081210b0');rect(w.x,w.y,w.w,w.h,'#212525');
 if(w.w>w.h){for(let x=w.x+4;x<w.x+w.w;x+=9){rect(x,w.y,3,w.h,color);rect(x+1,w.y,1,w.h,'#e8d7a27d');}rect(w.x,w.y+7,w.w,4,'#6f5a39');rect(w.x,w.y+23,w.w,4,'#6f5a39');}
 else{for(let y=w.y+3;y<w.y+w.h;y+=9){rect(w.x,y,w.w,3,color);}rect(w.x+5,w.y,3,w.h,color);rect(w.x+23,w.y,3,w.h,color);}
 if(w.key==='gate')upright(480,288,()=>{rect(469,277,22,22,'#302719');ring(480,284,4,'#f2d386',2);rect(478,287,4,7,'#f2d386');});
 else{ctx.globalAlpha=.5;gRune(w.x+w.w/2,w.y+w.h/2,11,color,fx?t*.35:0);ctx.globalAlpha=1;}
}
function gDrawTeleports(){
 const g=gState();for(const [i,q]of G_TELEPORTS.entries()){
  ctx.globalAlpha=.12;ellipse(q.x,q.y,31,25,'#b9a2ff');ctx.globalAlpha=.8;gRune(q.x,q.y,23,'#b7a1e2',fx?g.time*.25:0);ctx.globalAlpha=1;
  upright(q.x,q.y,()=>{pxText(i?'II':'I',q.x,q.y-5,1,'#e6d2ff','center');});
 }
}
function gDrawTrap(i){const t=gTrap(i);rect(t.x,t.y,t.w,t.h,'#242b25');for(let y=t.y+6;y<t.y+t.h;y+=10)for(let x=t.x+7;x<t.x+t.w;x+=12){ellipse(x,y,3,2,'#090f10');if(t.active)gPath([[x-4,y+2],[x,y-8],[x+3,y+2]],'#c2c3ab','#ede2c0',.6);}
 if(t.warn){ctx.globalAlpha=t.active?.25:.16+.1*Math.sin(clock*12);rect(t.x,t.y,t.w,t.h,t.active?'#f28856':'#efbe69');ctx.globalAlpha=1;ctx.strokeStyle='#e4b668';ctx.lineWidth=1;ctx.strokeRect(t.x,t.y,t.w,t.h);}
}
function gDrawArch(side){
 const d=doors[side],open=hasOpenDoor(side),color=open?'#addca1':'#796f54';
 ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);rect(-37,-18,74,38,'#131c1a');rect(-41,-18,8,43,'#646951');rect(33,-18,8,43,'#646951');rect(-41,-18,82,8,'#939078');
 for(let x=-29;x<=29;x+=10){if(!open)rect(x,-8,4,28,'#565c47');}line(-32,18,32,18,color,3);
 if(open){ctx.globalAlpha=.2;rect(-32,-10,64,33,'#92f0a5');ctx.globalAlpha=1;}
 ctx.restore();
}
function gDrawHero(q){if(drawTacticalRoll(ctx,q))return;
 if(q.vehicle){if(coop.running)coopDrawPlayer(q);else drawPlayerVehicle();return;}drawTimedProtection(ctx,q);
 const h=gHero(q),x=q.x,y=q.y,step=q.moving?Math.sin(q.walk)*2:0,screen=screenVector(Math.cos(q.aim),Math.sin(q.aim));
 if(q.invuln>0&&Math.floor(clock*12)%2===0)ctx.globalAlpha=.58;
 ellipse(x,y+14,13,6,'#07100cc0');gPath([[x-9,y-4],[x+9,y-4],[x+12,y+13+step],[x,y+9],[x-11,y+14-step]],h.color,'#182a22',1.5);
 rect(x-6,y+6,4,12+step,'#302c26');rect(x+3,y+6,4,12-step,'#302c26');rect(x-7,y+15+step,6,3,'#aca58c');rect(x+2,y+15-step,6,3,'#aca58c');
 if(q.gHero==='wizard'){
  gPath([[x-9,y-3],[x+9,y-3],[x+10,y+10],[x-10,y+10]],'#726696');rect(x-5,y-13,10,9,'#dfba90');gPath([[x-12,y-11],[x+10,y-11],[x+3,y-28],[x-3,y-19]],'#8c7ab8','#c7b3ed',1);rect(x-7,y-2,14,3,'#b8a25c');
 }else if(q.gHero==='elf'){
  rect(x-5,y-13,10,10,'#dfb68a');gPath([[x-9,y-11],[x+8,y-11],[x+11,y-23],[x-4,y-18]],'#72915e','#aec989',1);line(x+4,y-16,x+14,y-25,'#d4c2a2',2);rect(x-7,y-3,14,11,'#658053');rect(x-7,y+6,14,3,'#a98a51');
 }else{
  rect(x-8,y-6,16,15,q.gHero==='valkyrie'?'#85a6a4':'#ac9a75');rect(x-5,y-15,11,11,'#d9c9a7');rect(x-7,y-18,14,6,'#a8aea0');rect(x-1,y-17,3,12,'#657b74');
  if(q.gHero==='warrior'){gPath([[x-7,y-17],[x-13,y-22],[x-11,y-12],[x-7,y-10]],'#bda67b');gPath([[x+7,y-17],[x+13,y-22],[x+11,y-12],[x+7,y-10]],'#bda67b');}
  else{gPath([[x-5,y-19],[x-2,y-28],[x+3,y-26],[x+6,y-18]],'#e8dfba');}
  rect(x-9,y-5,4,5,'#d6d4b0');rect(x+5,y-5,4,5,'#d6d4b0');rect(x-8,y+5,16,3,'#8c673f');rect(x-2,y+5,4,3,'#e7c781');
 }
 ctx.save();ctx.translate(x+screen.x*8,y+screen.y*8);ctx.rotate(Math.atan2(screen.y,screen.x));
 rect(0,-2,16,4,'#896241');
 if(q.weapon!=='blaster'){rect(9,-4,14,8,WEAPONS[q.weapon]?.color||h.color);rect(21,-2,8,4,'#ded8b2');}
 else if(q.gHero==='warrior'){gPath([[12,-3],[19,-9],[24,-7],[22,7],[17,8],[12,3]],'#c6c8b9','#f3e0bb',1);}
 else if(q.gHero==='valkyrie'){gPath([[17,-4],[29,0],[17,4]],'#d8e9db');}
 else if(q.gHero==='wizard'){ellipse(16,0,5,5,'#b09bea');ellipse(16,0,2,2,'#f5eaff');}
 else{ctx.strokeStyle='#d1b780';ctx.lineWidth=2;ctx.beginPath();ctx.arc(7,0,11,-1.1,1.1);ctx.stroke();line(12,-10,12,10,'#d6ceb4',1);}
 ctx.restore();if(q.shield>0){ctx.globalAlpha=.4;ring(x,y,21,'#a0e1dd',1.5);ctx.globalAlpha=1;}ctx.globalAlpha=1;
 if(coop.running){pxText(q.name||'P'+(q.pid+1),x,y-33,.8,q.color||h.color,'center');}
}
function gDrawMonster(e){
 const x=e.x,y=e.y,t=gState()?.time||clock,step=Math.sin(e.walk)*2,col=e.hit>0?'#fff3ce':null;
 if(e.spawn>0){ctx.globalAlpha=.5;gRune(x,y,25,'#90c99b',t);ctx.globalAlpha=.5+.35*Math.sin(e.spawn*25);}
 ellipse(x,y+13,e.r*1.2,e.r*.45,'#08110dd0');
 if(e.type==='gGenerator'){
  const glow=e.gKind==='gGhost'?'#a2e6db':e.gKind==='gDemon'?'#eeaa71':e.gKind==='gLobber'?'#cea3ef':'#b2d784';
  ctx.globalAlpha*=.3;ellipse(x,y,28,33,glow);ctx.globalAlpha=e.spawn>0?.7:1;
  rect(x-22,y+7,44,10,'#252e28');rect(x-19,y-27,38,38,col||'#646c55');rect(x-15,y-24,30,3,'#a2a185');rect(x-13,y-19,26,30,'#142923');
  gPath([[x-13,y-7],[x-8,y-18],[x+8,y-18],[x+13,y-7],[x+13,y+11],[x-13,y+11]],'#142423');
  ctx.save();ctx.beginPath();ctx.rect(x-12,y-19,24,29);ctx.clip();ctx.globalAlpha=.32+.18*Math.sin(t*3+e.id);gRune(x,y-3,15,glow,-t*.8);ctx.globalAlpha=1;ctx.restore();
  for(const sx of[-19,15]){rect(x+sx,y-25,4,38,'#858a68');for(let dy=-18;dy<13;dy+=9)rect(x+sx,y+dy,4,1,'#444f3f');}
  gPath([[x-23,y-24],[x,y-36],[x+23,y-24]],'#6e765b','#92977a',1);ellipse(x,y-25,4,4,glow);line(x-6,y-25,x+6,y-25,'#eaf2bb',1);
  rect(x-23,y+23,46,4,'#0d1a17');rect(x-22,y+24,44*Math.max(0,e.hp/e.maxHp),2,glow);pxText(e.gSource!==undefined?'SEAL '+(e.gSource+1):'SPAWNER',x,y+32,.7,glow,'center');
 }else if(e.type==='gGhost'||e.type==='gDeath'){
  const death=e.type==='gDeath';ctx.globalAlpha*=death?.95:.68;
  gPath([[x-12,y+12],[x-10,y-10],[x-5,y-18],[x+5,y-18],[x+11,y-10],[x+13,y+12],[x+6,y+9+step],[x,y+15],[x-6,y+10-step]],col||(death?'#4d3d69':'#a4d7c9'),death?'#a388c3':'#d6f2cf',1);
  ellipse(x,y-8,6,7,death?'#b6adb5':'#385a55');rect(x-4,y-10,2,3,death?'#543566':'#e5ffff');rect(x+2,y-10,2,3,death?'#543566':'#e5ffff');if(death){rect(x-3,y-4,6,3,'#504152');line(x+14,y-18,x+14,y+18,'#97846c',3);gPath([[x+14,y-19],[x+4,y-24],[x-2,y-21],[x+4,y-28],[x+18,y-23]],'#c8bacf');}
 }else if(e.type==='gWarden'){
  const color=e.gPhase===3?'#c15e67':e.gPhase===2?'#926fb7':'#976044';
  gPath([[x-22,y-12],[x+22,y-12],[x+30,y+25],[x+11,y+20],[x,y+29],[x-12,y+20],[x-30,y+25]],'#512d41','#9c5b65',1.5);
  rect(x-17,y+8,12,19+step,'#363c40');rect(x+5,y+8,12,19-step,'#363c40');rect(x-22,y+24+step,18,6,'#a4a898');rect(x+5,y+24-step,18,6,'#a4a898');
  gPath([[x-23,y-14],[x+23,y-14],[x+18,y+14],[x-17,y+14]],col||'#737e76','#bdbda1',2);
  for(const sx of[-29,17]){rect(x+sx,y-17,13,13,'#b1b29a');gPath([[x+sx,y-17],[x+sx+3,y-29],[x+sx+8,y-18]],'#ded6ac');}
  gRune(x,y,11,color,t*.3);rect(x-18,y+10,36,5,'#a18350');rect(x-4,y+9,8,8,'#ebc786');
  rect(x-11,y-32,22,21,col||'#c2b79d');rect(x-7,y-26,5,5,'#392337');rect(x+3,y-26,5,5,'#392337');rect(x-6,y-24,3,2,'#ffa37f');rect(x+4,y-24,3,2,'#ffa37f');rect(x-5,y-16,10,3,'#565140');
  gPath([[x-14,y-32],[x-16,y-44],[x-6,y-38],[x,y-48],[x+6,y-38],[x+16,y-44],[x+14,y-32]],'#bda05d','#f3d595',1.5);
  line(x+36,y-21,x+33,y+28,'#afa177',4);gPath([[x+28,y-23],[x+35,y-34],[x+41,y-23],[x+35,y-17]],'#b497d3','#e5ceff',1.5);
  if(e.gPause>0){gRune(x,y,41,'#d5b8e8',t);}
 }else{
  const robe=e.type==='gSorcerer',demon=e.type==='gDemon',lob=e.type==='gLobber',skin=col||(demon?'#b95c46':lob?'#b0a387':robe?'#b2a3b4':'#8d9b65');
  rect(x-7,y+5,5,10+step,'#322f25');rect(x+2,y+5,5,10-step,'#322f25');rect(x-9,y+13+step,7,3,'#9b8b65');rect(x+2,y+13-step,7,3,'#9b8b65');
  if(robe){gPath([[x-10,y-8],[x+9,y-8],[x+14,y+15],[x,y+11],[x-12,y+15]],col||'#795a92','#b390b2',1);gPath([[x-9,y-6],[x-8,y-17],[x,y-24],[x+8,y-17],[x+9,y-6]],'#52445f','#977cad',1);rect(x-4,y-13,8,5,'#1d2529');rect(x-3,y-12,2,2,'#c8edba');rect(x+2,y-12,2,2,'#c8edba');line(x+14,y-15,x+13,y+14,'#baa371',2);ellipse(x+14,y-16,4,4,'#c2a0db');}
  else{
   rect(x-10,y-7,20,16,demon?'#853e31':lob?'#564942':'#645941');rect(x-8,y-7,16,7,skin);rect(x-7,y-17,14,13,skin);rect(x-4,y-12,2,2,'#111e16');rect(x+3,y-12,2,2,'#111e16');rect(x-2,y-7,5,2,'#ead9a9');rect(x-10,y+5,20,3,'#292e25');
   if(demon){gPath([[x-6,y-16],[x-12,y-23],[x-11,y-11]],'#c4b382');gPath([[x+6,y-16],[x+12,y-23],[x+11,y-11]],'#c4b382');gPath([[x-10,y-5],[x-20,y-12],[x-19,y+6],[x-11,y+4]],'#95473b');gPath([[x+10,y-5],[x+20,y-12],[x+19,y+6],[x+11,y+4]],'#95473b');}
   else{line(x+11,y-4,x+15,y+8,'#9d8056',3);if(lob)ellipse(x+13,y-6,5,5,'#c2b7a0');else{rect(x+11,y-15,8,13,'#ac9570');rect(x+10,y-12,10,3,'#d4b27e');}}
  }
 }
 if(e.tell>0){ellipse(x,y-25,4,4,'#ffc28d');}
 ctx.globalAlpha=1;
 if(!['gGenerator','gWarden'].includes(e.type)&&e.hp<e.maxHp){rect(x-13,y-29,26,3,'#131b18');rect(x-12,y-28,24*e.hp/e.maxHp,1,'#d4cb91');}
}
function gDrawPickup(i){
 if(!GAUNTLET_PICKUPS.has(i.type)){drawPickup(i);return;}
 const x=i.x,y=i.y+(fx?Math.sin(clock*3+i.bob)*2:0);ellipse(x,i.y+10,13,4,'#0c161ac0');
 if(i.type==='gKey'){ring(x-3,y-6,6,'#f2cb75',3);line(x+1,y-1,x+9,y+8,'#e9bd62',3);line(x+5,y+5,x+9,y+1,'#e9bd62',3);line(x+8,y+8,x+12,y+4,'#e9bd62',3);}
 if(i.type==='gFood'){ellipse(x,y+4,15,7,'#96876a');ellipse(x,y+3,12,5,'#d6c8a0');ellipse(x-2,y,9,6,'#a9673d');ellipse(x-4,y-2,6,4,'#d9a258');line(x+3,y+1,x+12,y-6,'#ede2ba',3);ellipse(x+12,y-6,3,3,'#f1e9cc');}
 if(i.type==='gPotion'){ctx.globalAlpha=.16;ellipse(x,y,20,20,'#b793ef');ctx.globalAlpha=1;rect(x-4,y-14,8,7,'#bea278');gPath([[x-4,y-8],[x+4,y-8],[x+4,y-3],[x+10,y+4],[x+8,y+12],[x-8,y+12],[x-10,y+4],[x-4,y-3]],'#a58ad6','#ddd4e8',1.2);rect(x-5,y+3,3,7,'#e6d5ff');}
 if(i.type==='gChest'){rect(x-14,y-5,28,19,'#774f2e');gPath([[x-14,y-5],[x-10,y-12],[x+10,y-12],[x+14,y-5]],'#b28348','#ccaa68',1);rect(x-13,y-5,26,3,'#d4b271');rect(x-10,y-10,3,23,'#c6a05a');rect(x+7,y-10,3,23,'#c6a05a');rect(x-3,y-3,6,8,'#ead086');rect(x-1,y-1,2,3,'#5a4126');}
 pxText({gKey:'KEY',gFood:'FOOD',gPotion:'POTION',gChest:'TREASURE'}[i.type],x,y+21,.8,i.type==='gPotion'?'#c8b5ee':i.type==='gFood'?'#bdd1a4':'#e4c88a','center');
}
function gDrawShots(){
 for(const b of bullets){const h=b.gHero?G_HEROES[b.gHero]:null,col=h?.color||WEAPONS[b.type]?.color||'#ebd6a0';
  if(!h){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));rect(-10,-2,14,4,col);rect(-4,-1,10,2,'#fff5d1');ctx.restore();continue;}
  line(b.x-b.vx*.014,b.y-b.vy*.014,b.x,b.y,col,2);ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.gHero==='warrior'?clock*18:Math.atan2(b.vy,b.vx));
  if(b.gHero==='warrior'){rect(-8,-1,16,3,'#bf9c68');gPath([[1,-1],[3,-8],[9,-7],[9,7],[3,6]],'#d9d9c0','#eee3bb',1);}
  else if(b.gHero==='wizard'){ellipse(0,0,6,6,'#b097ec');ellipse(0,0,3,3,'#fcf2ff');}
  else{line(-12,0,6,0,'#e8d9a6',2);gPath([[5,-3],[12,0],[5,3]],col);line(-8,-3,-5,0,col,1);line(-8,3,-5,0,col,1);}
  ctx.restore();
 }
 ctx.save();ctx.globalCompositeOperation='lighter';for(const b of enemyBullets){const col=b.type==='arcane'?'#aa8ce0':b.type==='royal'?'#edc87e':'#f49256';line(b.x-b.vx*.03,b.y-b.vy*.03,b.x,b.y,col,b.r||4);ellipse(b.x,b.y,b.r||4,b.r||4,'#ffe0b2');}ctx.restore();
 for(const q of shotLines){ctx.globalAlpha=Math.min(1,q.t/q.max);line(q.x,q.y,q.ex,q.ey,q.color,2);}ctx.globalAlpha=1;
}
function gDrawFX(){
 ctx.save();ctx.globalCompositeOperation='lighter';for(const q of gRuntime.fx){ctx.globalAlpha=Math.min(1,q.life/(q.max*.45));
  if(q.kind===4){ring(q.x,q.y,q.size*(1-q.life/q.max),q.color,1+2*q.life/q.max);continue;}
  ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.angle);if(q.kind===0)gPath([[0,-q.size],[q.size,0],[0,q.size],[-q.size,0]],q.color);else rect(-q.size/2,-1,q.size+q.life*3,2,q.color);ctx.restore();
 }ctx.restore();
}
function gDrawWorld(){
 const g=gState();if(!g)return;ctx.drawImage(floorCanvas,0,0);drawExtendedFloor();gDrawTeleports();for(let i=0;i<3;i++)gDrawTrap(i);
 if(!g.bossDead&&g.stage==='seals'){
  const fake={type:'gWarden',x:480,y:181,r:27,walk:0,gPhase:1,gPause:1,hp:1,maxHp:1};ctx.globalAlpha=.48;upright(480,181,()=>gDrawMonster(fake));ctx.globalAlpha=1;
  ctx.globalAlpha=.22;gRune(480,181,56,'#bc99d5',fx?g.time*.12:0);ctx.globalAlpha=1;
  upright(480,236,()=>pxText('WARDED / '+(4-g.destroyed)+' SEALS',480,236,.8,'#cab5ce','center'));
 }
 if(!p.gChosen&&state.phase==='combat'){
  let index=0;for(const h of Object.values(G_HEROES)){const x=384+index++*64;ctx.globalAlpha=.65;gRune(x,440,20,h.color,0);ctx.globalAlpha=1;upright(x,440,()=>{pxText(h.name[0],x,435,1.2,h.color,'center');pxText(h.name,x,466,.55,h.color,'center');});}
 }
 for(const i of pickups)if(!i.collected)upright(i.x,i.y,()=>gDrawPickup(i));
 for(const w of gWalls())if(!w.key)gStone(w);
 for(const gate of G_GATES)gDrawGate(gate,g[gate.key]);
 // Outer stonework replaces the studio wall and audience.
 for(const w of[{x:24,y:24,w:912,h:40},{x:24,y:494,w:912,h:40},{x:24,y:64,w:32,h:430},{x:904,y:64,w:32,h:430}])gStone(w,true);
 for(let i=0;i<4;i++)gDrawArch(i);
 for(const [x,y]of G_TORCHES){
  ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=fx?.7+.08*Math.sin(g.time*8+x):.65;ctx.drawImage(gTorch,x-96,y-93);ctx.restore();
  upright(x,y,()=>{rect(x-3,y-3,6,13,'#211e19');rect(x-5,y-3,10,4,'#87795d');const flick=fx?Math.sin(g.time*15+x)*2:0;gPath([[x-6,y-4],[x-5,y-12],[x,y-22-flick],[x+2,y-11],[x+6,y-5],[x+1,y-1]],'#e48e46');gPath([[x-3,y-5],[x,y-15-flick],[x+3,y-5]],'#ffe1a0');});
 }
 drawPerkEffects();
 for(const h of hazards){const f=1-h.t/h.max;ctx.globalAlpha=.15;ellipse(h.x,h.y,h.r,h.r,'#dbaeef');ctx.globalAlpha=.8;gRune(h.x,h.y,h.r,'#d9a6e4',fx?g.time:0);ring(h.x,h.y,Math.max(2,h.r*(1-f)),'#fff0c2',2);ctx.globalAlpha=1;}
 for(const e of enemies)if(e.type==='gWarden'&&e.gAction==='charge'&&e.gWindup>0){ctx.save();ctx.globalAlpha=.25;line(e.x,e.y,e.x+e.gVX*.65,e.y+e.gVY*.65,'#f49e83',e.r*2);ctx.globalAlpha=.8;ctx.setLineDash([8,8]);line(e.x,e.y,e.x+e.gVX*.65,e.y+e.gVY*.65,'#efc991',2);ctx.restore();}
 const units=enemies.filter(e=>!e.dead).map(q=>({q,player:false}));for(const q of coop.running?coop.players:[p])if(q.deadT<=0&&(coop.running?q.lives>0:state.lives>0))units.push({q,player:true});units.sort((a,b)=>cameraDepth(a.q)-cameraDepth(b.q));
 for(const {q,player}of units)upright(q.x,q.y,()=>player?gDrawHero(q):isGEnemy(q)?gDrawMonster(q):drawUnit(q,q.type));
 for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 drawCircuitWorld();gDrawShots();drawExpansionEffects();drawEffects();gDrawFX();
 if(mouse.active&&state.mode==='play'&&!touch.used){ring(mouse.x,mouse.y,6,gHero().color,1);line(mouse.x-10,mouse.y,mouse.x+10,mouse.y,gHero().color,1);line(mouse.x,mouse.y-10,mouse.x,mouse.y+10,gHero().color,1);}
}
function gGuide(open=true){menuThemeGuide('gauntlet',open!==false);}
function gPractice(hero='warrior'){
 if(!devSessionAllowed())return;devBuiltIn('gauntlet');dev.values['gnt.hero']=hero;dev.values['gnt.startStage']='dungeon';devStart('gauntlet');p.gChosen=true;gSetHero(p,hero,true);$('gntGuide').classList.add('hidden');
}
function gDev(action){
 if(!dev.active||!devSessionAllowed()){devStatus('Start a local test first.');return;}
 if(!gState()){devStatus('Open the Gauntlet room first.');return;}const back=state.mode;state.mode='play';
 try{const g=gState();
  if(action==='keys')g.keys=2;
  if(action==='potions')p.gPotions=dv('gnt.potionCap',3);
  if(action==='food')gDrop('gFood',p.x+40,p.y);
  if(action==='vitality')p.gHP=p.gHPMax;
  if(action==='hero')gSetHero(p,dev.values['gnt.hero'],true);
  if(action==='seals'){for(const e of [...enemies])if(e.type==='gGenerator'&&!e.dead){e.spawn=0;damageEnemy(e,1e6,true,'magic');}}
  if(action==='king')gSkipToBoss();
  if(action==='killKing'){const e=enemies.find(e=>e.type==='gWarden');if(e){e.spawn=0;e.gPause=0;const old=dev.values['gnt.holdKing'];dev.values['gnt.holdKing']=false;damageEnemy(e,1e6,true,'gauntletFinish');dev.values['gnt.holdKing']=old;}}
  if(action==='death')gSpawn('gDeath',p.x<480?840:120,p.y<280?440:120);
  if(action==='burst')gBurst(p.x+45,p.y,'#e4c98f',3);
 }finally{state.mode=back;devStatus('Gauntlet test action applied.');devReadouts();gHUD();}
}
function gSetup(){
 const style=document.createElement('style');style.id='gauntletStyles';style.textContent=`
 #gntTry{width:100%;margin:10px 0 0;border-color:#be9a5d;background:linear-gradient(110deg,#493b26,#20352b);color:#f2d899;min-height:48px;letter-spacing:1.5px}.gnt-guide{background:#07110fef;backdrop-filter:blur(7px)}.gnt-guide-card{width:min(850px,100%);max-height:100%;overflow:auto;background:linear-gradient(135deg,#26352b,#101d1b);border:1px solid #8c895a;padding:28px;box-shadow:0 0 0 5px #17231cc0,12px 15px 0 #0004}.gnt-guide-top{display:flex;justify-content:space-between;gap:20px;align-items:start}.gnt-guide-top h2{font:48px/1 var(--display);letter-spacing:1px;color:#ecd094;margin:9px 0 13px}.gnt-eyebrow{font-size:10px;letter-spacing:3px;color:#9cb49a}.gnt-guide-copy{font:12px/1.8 var(--mono);color:#c4ceb9;max-width:620px}.gnt-guide-heroes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:21px 0}.gnt-hero-choice{text-align:left;border:1px solid #5c6b50;padding:17px 13px;background:#182821;color:#d0d8c3;min-height:176px}.gnt-hero-choice:hover:not(:disabled){background:#293d2d;border-color:var(--hero)}.gnt-hero-choice:disabled{opacity:1;cursor:default}.gnt-hero-choice b{display:block;font:21px var(--display);color:var(--hero);letter-spacing:1px;margin-bottom:8px}.gnt-hero-choice strong{display:block;font:9px/1.5 var(--mono);color:#decdae;margin-bottom:10px}.gnt-hero-choice span{display:block;font:10px/1.65 var(--mono)}.gnt-hero-choice small{display:block;font:bold 8px var(--mono);margin-top:13px;color:var(--hero);letter-spacing:1px}.gnt-guide-rules{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #4c5d49;margin-top:18px;gap:1px;background:#4c5d49}.gnt-guide-rules p{background:#1c2b23;padding:14px;margin:0;color:#acbca6;font:10px/1.7 var(--mono)}.gnt-guide-rules b{display:block;color:#e5c98c;font-size:11px;margin-bottom:5px}.gnt-guide-foot{color:#9aac96;font:10px/1.7 var(--mono);margin-bottom:0}.gnt-potion-icon{font-size:24px;color:#cba4ee}.gnt-section-note{color:#d2bd87!important}body.gauntlet-room #compactProtection{position:fixed;top:var(--gnt-protection-top,112px);left:calc(15px + var(--safe-left));font-size:9px;max-width:230px}
 @media(max-width:700px){.gnt-guide-card{padding:20px}.gnt-guide-top h2{font-size:34px}.gnt-guide-heroes{grid-template-columns:1fr 1fr}.gnt-hero-choice{min-height:150px}.gnt-guide-rules{grid-template-columns:1fr}.gnt-guide-rules p{padding:9px 12px}}

 @media(max-height:500px){.gnt-guide-heroes{margin:10px 0}.gnt-guide-top h2{font-size:30px}.gnt-hero-choice{min-height:0;padding:10px}.gnt-guide-rules{display:none}}
 `;document.head.append(style);
 const wrap=$('screenWrap'),tryButton=document.createElement('button');tryButton.id='gntTry';tryButton.className='secondary';tryButton.textContent='TRY THE GAUNTLET';$('geoPracticeBtn').before(tryButton);tryButton.onclick=()=>gGuide();
 const guide=document.createElement('div');guide.id='gntGuide';guide.className='overlay hidden gnt-guide';guide.setAttribute('role','dialog');guide.setAttribute('aria-modal','true');guide.setAttribute('aria-labelledby','gntGuideTitle');
 guide.innerHTML='<div class="gnt-guide-card"><header class="gnt-guide-top"><div><div class="gnt-eyebrow">GAUNTLET / DUNGEON CHAPTER 01</div><h2 id="gntGuideTitle">THE HOLLOW KEEP</h2></div><button class="secondary" id="gntGuideBack">BACK</button></header><p class="gnt-guide-copy">Break the summoning stones. Take the keys. Open the keep.<br>Four heroes. One cursed crown. Choose a hero to start a room test.</p><div class="gnt-guide-heroes">'+Object.entries(G_HEROES).map(([id,h])=>'<button class="gnt-hero-choice" data-g-hero="'+id+'" style="--hero:'+h.color+'"><b>'+h.name+'</b><strong>'+h.weapon+'</strong><span>'+h.desc+'</span><small>START ROOM TEST</small></button>').join('')+'</div><div class="gnt-guide-rules"><p><b>01 / BREAK THE SEALS</b>Four generators create monsters until destroyed. The two lower generators drop keys. Collect all four chests to unlock the Relic Vault.</p><p><b>02 / SURVIVE THE KEEP</b>Hits reduce vitality. Zero vitality costs one life. Food restores vitality, but shots can destroy it. Purple pads teleport you. Spike plates warn before they activate.</p><p><b>03 / BREAK THE CROWN</b>Take two keys to the gold gate. All four seals must be broken before the King wakes. T, gamepad Y, or POTION clears nearby threats.</p></div><p class="gnt-guide-foot">Move and fire with the normal controls. Starting perks are off; earned sponsor stats stay. Special guns keep their normal timers. Death resists normal shots: use a potion or a wipe. An unofficial homage with original dungeon art.</p><p id="gntGuideFoot" class="gnt-guide-foot"></p></div>';
 wrap.append(guide);$('gntGuideBack').onclick=()=>gGuide(false);guide.addEventListener('click',e=>{const b=e.target.closest('[data-g-hero]');if(b&&!b.disabled)gPractice(b.dataset.gHero);});
 const pause=document.createElement('button');pause.id='gntGuidePause';pause.className='secondary';pause.textContent='GAUNTLET / FIELD GUIDE';$('pauseHowBtn').after(pause);pause.onclick=()=>gGuide();
 $('devOverlay').addEventListener('click',e=>{const b=e.target.closest('[data-gauntlet]');if(b)gDev(b.dataset.gauntlet);const k=e.target.closest('[data-gnt-start]');if(k){dev.values['gnt.startStage']=k.dataset.gntStart;dev.values['test.weapon']='blaster';devStart('gauntlet');}});
 window.addEventListener('keydown',e=>{
  if(state.mode==='gntGuide'){if(e.code==='Escape'){e.preventDefault();gGuide(false);}if(e.code==='Tab'){const items=[...guide.querySelectorAll('button:not(:disabled)')];const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}if(e.code!=='Tab')e.stopImmediatePropagation();return;}
  if(e.code==='KeyT'&&!e.repeat&&isGauntlet()&&state.mode==='play'&&!e.target.closest('input,select,textarea')){e.preventDefault();e.stopImmediatePropagation();gPotion();}
 },true);
}

// TILT / THE MILLION-DOLLAR MACHINE. Local art and deterministic fixed-step physics.
// Room state is plain data so the host can send it through the existing co-op snapshot.
const T_SPECS={tMite:[2,59,11,180],tSentry:[4,24,14,360],tThief:[5,72,13,500],tEngine:[300,0,37,12000]};
const T_NAMES={tMite:'Coil mite',tSentry:'Bank-shot sentry',tThief:'Ball thief',tEngine:'The Tilt Engine'};
const T_BUMPERS=[{x:340,y:226,r:28},{x:620,y:226,r:28},{x:480,y:315,r:28}];
const T_TARGETS=[{x:150,y:146,bank:0,l:'P'},{x:150,y:211,bank:0,l:'W'},{x:150,y:276,bank:0,l:'R'},{x:423,y:103,bank:1,l:'C'},{x:480,y:103,bank:1,l:'A'},{x:537,y:103,bank:1,l:'$'},{x:810,y:146,bank:2,l:'A'},{x:810,y:211,bank:2,l:'I'},{x:810,y:276,bank:2,l:'M'}];
const T_COLORS=['#f3b857','#78ead3','#ec8b94'];
const tLocal={fx:[],trails:new Map(),pad:false,canvas:null,bumperFlash:[0,0,0],hitHint:0};
function isTilt(){return room==='tilt';}
function tState(){return isTilt()?state.tilt:null;}
function isTEnemy(e){return !!T_SPECS[e.type];}
function tInitEnemy(e){e.tAge=0;e.tPhase=1;e.tOpen=false;e.tPause=0;e.tCarry=false;e.tTell=0;e.tAttack=0;e.shootT=2.2;}
function tInit(returning=false){
 state.tilt={time:0,stage:returning?'clear':'banks',targets:T_TARGETS.map(()=>returning),banks:[returning,returning,returning],balls:[],serial:0,spawnT:3,serveT:.8,supplyT:13,multiT:0,heat:0,lockT:0,flipper:0,drains:0,combo:0,comboT:0,notice:'SHOOT STEEL BALLS / T: CATCH + LAUNCH',noticeT:7};
 tLocal.hitHint=0;tLocal.fx=[];tLocal.trails.clear();tLocal.bumperFlash=[0,0,0];
 for(const q of coop.running?coop.players:[p]){q.tMagnetCD=0;}
}
function tStart(){
 tInit();state.phase='combat';state.phaseT=0;state.encounter=null;state.giftChosen=false;
 const players=coop.running?coop.players:[p];players.forEach((q,i)=>{q.x=AX(480)+(i-1)*32;q.y=AY(403);q.invuln=Math.max(q.invuln,3);});
 const first=tServe(AX(474),AY(390));if(first){first.held=players[0].pid??0;first.holdT=7;}spawnPickup('invulnerability',AX(255),AY(389),40);spawnPickup(dv('room.tilt.gun','rapid'),AX(705),AY(389),40);
 if(dv('tilt.startStage','banks')==='boss')tSkipBoss();
 else if(dv('tilt.startStage','banks')==='multiball'){tState().targets.fill(true);tState().banks.fill(true);tMultiball();}
 audio.play('go');
}
function tNotice(text,time=3){const t=tState();if(!t)return;t.notice=text;t.noticeT=time;if(!coop.running||p.pid===coop.myId)$('a11yStatus').textContent=text;}
function tBurst(x,y,color='#f3b857',power=1,send=true){
 const count=Math.round((fx?20:6)*power*dv('tilt.particles',1));
 for(let i=0;i<count;i++){const a=rnd(0,TAU),v=rnd(35,220)*Math.sqrt(power);tLocal.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:rnd(.25,.7),max:.7,a:rnd(0,TAU),spin:rnd(-9,9),size:rnd(1,3),color});}
 if(tLocal.fx.length>400)tLocal.fx.splice(0,tLocal.fx.length-400);
 if(send)coopEvent('tBurst',{x,y,color,power});
}
function tFXStep(dt){
 for(const f of tLocal.fx){f.t-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=65*dt;f.vx*=.985;f.a+=f.spin*dt;}
 tLocal.fx=tLocal.fx.filter(f=>f.t>0);tLocal.bumperFlash=tLocal.bumperFlash.map(v=>Math.max(0,v-dt));
 const t=tState();if(!t)return;const ids=new Set();
 for(const b of t.balls){ids.add(b.id);let trail=tLocal.trails.get(b.id);if(!trail)tLocal.trails.set(b.id,trail=[]);trail.push([b.x,b.y]);if(trail.length>12)trail.shift();}
 for(const id of tLocal.trails.keys())if(!ids.has(id))tLocal.trails.delete(id);
}
function tServe(x=AX(480),y=AY(424),angle=-Math.PI/2,owner=0){
 const t=tState();if(!t||t.stage==='clear'||t.balls.length>=dv('tilt.ballCap',5))return null;
 const speed=dv('tilt.launchSpeed',530),b={id:++t.serial,x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:10,charge:0,mask:0,owner,held:-1,holdT:0,hitCD:0,age:0};t.balls.push(b);tBurst(x,y,'#b2ede3',.6);return b;
}
function tAim(q,b){
 let a=Number.isFinite(q.aim)?q.aim:-Math.PI/2;const t=tState();if(!dv('tilt.aimAssist',true)||!t)return a;
 const options=T_TARGETS.filter((s,i)=>!t.targets[i]);const engine=enemies.find(e=>e.type==='tEngine'&&!e.dead);if(engine)options.push(engine);
 let best=.24;for(const s of options){const angle=Math.atan2(s.y-b.y,s.x-b.x),off=Math.abs(Math.atan2(Math.sin(angle-a),Math.cos(angle-a)));if(off<best){best=off;a=angle;}}
 return a;
}
function tLaunch(q,b,automatic=false){
 const t=tState();if(!t||!b)return false;const a=tAim(q,b),speed=dv('tilt.launchSpeed',530);b.held=-1;b.holdT=0;b.owner=q.pid??0;b.vx=Math.cos(a)*speed;b.vy=Math.sin(a)*speed;b.charge=Math.max(b.charge,1);b.hitCD=.08;q.tMagnetCD=.28;
 t.flipper=.22;t.heat=clamp(t.heat+dv('tilt.heatPerLaunch',28),0,100);tBurst(b.x,b.y,'#b4f6e5',.65);audio.play('laser');
 if(t.heat>=100){t.lockT=dv('tilt.lockSeconds',3.5);t.overheats=(t.overheats||0)+1;tNotice('TILT! / MAGNET COOLING / KEEP SHOOTING',3.5);audio.play('warning');}else tNotice(automatic?'AUTO LAUNCH / MAGNET READY':'BALL LAUNCHED / BANK A SHOT',1.7);return true;
}
function tMagnet(){
 if(arcadeInputBlocked()||p.rollT>0)return false;
 const t=tState();if(!t||state.mode!=='play'||state.phase!=='combat'||p.deadT>0||state.lives<=0)return false;
 if(coop.running&&coop.role==='client'){coopAction('tiltMagnet');return true;}
 if((p.tMagnetCD||0)>0)return false;
 const held=t.balls.find(b=>b.held===(p.pid??0));if(held)return tLaunch(p,held);
 if(t.lockT>0){tNotice('MAGNET COOLING / '+Math.ceil(t.lockT)+'s',1);return false;}
 const range=dv('tilt.magnetRange',185)*(t.banks[2]?1.4:1);let nearest=null,distance=range;
 for(const b of t.balls)if(b.held<0&&dist(b,p)<distance){distance=dist(b,p);nearest=b;}
 if(!nearest){tNotice('MOVE CLOSER TO A STEEL BALL',2);p.tMagnetCD=.2;return false;}
 nearest.held=p.pid??0;nearest.holdT=dv('tilt.holdSeconds',4);nearest.vx=nearest.vy=0;p.tMagnetCD=.25;
 tNotice('BALL HELD / AIM / T TO LAUNCH',4);audio.play('power');tBurst(nearest.x,nearest.y,'#84eed6',.4);return true;
}
function tBankHit(index){
 const t=tState();if(!t||t.targets[index]||t.stage!=='banks')return;
 t.targets[index]=true;const target=T_TARGETS[index];t.combo++;t.comboT=3;addScore(250*Math.min(6,t.combo));tBurst(target.x,target.y,T_COLORS[target.bank],1.5);floatText('TARGET DOWN',target.x,target.y+17,T_COLORS[target.bank],.8);audio.play('cash');
 const bank=target.bank;if(!t.banks[bank]&&T_TARGETS.every((s,i)=>s.bank!==bank||t.targets[i])){
  t.banks[bank]=true;addScore(dv('tilt.bankValue',1500));spawnPickup(bank===0?'spread':bank===1?'shield':'invulnerability',AX(480),AY(392),25);
  tNotice(['POWER BANK / BALL DAMAGE UP','CASH BANK / BUMPER PAYOUT DOUBLED','AIM BANK / MAGNET RANGE UP'][bank],4);audio.play('clear');
 }
 if(t.targets.every(Boolean))tMultiball();
}
function tMultiball(){const t=tState();if(!t||t.stage==='multiball'||t.stage==='boss'||t.stage==='clear')return;t.stage='multiball';t.multiT=dv('tilt.multiballSeconds',12);t.lockT=0;t.heat=0;for(let i=0;i<3;i++)tServe(AX(380+i*100),AY(375),-Math.PI/2+(i-1)*.4);enemyBullets=[];tNotice('MULTIBALL / DOUBLE BUMPER PAYOUTS',5);announce('MULTIBALL!','Three target banks are down. Keep the balls alive. The machine is waking up.','',2.5,'SHOOT / CATCH / BANK / CASH');audio.play('nuke');}
function tSkipBoss(){const t=tState();if(!t)return;t.targets.fill(true);t.banks.fill(true);t.stage='banks';enemies=[];enemyBullets=[];hazards=[];t.balls=[];tServe(AX(380),AY(380));tServe(AX(580),AY(380));tAwaken();}
function tAwaken(){
 const t=tState();if(!t||t.stage==='boss'||t.stage==='clear')return;t.stage='boss';t.multiT=0;t.lockT=0;t.heat=0;enemyBullets=[];hazards=[];
 const e=spawnEnemy('tEngine',0);e.x=AX(480);e.y=AY(168);e.spawn=1.6;e.tPause=.3;e.shootT=3;e.tOpen=false;
 if(t.balls.length<2)tServe();for(const q of coopLiving())q.invuln=Math.max(q.invuln,2.5);
 announce('THE TILT ENGINE','Launch steel balls into the core when its shutters open. Normal gunfire cannot break its armor.','',3,'WATCH THE CORE / CHARGE BALLS ON BUMPERS');audio.play('warning');
}
function tFinish(){const t=tState();if(!t||t.stage==='clear')return;roomRecord().tSummary={drains:t.drains,overheats:t.overheats||0,engineDown:true};t.stage='clear';t.balls=[];t.lockT=0;t.heat=0;enemies=[];enemyBullets=[];hazards=[];for(let i=0;i<12;i++)spawnPickup(i%3?'cash':'gold',AX(280+i%6*80),AY(240+Math.floor(i/6)*80),45);addScore(dv('tilt.jackpot',15000));tBurst(AX(480),AY(168),'#f8d980',3);clearWave();tNotice('JACKPOT! / TAKE ONE GIFT / USE A DOOR',8);audio.play('clear');}
function tDamageFilter(e,damage,kind,owner){
 if(!isTilt()||e.type!=='tEngine')return false;
 if(e.tPause>0||!e.tOpen||kind!=='pinball'){
  if(tLocal.hitHint<state.t){tLocal.hitHint=state.t+2.5;floatText(!e.tOpen?'SHUTTERS CLOSED':'USE A STEEL BALL',e.x,e.y+53,'#e4c785',.85);}return true;
 }
 const before=e.hp,bound=e.tPhase<3?e.maxHp*(3-e.tPhase)/3:0;e.hp=Math.max(bound+(dv('tilt.holdBoss',false)&&e.tPhase===3?.01:0),e.hp-damage);floatDamage(e,before-e.hp);e.hit=.13;tBurst(e.x,e.y,'#f4c978',1);audio.play('boom');
 if(e.hp<=0){e.dead=true;creditEnemy(e);tFinish();}
 else if(e.tPhase<3&&e.hp<=bound+.001){e.tPhase++;e.tPause=1.6;e.tAge=0;e.tOpen=false;enemyBullets=[];hazards=[];for(const q of coopLiving())q.invuln=Math.max(q.invuln,2);announce('ENGINE / PHASE '+e.tPhase,e.tPhase===2?'Watch the red shot fans. Keep a ball ready for the open core.':'The core pulls steel balls inward. Use its pull to set up a shot.','',1.8,e.tPhase===2?'OVERDRIVE':'MAGNETIC MELTDOWN');}
 return true;
}
function tEnemyDeath(e,noDrop){
 tBurst(e.x,e.y,e.type==='tThief'?'#d49eec':'#f5c47a',1.1);
 if(e.tCarry)tServe(e.x,e.y,-Math.PI/2,e.tOwner||0);
 if(!noDrop&&Math.random()<.2)spawnPickup(Math.random()<.65?'cash':'gold',e.x,e.y);
}
function tEnemyUpdate(e,dt){
 e.tAge=(e.tAge||0)+dt;if(e.spawn>0)return;
 const target=e.type==='tThief'&&!e.tCarry?tState().balls.filter(b=>b.held<0).sort((a,b)=>dist(a,e)-dist(b,e))[0]||p:p;
 const d=dist(e,target)||1,dir=norm(target.x-e.x,target.y-e.y);let factor=1;
 if(e.type==='tSentry'){factor=d<220?-.35:d<270?0:1;e.shootT-=dt;
  if(e.shootT<.5&&e.shootT>0){e.tTell=e.shootT;e.aim=Math.atan2(p.y-e.y,p.x-e.x);}
  if(e.shootT<=0&&dv('enemy.fire',true)){const a=e.aim,shotSpeed=dv('tilt.enemyShotSpeed',125)*dv('enemy.bulletSpeed',1)*dv('enemy.'+e.type+'.bulletSpeed',1);e.tTell=0;if(enemyBullets.length<180)enemyBullets.push({x:e.x+Math.cos(a)*18,y:e.y+Math.sin(a)*18,vx:Math.cos(a)*shotSpeed,vy:Math.sin(a)*shotSpeed,r:4,t:5,type:'tiltBank',dead:false,tBounces:0});e.shootT=dv('tilt.sentryGap',3.2)/dv('enemy.frequency',1)/dv('enemy.'+e.type+'.frequency',1);audio.play('enemyShot');}}
 if(e.tCarry){factor=-.65;if(e.x<BOUNDS.l+18||e.x>BOUNDS.r-18||e.y<BOUNDS.t+18){e.dead=true;tNotice('BALL STOLEN / A NEW BALL IS ON ITS WAY',2);return;}}
 let vx=dir.x,vy=dir.y;for(const o of nearby(e.x,e.y))if(o!==e&&!o.dead&&o.type!=='tEngine'){const l=dist(o,e);if(l>0&&l<30){vx+=(e.x-o.x)/l;vy+=(e.y-o.y)/l;}}
 e.x=clamp(e.x+vx*e.speed*factor*dt,BOUNDS.l,BOUNDS.r);e.y=clamp(e.y+vy*e.speed*factor*dt,BOUNDS.t,BOUNDS.b);tPushFromBumpers(e);
 if(p.deadT<=0&&dist(e,p)<e.r+p.r-2)hitPlayer();
}
function tPushFromBumper(q,s){const dx=q.x-s.x,dy=q.y-s.y,d=Math.hypot(dx,dy),r=q.r+s.r;if(d<r){const nx=d>.001?dx/d:1,ny=d>.001?dy/d:0;q.x=s.x+nx*r;q.y=s.y+ny*r;}}
function tPushFromBumpers(q){if(tLocal.coreClock!==clock){tLocal.coreClock=clock;tLocal.core=enemies.find(e=>e.type==='tEngine'&&!e.dead&&e.spawn<=0)||null;}for(const s of T_BUMPERS)tPushFromBumper(q,s);const core=tLocal.core;if(core&&!core.dead)tPushFromBumper(q,core);}
function tReflect(b,x,y,r,kick=0){
 const dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy),rr=r+b.r;if(d>=rr)return false;
 const nx=d>.001?dx/d:0,ny=d>.001?dy/d:1;b.x=x+nx*(rr+.1);b.y=y+ny*(rr+.1);const dot=b.vx*nx+b.vy*ny;
 if(dot<0){b.vx-=2*dot*nx;b.vy-=2*dot*ny;}b.vx+=nx*kick;b.vy+=ny*kick;return true;
}
function tBulletContact(b){
 const t=tState();if(!t||b.dead)return false;
 for(const ball of t.balls)if(ball.held<0){
  const dx=b.x-b.px,dy=b.y-b.py,len=dx*dx+dy*dy,u=len?clamp(((ball.x-b.px)*dx+(ball.y-b.py)*dy)/len,0,1):0;
  if(Math.hypot(b.px+dx*u-ball.x,b.py+dy*u-ball.y)<ball.r+b.r+1){const n=norm(b.vx,b.vy);ball.vx+=n.x*dv('tilt.shotImpulse',140);ball.vy+=n.y*dv('tilt.shotImpulse',140);ball.owner=b.owner??0;ball.charge=Math.min(3,ball.charge+.12);b.dead=true;spark(ball.x,ball.y,'#94e9dc',3,65);return true;}
 }
 for(const s of T_BUMPERS)if(tReflect(b,s.x,s.y,s.r)){b.tBounces=(b.tBounces||0)+1;b.damage*=1.2;b.angle=Math.atan2(b.vy,b.vx);b.hitIds.clear();if(b.tBounces>dv('tilt.shotBounces',2))b.dead=true;spark(b.x,b.y,'#e8d28d',3,65);return true;}
 for(let i=0;i<T_TARGETS.length;i++){const target=T_TARGETS[i];if(!t.targets[i]&&Math.hypot(b.x-target.x,b.y-target.y)<19+b.r){b.dead=true;if(tLocal.hitHint<state.t){tLocal.hitHint=state.t+3;floatText('STEEL BALLS BREAK TARGETS',target.x,target.y+24,'#e8d28d',.7);}return true;}}
 return false;
}
function tShotWall(b,hostile=false){
 if(!isTilt())return;let bounced=false;
 if(b.x<(BOUNDS.l)||b.x>(BOUNDS.r)){b.x=clamp(b.x,(BOUNDS.l),(BOUNDS.r));b.vx*=-1;bounced=true;}
 if(b.y<(BOUNDS.t)||b.y>(BOUNDS.b)){b.y=clamp(b.y,(BOUNDS.t),(BOUNDS.b));b.vy*=-1;bounced=true;}
 if(bounced){b.tBounces=(b.tBounces||0)+1;if(b.tBounces>(hostile?1:dv('tilt.shotBounces',2)))b.dead=true;else if(!hostile){b.damage*=1.2;b.hitIds.clear();}b.angle=Math.atan2(b.vy,b.vx);}
}
function tStep(dt){
 const t=tState();if(!t||state.phase!=='combat')return;t.time+=dt;t.noticeT=Math.max(0,t.noticeT-dt);t.heat=Math.max(0,t.heat-dv('tilt.heatCool',9)*dt);t.lockT=Math.max(0,t.lockT-dt);t.flipper=Math.max(0,t.flipper-dt);t.comboT=Math.max(0,t.comboT-dt);if(t.comboT===0)t.combo=0;
 const players=coop.running?coop.players:[p];for(const q of players)q.tMagnetCD=Math.max(0,(q.tMagnetCD||0)-dt);
 // Balls cannot tunnel through thin targets: use bounded substeps below 4 world units.
 for(const b of t.balls){
  b.age+=dt;b.hitCD=Math.max(0,b.hitCD-dt);
  if(b.held>=0){const q=players.find(q=>(q.pid??0)===b.held&&q.deadT<=0&&(coop.running?q.lives>0:state.lives>0)&&q.connected!==false);if(!q){b.held=-1;b.vy=140;}else{b.x=clamp(q.x+Math.cos(q.aim)*26,BOUNDS.l+10,BOUNDS.r-10);b.y=clamp(q.y+Math.sin(q.aim)*26,BOUNDS.t+10,BOUNDS.b-10);b.holdT-=dt;if(b.holdT<=0)tLaunch(q,b,true);continue;}}
  b.vy+=dv('tilt.gravity',78)*dt;let speed=Math.hypot(b.vx,b.vy);const cap=dv('tilt.maxSpeed',690);if(speed>cap){b.vx*=cap/speed;b.vy*=cap/speed;speed=cap;}
  const steps=Math.max(1,Math.ceil(speed*dt/4)),h=dt/steps;
  for(let j=0;j<steps&&!b.dead;j++){
   b.x+=b.vx*h;b.y+=b.vy*h;
   if(b.x<(BOUNDS.l+8)||b.x>(BOUNDS.r-8)){b.x=clamp(b.x,(BOUNDS.l+8),(BOUNDS.r-8));b.vx*=-1;}
   if(b.y<(BOUNDS.t+8)){b.y=(BOUNDS.t+8);b.vy=Math.abs(b.vy);}
   if(b.y>(BOUNDS.b-8)){if(b.x>AX(480)-52&&b.x<AX(480)+52){b.dead=true;t.drains++;t.combo=0;t.comboT=0;tBurst(b.x,(BOUNDS.b-4),'#ed9b94',.7);tNotice('BALL LOST / FREE REPLACEMENT INCOMING',2);break;}b.y=(BOUNDS.b-8);b.vy=-Math.abs(b.vy)*.95;}
   for(let i=0;i<3;i++){
    const s=T_BUMPERS[i];if(tReflect(b,s.x,s.y,s.r,t.lockT>0?0:dv('tilt.bumperKick',105))&&b.hitCD<=0){b.hitCD=.09;b.charge=Math.min(3,b.charge+1);b.mask|=1<<i;tLocal.bumperFlash[i]=.2;tBurst(s.x,s.y,T_COLORS[i],.55);addScore((i+1)*100*(t.banks[1]?2:1)*(t.stage==='multiball'?2:1));audio.play('cash');
     if(b.mask===7){b.mask=0;b.circuits=(b.circuits||0)+1;roomRecord().tCircuits=Math.max(roomRecord().tCircuits||0,b.circuits);if(!roomRecord().tCircuit){roomRecord().tCircuit=true;addScore(2500);}tNotice('BUMPER CIRCUIT '+b.circuits+'/3 ON THIS BALL / KEEP IT ALIVE',3);}}
   }
   // The lower flippers are safe, automatic return paddles; tilt temporarily disables them.
   if(b.vy>0&&t.lockT<=0)for(const side of[-1,1]){const pivot=AX(480)+side*163,a=side*(t.flipper>0?.50:-.10),ex=pivot-side*108*Math.cos(a),ey=(BOUNDS.b-42)-side*108*Math.sin(a),dx=ex-pivot,dy=ey-(BOUNDS.b-42),u=clamp(((b.x-pivot)*dx+(b.y-(BOUNDS.b-42))*dy)/(dx*dx+dy*dy),0,1),cx=pivot+u*dx,cy=(BOUNDS.b-42)+u*dy;if(Math.hypot(b.x-cx,b.y-cy)<b.r+8){const launch=-Math.PI/2-side*.42;b.vx=Math.cos(launch)*dv('tilt.launchSpeed',530);b.vy=Math.sin(launch)*dv('tilt.launchSpeed',530);b.y=cy-b.r-9;t.flipper=.2;tBurst(b.x,b.y,'#b3e7dd',.3);}}
   for(let i=0;i<T_TARGETS.length;i++){const s=T_TARGETS[i];if(!t.targets[i]&&tReflect(b,s.x,s.y,17,25)){tBankHit(i);break;}}
   for(const e of enemies){if(e.dead||e.spawn>.34||Math.hypot(e.x-b.x,e.y-b.y)>=e.r+b.r)continue;
    if(e.type==='tThief'&&!e.tCarry&&b.charge<1){e.tCarry=true;e.tOwner=b.owner;b.dead=true;tNotice('BALL THIEF / SHOOT IT TO RELEASE THE BALL',3);break;}
    if(b.hitCD<=0){tReflect(b,e.x,e.y,e.r,15);b.hitCD=.12;const d=dv('tilt.ballDamage',7)+b.charge*2+(t.banks[0]?3:0);damageEnemy(e,d,false,'pinball',b.owner);b.charge=Math.max(0,b.charge-.4);}
   }
   const vNow=Math.hypot(b.vx,b.vy);if(vNow>cap){b.vx*=cap/vNow;b.vy*=cap/vNow;}
  }
  if(!b.dead)for(const eb of enemyBullets)if(!eb.dead&&Math.hypot(eb.x-b.x,eb.y-b.y)<b.r+eb.r){eb.dead=true;spark(eb.x,eb.y,'#fff0b7',2,40);}
 }
 t.balls=t.balls.filter(b=>!b.dead);if(t.stage==='clear')return;
 t.serveT-=dt;if(t.balls.length<(t.stage==='banks'?1:3)&&t.serveT<=0){tServe(AX(480),AY(415),-Math.PI/2+rnd(-.28,.28));t.serveT=dv('tilt.serveGap',2);}
 tAssaultStep(dt);
 if(t.stage==='multiball'&&!dv('spawn.freezeClock',false)){t.multiT-=dt;if(t.multiT<=0)tAwaken();}
 if(dv('spawn.supplies',true)){t.supplyT-=dt;if(t.supplyT<=0){spawnPickup(Math.random()<.5?'invulnerability':'shield',AX(Math.random()<.5?245:715),AY(380),20);t.supplyT=dv('tilt.supplyGap',18);}}
}
// Art. The playfield uses a cached painted surface, not an image or network asset.
function tPath(points,color,width=1,close=false,fill=false){ctx.beginPath();points.forEach((s,i)=>i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]));if(close)ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=width;if(fill){ctx.fillStyle=color;ctx.fill();}else ctx.stroke();}
function tText(s,x,y,size=10,color='#e8d7ad',align='center'){ctx.save();ctx.font='bold '+size+'px "Courier New",monospace';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(s,x,y);ctx.restore();}
function tMetal(x,y,r){const a=ctx.createRadialGradient(x-r*.35,y-r*.4,1,x,y,r);a.addColorStop(0,'#ffffff');a.addColorStop(.18,'#edf8ed');a.addColorStop(.38,'#899a9b');a.addColorStop(.66,'#233c46');a.addColorStop(.83,'#91b3b7');a.addColorStop(1,'#18292d');ellipse(x,y,r,r,a);ctx.strokeStyle='#b6c7bf';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();ellipse(x-r*.3,y-r*.34,r*.16,r*.12,'#ffffff');}
function tFloor(){
 if(!tLocal.canvas||tLocal.canvas.width!==Math.ceil(W)||tLocal.canvas.height!==Math.ceil(H)){
  const c=document.createElement('canvas');c.width=Math.ceil(W);c.height=Math.ceil(H);tLocal.canvas=c;const g=c.getContext('2d');
  const base=g.createLinearGradient(0,0,0,H);base.addColorStop(0,'#142b31');base.addColorStop(.55,'#153b39');base.addColorStop(1,'#0c242e');g.fillStyle=base;g.fillRect(0,0,W,H);
  g.fillStyle='#311e23';g.fillRect(3,3,W-6,H-6);g.strokeStyle='#bc9360';g.lineWidth=2;g.strokeRect(8,8,W-16,H-16);
  const l=BOUNDS.l,r=BOUNDS.r,t=BOUNDS.t,b=BOUNDS.b;g.fillStyle=base;g.fillRect(l-9,t-9,r-l+18,b-t+18);g.strokeStyle='#aebfb2';g.lineWidth=4;g.strokeRect(l-7,t-7,r-l+14,b-t+14);g.strokeStyle='#07141e';g.lineWidth=5;g.strokeRect(l,t,r-l,b-t);
  g.save();g.beginPath();g.rect(l+4,t+4,r-l-8,b-t-8);g.clip();
  for(let i=0;i<26;i++){g.strokeStyle=i%2?'#bdd9bb08':'#ddb2740c';g.lineWidth=i%2?1:13;g.beginPath();g.moveTo(AX(480),AY(181));g.lineTo(-W*.2+i*W/18,H+40);g.stroke();}
  g.font='900 '+Math.min(116,W*.18)+'px Impact,sans-serif';g.textAlign='center';g.fillStyle='#8bc7b60c';g.fillText('TILT',W/2,AY(389));
  for(let i=0;i<1600;i++){const x=l+(Math.sin(i*123.45)+1)*(r-l)/2,y=t+(Math.sin(i*85.54)+1)*(b-t)/2;g.fillStyle=i%2?'#c3d8c405':'#030d1309';g.fillRect(x,y,2,1);}
  for(const side of[-1,1]){const x=v=>AX(480+side*v);g.strokeStyle='#111923';g.lineWidth=12;g.beginPath();g.moveTo(x(318),AY(392));g.bezierCurveTo(x(290),AY(323),x(204),AY(343),x(214),AY(189));g.bezierCurveTo(x(230),AY(83),x(83),AY(123),x(85),AY(219));g.stroke();g.strokeStyle='#b9c4b1';g.lineWidth=3;g.stroke();}
  g.restore();
  for(const x of[AX(213),AX(747)]){g.strokeStyle='#b1d4bd33';g.lineWidth=2;for(let y=AY(332);y<AY(402);y+=24){g.beginPath();g.moveTo(x-9,y);g.lineTo(x,y+7);g.lineTo(x+9,y);g.stroke();}}
 }
 ctx.drawImage(tLocal.canvas,0,0);
}
function tDrawBumper(s,i){const t=tState(),lit=tLocal.bumperFlash[i]>0,color=T_COLORS[i];ellipse(s.x+3,s.y+8,36,31,'#020c15aa');
 ctx.save();ctx.shadowColor=color;ctx.shadowBlur=fx&&lit?26:0;ellipse(s.x,s.y,s.r+5,s.r+5,'#a9b6a5');ellipse(s.x,s.y,s.r+2,s.r+2,'#253e44');ellipse(s.x,s.y,s.r-1,s.r-1,lit?'#fff4c7':t.lockT>0?'#53544d':color);ctx.restore();ellipse(s.x,s.y,s.r-7,s.r-7,'#19353b');ring(s.x,s.y,s.r-10,color,1);upright(s.x,s.y,()=>{tText(['100','200','300'][i],s.x,s.y+4,11,lit?'#ffffff':color);});
 if(lit){ctx.globalAlpha=tLocal.bumperFlash[i]*4;ring(s.x,s.y,s.r+8+(1-tLocal.bumperFlash[i]/.2)*20,color,2);ctx.globalAlpha=1;}}
function tDrawEnemy(e){
 const x=e.x,y=e.y;if(e.spawn>0)ctx.globalAlpha=clamp(1-e.spawn/1.1,.25,1);
 if(e.type==='tEngine'){
  ellipse(x,y+15,66,44,'#020c15aa');ctx.save();ctx.translate(x,y);ctx.rotate(e.tPhase===3&&fx?Math.sin(state.t*8)*.025:0);
  for(let i=0;i<12;i++){ctx.save();ctx.rotate(i*TAU/12);rect(39,-7,14,14,'#97835f');rect(45,-6,8,2,'#d2bc8a');ctx.restore();}
  ellipse(0,0,47,47,'#5e6155');ellipse(0,0,40,40,'#091e26');ring(0,0,43,'#d0ba84',2);
  if(e.tOpen){ctx.save();ctx.shadowColor='#91ead9';ctx.shadowBlur=fx?22:0;ellipse(0,0,25,25,'#81f0d1');ctx.restore();ellipse(0,0,15,15,'#f8f1c6');for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*Math.PI/2+e.tAge);rect(16,-3,8,6,'#163f42');ctx.restore();}}
  else{for(let i=-2;i<=2;i++){rect(-31,i*10-4,62,9,'#6f7665');rect(-29,i*10-4,58,2,'#b6b499');}rect(-25,-5,18,6,'#ed7874');rect(7,-5,18,6,'#ed7874');}
  ctx.restore();upright(x,y+66,()=>tText(e.tPause>0?'PHASE BREAK':e.tOpen?'CORE OPEN / HIT WITH BALL':'ARMORED / WAIT FOR GREEN',x,y+66,8,e.tOpen?'#88f2d5':'#efa593'));
 }else{
  ellipse(x,y+8,16,9,'#03111999');ctx.save();ctx.translate(x,y);ctx.rotate(e.tAge*(e.type==='tMite'?1.9:.6));
  const color=e.hit>0?'#ffffff':e.type==='tThief'?'#c294e3':e.type==='tSentry'?'#e69686':'#e3bf78';
  for(let i=0;i<6;i++){ctx.save();ctx.rotate(i*TAU/6);rect(9,-2,8,4,'#b1b6a0');ctx.restore();}
  ellipse(0,0,e.r,e.r,'#3e4e4e');ring(0,0,e.r-2,color,2);rect(-7,-4,14,8,color);rect(-5,-2,3,3,'#10222a');rect(2,-2,3,3,'#10222a');ctx.restore();
  if(e.tCarry)tMetal(x,y-20,7);if(e.tTell>0){ctx.globalAlpha=.5;ctx.setLineDash([5,7]);line(x,y,x+Math.cos(e.aim)*200,y+Math.sin(e.aim)*200,'#f39392',1);ctx.setLineDash([]);ctx.globalAlpha=1;}
 }
 ctx.globalAlpha=1;
}
// Reserve a header and an action strip. The full table stays visible on a phone.
function tDrawWorld(){
 const t=tState();if(!t)return;tFloor();drawExtendedFloor();tBossWarning();
 const active=t.stage!=='clear';for(let x=24,i=0;x<W-20;x+=21,i++){const lit=!fx||(Math.floor(t.time*5)+i)%5<3;for(const y of[14,H-14]){ellipse(x,y,3.2,3.2,lit?'#f2d39b':'#684333');}}
 if(!view.portrait){tText('T I L T !',W*.23,31,18,'#e6c28d');tText('BMBP / TABLE 01',W*.78,31,11,'#d6b885');}
 for(let i=0;i<T_TARGETS.length;i++){const s=T_TARGETS[i],down=t.targets[i],color=T_COLORS[s.bank];ellipse(s.x,s.y+5,22,18,'#03131e66');rect(s.x-17,s.y-17,34,34,down?'#13292c':'#9a926e');rect(s.x-14,s.y-15,28,29,down?'#1e433e':color);upright(s.x,s.y,()=>{tText(down?'✓':s.l,s.x,s.y+6,18,down?'#6aab94':'#1b3237');});if(down)ring(s.x,s.y,20,color,1);}
 upright(AX(151),AY(315),()=>tText('POWER',AX(151),AY(315),9,T_COLORS[0]));upright(AX(810),AY(315),()=>tText('AIM',AX(810),AY(315),9,T_COLORS[2]));
 for(let i=0;i<3;i++)tDrawBumper(T_BUMPERS[i],i);
 for(const side of[-1,1]){ctx.save();ctx.translate(AX(480)+side*163,(BOUNDS.b-42));ctx.rotate(side*(t.flipper>0?.50:-.10));tPath([[0,-12],[-side*102,-7],[-side*119,0],[-side*102,7],[0,12]],'#142229',1,true,true);tPath([[0,-9],[-side*99,-5],[-side*111,0],[-side*99,5],[0,9]],t.lockT>0?'#73675d':'#d4d4b4',1,true,true);line(0,-5,-side*99,-2,'#f2bf7a',2);tMetal(0,0,7);ctx.restore();}
 rect(AX(480)-51,(BOUNDS.b-4),102,17,'#050d16');for(let i=0;i<9;i++)line(AX(480)-46+i*11,(BOUNDS.b-4)+2,AX(480)-46+i*11,(BOUNDS.b-4)+14,'#435359');tText('BALL RETURN / PLAYERS ARE SAFE',AX(480),H-29,7,'#adbea9');
 if(active){ctx.globalAlpha=.35;ring(AX(480),AY(412),17,'#9ad9ca',1);ctx.globalAlpha=1;}
 drawPerkEffects();for(const h of hazards){const f=1-h.t/h.max;ctx.globalAlpha=.18;ellipse(h.x,h.y,h.r,h.r,'#fa8b90');ctx.globalAlpha=.8;ring(h.x,h.y,h.r,'#f79d91',2);ring(h.x,h.y,Math.max(2,h.r*(1-f)),'#fff0c2',1);ctx.globalAlpha=1;}
 for(const item of pickups)if(!item.collected)upright(item.x,item.y,()=>drawPickup(item));
 for(const e of enemies)if(!e.dead)upright(e.x,e.y,()=>isTEnemy(e)?tDrawEnemy(e):drawUnit(e,e.type));
 for(const q of coop.running?coop.players:[p])if(q.deadT<=0&&(coop.running?q.lives>0:state.lives>0))upright(q.x,q.y,()=>coop.running?coopDrawPlayer(q):drawUnit(q,'player'));
 for(const b of bullets){line(b.px??b.x-b.vx*.014,b.py??b.y-b.vy*.014,b.x,b.y,b.tBounces?'#f7d67f':WEAPONS[b.type]?.color||'#b6f6da',2);}
 for(const b of enemyBullets){ellipse(b.x,b.y,b.r+2,b.r+2,'#703841');ellipse(b.x,b.y,b.r,b.r,'#ff969e');}
 for(const b of t.balls){const trail=tLocal.trails.get(b.id)||[];if(fx&&dv('tilt.trails',true)&&b.held<0)for(let i=1;i<trail.length;i++){ctx.globalAlpha=i/trail.length*.33;line(trail[i-1][0],trail[i-1][1],trail[i][0],trail[i][1],b.charge>=1?'#fbe1a7':'#8be7d6',b.r*(i/trail.length)*1.2);}ctx.globalAlpha=1;
  ellipse(b.x+3,b.y+7,12,8,'#03101a88');if(b.charge>=1){ctx.globalAlpha=.25;ring(b.x,b.y,15,'#f5d88b',2);ctx.globalAlpha=1;}tMetal(b.x,b.y,b.r);
  if(b.held>=0){const q=(coop.running?coop.players:[p]).find(q=>(q.pid??0)===b.held);if(q){const a=tAim(q,b);ctx.save();ctx.setLineDash([5,6]);ctx.globalAlpha=.6;line(b.x,b.y,b.x+Math.cos(a)*105,b.y+Math.sin(a)*105,'#a1f7d9',1.5);ctx.restore();upright(b.x,b.y-19,()=>tText('LAUNCH',b.x,b.y-19,7,'#baf5db'));}}
 }
 for(const f of tLocal.fx){ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.globalAlpha=clamp(f.t/f.max,0,1);rect(-f.size,-1,f.size*3,2,f.color);ctx.restore();}
 drawExpansionEffects();drawEffects();for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 for(let i=0;i<4;i++)if(hasOpenDoor(i))drawDoor(doors[i],i);drawCircuitWorld();
 if(mouse.active&&state.mode==='play'&&!touch.used){ring(mouse.x,mouse.y,7,'#a8f4dc',1);line(mouse.x-11,mouse.y,mouse.x+11,mouse.y,'#a8f4dc',1);line(mouse.x,mouse.y-11,mouse.x,mouse.y+11,'#a8f4dc',1);}
}
function tGuide(open=true){menuThemeGuide('tilt',open!==false);}
function tPractice(stage='banks'){if(!devSessionAllowed())return;devBuiltIn('default');dev.values['test.room']='tilt';dev.values['test.weapon']='blaster';dev.values['test.lives']=5;dev.values['tilt.startStage']=stage;devStart('tilt');}
function tDev(action){
 if(!dev.active||!devSessionAllowed()){devStatus('Start a local test first.');return;}if(!isTilt()){devStatus('Enter the TILT room first.');return;}
 const old=state.mode;state.mode='play';try{const t=tState();if(action==='ball')tServe(p.x,p.y-30,p.aim,p.pid??0);if(action==='banks'){t.targets.fill(true);t.banks.fill(true);tMultiball();}if(action==='boss')tSkipBoss();if(action==='cool'){t.heat=0;t.lockT=0;}if(action==='tilt'){t.heat=100;t.lockT=dv('tilt.lockSeconds',3.5);}if(action==='finish')tFinish();if(action==='magnet')tMagnet();if(action==='clearBalls'){t.balls=[];t.serveT=.5;}buildGrid();}finally{state.mode=old;devReadouts();tHUD();devStatus('TILT test action applied.');}
}
function tDevSchema(){let g=devGroup('tilt','tiltStart','The Million-Dollar Machine','Local room tests. Steel balls break targets and the exposed boss core. Player shots steer balls.');devChoice(g,'tilt.startStage','Start stage','banks',{banks:'Target banks',multiball:'Multiball',boss:'The Tilt Engine'},'Next room');devField(g,'tilt.enemyCap','Maximum active table enemies',120,0,140,1,'enemies','Next arrival');devField(g,'tilt.spawnGap','Time between assault groups',3.4,.5,30,.1,'s','Next arrival');devField(g,'tilt.supplyGap','Time between protection drops',18,2,60,1,'s','Next drop');
 g=devGroup('tilt','tiltPhysics','Steel balls and magnet','Physics uses fixed steps and speed limits. The ball return cannot take a player life.',true);devField(g,'tilt.gravity','Ball pull toward return',78,0,300,5,'units/s²');devField(g,'tilt.launchSpeed','Launch speed',530,150,1000,10,'units/s','Next launch');devField(g,'tilt.maxSpeed','Maximum ball speed',690,200,1400,10,'units/s');devField(g,'tilt.shotImpulse','Push from player shots',140,20,500,10,'units/s','Next shot');devField(g,'tilt.bumperKick','Push from bumpers',105,0,400,5,'units/s','Next bounce');devField(g,'tilt.ballDamage','Base steel ball damage',7,1,100,1,'HP','Next hit');devField(g,'tilt.ballCap','Maximum steel balls',5,1,8,1,'balls','Next serve');devField(g,'tilt.serveGap','Ball replacement interval',2,.2,10,.1,'s','Next serve');devField(g,'tilt.magnetRange','Magnet catch range',185,50,1000,5,'units','Next catch');devField(g,'tilt.holdSeconds','Time before automatic launch',4,1,20,.5,'s','Next catch');devField(g,'tilt.aimAssist','Small target aim correction',true,0,1);devField(g,'tilt.shotBounces','Player shot bounces',2,0,8,1,'bounces','Next bounce');
 g=devGroup('tilt','tiltRisk','Heat, payouts and the Engine','Heat disables the magnet and return paddles. It does not remove player control.',true);devField(g,'tilt.heatPerLaunch','Heat per magnet launch',28,0,100,1,'%','Next launch');devField(g,'tilt.heatCool','Heat removed per second',9,1,50,1,'%/s');devField(g,'tilt.lockSeconds','Tilt lock duration',3.5,.5,15,.5,'s','Next tilt');devField(g,'tilt.multiballSeconds','Multiball length',12,1,90,1,'s','Next multiball');devField(g,'tilt.bossCycle','Boss shutter cycle',6.4,2,20,.1,'s');devField(g,'tilt.bossOpen','Boss open time in each cycle',3.4,1,20,.1,'s');devField(g,'tilt.bossFireGap','Boss shot interval',1.65,.5,12,.1,'s','Next attack');devField(g,'tilt.sentryGap','Sentry shot interval',3.2,.5,12,.1,'s','Next attack');devField(g,'tilt.enemyShotSpeed','Enemy shot speed',125,40,500,5,'units/s','Next shot');devField(g,'tilt.holdBoss','Do not defeat the final boss phase',false,0,1);devField(g,'tilt.bankValue','Cash per completed target bank',1500,0,50000,100,'cash','Next bank');devField(g,'tilt.jackpot','Room jackpot',15000,0,100000,500,'cash','Room clear');devField(g,'tilt.particles','Table particle count',1,0,3,.1,'×','Next burst');devField(g,'tilt.trails','Steel ball trails',true,0,1);}
function tSetup(){
 const style=document.createElement('style');style.textContent=`
 .tilt-launch{width:100%;margin-top:10px;color:#f6d197!important;background:linear-gradient(110deg,#392c2b,#182e31);border-color:#947d59!important;letter-spacing:1.2px}


.tilt-room #compactProtection{top:var(--tilt-hud-bottom,145px)!important}
 @media(max-width:720px){ .tilt-room .exit-vehicle{left:calc(12px + var(--safe-left));transform:none}}
 @media(max-height:650px) and (min-aspect-ratio:1/1){.tilt-room #compactProtection{left:calc(10px + var(--safe-left))!important;max-width:154px!important}}
 `;document.head.append(style);
 const wrap=$('screenWrap');
 const guide=document.createElement('div');guide.id='tiltGuide';guide.className='overlay hidden';guide.setAttribute('role','dialog');guide.setAttribute('aria-modal','true');guide.setAttribute('aria-labelledby','tiltHeading');wrap.append(guide);
 const title=document.createElement('button');title.id='tiltTry';title.className='secondary tilt-launch';title.textContent='TRY TILT / THE PINBALL ROOM';$('gntTry').after(title);title.onclick=()=>tGuide();
 const help=document.createElement('button');help.className='secondary';help.textContent='TILT / ROOM RULES';$('pauseHowBtn').after(help);help.onclick=()=>tGuide();
 const panel=$('dev-panel-tilt'),tools=document.createElement('div');tools.className='dev-custom dev-actions';tools.innerHTML='<button data-tilt-start="banks">START TABLE</button><button data-tilt-start="boss">START TILT ENGINE</button>'+[['ball','SERVE A BALL'],['magnet','CATCH / LAUNCH'],['banks','CLEAR TARGET BANKS'],['boss','JUMP TO ENGINE'],['cool','COOL MAGNET'],['tilt','TRIGGER TILT'],['clearBalls','CLEAR STEEL BALLS'],['finish','COMPLETE ROOM']].map(([k,v])=>devButton('tilt-'+k,v)).join('');panel.prepend(tools);
 const quick=$('dev-panel-quick').querySelector('.dev-shortcuts');quick.insertAdjacentHTML('afterbegin','<button data-tilt-start="banks">TILT TABLE</button><button data-tilt-start="boss">TILT ENGINE</button>');
 $('devOverlay').addEventListener('click',e=>{const b=e.target.closest('[data-tilt-start]');if(b){dev.values['tilt.startStage']=b.dataset.tiltStart;devStart('tilt');}});
 window.addEventListener('keydown',e=>{if(state.mode==='tiltGuide'){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();tGuide(false);}return;}if(isTilt()&&state.mode==='play'&&e.code==='KeyT'&&!e.repeat&&!e.target.closest('input,select,textarea')){e.preventDefault();e.stopImmediatePropagation();tMagnet();}},true);
}

// ROBOTRON / LAST HUMAN. Original pixel art and a five-wave rescue room.
// All combat state is plain data. The co-op host owns humans, conversion, and EMP.
const R_SPECS={rGrunt:[1,82,10,100],rHulk:[1,42,17,0],rSphere:[7,29,16,800],rEnforcer:[2,71,11,250],rBrain:[10,48,15,1000],rProg:[3,116,10,350],rQuark:[8,23,15,900],rTank:[5,36,15,500],rElectrode:[1,0,9,0]};
const R_NAMES={rGrunt:'Robotron / Grunt',rHulk:'Robotron / Indestructible Hulk',rSphere:'Robotron / Spheroid',rEnforcer:'Robotron / Enforcer',rBrain:'Robotron / Brain',rProg:'Robotron / Converted human',rQuark:'Robotron / Quark',rTank:'Robotron / Tank',rElectrode:'Robotron / Electrode'};
const R_COLORS={rGrunt:'#ff493e',rHulk:'#53ff76',rSphere:'#ff71ed',rEnforcer:'#ffbe50',rBrain:'#d880ff',rProg:'#ff738f',rQuark:'#77e4ff',rTank:'#688fff',rElectrode:'#ee5662'};
const R_WAVES=[
 {name:'BREAKOUT',hint:'TOUCH HUMANS TO SAVE THEM / PUSH HULKS WITH SHOTS',humans:5,types:{rGrunt:26,rHulk:3,rElectrode:9}},
 {name:'THE ROBOT FACTORY',hint:'DESTROY SPHEROIDS BEFORE THEY BUILD ENFORCERS',humans:6,types:{rGrunt:23,rSphere:2,rEnforcer:4,rHulk:3,rElectrode:8}},
 {name:'BRAIN DRAIN',hint:'BRAINS CONVERT HUMANS / BREAK THE PURPLE LINK',humans:10,types:{rGrunt:20,rBrain:3,rHulk:4,rElectrode:6}},
 {name:'RICOCHET',hint:'QUARKS BUILD TANKS / SHOOT DOWN THE BOUNCING SHELLS',humans:6,types:{rGrunt:22,rQuark:3,rTank:3,rHulk:3,rElectrode:8}},
 {name:'LAST HUMAN',hint:'EVERY MACHINE IS ACTIVE / SAVE WHO YOU CAN',humans:10,types:{rGrunt:26,rSphere:2,rBrain:3,rQuark:2,rTank:3,rEnforcer:4,rHulk:5,rElectrode:8}}
];
const rLocal={bits:[],rings:[],pad:false,sprites:new Map()};
function isRobotron(){return room==='robotron';}
function rState(){return isRobotron()?state.robotron:null;}
function isREnemy(e){return !!R_SPECS[e.type];}
function rLiving(){return coop.running?coopLiving():(p.deadT<=0&&state.lives>0?[p]:[]);}
function rActiveCount(){let n=0;for(const e of enemies)if(!e.dead&&!e.claimable&&e.type!=='rHulk'&&e.type!=='rElectrode')n++;return n;}
function rNotice(text,seconds=3){const r=rState();if(!r)return;r.notice=text;r.noticeT=seconds;if(!coop.running||p.pid===coop.myId)$('a11yStatus').textContent=text;}
function rInit(returning=false){
 state.robotron={stage:returning?'clear':'wave',wave:1,time:0,ready:0,breakT:0,humans:[],serial:0,rescued:0,lost:0,missed:0,converted:0,recovered:0,total:0,chain:0,bestChain:0,waveSaved:0,waveLost:0,waveTotal:0,history:[],emp:Math.min(dv('rob.empCap',2),dv('rob.startEMP',1)),charge:0,empCD:0,empUsed:0,overdrive:0,supplyT:12,notice:'SAVE THE HUMANS / SURVIVE THE MACHINES',noticeT:5,shotDown:0};
 rLocal.bits=[];rLocal.rings=[];
 if(returning){const saved=roomRecord().rSummary;if(saved)Object.assign(state.robotron,JSON.parse(JSON.stringify(saved)),{stage:'clear',humans:[],ready:0,overdrive:0});else state.robotron.rescued=roomRecord().rSaved||0;state.robotron.notice='HUMANITY SURVIVES / USE AN OPEN EXIT';state.robotron.noticeT=12;}
}
function rStart(){
 rInit();state.phase='combat';state.phaseT=0;state.encounter=null;state.giftChosen=false;
 (coop.running?coop.players:[p]).forEach((q,i)=>{q.x=AX(480)+(i-1.5)*27;q.y=AY(290);});
 rWave(Number(dv('rob.startWave','1')));
}
function rSafeSpot(radius=12,avoidHumans=true){
 const players=rLiving();let best={x:AX(130),y:AY(120)},rating=-Infinity;
 for(let i=0;i<100;i++){
  const v={x:rnd(BOUNDS.l+radius+8,BOUNDS.r-radius-8),y:rnd(BOUNDS.t+radius+8,BOUNDS.b-radius-8)};let score=500;
  for(const q of players)score=Math.min(score,dist(v,q)-dv('rob.safeRadius',145)-radius);
  for(const e of enemies)if(!e.dead)score=Math.min(score,dist(v,e)-e.r-radius-8);
  if(avoidHumans)for(const h of rState()?.humans||[])if(h.status==='alive')score=Math.min(score,dist(v,h)-radius-28);
  if(score>rating){rating=score;best=v;}if(score>=0)return v;
 }
 return best;
}
function rInitEnemy(e){e.rAge=0;e.rStun=0;e.rDX=0;e.rDY=0;e.rMade=0;e.rSpawnT=dv('rob.factoryGap',4);e.rTarget=0;e.rHuman=null;e.shootT=rnd(.8,1.8);}
function rSpawn(type,spot=null,warmup=null){
 if(!rState()||!R_SPECS[type]||enemies.filter(e=>!e.dead).length>=dv('rob.enemyCap',110))return null;
 const v=spot||rSafeSpot(R_SPECS[type][2]);const e=spawnEnemy(type,0);e.x=clamp(v.x,BOUNDS.l,BOUNDS.r);e.y=clamp(v.y,BOUNDS.t+e.r,BOUNDS.b-e.r);e.spawn=warmup??dv('rob.spawnWarning',1.2);return e;
}
function rHuman(spot=null,style=null){
 const r=rState();if(!r||r.humans.length>=60)return null;const v=spot||rSafeSpot(11,false);
 const h={id:++r.serial,x:v.x,y:v.y,style:style??(r.serial%3),status:'alive',angle:rnd(0,TAU),turnT:rnd(.3,1.5),captor:0,progress:0,walk:rnd(0,6),safeT:1.8};r.humans.push(h);r.total++;r.waveTotal++;return h;
}
function rWave(number){
 const r=rState();if(!r)return;number=clamp(Math.floor(number),1,5);r.wave=number;r.stage='wave';r.ready=dv('rob.spawnWarning',1.2)+.35;r.chain=0;r.waveSaved=0;r.waveLost=0;r.waveTotal=0;r.humans=[];r.supplyT=dv('rob.supplyGap',15);r.overdrive=0;
 state.phase='combat';state.phaseT=0;state.chain=0;state.chainT=0;state.mult=1;enemies=[];enemyBullets=[];bullets=[];hazards=[];flames=[];shotLines=[];pickups=[];rLocal.bits=[];
 for(const q of rLiving())q.invuln=Math.max(q.invuln,r.ready+.6);
 const cfg=R_WAVES[number-1],humans=clamp(Math.round(cfg.humans*dv('rob.humans',1)),0,40);
 // Place people first. Full robot formations appear around the living players.
 for(let i=0;i<humans;i++)rHuman();
 for(const [type,count]of Object.entries(cfg.types)){
  if(type==='rElectrode'&&!dv('rob.electrodes',true))continue;
  const n=Math.round(count*dv('rob.waveSize',1));for(let i=0;i<n;i++)rSpawn(type,null,r.ready);
 }
 if(dv('spawn.supplies',true)){
  const q=rLiving()[0]||p;
  if(number===1)spawnPickup('invulnerability',clamp(q.x+73,AX(140),AX(820)),clamp(q.y+42,AY(125),AY(430)),30);
  else spawnPickup(dv('room.robotron.gun','rapid'),AX(480),AY(350),35);
 }
 buildGrid();rNotice(cfg.hint,6);announce('WAVE '+number+' / '+cfg.name,cfg.hint,'',1.9,'ROBOTRON / LAST HUMAN');audio.play('go');
}
function rRescue(h,q=p){
 const r=rState();if(!r||h.status!=='alive'||q.deadT>0||!rLiving().includes(q))return false;
 h.status='saved';h.captor=0;h.progress=0;r.rescued++;r.waveSaved++;r.chain++;r.bestChain=Math.max(r.bestChain,r.chain);
 const value=dv('rob.rescueValue',1000)*Math.min(r.chain,5);addScore(value);roomRecord().rSaved=(roomRecord().rSaved||0)+1;
 r.charge++;if(r.charge>=dv('rob.rescuesPerEMP',3)){r.charge=0;r.emp=Math.min(dv('rob.empCap',2),r.emp+1);r.overdrive=dv('rob.overdriveSeconds',4);rNotice('RESCUE POWER / EMP CHARGED / RAPID FIRE',3);audio.play('power');}else rNotice('HUMAN SAVED / '+money(value)+' / NEXT '+money(dv('rob.rescueValue',1000)*Math.min(r.chain+1,5)),2.1);
 rBurst(h.x,h.y,'#a9fff4',1.2);rRing(h.x,h.y,'#a9fff4',75,.5);floatText('SAVED '+money(value),h.x,h.y-23,'#b6fff1',1.1);audio.play('cash');checkSecret();return true;
}
function rConvert(h,e){
 const r=rState();if(!r||h.status!=='alive')return false;
 // A full arena cannot swallow a human without creating its recoverable enemy.
 const prog=rSpawn('rProg',{x:h.x,y:h.y},.7);if(!prog){h.progress=.95;return false;}
 prog.rHuman=h.id;h.status='converted';h.captor=0;h.progress=0;r.converted++;e.rTarget=0;
 rBurst(h.x,h.y,'#ff76cd',1.3);rRing(h.x,h.y,'#ff76cd',55,.4);rNotice('HUMAN CONVERTED / DESTROY THE PROG TO FREE THEM',3);audio.play('warning');return true;
}
function rRestore(e){
 const r=rState(),h=r?.humans.find(h=>h.id===e.rHuman&&h.status==='converted');if(!h)return;
 h.status='alive';h.x=e.x;h.y=e.y;h.safeT=2.2;h.progress=0;h.captor=0;r.recovered++;e.rHuman=null;rBurst(h.x,h.y,'#afffdb',.7);floatText('HUMAN FREE',h.x,h.y-23,'#aaffde',1);
}
function rEMP(){
 if(arcadeInputBlocked()||p.rollT>0)return false;
 const r=rState();if(!r||state.mode!=='play'||state.phase!=='combat'||r.stage!=='wave'||p.deadT>0||state.lives<=0||r.ready>0)return false;
 if(coop.running&&coop.role==='client'){coopAction('robotronEMP');return true;}
 if(r.empCD>0)return false;if(r.emp<=0&&!dv('player.infiniteAbility',false)){rNotice('SAVE '+(dv('rob.rescuesPerEMP',3)-r.charge)+' HUMANS TO CHARGE AN EMP',2);return false;}
 if(!dv('player.infiniteAbility',false))r.emp--;r.empCD=.6;r.empUsed++;enemyBullets=[];hazards=[];rRing(p.x,p.y,'#9efffb',1000,.75);coopEvent('rEMP',{x:p.x,y:p.y});
 for(const e of [...enemies])if(!e.dead){e.rStun=dv('rob.empStun',2);e.burnT=0;if(e.type==='rProg'&&e.rHuman){e.dead=true;creditEnemy(e);rRestore(e);}else if(e.type!=='rHulk')damageEnemy(e,dv('rob.empDamage',4),true,'robotEMP');}
 for(const h of r.humans){h.progress=0;h.captor=0;}rNotice('EMP / SHOTS CLEARED / MACHINES STOPPED',2);state.shake=Math.max(state.shake,3);audio.play('shield');return true;
}
function rRing(x,y,color,radius=80,life=.4,send=true){rLocal.rings.push({x,y,color,radius,t:life,max:life});if(rLocal.rings.length>24)rLocal.rings.shift();if(send)coopEvent('rRing',{x,y,color,radius,life});}
function rBurst(x,y,color,power=1,send=true){
 const count=Math.round((fx?20:5)*power*dv('rob.particles',1));for(let i=0;i<count;i++){const angle=rnd(0,TAU),v=rnd(38,210)*Math.sqrt(power),life=rnd(.22,.58);rLocal.bits.push({x,y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,t:life,max:life,size:irnd(1,3),color});}
 const cap=dv('rob.particleCap',650);if(rLocal.bits.length>cap)rLocal.bits.splice(0,rLocal.bits.length-cap);
 if(power>=1.1)rRing(x,y,color,25+power*13,.22+power*.1,false);
 if(send)coopEvent('rBurst',{x,y,color,power});
}
function rFX(dt){for(const b of rLocal.bits){b.t-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=.975;b.vy*=.975;}rLocal.bits=rLocal.bits.filter(b=>b.t>0);for(const b of rLocal.rings)b.t-=dt;rLocal.rings=rLocal.rings.filter(b=>b.t>0);}
function rDamageFilter(e,damage,kind,owner){
 const r=rState();if(!r||!isREnemy(e))return false;if(e.spawn>0||r.ready>0||r.stage!=='wave')return true;
 if(e.type!=='rHulk')return false;
 e.burnT=0;e.burnDmg=0;e.hit=.09;const q=(coop.running?coop.players:[p]).find(q=>(q.pid??0)===owner)||p,n=norm(e.x-q.x,e.y-q.y);
 e.rDX=clamp((e.rDX||0)+n.x*dv('rob.hulkPush',110),-210,210);e.rDY=clamp((e.rDY||0)+n.y*dv('rob.hulkPush',110),-210,210);
 if(kind==='nuke')e.rStun=Math.max(e.rStun,dv('rob.empStun',2));
 return true;
}
function rEnemyDeath(e,noDrop){
 rBurst(e.x,e.y,R_COLORS[e.type]||'#b2fff6',e.type==='rBrain'?2:e.type==='rGrunt'?.8:1.2);
 if(e.type==='rProg')rRestore(e);
 if(e.type==='rBrain'){for(const h of rState().humans)if(h.captor===e.id){h.captor=0;h.progress=0;}}
 if(noDrop||e.type==='rElectrode')return;
 const n=Math.random();if(n<.018)spawnPickup(randomGun(),e.x,e.y,25);else if(n<.04)spawnPickup('shield',e.x,e.y,25);else if(n<.12)spawnPickup('cash',e.x,e.y,22);
}
function rEmit(e,angle,type='rSpark'){
 if(!dv('enemy.fire',true)||enemyBullets.length>=150)return;
 const speed=(type==='rShell'?dv('rob.shellSpeed',150):type==='rCruise'?dv('rob.cruiseSpeed',126):dv('rob.sparkSpeed',175))*dv('enemy.bulletSpeed',1)*dv('enemy.'+e.type+'.bulletSpeed',1);
 enemyBullets.push({x:e.x,y:e.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,t:type==='rCruise'?5:6,r:type==='rShell'?5:4,type,dead:false,rAge:0,rBounces:0,rSpeed:speed});
}
function rEnemyUpdate(e,dt){
 const r=rState();if(!r||r.stage!=='wave'||r.ready>0||e.spawn>0)return;
 e.rAge+=dt;e.rStun=Math.max(0,(e.rStun||0)-dt);
 if(e.rDX||e.rDY){e.x=clamp(e.x+e.rDX*dt,BOUNDS.l,BOUNDS.r);e.y=clamp(e.y+e.rDY*dt,BOUNDS.t,BOUNDS.b);e.rDX*=Math.exp(-dt*7);e.rDY*=Math.exp(-dt*7);}
 if(e.rStun>0)return;
 const live=rLiving();if(!live.length)return;const gunTarget=live.reduce((a,q)=>dist(e,q)<dist(e,a)?q:a,live[0]);let target=gunTarget;
 let vx=0,vy=0,speed=e.speed,angle=Math.atan2(target.y-e.y,target.x-e.x),distance=dist(e,target);
 if(e.type==='rElectrode'){
  for(const q of live)if(dist(e,q)<e.r+q.r-2){hurtPlayer(q);}
  for(const g of nearby(e.x,e.y))if(g!==e&&!g.dead&&g.type==='rGrunt'&&g.spawn<=0&&dist(g,e)<g.r+e.r){g.dead=true;e.dead=true;rBurst(e.x,e.y,'#ff8860',1.1);break;}return;
 }
 if(e.type==='rHulk'||e.type==='rBrain'){
  const victims=r.humans.filter(h=>h.status==='alive');let h=victims.find(h=>h.id===e.rTarget);
  if(!h&&victims.length)h=victims.reduce((a,h)=>dist(e,h)<dist(e,a)?h:a,victims[0]);
  if(h){target=h;e.rTarget=h.id;distance=dist(e,h);angle=Math.atan2(h.y-e.y,h.x-e.x);}
  if(e.type==='rBrain'&&h&&distance<dv('rob.captureRange',78)){
   speed=0;if(!h.captor||h.captor===e.id){h.captor=e.id;h.progress=Math.min(1,h.progress+dt/dv('rob.convertSeconds',2.8));if(h.progress>=1)rConvert(h,e);}
  }
  if(e.type==='rHulk'&&h&&distance<e.r+9&&h.safeT<=0&&dv('rob.humansVulnerable',true)){
   h.status='lost';h.captor=0;h.progress=0;r.lost++;r.waveLost++;r.chain=0;rBurst(h.x,h.y,'#f5bc72',.7);rNotice('HUMAN LOST / PUSH HULKS AWAY FROM PEOPLE',2);floatText('LOST',h.x,h.y-20,'#ff8476',1);
  }
 }
 if(e.type==='rSphere'||e.type==='rQuark'){
  angle=e.seed+Math.sin(e.rAge*.6)*1.3;speed*=.7;
  e.rSpawnT-=dt*dv('rob.factoryRate',1)*dv('spawn.rate',1);
  if(e.rSpawnT<=0&&!dv('spawn.stop',false)&&!r.spawnStopped&&e.rMade<dv('rob.factoryLimit',4)){
   const pos={x:clamp(e.x+rnd(-26,26),AX(90),AX(870)),y:clamp(e.y+rnd(-26,26),AY(98),AY(464))},child=rSpawn(e.type==='rSphere'?'rEnforcer':'rTank',pos,1);
   if(child){e.rMade++;rBurst(e.x,e.y,R_COLORS[e.type],.7);}e.rSpawnT=dv('rob.factoryGap',4);
  }
 }
 if(e.type==='rEnforcer'){
  angle+=distance<170?Math.PI*.68:distance<300?Math.PI*.42*Math.sign(Math.sin(e.seed)||1):0;speed*=.8+Math.sin(e.rAge*3+e.seed)*.2;
 }
 if(e.type==='rTank'&&distance<220)angle+=Math.PI/2;
 if(e.type==='rGrunt')angle+=Math.sin(e.rAge*2+e.seed)*.055;
 if(e.type==='rProg')angle+=Math.sin(e.rAge*5+e.seed)*.25;
 vx=Math.cos(angle)*speed;vy=Math.sin(angle)*speed;e.aim=Math.atan2(target.y-e.y,target.x-e.x);
 if(e.type==='rEnforcer'||e.type==='rBrain'||e.type==='rTank'){
  const factor=dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1)*dv('rob.fireRate',1);e.shootT-=dt*factor;
  e.tell=e.shootT<.38?Math.max(.01,e.shootT):0;
  if(e.shootT<=0){const aim=Math.atan2(gunTarget.y-e.y,gunTarget.x-e.x);rEmit(e,aim,e.type==='rBrain'?'rCruise':e.type==='rTank'?'rShell':'rSpark');e.shootT=e.type==='rBrain'?dv('rob.brainFire',2.9):e.type==='rTank'?dv('rob.tankFire',2.6):dv('rob.enforcerFire',2.1);}
 }
 let sx=0,sy=0;for(const other of nearby(e.x,e.y)){if(other===e||other.dead||other.type==='rElectrode')continue;const dx=e.x-other.x,dy=e.y-other.y,d=Math.hypot(dx,dy),min=e.r+other.r;if(d>.01&&d<min){const push=(min-d)/min*48;sx+=dx/d*push;sy+=dy/d*push;}}
 e.x=clamp(e.x+(vx+sx)*dt,BOUNDS.l,BOUNDS.r);e.y=clamp(e.y+(vy+sy)*dt,BOUNDS.t,BOUNDS.b);
 for(const q of live)if(dist(e,q)<e.r+q.r-2){hurtPlayer(q);}
}
function rShotStep(b,dt){
 if(!isRobotron()||!b.type?.startsWith('r'))return;b.rAge=(b.rAge||0)+dt;
 if(b.type==='rCruise'&&rState().stage==='wave'){
  const live=rLiving();if(live.length){const q=live.reduce((a,q)=>dist(q,b)<dist(a,b)?q:a,live[0]),a=Math.atan2(b.vy,b.vx),wanted=Math.atan2(q.y-b.y,q.x-b.x)+Math.sin(b.rAge*8)*.32,delta=Math.atan2(Math.sin(wanted-a),Math.cos(wanted-a)),turn=dv('rob.cruiseTurn',1.7)*dt,heading=a+clamp(delta,-turn,turn);b.vx=Math.cos(heading)*b.rSpeed;b.vy=Math.sin(heading)*b.rSpeed;}
 }
 if(b.type==='rShell'){
  let bounced=false;if(b.x<AX(67)){b.x=AX(67);b.vx=Math.abs(b.vx);bounced=true;}else if(b.x>AX(893)){b.x=AX(893);b.vx=-Math.abs(b.vx);bounced=true;}
  if(b.y<AY(77)){b.y=AY(77);b.vy=Math.abs(b.vy);bounced=true;}else if(b.y>AY(481)){b.y=AY(481);b.vy=-Math.abs(b.vy);bounced=true;}
  if(bounced){b.rBounces=(b.rBounces||0)+1;if(b.rBounces>dv('rob.shellBounces',3))b.dead=true;else rBurst(b.x,b.y,'#87bdff',.25,false);}
 }
 // Hulks are moving cover. Player shots and EMP can also clear these attacks.
 for(const e of nearby(b.x,b.y))if(!e.dead&&e.type==='rHulk'&&e.spawn<=0&&dist(e,b)<e.r+b.r){b.dead=true;rBurst(b.x,b.y,'#7bff9e',.25,false);break;}
}
function rClearShot(b){if(b.dead)return;b.dead=true;const r=rState();if(r)r.shotDown++;rBurst(b.x,b.y,'#fff2bd',.32,false);}
function rBulletContact(b){
 if(!isRobotron())return false;const vx=b.x-b.px,vy=b.y-b.py,len2=vx*vx+vy*vy||1;for(const shot of enemyBullets){if(shot.dead)continue;const t=clamp(((shot.x-b.px)*vx+(shot.y-b.py)*vy)/len2,0,1);if(Math.hypot(shot.x-b.px-vx*t,shot.y-b.py-vy*t)<shot.r+b.r+2){rClearShot(shot);if(b.type==='rocket'){b.dead=true;splash(b.x,b.y,rocketBlast(b),b.damage,b.owner??0);}else if(b.type!=='laser')b.dead=true;if(b.dead)return true;}}
 return false;
}
function rFire(a,demo=false){
 const r=rState();if(!r||r.stage!=='wave'||r.ready>0)return;
 p.aim=a;p.fireT=dv('rob.blasterInterval',.11)/(1+bonusValue('rate'))/dv('player.fireRate',1)/(r.overdrive>0?1.55:1);
 const speed=dv('rob.blasterSpeed',760),damage=dv('rob.blasterDamage',1.25)*(1+bonusValue('damage'))*dv('player.damage',1),cx=Math.cos(a),cy=Math.sin(a);
 bullets.push({x:p.x+cx*12,y:p.y+cy*12,px:p.x,py:p.y,vx:cx*speed,vy:cy*speed,angle:a,type:'blaster',t:1.3,r:3,damage,owner:p.pid??0,hitIds:new Set(),dead:false});if(!demo){state.shots++;recordBump('shots');}audio.play('shot');
}
function rFinish(){
 const r=rState();if(!r||r.stage==='clear')return;r.stage='clear';r.ready=0;r.overdrive=0;enemies=[];enemyBullets=[];hazards=[];
 roomRecord().rSaved=Math.max(roomRecord().rSaved||0,r.rescued);roomRecord().rSummary={wave:r.wave,rescued:r.rescued,lost:r.lost,missed:r.missed,total:r.total,converted:r.converted,recovered:r.recovered,empUsed:r.empUsed,history:r.history.slice(),bestChain:r.bestChain,shotDown:r.shotDown};checkSecret();clearWave();rNotice('HUMANITY SURVIVES / '+r.rescued+' SAVED / TAKE ONE GIFT',15);rRing(AX(480),AY(280),'#acfff3',500,1);audio.play('clear');
}
function rStep(dt){
 const r=rState();if(!r||state.phase==='transition')return;r.time+=dt;r.noticeT=Math.max(0,r.noticeT-dt);r.empCD=Math.max(0,r.empCD-dt);r.overdrive=Math.max(0,r.overdrive-dt);
 if(state.phase!=='combat'||r.stage==='clear')return;
 r.ready=Math.max(0,r.ready-dt);
 // Rescue runs on the host once, outside the per-player movement loop.
 const live=rLiving();for(const h of r.humans){if(h.status==='converted'&&!enemies.some(e=>!e.dead&&e.rHuman===h.id)){h.status='alive';h.safeT=2.2;h.progress=0;h.captor=0;r.recovered++;}if(h.status!=='alive')continue;h.safeT=Math.max(0,h.safeT-dt);
  const brain=h.captor?enemies.find(e=>e.id===h.captor&&!e.dead&&e.rStun<=0&&e.spawn<=0):null;if(!brain||dist(h,brain)>dv('rob.captureRange',78)+5){h.captor=0;h.progress=Math.max(0,h.progress-dt*2);}
  if(r.ready<=0&&!dv('sim.freezeAI',false)&&!dv('rob.freezeHumans',false)){
   h.turnT-=dt;if(h.turnT<=0){h.turnT=rnd(.6,1.8);h.angle+=rnd(-1.7,1.7);}
   const speed=dv('rob.humanSpeed',21)*(h.captor?.32:1);h.x+=Math.cos(h.angle)*speed*dt;h.y+=Math.sin(h.angle)*speed*dt;h.walk+=dt*6;
   if(h.x<AX(94)||h.x>AX(866)){h.angle=Math.PI-h.angle;h.x=clamp(h.x,AX(94),AX(866));}if(h.y<AY(105)||h.y>AY(458)){h.angle=-h.angle;h.y=clamp(h.y,AY(105),AY(458));}
  }
  for(const q of live)if(dist(h,q)<dv('rob.rescueRadius',25)+(q.vehicle?9:0)){rRescue(h,q);break;}
 }
 if(!live.length)return;
 if(r.stage==='rescue'){
  r.breakT=Math.max(0,r.breakT-dt);
  if(r.breakT<=0){for(const h of r.humans)if(h.status==='alive'){h.status='missed';r.missed++;}r.history.push({wave:r.wave,saved:r.waveSaved,lost:r.waveLost,total:r.waveTotal});if(dv('rob.loopWave',false))rWave(r.wave);else if(r.wave>=5)rFinish();else rWave(r.wave+1);}return;
 }
 if(r.ready>0)return;
 if(dv('spawn.supplies',true)){r.supplyT-=dt;if(r.supplyT<=0){const q=live[0];spawnPickup(r.wave%2?'shield':dv('room.robotron.gun','rapid'),clamp(q.x+70,AX(130),AX(830)),clamp(q.y+45,AY(125),AY(440)),20);r.supplyT=dv('rob.supplyGap',15);}}
 if(rActiveCount()===0){
  r.stage='rescue';r.breakT=dv('rob.rescueWindow',6);enemyBullets=[];bullets=[];hazards=[];enemies=[];for(const q of live)q.invuln=Math.max(q.invuln,.8);
  addScore(dv('rob.waveBonus',1500)*r.wave);rNotice('WAVE CLEAR / RESCUE THE REMAINING HUMANS',r.breakT);rRing(AX(480),AY(280),'#9fffda',450,.65);audio.play('clear');
 }
}
// The room uses small, solid pixels, not the Geometry room's vector renderer.
const R_ART={
 rGrunt:['....yyyy....','...yyyyyy...','...ykkyky...','....yyyy....','.rrrrrrrrrr.','rrrRRRRRRrrr','yy.RRyyRR.yy','yy.RRRRRR.yy','...rrrrrr...','...rr..rr...','...rr..rr...','..rr....rr..','..rr....rr..','..ww....ww..'],
 rHulk:['.....ffff.....','....ffffff....','....fkkfkf....','.....ffff.....','..gggggggggg..','.ggGGGGGGGGgg.','gggGGGggGGGggg','gg.GGGggGGG.gg','gg.GGGGGGGG.gg','ff.gggggggg.ff','...gggggggg...','...ggg..ggg...','...ggg..ggg...','...ggg..ggg...','..GGGG..GGGG..','..kkkk..kkkk..'],
 rBrain:['....pppppp....','..pPPpPPpPPp..','.pPPppPPppPPp.','pPPpPPppPPpPPp','pPpPpPPpPpPPpp','pPPpPPpPPppPPp','.pPwwPPwwPPp..','...ppPPPPpp...','.....gggg.....','...gGggggGg...','...gGgkkgGg...','....gggggg....','....gg..gg....','...gg....gg...','...ww....ww...'],
 rEnforcer:['......y......','.....yyy.....','.....yyy.....','....ywywy....','....yykyy....','...yyyyyyy...','..yyyyyyyyy..','.yyyyyyyyyyy.','..kkkwwwkkk..','....rrrrr....','.....rrr.....','......r......'],
 rProg:['....rrrr....','...rffffr...','...frkkff...','....ffff....','..rrrrrrrr..','.rrrwwwwrrr.','ff.rrkkrr.ff','ff.rrrrrr.ff','...rrrrrr...','...yy..yy...','...yy..yy...','..yy....yy..','..kk....kk..'],
 rTank:['..bbbbbbbb..','.bBBBBBBBBb.','bbBBwwwwBBbb','bbBBkkkkBBbb','bbBBwwwwBBbb','bbBBBBBBBBbb','bbBBBBBBBBbb','kkbbbbbbbbkk','kkkkkkkkkkkk','kk..kkkk..kk']
};
function rSprite(type){let s=rLocal.sprites.get(type);if(s)return s;const pal={y:'#ffd477',k:'#08090f',r:'#ff5048',R:'#e82d35',w:'#fff6d7',g:'#3cff68',G:'#c2ff88',f:'#e6e5c0',p:'#a548e4',P:'#e4a6ff',b:'#477cef',B:'#99bcff'};s=makeSprite(R_ART[type]||R_ART.rGrunt,pal);rLocal.sprites.set(type,s);return s;}
function rText(text,x,y,size=10,color='#e9f5ef',align='center'){ctx.save();ctx.font='bold '+size+'px "Courier New",monospace';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,x,y);ctx.restore();}
function rDrawHuman(h){
 const color=['#66e6ff','#ffb4da','#ffe36a'][h.style%3],walk=Math.sin(h.walk)>0?1:-1;
 ctx.save();ctx.translate(Math.round(h.x),Math.round(h.y));ctx.scale(h.style===2?1.7:1.9,h.style===2?1.7:1.9);
 ctx.globalAlpha=.14;rect(-9,-11,18,26,color);ctx.globalAlpha=1;
 rect(-2,-9,5,4,'#fff0c5');rect(-3,-10,6,2,h.style===1?'#f6de83':'#ab6c3e');rect(1,-8,1,1,'#142633');
 rect(-3,-4,7,7,color);rect(-5,-3,2,5,'#ffecc5');rect(4,-3,2,5,'#ffecc5');
 if(h.style===1){rect(-4,1,9,3,color);}rect(-3,3,2,4+walk,'#faf1dc');rect(2,3,2,4-walk,'#faf1dc');
 rect(-4,7+walk,3,1,'#93dce6');rect(2,7-walk,3,1,'#93dce6');ctx.restore();
 const captive=h.progress>0;ctx.save();ctx.setLineDash(captive?[]:[2,4]);ctx.strokeStyle=captive?'#f19fff':color;ctx.lineWidth=1;ctx.strokeRect(h.x-15,h.y-22,30,41);ctx.restore();
 if(captive){rect(h.x-15,h.y-29,30,4,'#352642');rect(h.x-15,h.y-29,30*h.progress,4,'#e791ff');rText('HELP!',h.x,h.y-34,7,'#ffc6ff');}
 else {line(h.x-4,h.y-28,h.x,h.y-24,color,1);line(h.x,h.y-24,h.x+4,h.y-28,color,1);}
}
function rDrawEnemy(e){
 const color=R_COLORS[e.type]||'#eee';ctx.save();ctx.translate(Math.round(e.x),Math.round(e.y));
 if(e.spawn>0){const f=clamp(e.spawn/dv('rob.spawnWarning',1.2),0,1);ctx.globalAlpha=.25;rect(-e.r-6,-e.r-6,(e.r+6)*2,(e.r+6)*2,color);ctx.globalAlpha=.8;ctx.strokeStyle=color;ctx.lineWidth=1;ctx.strokeRect(-e.r-5-f*10,-e.r-5-f*10,(e.r+5+f*10)*2,(e.r+5+f*10)*2);ctx.globalAlpha=.35;}
 if(e.type==='rElectrode'){
  rect(-8,-6,16,12,'#671d3a');rect(-7,-5,14,10,'#fa4b64');rect(-4,-9,8,18,'#fa4b64');rect(-2,-7,4,14,'#ffe582');rect(-6,-2,12,4,'#ffb468');
 }else if(e.type==='rSphere'){
  const pulse=fx?Math.sin((e.rAge||0)*5)*2:0;
  for(let i=0;i<4;i++){const rad=17-i*4;ctx.strokeStyle=i%2?'#ffcdfa':color;ctx.lineWidth=2;ctx.strokeRect(-rad,-rad,rad*2,rad*2);}
  rect(-4,-4,8,8,'#fff0fd');rect(-20,-2+pulse,40,3,'#ff71ed');
 }else if(e.type==='rQuark'){
  ctx.rotate((e.rAge||0)*.6);for(let i=0;i<3;i++){ctx.rotate(Math.PI/4);const rad=14-i*3;ctx.strokeStyle=i%2?'#bdfaff':color;ctx.lineWidth=2;ctx.strokeRect(-rad,-rad,rad*2,rad*2);}rect(-3,-3,6,6,'#e9ffff');
 }else{
  const art=rSprite(e.type),scale=e.type==='rHulk'?2.35:e.type==='rBrain'?2.15:e.type==='rTank'?2.5:1.9,bob=e.type==='rEnforcer'?Math.sin(e.walk)*2:e.type==='rGrunt'||e.type==='rProg'?Math.floor(Math.sin(e.walk)*1.2):0;
  if(dv('rob.glow',true)&&fx){ctx.globalAlpha*=.13;rect(-e.r-5,-e.r-7,(e.r+5)*2,(e.r+7)*2,color);ctx.globalAlpha/= .13;}
  ctx.drawImage(art,-art.width*scale/2,-art.height*scale/2+bob,art.width*scale,art.height*scale);
  if(e.type==='rTank'){ctx.save();ctx.rotate((e.aim||0)+view.rotation);rect(0,-3,24,6,'#aacaff');rect(18,-3,6,6,'#e4f9ff');ctx.restore();}
 }
 if(e.hit>0){ctx.globalAlpha=.5;rect(-e.r,-e.r,2*e.r,2*e.r,'#eaffff');ctx.globalAlpha=1;}
 if(e.rStun>0){rText('STOP',0,-e.r-10,7,'#a9ffff');ctx.strokeStyle='#a9ffff';ctx.lineWidth=1;ctx.strokeRect(-e.r-3,-e.r-3,(e.r+3)*2,(e.r+3)*2);}
 if(e.tell>0){rect(-2,-e.r-10,4,6,'#fff5ad');rect(-2,-e.r-2,4,2,'#fff5ad');}
 if(e.type==='rHulk')rText('PUSH',0,e.r+14,6,'#9af5ad');
 if(e.type==='rSphere'||e.type==='rQuark'){for(let i=0;i<Math.min(8,dv('rob.factoryLimit',4));i++)rect(-13+i*7,24,4,3,i<e.rMade?'#523859':color);}
 ctx.restore();
}
function rDrawPlayer(q){if(drawTacticalRoll(ctx,q))return;
 if(q.vehicle){if(coop.running)coopDrawPlayer(q);else drawUnit(q,'player');return;}
 ctx.save();ctx.translate(Math.round(q.x),Math.round(q.y));const color=coop.running?COOP_COLORS[q.pid]:'#9efff2',walk=q.moving?(Math.sin(q.walk)>0?3:-3):0;
 if(q.invuln>0||q.shield>0){ctx.strokeStyle=q.shield>0?'#6ffff0':'#c4fff8';ctx.lineWidth=1;ctx.strokeRect(-21,-25,42,48);}
 rect(-5,-18,10,8,'#fff9df');rect(-6,-19,12,3,color);rect(1,-15,4,2,'#10262e');rect(-8,-8,16,15,'#f8fbec');rect(-5,-5,10,7,color);rect(-2,-5,4,7,'#114250');
 rect(-12,-6,4,13,'#fff9df');rect(8,-6,4,13,'#fff9df');rect(-11,3,3,7,'#f1676c');rect(8,3,3,7,'#f1676c');
 rect(-7,7,5,11+walk,'#97f4e8');rect(2,7,5,11-walk,'#97f4e8');rect(-9,17+walk,7,3,'#f7f8db');rect(2,17-walk,7,3,'#f7f8db');
 const a=q.aim+view.rotation;ctx.rotate(a);rect(6,-3,17,6,'#ffdf97');rect(20,-2,5,4,'#fafff5');if(q.fireT>.055)rect(26,-2,8,4,'#e5fff9');ctx.restore();
 drawTimedProtection(ctx,q,true);if(coop.running)rText('P'+(q.pid+1),q.x,q.y+31,7,color);
}
function rDrawWorld(){
 const r=rState();if(!r)return;rect(0,0,W,H,'#070a13');rect(24,24,W-48,H-48,'#000208');
 ctx.lineWidth=2;ctx.strokeStyle='#ff524c';ctx.strokeRect(26,27,W-52,H-54);ctx.lineWidth=1;ctx.strokeStyle='#562d4a';ctx.strokeRect(18,18,W-36,H-36);
 for(const y of[12,H-12])for(let x=24;x<W-24;x+=18)rect(x,y,9,2,(x/18+Math.floor(r.time))%9<3?'#ff7261':'#54223f');
 for(const x of[12,W-12])for(let y=30;y<H-24;y+=20)rect(x,y,2,9,'#652c54');
 for(const [x,y]of[[BOUNDS.l,BOUNDS.t],[BOUNDS.r,BOUNDS.t],[BOUNDS.l,BOUNDS.b],[BOUNDS.r,BOUNDS.b]]){line(x-6,y,x+6,y,'#783044',1);line(x,y-6,x,y+6,'#783044',1);}
 drawExtendedFloor();drawPerkEffects();drawWarnings();
 for(const h of r.humans)if(h.status==='alive'&&h.captor){const e=enemies.find(e=>e.id===h.captor&&!e.dead);if(e){ctx.save();ctx.globalAlpha=.45+h.progress*.4;ctx.setLineDash([4,7]);line(e.x,e.y,h.x,h.y,'#db84ff',2);ctx.restore();}}
 for(const h of r.humans)if(h.status==='alive')upright(h.x,h.y,()=>rDrawHuman(h));
 for(const item of pickups)if(!item.collected)upright(item.x,item.y,()=>drawPickup(item));
 for(const e of enemies)if(!e.dead)upright(e.x,e.y,()=>isREnemy(e)?rDrawEnemy(e):drawUnit(e,e.type));
 for(const q of coop.running?coop.players:[p])if(q.deadT<=0&&(coop.running?q.lives>0:state.lives>0))upright(q.x,q.y,()=>rDrawPlayer(q));
 for(const b of bullets){line(b.px??b.x-b.vx*.013,b.py??b.y-b.vy*.013,b.x,b.y,r.overdrive>0?'#ffd967':WEAPONS[b.type]?.color||'#bafff5',3);rect(b.x-2,b.y-2,4,4,'#fcfff1');}
 for(const b of enemyBullets){if(b.dead)continue;const col=b.type==='rShell'?'#94baff':b.type==='rCruise'?'#ffa2ff':'#ffda72';ctx.save();ctx.translate(b.x,b.y);if(b.type==='rCruise'){const n=norm(b.vx,b.vy);line(-n.x*13,-n.y*13,0,0,col,2);rect(-3,-3,6,6,'#ffe9ff');}else if(b.type==='rShell'){ctx.rotate(r.time*3);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.strokeRect(-5,-5,10,10);rect(-2,-2,4,4,'#f0f4ff');}else{rect(-6,-1,12,2,col);rect(-1,-6,2,12,col);rect(-2,-2,4,4,'#fffae2');}ctx.restore();}
 for(const b of rLocal.bits){ctx.globalAlpha=clamp(b.t/b.max,0,1);rect(b.x,b.y,b.size*2,b.size*2,b.color);}ctx.globalAlpha=1;
 for(const b of rLocal.rings){const f=1-b.t/b.max;ctx.save();ctx.globalAlpha=(1-f)*.65;ctx.strokeStyle=b.color;ctx.lineWidth=f<.15?3:1;const size=b.radius*f;ctx.strokeRect(b.x-size,b.y-size,size*2,size*2);ctx.restore();}
 drawExpansionEffects();drawEffects();for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 for(let i=0;i<4;i++)if(hasOpenDoor(i))drawDoor(doors[i],i);drawCircuitWorld();
 if(r.stage==='rescue')upright(W/2,H/2,()=>{rect(W/2-103,H/2-29,206,43,'#041915dc');rText('RESCUE WINDOW',W/2,H/2-11,14,'#b0fff0');rText(Math.ceil(r.breakT)+'s / TOUCH THE HUMANS',W/2,H/2+6,9,'#7edaac');});
 if(mouse.active&&state.mode==='play'&&!touch.used){ctx.strokeStyle='#d4fff5';ctx.lineWidth=1;ctx.strokeRect(mouse.x-6,mouse.y-6,12,12);line(mouse.x-10,mouse.y,mouse.x+10,mouse.y,'#d4fff5');}
}
function rGuide(open=true){menuThemeGuide('robotron',open!==false);}
function rPractice(wave=1){if(!devSessionAllowed())return;devBuiltIn('default');dev.values['test.room']='robotron';dev.values['test.lives']=5;dev.values['test.weapon']='blaster';dev.values['rob.startWave']=String(wave);devStart('robotron');}
function rDev(action){
 if(!dev.active||!devSessionAllowed()){devStatus('Start a local test first.');return;}if(!isRobotron()){devStatus('Enter the Robotron room first.');return;}
 const back=state.mode;state.mode='play';try{const r=rState();if(action==='emp'){r.emp=dv('rob.empCap',2);r.empCD=0;}if(action==='pulse')rEMP();if(action==='human')rHuman({x:clamp(p.x+55,AX(110),AX(850)),y:p.y});if(action==='save'){for(const h of r.humans)if(h.status==='alive')rRescue(h,p);}if(action==='next')r.wave>=5?rFinish():rWave(r.wave+1);if(action==='restartWave')rWave(r.wave);if(action==='finish')rFinish();if(action==='convert'){const h=r.humans.find(h=>h.status==='alive');if(h){const brain=enemies.find(e=>e.type==='rBrain'&&!e.dead)||rSpawn('rBrain');if(brain)rConvert(h,brain);}}if(action==='clearWave'){enemies=[];enemyBullets=[];}if(action==='hulk')rSpawn('rHulk',{x:clamp(p.x+100,AX(120),AX(840)),y:p.y});buildGrid();}finally{state.mode=back;devReadouts();updateHUD(true);devStatus('Robotron: '+action+'.');}
}
function rDevSchema(){
 let g=devGroup('robotron','robQuick','Last Human / room tests','Five full-screen waves. Save humans by touch. Hulks and electrodes do not block a wave clear.');
 devChoice(g,'rob.startWave','Start wave','1',Object.fromEntries(R_WAVES.map((w,i)=>[i+1,(i+1)+' / '+w.name])),'Next room');
 devField(g,'rob.waveSize','Robot formation size',1,.1,2.5,.1,'×','Next wave');devField(g,'rob.humans','Human count',1,0,3,.1,'×','Next wave');devField(g,'rob.enemyCap','Maximum enemies',110,10,140,1,'enemies','New spawn');devField(g,'rob.loopWave','Repeat the same wave',false,0,1,1,'','Wave end');devField(g,'rob.spawnWarning','Spawn warning',1.2,.6,5,.1,'s','Next wave');devField(g,'rob.safeRadius','Clear space around players',145,90,220,5,'px','New formation');devField(g,'rob.rescueWindow','Safe rescue time between waves',6,1,30,.5,'s','Next clear');
 g=devGroup('robotron','robRescue','Human rescue + conversion','Player fire is safe for humans. Hulks crush humans. Brains convert them. Destroy the converted enemy or use EMP to free them.',true);
 devField(g,'rob.rescueValue','Base rescue value',1000,0,10000,100,'cash','Next rescue');devField(g,'rob.rescueRadius','Contact rescue distance',25,12,100,1,'px');devField(g,'rob.humanSpeed','Human movement speed',21,0,100,1,'px/s');devField(g,'rob.freezeHumans','Stop human movement',false,0,1);devField(g,'rob.humansVulnerable','Hulks can kill humans',true,0,1);devField(g,'rob.convertSeconds','Time to convert a human',2.8,.5,15,.1,'s');devField(g,'rob.captureRange','Brain capture distance',78,20,180,1,'px');devField(g,'rob.waveBonus','Wave clear base bonus',1500,0,10000,100,'cash','Next clear');
 g=devGroup('robotron','robPower','Rescue EMP + pulse rifle','EMP charges are shared in co-op. Each full rescue charge also starts a short pulse-rifle overdrive.',true);
 devField(g,'rob.startEMP','Starting EMP charges',1,0,5,1,'charges','Next room');devField(g,'rob.empCap','Maximum EMP charges',2,1,5,1,'charges');devField(g,'rob.rescuesPerEMP','Rescues per EMP charge',3,1,10,1,'humans');devField(g,'rob.empDamage','EMP damage',4,0,100,1,'HP','Next use');devField(g,'rob.empStun','EMP stun time',2,.1,10,.1,'s','Next use');devField(g,'rob.overdriveSeconds','Rescue overdrive duration',4,0,20,.5,'s','Next charge');devField(g,'rob.blasterInterval','Pulse rifle fire interval',.11,.035,1,.005,'s','New shot');devField(g,'rob.blasterSpeed','Pulse rifle shot speed',760,200,1600,10,'px/s','New shot');devField(g,'rob.blasterDamage','Pulse rifle damage',1.25,.1,50,.05,'HP','New shot');
 g=devGroup('robotron','robMachines','Factories + enemy fire','Per-type health, speed, score, and fire multipliers are in the Enemies section.',true);
 devField(g,'rob.electrodes','Include electrodes',true,0,1,1,'','Next wave');devField(g,'rob.hulkPush','Hulk push per hit',110,0,300,5,'px/s','Next hit');devField(g,'rob.factoryGap','Time between factory spawns',4,.5,30,.1,'s','Next spawn');devField(g,'rob.factoryLimit','Children per factory',4,0,10,1,'enemies','Next spawn');devField(g,'rob.factoryRate','Factory rate multiplier',1,0,5,.1,'×');devField(g,'rob.fireRate','Room enemy fire multiplier',1,0,5,.1,'×');devField(g,'rob.enforcerFire','Enforcer shot interval',2.1,.3,20,.1,'s','Next attack');devField(g,'rob.brainFire','Brain missile interval',2.9,.3,20,.1,'s','Next attack');devField(g,'rob.tankFire','Tank shot interval',2.6,.3,20,.1,'s','Next attack');devField(g,'rob.sparkSpeed','Enforcer shot speed',175,40,500,5,'px/s','New shot');devField(g,'rob.shellSpeed','Tank shell speed',150,40,500,5,'px/s','New shot');devField(g,'rob.cruiseSpeed','Cruise missile speed',126,40,400,5,'px/s','New shot');devField(g,'rob.cruiseTurn','Cruise missile turn speed',1.7,0,6,.1,'rad/s');devField(g,'rob.shellBounces','Tank shell bounces',3,0,10,1,'bounces');devField(g,'rob.supplyGap','Time between supplies',15,3,60,1,'s','Next supply');
 g=devGroup('robotron','robEffects','Pixel effects','Reduced screen effects keep fewer fragments and disable the outer glow.',true);devField(g,'rob.particles','Pixel burst amount',1,0,3,.1,'×','Next burst');devField(g,'rob.particleCap','Pixel fragment limit',650,0,1400,25,'particles','Next burst');devField(g,'rob.glow','Small sprite glow',true,0,1);
}
function rSetup(){
 const style=document.createElement('style');style.textContent=`
 .rob-launch{width:100%;margin-top:10px!important;border-color:#fa7969!important;background:linear-gradient(100deg,#41222d,#122e36)!important;color:#ffcaad!important}



.robotron-room #compactProtection{top:calc(174px + var(--safe-top))!important}.robotron-room .exit-vehicle{left:calc(15px + var(--safe-left));transform:none}.robotron-room .vignette{box-shadow:inset 0 0 26px #0004}
 @media(max-width:650px){.robotron-room #compactProtection{top:calc(185px + var(--safe-top))!important}}
 @media(max-height:520px) and (min-aspect-ratio:1/1){.robotron-room #devBadge{left:auto;right:12px;bottom:4px;font-size:6px;padding:3px}.robotron-room #compactProtection{top:auto!important;bottom:calc(70px + var(--safe-bottom));left:calc(10px + var(--safe-left))!important;max-width:150px!important;font-size:8px}}
 `;document.head.append(style);
 const wrap=$('screenWrap');
 const guide=document.createElement('div');guide.id='robGuide';guide.className='overlay hidden';guide.setAttribute('role','dialog');guide.setAttribute('aria-modal','true');guide.setAttribute('aria-labelledby','robHeading');wrap.append(guide);
 const title=document.createElement('button');title.id='robTry';title.className='secondary rob-launch';title.textContent='TRY ROBOTRON / LAST HUMAN';$('tiltTry').after(title);title.onclick=()=>rGuide();
 const help=document.createElement('button');help.className='secondary';help.textContent='ROBOTRON / RESCUE RULES';help.onclick=()=>rGuide();$('pauseHowBtn').after(help);
 const tools=document.createElement('div');tools.className='dev-custom dev-actions';tools.innerHTML='<button data-rob-wave="1">START ROOM</button><button data-rob-wave="3">BRAIN WAVE</button><button data-rob-wave="4">TANK WAVE</button><button data-rob-wave="5">FINAL WAVE</button>'+[['emp','FILL EMP'],['pulse','USE EMP'],['human','ADD HUMAN'],['save','RESCUE ALL'],['convert','CONVERT HUMAN'],['hulk','ADD HULK'],['clearWave','CLEAR ROBOTS'],['next','NEXT WAVE'],['restartWave','RESTART WAVE'],['finish','COMPLETE ROOM']].map(([k,v])=>devButton('rob-'+k,v)).join('');$('dev-panel-robotron').prepend(tools);
 $('dev-panel-quick').querySelector('.dev-shortcuts').insertAdjacentHTML('afterbegin','<button data-rob-wave="1">ROBOTRON</button><button data-rob-wave="3">BRAIN DRAIN</button><button data-rob-wave="5">LAST HUMAN</button>');
 $('devOverlay').addEventListener('click',e=>{const b=e.target.closest('[data-rob-wave]');if(b){dev.values['rob.startWave']=b.dataset.robWave;devStart('robotron');}});
 window.addEventListener('keydown',e=>{if(state.mode==='robGuide'){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();rGuide(false);}return;}if(isRobotron()&&state.mode==='play'&&e.code==='KeyT'&&!e.repeat&&!e.target.closest('input,select,textarea')){e.preventDefault();e.stopImmediatePropagation();rEMP();}},true);
}

/* RINGFALL: an original top-down Halo-inspired combat sandbox.
   World geometry stays in world units. adaptiveLayout fits and rotates the whole arena. */
const H_SPECS={hGrunt:[6,62,10,180],hElite:[18,90,13,700],hJackal:[9,65,12,450],hSniper:[8,63,11,650],hHunter:[90,46,24,2500],hStalker:[16,110,12,850],hZealot:[210,90,20,15000]};
const H_NAMES={hGrunt:'Grunt / morale',hElite:'Elite / shield tactics',hJackal:'Jackal / directional shield',hSniper:'Jackal / beam rifle',hHunter:'Hunter / bonded pair',hStalker:'Elite / active camouflage',hZealot:'Zealot / Silent Judgment'};
const H_COLORS={hGrunt:'#d89757',hElite:'#658df2',hJackal:'#a4c99e',hSniper:'#de97f7',hHunter:'#4e85d9',hStalker:'#a8bdce',hZealot:'#e7bc69'};
const H_GUNS={
 assault:{name:'MA5 ASSAULT RIFLE',short:'MA5 / ASSAULT',color:'#c3d7b8',rate:.092,damage:1.7,speed:930,mag:32,reload:1.65,spread:.065,life:.9,kind:'kinetic'},
 battle:{name:'BR55 BATTLE RIFLE',short:'BR55 / BURST',color:'#e4d8b3',rate:.42,damage:2.6,speed:1150,mag:36,reload:2,spread:.012,life:.9,kind:'precision'},
 magnum:{name:'M6D MAGNUM',short:'M6D / MAGNUM',color:'#e8e1cd',rate:.34,damage:6,speed:1080,mag:12,reload:1.35,spread:.012,life:.85,kind:'precision'},
 plasmaPistol:{name:'PLASMA PISTOL',short:'PLASMA PISTOL',color:'#93fb6b',rate:.15,damage:1.8,speed:510,mag:100,reload:2.3,spread:.01,life:1.5,kind:'plasma'},
 plasmaRifle:{name:'PLASMA RIFLE',short:'PLASMA RIFLE',color:'#77dfff',rate:.11,damage:1.4,speed:620,mag:100,reload:2.2,spread:.028,life:1.3,kind:'plasma'},
 needler:{name:'NEEDLER',short:'NEEDLER',color:'#f89feb',rate:.11,damage:1,speed:420,mag:20,reload:1.8,spread:.065,life:1.7,kind:'needle'},
 shotgun:{name:'M90 SHOTGUN',short:'M90 / SHOTGUN',color:'#ebc193',rate:.82,damage:2.5,speed:920,mag:6,reload:2.1,spread:.24,life:.23,kind:'kinetic'},
 sniper:{name:'SRS99 SNIPER RIFLE',short:'SRS99 / SNIPER',color:'#ccf1ed',rate:.95,damage:18,speed:2400,mag:4,reload:2.5,spread:0,life:.6,kind:'precision'},
 rocket:{name:'M41 SPNKR',short:'M41 / ROCKETS',color:'#ffc58b',rate:.9,damage:34,speed:460,mag:2,reload:2.7,spread:0,life:2,kind:'rocket'},
 sword:{name:'ENERGY SWORD',short:'ENERGY SWORD',color:'#a1eaff',rate:.68,damage:26,speed:0,mag:100,reload:2.4,spread:0,life:0,kind:'sword'}
};
const hLocal={fx:[],rings:[],paths:new Map(),pad:{}};
ROOMS.halo={name:'HALO / RINGFALL',short:'RINGFALL',tier:3,theme:'halo',kind:'halo',count:3,ports:[[0,'last'],[1,'robotron']],secret:'reclaimer',clue:SECRET_RULES.halo.clue,challenge:'Capture three relays in any order. Break shields with plasma. Flank Jackals and Hunters. Defeat the bonded pair and the cloaked Zealot, then hold the extraction pad. R reloads, X swaps weapons, T throws a grenade, G changes grenade type, F strikes, and E takes a field weapon.',spawn:'Grunt squads, shielded Elites, Jackals, snipers, Hunters, camouflaged sword Elites, and the Zealot',gun:'rapid',color:'#aaca8b',pos:[565,425],pattern:[0,1,2,3]};
SECRETS.reclaimer={name:'THE RECLAIMER CACHE',short:'RECLAIMER',parent:'halo',theme:'vault',kind:'lounge',challenge:'A safe cache for the squad. Take the supplies, then return to the cleared ring.',spawn:'No enemies / supplies and prizes',color:'#c3e6a5'};
function isHalo(){return room==='halo';}
function isHEnemy(e){return !!H_SPECS[e.type];}
function hState(){return isHalo()?state.halo:null;}
function hLiving(){return coop.running?coop.players.filter(q=>q.connected&&q.lives>0&&q.deadT<=0):(state.lives>0&&p.deadT<=0?[p]:[]);}
function hSetNotice(text,seconds=4){const h=hState();if(!h)return;h.notice=text;h.noticeT=seconds;$('a11yStatus').textContent=text;}
function hStat(key,n=1){const h=hState();if(h)h.stats[key]=(h.stats[key]||0)+n;}
function hGunLevel(gun,q=p){return currentPerk(q)==='F'?clamp(gun.level||1,1,3):1;}
function hMagazine(gun,q=p,seconds=bonusValue('ammo',q)){return Math.max(1,Math.round(H_GUNS[gun.id].mag*(currentPerk(q)==='E'?.5:1)*(1+seconds/BASE_WEAPON_SECONDS)));}
function hFireInterval(seconds,q=p){return seconds/(1+bonusValue('rate',q))/dv('player.fireRate',1);}
function hInfiniteAmmo(q=p){return currentPerk(q)==='D'||dv('player.infiniteWeapon',false);}
function hChargeTime(gun,q=p){return dv('halo.overchargeTime',.8)/(1+.25*(hGunLevel(gun,q)-1));}
function hNewGun(id,q=p){const gun={id:H_GUNS[id]?id:'assault',level:1,fireT:0,ammo:0,reload:0,heat:0,lock:0,charge:0,burst:0,burstT:0};gun.ammo=hMagazine(gun,q);return gun;}
function hSyncFire(q=p){if(currentPerk(q)==='E'&&q.hGuns?.length)q.fireT=Math.min(...q.hGuns.map(gun=>gun.fireT||0));}
function hPlayerInit(q,reset=false){
 if(!q.hOriginal)q.hOriginal={weapon:q.weapon,weaponT:q.weaponT,weaponMax:q.weaponMax,weaponLevel:q.weaponLevel||1,weaponSlots:(q.weaponSlots||[]).map(slot=>({...slot})),storedWeapon:q.storedWeapon,storedWeaponT:q.storedWeaponT,storedWeaponMax:q.storedWeaponMax};
 q.weapon='blaster';q.weaponT=0;q.weaponLevel=1;q.weaponSlots=[];q.storedWeapon=null;q.storedWeaponT=0;q.storedWeaponMax=0;
 if(reset||!q.hGuns){q.hGuns=[hNewGun(dv('halo.primary','assault'),q),hNewGun(dv('halo.secondary','plasmaPistol'),q)];if(currentPerk(q)==='E')q.hGuns=q.hGuns.filter((gun,i,all)=>all.findIndex(other=>other.id===gun.id)===i);q.hSlot=0;q.hHP=dv('halo.health',100);q.hShield=dv('halo.shield',75);q.hGrenades=[dv('halo.frags',2),dv('halo.stickies',2)];q.hGrenadeKind=0;q.hHitT=0;q.hGrenadeCD=0;q.hMeleeCD=0;q.hSwapCD=0;q.hSwing=0;q.hSwingAim=0;q.hFireHeld=false;q.hFlash=0;}
}
function hLeave(){for(const q of coop.running?coop.players:[p]){if(q.hOriginal){Object.assign(q,q.hOriginal);delete q.hOriginal;}q.hGuns=null;}hLocal.paths.clear();}
function hCover(){return [{x:AX(270),y:AY(207),w:82,h:28},{x:AX(690),y:AY(207),w:82,h:28},{x:AX(270),y:AY(350),w:66,h:26},{x:AX(690),y:AY(350),w:66,h:26},{x:AX(438),y:AY(270),w:30,h:72},{x:AX(522),y:AY(270),w:30,h:72}];}
const H_MARINE_HEALTH=100;
function hHitMarine(m){
 if(m.dead||m.hp<=0||state.mode!=='play'||state.phase!=='combat'||hState().ready>0)return false;
 m.hp=Math.max(0,m.hp-1);m.hitT=.2;hBurst(m.x,m.y,'#e6c897',.3);
 if(m.hp===0){
  m.dead=true;m.fireT=0;hStat('marineDeaths');
  hSetNotice('MARINE '+(m.id+1)+' DOWN / '+hState().marines.filter(q=>!q.dead).length+' SURVIVORS',4);
  floatText('MARINE DOWN',m.x,m.y-25,'#ffa8a0',2);
 }
 return true;
}
function hInit(returning=false){
 const saved=roomRecord().hSummary;
 state.halo={stage:returning?'clear':'relays',time:0,ready:returning?0:2.2,notice:'BREAK THEIR SHIELDS. BREAK THEIR FORMATION.',noticeT:5,cover:hCover(),relays:[{x:AX(157),y:AY(145),id:'comms',name:'COMMS',progress:0,captured:returning},{x:AX(480),y:AY(135),id:'armory',name:'ARMORY',progress:0,captured:returning},{x:AX(803),y:AY(145),id:'shield',name:'SHIELD',progress:0,captured:returning}],marines:[{id:0,x:AX(134),y:AY(304),saved:returning,fireT:1,r:9,hp:H_MARINE_HEALTH,hitT:0,dead:false},{id:1,x:AX(480),y:AY(324),saved:returning,fireT:1.4,r:9,hp:H_MARINE_HEALTH,hitT:0,dead:false},{id:2,x:AX(826),y:AY(304),saved:returning,fireT:1.8,r:9,hp:H_MARINE_HEALTH,hitT:0,dead:false}],racks:[{id:++uid,x:AX(174),y:AY(413),gun:'shotgun',t:0},{id:++uid,x:AX(334),y:(BOUNDS.b-42),gun:'battle',t:0},{id:++uid,x:AX(626),y:(BOUNDS.b-42),gun:'sniper',t:0},{id:++uid,x:AX(786),y:AY(413),gun:'needler',t:0},{id:++uid,x:AX(480),y:AY(393),gun:'assault',t:0},{id:++uid,x:AX(480),y:AY(187),gun:'rocket',locked:!returning,t:0}],grenades:[],drops:[],corpses:[],extraction:0,waves:0,group:0,supplyT:14,spawnStopped:false,bossPhase:0,bossDead:returning,stats:{kills:0,shieldBreaks:0,flanks:0,supercombines:0,marines:0,grenades:0,...(returning?saved?.stats:{})}};
 hLocal.fx=[];hLocal.rings=[];hLocal.paths.clear();
 for(const q of coop.running?coop.players:[p]){if(q.vehicle){if(coop.running)coopWith(q,()=>leaveVehicle(false));else leaveVehicle(false);}hPlayerInit(q,!returning);Object.assign(q,hSafe(q.x,q.y,q.r));}
 if(returning){if(saved?.marines)state.halo.marines=saved.marines.map(m=>({...m}));state.halo.notice='MISSION COMPLETE / CHOOSE A DOOR';state.halo.noticeT=99;}
}
function hStart(){hInit();state.phase='combat';state.phaseT=0;state.spawned=0;state.encounter=null;state.giftChosen=false;state.banner=null;
 const start=dv('halo.startStage','relays');
 if(start==='relays'){hSquad(AX(155),AY(140),'patrol',0);hSquad(AX(480),AY(120),'shield',1);hSquad(AX(805),AY(140),'sniper',2);}else{for(const r of hState().relays)r.captured=true;hState().racks.find(r=>r.gun==='rocket').locked=false;if(start==='hunters')hHunters();else if(start==='zealot')hBoss();else hExtract();}
 if(start==='relays')hSetNotice('RINGFALL / CAPTURE THE THREE RELAYS IN ANY ORDER',5);audio.play('power');
}
function hInside(x,y,box,r=0){return Math.abs(x-box.x)<box.w/2+r&&Math.abs(y-box.y)<box.h/2+r;}
const H_SHIELD_TYPES=new Set(['hElite','hStalker','hZealot']);
function hRecentThreat(e){for(let i=Math.max(0,bullets.length-55);i<bullets.length;i++){const b=bullets[i];if(b.dead||b.hKind==='marine')continue;const d=dist(b,e);if(d<130&&d>15&&(e.x-b.x)*b.vx+(e.y-b.y)*b.vy>0&&Math.abs((e.x-b.x)*b.vy-(e.y-b.y)*b.vx)/(Math.hypot(b.vx,b.vy)||1)<e.r+6)return b;}}
function hLivingCached(){if(hLocal.livingClock!==clock){hLocal.livingClock=clock;hLocal.living=hLiving();}return hLocal.living;}
function hRectRay(x,y,dx,dy,box,expand=0){let near=-Infinity,far=Infinity,lo=box.x-box.w/2-expand,hi=box.x+box.w/2+expand;if(Math.abs(dx)<1e-8){if(x<lo||x>hi)return null;}else{const a=(lo-x)/dx,b=(hi-x)/dx;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}lo=box.y-box.h/2-expand;hi=box.y+box.h/2+expand;if(Math.abs(dy)<1e-8){if(y<lo||y>hi)return null;}else{const a=(lo-y)/dy,b=(hi-y)/dy;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));}return far>=Math.max(near,0)?Math.max(0,near):null;}
function hBlock(a,b,r=0){const dx=b.x-a.x,dy=b.y-a.y;return (hState()?.cover||[]).some(box=>{const t=hRectRay(a.x,a.y,dx,dy,box,r);return t!==null&&t<.999;});}
function hSafe(x,y,r=12){x=clamp(x,BOUNDS.l+r,BOUNDS.r-r);y=clamp(y,BOUNDS.t+r,BOUNDS.b-r);for(let k=0;k<5;k++)for(const box of hState()?.cover||[]){if(!hInside(x,y,box,r+1))continue;const moves=[{x:box.x-box.w/2-r-2,y},{x:box.x+box.w/2+r+2,y},{x,y:box.y-box.h/2-r-2},{x,y:box.y+box.h/2+r+2}];moves.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));x=moves[0].x;y=moves[0].y;}return{x,y};}
function hMove(q,dx,dy,clamped=true){const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/7));const cover=hState()?.cover||[];for(let i=0;i<steps;i++){const nx=q.x+dx/steps,ny=q.y+dy/steps;if(!cover.some(b=>hInside(nx,q.y,b,q.r)))q.x=nx;if(!cover.some(b=>hInside(q.x,ny,b,q.r)))q.y=ny;}if(clamped){q.x=clamp(q.x,BOUNDS.l+q.r,BOUNDS.r-q.r);q.y=clamp(q.y,BOUNDS.t+q.r,BOUNDS.b-q.r);}}
function hRoute(e,target){
 if(!hBlock(e,target,e.r+3))return target;
 let old=hLocal.paths.get(e.id);if(old&&old.until>hState().time&&dist(old.target,target)<35){while(old.path.length&&dist(e,old.path[0])<12)old.path.shift();if(old.path.length)return old.path[0];}
 const nodes=[{x:e.x,y:e.y},hSafe(target.x,target.y,e.r+4)];for(const b of hState().cover)for(const sx of[-1,1])for(const sy of[-1,1]){const q={x:b.x+sx*(b.w/2+e.r+5),y:b.y+sy*(b.h/2+e.r+5)};if(q.x>AX(75)&&q.x<AX(885)&&q.y>AY(85)&&q.y<AY(475)&&!hState().cover.some(c=>hInside(q.x,q.y,c,e.r+1)))nodes.push(q);}
 const costs=nodes.map(()=>Infinity),parent=[],used=new Set();costs[0]=0;
 for(let pass=0;pass<nodes.length;pass++){let u=-1;for(let i=0;i<nodes.length;i++)if(!used.has(i)&&(u<0||costs[i]<costs[u]))u=i;if(u<0||costs[u]===Infinity)break;if(u===1)break;used.add(u);for(let v=1;v<nodes.length;v++)if(!used.has(v)&&!hBlock(nodes[u],nodes[v],e.r+2)){const d=costs[u]+dist(nodes[u],nodes[v]);if(d<costs[v]){costs[v]=d;parent[v]=u;}}}
 const path=[];let n=1;while(parent[n]!==undefined){path.unshift(nodes[n]);n=parent[n];}hLocal.paths.set(e.id,{target:{x:target.x,y:target.y},path,until:hState().time+.65});return path[0]||target;
}
function hInitEnemy(e){e.hShieldMax=(e.type==='hElite'?dv('halo.eliteShield',20):e.type==='hStalker'?12:e.type==='hJackal'?dv('halo.jackalShield',28):e.type==='hZealot'?dv('halo.bossShield',38):0)*e.hpScale;e.hShield=e.hShieldMax;e.hRegenT=0;e.hStun=0;e.hAge=0;e.hFear=0;e.hReveal=0;e.hNails=0;e.hNailT=0;e.hAction='patrol';e.hTimer=0;e.hRecover=0;e.hAim=0;e.hDashX=0;e.hDashY=0;e.hPhase=1;e.hPhaseT=0;e.hEnraged=false;e.hPartner=0;e.hDodgeCD=1;e.hLeader=0;e.hBurst=0;e.hBurstT=0;e.hGrenadeT=rnd(5,8);e.shootT=rnd(1.5,3);}
function hSpawn(type,x,y,group=0,warmup=1.4){if(!hState()||!H_SPECS[type]||enemies.filter(e=>!e.dead).length>=dv('halo.enemyCap',32))return null;const e=spawnEnemy(type,0);Object.assign(e,hSafe(x,y,e.r));e.spawn=warmup;e.aim=Math.atan2(p.y-e.y,p.x-e.x);e.hAim=e.aim;return e;}
function hSquad(x,y,kind='patrol',group=++hState().group){const made=[],types=kind==='sniper'?['hElite','hSniper','hJackal','hGrunt','hGrunt']:kind==='shield'?['hElite','hJackal','hJackal','hGrunt','hGrunt']:kind==='sword'?['hStalker','hJackal','hGrunt','hGrunt']:['hElite','hGrunt','hGrunt','hGrunt'];for(let i=0;i<types.length;i++){const a=i*2.4,e=hSpawn(types[i],x+Math.cos(a)*(i?42:0),y+Math.sin(a)*(i?28:0),group,1.5);if(e)made.push(e);}const leader=made.find(e=>e.type==='hElite');for(const e of made)e.hLeader=leader?.id||0;return made;}
function hDrop(x,y,kind){const h=hState();if(!h||h.spawnStopped||dv('spawn.stop',false))return;h.drops.push({id:++uid,x,y,kind,t:dv('halo.dropWarning',2.4),max:dv('halo.dropWarning',2.4)});audio.play('warning');}
function hHunterPair(){const a=hSpawn('hHunter',AX(310),AY(145),99,2),b=hSpawn('hHunter',AX(650),AY(145),99,2);if(a&&b){a.hPartner=b.id;b.hPartner=a.id;a.shootT=1.5;b.shootT=3.2;}return[a,b];}
function hHunters(){const h=hState();h.stage='hunters';h.ready=2;h.drops=[];enemyBullets=[];hHunterPair();hSetNotice('BONDED HUNTERS / BAIT THE CHARGE. HIT THE ORANGE BACK.',6);}
function hBoss(){const h=hState();h.stage='zealot';h.ready=2;h.drops=[];enemyBullets=[];hSpawn('hZealot',AX(480),AY(126),100,2);h.bossPhase=1;hSetNotice('SILENT JUDGMENT / PLASMA BREAKS HIS SHIELD. MOVE OFF THE DASH LINE.',6);audio.play('warning');}
function hExtract(){const h=hState();h.stage='extract';h.ready=1.4;h.extraction=0;h.drops=[];h.bossDead=true;enemyBullets=[];hDrop(AX(170),AY(140),'sword');hDrop(AX(790),AY(140),'sniper');hSetNotice('PELICAN INBOUND / HOLD THE CENTRAL LANDING PAD',6);for(const q of hLiving())q.hShield=dv('halo.shield',75);checkSecret();}
function hFinish(){const h=hState();if(!h||h.stage==='clear')return;h.stage='clear';h.ready=0;h.drops=[];h.grenades=[];enemies=[];enemyBullets=[];hazards=[];h.bossDead=true;roomRecord().hMarines=h.stats.marines;roomRecord().hBoss=true;roomRecord().hSummary={stats:{...h.stats},time:h.time,marines:h.marines.map(m=>({...m}))};checkSecret();clearWave();for(const gift of sponsorGifts)Object.assign(gift,hSafe(gift.x,gift.y,23));state.banner=null;hSetNotice('EXTRACTION COMPLETE / TAKE ONE GIFT, THEN CHOOSE A DOOR',99);hBurst(AX(480),AY(280),'#b1ebaa',3);}
function hDamage(e,damage,kind='kinetic',owner=p.pid??0,source=null,noDrop=false){
 const h=hState();if(!h||!isHEnemy(e)||e.dead||e.spawn>0||h.ready>0||e.hPhaseT>0||!Number.isFinite(damage)||damage<=0)return;
 source=source||(coop.running?coop.players.find(q=>q.pid===owner):p)||p;
 const n=norm(source.x-e.x,source.y-e.y),front=n.x*Math.cos(e.aim)+n.y*Math.sin(e.aim),blast=['blast','rocket','frag','sticky','supercombine','wipe'].includes(kind)||noDrop;
 const shielded=e.hShield>0&&(e.type!=='hJackal'||front>.15&&e.hStun<=0)&&!blast;
 e.hReveal=2.2;e.hRegenT=dv('halo.enemyRegenDelay',4.2);
 if(kind==='overcharge'&&e.hShield>0){floatDamage(e,e.hShield,true);e.hShield=0;e.hStun=.8;hStat('shieldBreaks');hBurst(e.x,e.y,'#99fa78',1.5);hRing(e.x,e.y,'#b6f6ff',42,.4);floatText('SHIELD DOWN',e.x,e.y-25,'#baf5ff',1);return;}
 if(shielded){
  const before=e.hShield;e.hShield=Math.max(0,e.hShield-damage*(kind==='plasma'?dv('halo.plasmaShield',2.8):dv('halo.kineticShield',.7)));floatDamage(e,before-e.hShield,true);e.hit=.12;
  hBurst(source.x+(e.x-source.x)*.93,source.y+(e.y-source.y)*.93,e.type==='hJackal'?'#78e9ff':'#a2bbff',.24);
  if(before>0&&e.hShield<=0){e.hStun=.55;hStat('shieldBreaks');hBurst(e.x,e.y,'#b1e4ff',1.3);hRing(e.x,e.y,'#a3ebff',40,.45);floatText('SHIELD BREAK',e.x,e.y-25,'#b1f5ff',1);audio.play('shield');}else audio.play('hit');return;
 }
 if(e.type==='hHunter'){
  if(front<-.2||e.hRecover>0){damage*=dv('halo.hunterWeakness',3.4);hStat('flanks');hBurst(e.x-Math.cos(e.aim)*12,e.y-Math.sin(e.aim)*12,'#ffbd61',.4);}
  else damage*=blast?.6:dv('halo.hunterArmor',.12);
 }else if(e.type==='hJackal'&&front<=.15){damage*=1.7;hStat('flanks');}
 if(kind==='precision'&&e.hShield<=0&&['hElite','hGrunt','hStalker','hSniper'].includes(e.type))damage*=dv('halo.precisionBonus',2);
 if(kind==='melee'&&front<-.25){damage*=3;hStat('flanks');floatText('BACK STRIKE',e.x,e.y-25,'#d8f2a7',1);}
 if(blast&&e.hShield>0){const eaten=Math.min(e.hShield,damage*1.4);e.hShield-=eaten;floatDamage(e,eaten,true);damage=Math.max(damage*.3,damage-eaten/1.4);if(e.hShield<=0){hStat('shieldBreaks');hRing(e.x,e.y,'#9ddfff',48,.4);}}
 if(kind==='needle'){e.hNailT=dv('halo.needleWindow',2.2);e.hNails++;if(e.hNails>=dv('halo.needleCount',7)){e.hNails=0;e.hNailT=0;hStat('supercombines');floatText('SUPERCOMBINE',e.x,e.y-30,'#ffb9f7',1);hBlast(e.x,e.y,72,dv('halo.needleBlast',30),'supercombine',owner,false);return;}}
 const edge=e.type==='hZealot'&&e.hPhase<3?e.maxHp*(3-e.hPhase)/3:0;
 if(e.type==='hZealot')damage=Math.min(damage,Math.max(0,e.hp-edge-(dv('halo.holdBoss',false)&&e.hPhase===3?.01:0)));
 damageEnemy(e,damage,noDrop,'hRaw',owner);
 if(!e.dead&&e.type==='hZealot'&&e.hPhase<3&&e.hp<=edge+.0001){e.hPhase++;e.hPhaseT=1.7;e.hAction='phase';e.hTimer=0;e.hBurst=0;e.hShield=e.hShieldMax;e.hReveal=2.5;e.shootT=1.8;enemyBullets=[];h.grenades=h.grenades.filter(g=>!g.hostile);h.bossPhase=e.hPhase;hBurst(e.x,e.y,'#e6d68a',2);hSetNotice(e.hPhase===2?'PHASE 2 / COMMS JAMMED. WATCH THE MOTION TRACKER.':'PHASE 3 / SWORD RUSH. BAIT THE DASH INTO COVER.',4.5);if(!dv('spawn.stop',false)&&!h.spawnStopped){hDrop(AX(e.hPhase===2?170:790),AY(130),e.hPhase===2?'sniper':'sword');}}
}
function hDeath(e,noDrop){
 const h=hState();hStat('kills');hBurst(e.x,e.y,H_COLORS[e.type]||'#94c5d2',e.type==='hHunter'?2:1);h.corpses.push({x:e.x,y:e.y,type:e.type,aim:e.aim,t:18});if(h.corpses.length>30)h.corpses.shift();hLocal.paths.delete(e.id);
 if(e.type==='hElite'||e.type==='hZealot'){for(const q of enemies)if(!q.dead&&q.type==='hGrunt'&&(q.hLeader===e.id||dist(e,q)<210)){q.hFear=dv('halo.gruntPanic',4.5);q.hAction='panic';q.hBurst=0;q.hReveal=1;floatText('PANIC',q.x,q.y-18,'#ffe6a1',.85);}hSetNotice('SQUAD LEADER DOWN / GRUNTS ARE BREAKING FORMATION',3);}
 if(e.type==='hHunter'){const mate=enemies.find(q=>q.id===e.hPartner&&!q.dead);if(mate){mate.hEnraged=true;mate.hReveal=3;mate.hRecover=.7;mate.shootT=1;hSetNotice('BOND BROKEN / THE SURVIVING HUNTER ATTACKS FASTER',4);hRing(mate.x,mate.y,'#ffc47b',60,.6);}}
 if(e.type==='hZealot'){h.bossDead=true;roomRecord().hBoss=true;hSetNotice('SILENT JUDGMENT DEFEATED / CLEAR THE REMAINING GUARDS',5);checkSecret();}
 if(!noDrop){if(['hElite','hJackal','hGrunt','hStalker'].includes(e.type)&&Math.random()<.45){const gun=e.type==='hStalker'?'sword':e.type==='hJackal'?'plasmaPistol':e.type==='hGrunt'?'needler':'plasmaRifle';if(h.racks.length<24)h.racks.push({id:++uid,x:e.x,y:e.y,gun,t:35,dropped:true});}if(Math.random()<.35)spawnPickup('cash',e.x,e.y);if(Math.random()<.09)spawnPickup('hMed',e.x,e.y,25);}
}
function hAbsorbHit(amount=25){
 if(!isHalo()||p.hDying)return false;if(!p.hGuns)hPlayerInit(p);
 if(dv('player.god',false)||state.mode!=='play'||p.invuln>0||timedProtection(p)>0||p.deadT>0||state.phase!=='combat'||hState().ready>0)return true;
 if(p.vehicle||p.shield>0)return false;
 amount=Math.max(0,amount)*dv('halo.incomingDamage',1);p.hHitT=dv('halo.shieldDelay',4);p.invuln=.3;p.hFlash=.22;
 const soak=Math.min(p.hShield,amount);p.hShield-=soak;amount-=soak;
 if(soak>0){hRing(p.x,p.y,'#8bdcff',30,.22);hBurst(p.x,p.y,'#a0e6ff',.35);if(p.hShield<=0){hSetNotice('SHIELD DOWN / BREAK LINE OF SIGHT TO RECHARGE',3);audio.play('shield');hBurst(p.x,p.y,'#a8e5ff',1);}}
 p.hHP=Math.max(0,p.hHP-amount);audio.play('hit');if(fx)state.shake=Math.max(state.shake,2.5);
 if(p.hHP<=0){p.invuln=0;p.hDying=true;hitPlayer(amount);p.hDying=false;p.hHP=dv('halo.health',100);p.hShield=dv('halo.shield',75);p.hHitT=0;for(const gun of p.hGuns){gun.level=1;gun.ammo=hMagazine(gun);gun.reload=gun.heat=gun.lock=gun.burst=gun.charge=gun.fireT=0;}p.hGrenades=p.hGrenades.map(n=>Math.max(1,n));}return true;
}
function hEmit(e,a,kind='plasma',speed=240,damage=16){if(!dv('enemy.fire',true)||enemyBullets.length>=175)return;speed*=dv('halo.enemyShotSpeed',1)*dv('enemy.bulletSpeed',1)*dv('enemy.'+e.type+'.bulletSpeed',1);enemyBullets.push({x:e.x+Math.cos(a)*(e.r+3),y:e.y+Math.sin(a)*(e.r+3),px:e.x,py:e.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,angle:a,type:'hEnemy',hKind:kind,damage,t:4,r:kind==='fuel'?7:kind==='beam'?3:4,dead:false,hSpeed:speed,owner:-1});hBurst(e.x+Math.cos(a)*e.r,e.y+Math.sin(a)*e.r,kind==='needle'?'#f89be9':kind==='fuel'?'#a7fd7c':'#6cdfff',.18,false);}
function hAttackStart(e,action,seconds,angle){e.hAction=action;e.hTimer=seconds;e.hAim=angle;e.aim=angle;e.hReveal=Math.max(e.hReveal,seconds+.5);if(['snipe','fuel','lunge'].includes(action))audio.play('warning');}
function hTurn(e,angle,rate,dt){const diff=Math.atan2(Math.sin(angle-e.aim),Math.cos(angle-e.aim));e.aim+=clamp(diff,-rate*dt,rate*dt);}
function hRetreat(e,q){let best=null,cost=Infinity;for(const b of hState().cover){const n=norm(b.x-q.x,b.y-q.y),v=hSafe(b.x+n.x*(b.w/2+e.r+21),b.y+n.y*(b.h/2+e.r+21),e.r);const c=dist(e,v)+(hBlock(q,v)?0:300);if(c<cost){cost=c;best=v;}}return best||hSafe(e.x+(e.x-q.x)*.5,e.y+(e.y-q.y)*.5,e.r);}
function hEnemyUpdate(e,dt){
 const h=hState();if(!h||h.stage==='clear'||e.spawn>0||h.ready>0)return;const live=hLivingCached();if(!live.length)return;const q=live.reduce((a,b)=>dist(e,a)<dist(e,b)?a:b,live[0]);
 for(const k of['hStun','hFear','hReveal','hRegenT','hNailT','hDodgeCD','hRecover','hPhaseT'])e[k]=Math.max(0,(e[k]||0)-dt);e.hAge+=dt;if(e.hNailT<=0)e.hNails=0;
 if(e.hPhaseT>0)return;
 if(H_SHIELD_TYPES.has(e.type)&&e.hRegenT<=0&&dv('halo.enemyRegen',true))e.hShield=Math.min(e.hShieldMax,e.hShield+dv('halo.enemyShieldRate',6)*dt);
 if(e.hStun>0)return;
 const angle=Math.atan2(q.y-e.y,q.x-e.x),distance=dist(e,q),visible=!hBlock(e,q,2),fireFactor=dv('enemy.frequency',1)*dv('enemy.'+e.type+'.frequency',1)*dv('halo.fireRate',1)*(e.hEnraged?1.45:1);
 e.shootT-=dt*fireFactor;e.hGrenadeT-=dt*fireFactor;
 if(e.hBurst>0){e.hBurstT-=dt;if(e.hBurstT<=0){if(visible)hEmit(e,e.hAim+rnd(-.045,.045),e.type==='hGrunt'&&e.seed>3?'needle':'plasma',e.type==='hGrunt'?200:260,e.type==='hZealot'?19:15);e.hBurst--;e.hBurstT=.15;}}
 if(e.hAction==='dash'){
  const before={x:e.x,y:e.y},speed=dv('halo.swordDash',470)*(e.type==='hHunter'?.7:1);hMove(e,Math.cos(e.hAim)*speed*dt,Math.sin(e.hAim)*speed*dt);e.hTimer-=dt;
  if(e.hTimer<=0||dist(e,before)<speed*dt*.35){e.hAction='recover';e.hRecover=e.type==='hHunter'?1.5:1.05;e.shootT=e.type==='hZealot'&&e.hPhase===3?1.3:2.7;hBurst(e.x,e.y,e.type==='hHunter'?'#efbe74':'#a3eaff',.5);}
  for(const target of live)if(dist(e,target)<e.r+target.r+6){if(coop.running)coopWith(target,()=>hitPlayer(e.type==='hHunter'?40:34));else hitPlayer(e.type==='hHunter'?40:34);}return;
 }
 if(e.hTimer>0&&['snipe','fuel','lunge','volley'].includes(e.hAction)){
  if(e.hAction==='snipe'&&e.hTimer>.3){hTurn(e,angle,2.5,dt);e.hAim=e.aim;}
  e.hTimer-=dt;if(e.hTimer<=0){
   const action=e.hAction;e.hAction='advance';
   if(action==='snipe'){if(visible)hEmit(e,e.hAim,'beam',dv('halo.sniperSpeed',900),38);e.shootT=dv('halo.sniperGap',4.3);e.hRecover=.4;}
   if(action==='fuel'){hEmit(e,e.hAim,'fuel',185,30);e.shootT=dv('halo.hunterGap',4.8);e.hRecover=1.3;}
   if(action==='lunge'){e.hAction='dash';e.hTimer=e.type==='hHunter'?.55:.46;}
   if(action==='volley'){e.hBurst=e.type==='hZealot'?5:e.type==='hGrunt'?2:3;e.hBurstT=0;e.shootT=e.type==='hGrunt'?3.8:e.type==='hJackal'?3.2:2.8;}
  }return;
 }
 if(e.hRecover>0){e.hAction='recover';return;}
 let dest=q,speed=e.speed,action='advance';
 if(e.hFear>0){const n=norm(e.x-q.x,e.y-q.y);dest=hSafe(e.x+n.x*130,e.y+n.y*130,e.r);speed*=1.6;action='panic';e.hBurst=0;}
 else if((e.type==='hElite'||e.type==='hStalker')&&e.hShield<e.hShieldMax*.22&&e.hRegenT>0&&dv('halo.eliteRetreat',true)){dest=hRetreat(e,q);speed*=1.14;action='retreat';}
 else if(e.type==='hHunter'){
  hTurn(e,angle,e.hEnraged?1.45:.85,dt);
  if(e.shootT<=0&&visible){hAttackStart(e,distance<185?'lunge':'fuel',dv('halo.hunterWarning',1.2),angle);return;}
  if(distance<200){dest=hSafe(e.x+Math.cos(angle+1.1)*50,e.y+Math.sin(angle+1.1)*50,e.r);speed*=.55;}
 }else if(e.type==='hSniper'){
  if(distance<260){const n=norm(e.x-q.x,e.y-q.y);dest=hSafe(e.x+n.x*120,e.y+n.y*120,e.r);}else if(visible){dest=e;speed=0;}
  if(e.shootT<=0&&visible){hAttackStart(e,'snipe',dv('halo.sniperWarning',1.25),angle);return;}
 }else if(e.type==='hStalker'||e.type==='hZealot'&&(e.hPhase===3||(Math.floor(e.hAge/5)%2===0&&distance<300))){
  if(e.shootT<=0&&distance<320&&visible){hAttackStart(e,'lunge',e.type==='hZealot'?.85:1,angle);return;}
  if(distance<90)dest=hSafe(e.x+Math.cos(angle+1.1)*110,e.y+Math.sin(angle+1.1)*110,e.r);
 }else{
  const preferred=e.type==='hGrunt'?170:e.type==='hJackal'?235:215;
  if(visible&&distance<preferred+70){const sign=Math.sin(e.seed)>0?1:-1,strafe=angle+sign*(distance<preferred?2.2:1.45);dest=hSafe(e.x+Math.cos(strafe)*100,e.y+Math.sin(strafe)*100,e.r);speed*=e.type==='hJackal'?.5:.85;action=e.type==='hElite'?'flank':'skirmish';}
  if(e.shootT<=0&&visible&&distance<620){hAttackStart(e,'volley',e.type==='hGrunt'?.55:.38,angle);return;}
 }
 if(action!=='panic'&&action!=='retreat'&&e.hGrenadeT<=0&&['hElite','hZealot'].includes(e.type)&&distance<390&&visible&&dv('halo.enemyGrenades',true)){hThrowEnemyGrenade(e,q);e.hGrenadeT=7+Math.random()*3;}
 if(H_SHIELD_TYPES.has(e.type)&&e.hDodgeCD<=0&&dv('halo.eliteDodge',true)){
  let threat=h.grenades.find(g=>!g.hostile&&dist(g,e)<100&&g.t<1.25);
  if(!threat)threat=hRecentThreat(e);
  if(threat){const n=norm(e.x-threat.x,e.y-threat.y),sgn=Math.sin(e.seed)>0?1:-1;e.hDashX=-n.y*sgn;e.hDashY=n.x*sgn;e.hDodgeCD=dv('halo.dodgeGap',2.4);e.hEvade=.25;e.hReveal=.5;}
 }
 if(e.hEvade>0){e.hEvade-=dt;hMove(e,e.hDashX*260*dt,e.hDashY*260*dt);e.hAction='evade';return;}
 e.hAction=action;const goal=hRoute(e,dest),d=dist(e,goal);if(d>5){const n=norm(goal.x-e.x,goal.y-e.y);let sx=0,sy=0;for(const other of nearby(e.x,e.y))if(other!==e&&!other.dead){const gap=dist(e,other),need=e.r+other.r+5;if(gap>0&&gap<need){sx+=(e.x-other.x)/gap*24;sy+=(e.y-other.y)/gap*24;}}hMove(e,(n.x*speed+sx)*dt,(n.y*speed+sy)*dt);}
 if(e.type!=='hHunter')hTurn(e,angle,e.type==='hJackal'?1.8:5,dt);
 for(const target of live)if(dist(e,target)<e.r+target.r-2){if(coop.running)coopWith(target,()=>hitPlayer(e.type==='hHunter'?28:14));else hitPlayer(e.type==='hHunter'?28:14);}
}
function hGun(q=p){return q.hGuns?.[q.hSlot||0];}
function hWeaponValue(g,key,q=p){
 const value=dv('halo.weapon.'+g.id+'.'+key,H_GUNS[g.id][key]),upgrade=hGunLevel(g,q)-1;
 if(key==='damage'&&['magnum','sniper','rocket','sword'].includes(g.id))return value*(1+.25*upgrade);
 if(g.id==='assault'&&key==='rate')return value/(1+.15*upgrade);
 if(g.id==='assault'&&key==='spread')return value/(1+.5*upgrade);
 return value;
}
function hShot(q,gun,a,kind=null,damage=null){
 const w=H_GUNS[gun.id],k=kind||w.kind,speed=hWeaponValue(gun,'speed',q)*dv('halo.shotSpeed',1),life=w.life,level=hGunLevel(gun,q);
 const bullet={x:q.x+Math.cos(a)*15,y:q.y+Math.sin(a)*15,px:q.x,py:q.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,angle:a,t:life,r:k==='rocket'?5:k==='overcharge'?7:k==='needle'?3:2,damage:(damage??hWeaponValue(gun,'damage',q))*(1+bonusValue('damage',q))*dv('player.damage',1),type:'hShot',hKind:k,hWeapon:gun.id,weaponLevel:level>1?level:undefined,owner:q.pid??0,dead:false,hitIds:new Set(),hSpeed:speed};
 if(k==='overcharge'){bullet.damage=4*(1+.25*(level-1))*(1+bonusValue('damage',q))*dv('player.damage',1);bullet.vx=Math.cos(a)*350;bullet.vy=Math.sin(a)*350;bullet.hSpeed=350;bullet.t=2;}
 bullets.push(bullet);state.shots++;recordBump('shots');q.hFlash=.055;if(bullets.length>600)bullets.splice(0,bullets.length-600);
}
function hSound(id,send=true){if(send)coopEvent('hSound',{sound:id});if(!audio.ctx||muted||state.mode==='title')return;const t=audio.ctx.currentTime;switch(id){
 case'assault':case'battle':audio.hiss(.045,.1,2200);audio.tone(105,.065,'sawtooth',.09,48);break;
 case'magnum':audio.hiss(.06,.13,3300);audio.tone(190,.12,'triangle',.13,45);break;
 case'needler':audio.tone(1500,.09,'triangle',.09,520);audio.tone(2650,.04,'sine',.04,1300);break;
 case'plasmaPistol':case'plasmaRifle':audio.tone(560,.14,'sawtooth',.07,190);audio.tone(980,.10,'sine',.08,390);break;
 case'overcharge':audio.tone(320,.35,'sawtooth',.10,55);audio.tone(1500,.22,'sine',.09,180);audio.hiss(.18,.09,1800);break;
 case'shotgun':audio.hiss(.2,.20,2200);audio.tone(90,.23,'sawtooth',.14,26);break;
 case'sniper':audio.hiss(.1,.13,4900);audio.tone(240,.18,'triangle',.12,40);break;
 case'rocket':audio.play('rocket');break;
 case'sword':case'melee':audio.hiss(.15,.09,3300);audio.tone(id==='sword'?950:150,.18,'triangle',.12,id==='sword'?220:60);break;
 case'reload':audio.hiss(.035,.08,2800);audio.tone(220,.05,'square',.04,120);audio.hiss(.05,.07,1300,t+.13);break;
}}
function hFire(a){
 if(currentPerk()!=='E')return hFireSingle(a);if(!p.hGuns)hPlayerInit(p);
 const selected=p.hSlot;try{for(let i=0;i<p.hGuns.length;i++){const gun=p.hGuns[i];if(gun.fireT>0)continue;p.hSlot=i;p.fireT=0;hFireSingle(a);gun.fireT=p.fireT;}}finally{p.hSlot=selected;hSyncFire();}
}
function hFireSingle(a){
 const h=hState();if(!h||h.ready>0||h.stage==='clear'||state.phase!=='combat'||p.deadT>0)return;if(!p.hGuns)hPlayerInit(p);const gun=hGun(),level=hGunLevel(gun);
 if(gun.burst>0)return;
 if(gun.reload>0||gun.lock>0||p.hSwapCD>0)return;if(gun.ammo<=0&&!hInfiniteAmmo()){hReload(p);return;}
 p.aim=a;
 if(gun.id==='plasmaPistol'){
  gun.charge+=.05;p.fireT=hFireInterval(.05);if(gun.charge<hChargeTime(gun))return;
  hShot(p,gun,a,'overcharge');gun.charge=0;if(!hInfiniteAmmo())gun.ammo=Math.max(0,gun.ammo-14);gun.heat+=.34;p.fireT=hFireInterval(.55);hSound('overcharge');return;
 }
 p.fireT=hFireInterval(hWeaponValue(gun,'rate'));
 if(gun.id==='battle'){gun.burst=2+level;gun.burstT=0;return;}
 if(gun.id==='sword'){hStrike(true);if(!hInfiniteAmmo())gun.ammo=Math.max(0,gun.ammo-7);return;}
 const count=gun.id==='shotgun'?6+2*level:gun.id==='needler'?level:1;const spreadMax=hWeaponValue(gun,'spread');for(let i=0;i<count;i++){const spread=gun.id==='shotgun'?(i-(count-1)/2)*.065:rnd(-spreadMax,spreadMax);hShot(p,gun,a+spread);}
 if(!hInfiniteAmmo())gun.ammo--;if(gun.id==='plasmaRifle'){gun.heat=Math.min(1.2,gun.heat+.092/(1+.5*(level-1)));if(gun.heat>=1){gun.lock=dv('halo.overheatTime',2);hSetNotice('PLASMA RIFLE OVERHEATED / SWAP WEAPONS OR LET IT COOL',2);}}
 hSound(gun.id);
}
function hReload(q=p,gun=hGun(q)){
 if(!gun||gun.reload>0||q.hSwapCD>0||hInfiniteAmmo(q)&&gun.heat<=0)return false;
 if(gun.ammo>=hMagazine(gun,q)&&gun.heat<=0)return false;
 gun.charge=0;gun.burst=0;gun.reload=hWeaponValue(gun,'reload',q)*dv('halo.reloadScale',1);
 if(gun.id.startsWith('plasma')||gun.id==='sword')gun.lock=Math.max(gun.lock,gun.reload);hSound('reload');return true;
}
function hPlayerTick(dt,v){
 if(!p.hGuns)hPlayerInit(p);for(const key of['hHitT','hGrenadeCD','hMeleeCD','hSwapCD','hSwing','hFlash','hThrowCD'])p[key]=Math.max(0,(p[key]||0)-dt);
 const h=hState(),bonus=h.relays.find(r=>r.id==='shield')?.captured;if(p.hHitT<=0&&p.deadT<=0)p.hShield=Math.min(dv('halo.shield',75),p.hShield+dv('halo.shieldRate',24)*(bonus?1.35:1)*dt);
 for(const gun of p.hGuns){const before=gun.reload;gun.fireT=Math.max(0,(gun.fireT||0)-dt);gun.reload=Math.max(0,gun.reload-dt);gun.lock=Math.max(0,gun.lock-dt);gun.heat=Math.max(0,gun.heat-dt*.23);if(before>0&&gun.reload===0){gun.ammo=hMagazine(gun);gun.heat=0;audio.play('power');}}
 for(const gun of currentPerk()==='E'?p.hGuns:[hGun()]){
  if(gun.burst>0){gun.burstT-=dt;if(gun.burstT<=0){if(gun.ammo>0||hInfiniteAmmo()){hShot(p,gun,p.aim+rnd(-.009,.009));if(!hInfiniteAmmo())gun.ammo--;hSound('battle');}gun.burst--;gun.burstT=hFireInterval(.065);}}
  if(!v.firing&&p.hFireHeld&&gun.id==='plasmaPistol'&&gun.charge>0){if((gun.ammo>0||hInfiniteAmmo())&&gun.reload<=0&&gun.lock<=0&&h.ready<=0&&state.phase==='combat'){hShot(p,gun,p.aim);if(!hInfiniteAmmo())gun.ammo--;gun.fireT=hFireInterval(.15);if(currentPerk()!=='E')p.fireT=gun.fireT;hSound('plasmaPistol');}gun.charge=0;}
  if(gun.ammo<=0&&gun.reload<=0&&!hInfiniteAmmo())hReload(p,gun);
 }
 hSyncFire();p.hFireHeld=v.firing;
 if(h.ready<=0&&state.phase==='combat'){
  if(p.hPickupSpot&&dist(p,p.hPickupSpot)>62)p.hPickupSpot=null;
  const rack=hNearestRack();
  if(!p.hPickupSpot&&rack&&dist(p,rack)<23*(1+bonusValue('magnet'))){hAction('take');p.hPickupSpot={x:rack.x,y:rack.y};}
 }
}
function hNearestRack(q=p){return hState()?.racks.filter(r=>!r.locked&&r.t>=0&&dist(q,r)<dv('halo.pickupRange',48)*(1+bonusValue('magnet',q))&&!hBlock(q,r)).sort((a,b)=>dist(a,q)-dist(b,q))[0]||null;}
function hAction(action){
 if(arcadeInputBlocked()||p.rollT>0)return false;
 const h=hState();if(!h||state.mode!=='play'||state.lives<=0||p.deadT>0||state.phase==='transition')return false;
 if(coop.running&&coop.role==='client'){coopAction('halo-'+action);return true;}
 if(!p.hGuns)hPlayerInit(p);
 if(action==='perk'){return usePerkAction();}
 if(action==='swap'||/^slot-[0-2]$/.test(action)){
  const next=action==='swap'?(p.hSlot+1)%p.hGuns.length:Number(action.slice(-1));if(next>=p.hGuns.length||next===p.hSlot||p.hSwapCD>0)return false;
  if(currentPerk()!=='E'){hGun().charge=0;hGun().burst=0;}p.hSlot=next;p.hSwapCD=.2;p.fireT=Math.max(p.fireT,.2);audio.play('power');return true;
 }
 if(action==='reload'){let reloaded=false;for(const gun of currentPerk()==='E'?p.hGuns:[hGun()])if(hReload(p,gun))reloaded=true;return reloaded;}
 if(action==='type'){p.hGrenadeKind=1-p.hGrenadeKind;audio.play('power');return true;}
 if(action==='take'){
  const rack=hNearestRack();if(!rack)return false;
  const current=currentPerk()==='E'?p.hGuns.find(gun=>gun.id===rack.gun):hGun();let equipped;
  if(current?.id===rack.gun){
   if(currentPerk()==='F')current.level=Math.min(3,(current.level||1)+1);
   current.ammo=hMagazine(current);current.reload=current.heat=current.lock=current.burst=current.charge=current.fireT=0;equipped=current;
   if(currentPerk()==='E'||currentPerk()==='F')h.racks=h.racks.filter(item=>item!==rack);
  }else if(currentPerk()==='E'){
   equipped=hNewGun(rack.gun);const removed=p.hGuns.length===3?p.hGuns.shift():null;p.hGuns.push(equipped);p.hSlot=p.hGuns.length-1;
   if(removed)rack.gun=removed.id;else h.racks=h.racks.filter(item=>item!==rack);
  }else{equipped=hNewGun(rack.gun);rack.gun=current.id;p.hGuns[p.hSlot]=equipped;}
  p.hSwapCD=.3;p.fireT=.3;hSetNotice('EQUIPPED / '+H_GUNS[equipped.id].name+(currentPerk()==='F'?' / LV '+hGunLevel(equipped):currentPerk()==='E'?' / '+p.hGuns.length+' GUNS FIRING':''),2.3);audio.play('power');return true;
 }
 if(h.ready>0||state.phase!=='combat')return false;
 if(action==='melee'){if(p.hMeleeCD>0)return false;hStrike(false);return true;}
 if(action==='grenade'){
  if(p.hGrenades[p.hGrenadeKind]<=0&&p.hGrenades[1-p.hGrenadeKind]>0)p.hGrenadeKind=1-p.hGrenadeKind;
  if(p.hGrenadeCD>0||p.hGrenades[p.hGrenadeKind]<=0&&!dv('player.infiniteAbility',false))return false;
  if(!dv('player.infiniteAbility',false))p.hGrenades[p.hGrenadeKind]--;p.hGrenadeCD=.65;hStat('grenades');const a=p.aim,speed=310;
  h.grenades.push({id:++uid,x:p.x+Math.cos(a)*20,y:p.y+Math.sin(a)*20,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,t:dv('halo.grenadeFuse',1.6),age:0,kind:p.hGrenadeKind?'sticky':'frag',hostile:false,owner:p.pid??0,attach:0,r:dv('halo.grenadeRadius',86)});audio.play('rocket');return true;
 }return false;
}
function hStrike(sword=false){
 p.hMeleeCD=sword?.6:dv('halo.meleeCooldown',.8);p.hSwing=.22;p.hSwingAim=p.aim;const reach=sword?dv('halo.swordReach',82)*(1+.2*(hGunLevel(hGun())-1)):dv('halo.meleeReach',54),power=(sword?hWeaponValue(hGun(),'damage'):dv('halo.meleeDamage',12))*(1+bonusValue('damage'))*dv('player.damage',1),targets=[];
 for(const e of enemies){if(e.dead||e.spawn>0)continue;const a=Math.atan2(e.y-p.y,e.x-p.x),delta=Math.abs(Math.atan2(Math.sin(a-p.aim),Math.cos(a-p.aim)));if(dist(p,e)<reach+e.r&&delta<(sword?.7:.95)&&!hBlock(p,e,3))targets.push(e);}
 if(sword&&targets.length){targets.sort((a,b)=>dist(a,p)-dist(b,p));const e=targets[0],n=norm(e.x-p.x,e.y-p.y),move=Math.min(32,Math.max(0,dist(e,p)-e.r-p.r-5));hMove(p,n.x*move,n.y*move);}
 for(const e of targets)hDamage(e,power,sword?'sword':'melee',p.pid??0,p);hBurst(p.x+Math.cos(p.aim)*35,p.y+Math.sin(p.aim)*35,sword?'#bbf1ff':'#e4eecf',.3);hSound(sword?'sword':'melee');
}
function hThrowEnemyGrenade(e,q){const n=norm(q.x-e.x,q.y-e.y),distance=Math.min(300,dist(e,q));hState().grenades.push({id:++uid,x:e.x+n.x*20,y:e.y+n.y*20,vx:n.x*distance*.85,vy:n.y*distance*.85,t:2,age:0,kind:'sticky',hostile:true,owner:-1,attach:0,r:68});e.hReveal=1;hSetNotice('INCOMING PLASMA GRENADE / LEAVE THE MARKED AREA',2);}
function hBlast(x,y,r,damage,kind,owner=0,selfDamage=true,hostile=false){
 const color=kind==='supercombine'?'#f8a1e4':kind==='sticky'?'#8ccfff':kind==='fuel'?'#b7f886':'#ffd49b';hBurst(x,y,color,2);hRing(x,y,color,r,.45);if(fx)state.shake=Math.max(state.shake,4);audio.play('boom');
 if(!hostile){for(const e of enemies.slice())if(!e.dead&&dist({x,y},e)<r+e.r&&!hBlock({x,y},e,1))hDamage(e,damage*(1-.35*Math.min(1,dist({x,y},e)/r)),kind,owner,{x,y});}
 for(const m of hState().marines)if(!m.dead&&dist({x,y},m)<r+m.r&&!hBlock({x,y},m,1))hHitMarine(m);
 for(const q of hLiving()){if(!hostile&&(!selfDamage||(q.pid??0)!==owner))continue;if(dist({x,y},q)<r+q.r&&!hBlock({x,y},q,1)){const hit=hostile?damage:Math.min(40,damage);if(coop.running)coopWith(q,()=>hitPlayer(hit));else hitPlayer(hit);}}
}
function hGrenadeStep(dt){const h=hState();for(const g of h.grenades){g.age+=dt;g.t-=dt;if(g.attach){const e=g.hostile?hLiving().find(q=>(q.pid??0)+1===g.attach):enemies.find(e=>e.id===g.attach&&!e.dead);if(e){g.x=e.x;g.y=e.y;}else g.attach=0;}
 if(!g.attach){const before={x:g.x,y:g.y};const tmp={x:g.x,y:g.y,r:5};hMove(tmp,g.vx*dt,g.vy*dt);if(Math.abs(tmp.x-g.x)<Math.abs(g.vx*dt)*.4)g.vx*=-.55;if(Math.abs(tmp.y-g.y)<Math.abs(g.vy*dt)*.4)g.vy*=-.55;g.x=tmp.x;g.y=tmp.y;const drag=Math.exp(-1.25*dt);g.vx*=drag;g.vy*=drag;
 if(g.kind==='sticky'&&g.age>.04){const units=g.hostile?hLiving():enemies.filter(e=>!e.dead&&e.spawn<=0);for(const e of units)if(hSegmentHit({px:before.x,py:before.y,x:g.x,y:g.y,r:6},e)!==null){g.x=e.x;g.y=e.y;g.attach=g.hostile?(e.pid??0)+1:e.id;g.t=Math.min(g.t,1.05);g.vx=g.vy=0;hSetNotice(g.hostile?'STUCK / SHIELD PROTECTION CAN BLOCK THE BLAST':'PLASMA STUCK / KEEP CLEAR OF THE BLAST',2);break;}}
 }
 if(g.t<=0)hBlast(g.x,g.y,g.r,g.hostile?36:g.kind==='sticky'?dv('halo.stickyDamage',40):dv('halo.fragDamage',28),g.kind,g.owner,true,g.hostile);
 }h.grenades=h.grenades.filter(g=>g.t>0);}
function hTrack(b,targets,dt,turn){const a=Math.atan2(b.vy,b.vx);let target=null,score=Infinity;for(const e of targets){if(e.dead||e.spawn>0)continue;const d=dist(b,e),off=Math.atan2(Math.sin(Math.atan2(e.y-b.y,e.x-b.x)-a),Math.cos(Math.atan2(e.y-b.y,e.x-b.x)-a));if(d<400&&Math.abs(off)<1.15&&!hBlock(b,e)&&d+Math.abs(off)*70<score){target=e;score=d+Math.abs(off)*70;}}if(!target)return;const want=Math.atan2(target.y-b.y,target.x-b.x),delta=Math.atan2(Math.sin(want-a),Math.cos(want-a)),heading=a+clamp(delta,-turn*dt,turn*dt),s=Math.hypot(b.vx,b.vy);b.vx=Math.cos(heading)*s;b.vy=Math.sin(heading)*s;b.angle=heading;}
function hTravel(b,dt){
 b.px=b.x;b.py=b.y;const dx=b.vx*dt,dy=b.vy*dt;let stop=1;
 for(const box of hState().cover){const t=hRectRay(b.x,b.y,dx,dy,box,b.r);if(t!==null&&t>=0&&t<stop)stop=t;}
 for(const [pos,d,lo,hi]of[[b.x,dx,BOUNDS.l,BOUNDS.r],[b.y,dy,BOUNDS.t,BOUNDS.b]]){if(d>0)stop=Math.min(stop,(hi-pos)/d);else if(d<0)stop=Math.min(stop,(lo-pos)/d);}
 stop=clamp(stop,0,1);b.x+=dx*stop;b.y+=dy*stop;b.t-=dt;return stop<.999;
}
function hSegmentHit(b,e,r=e.r){const dx=b.x-b.px,dy=b.y-b.py,len=Math.hypot(dx,dy);if(len<.001)return dist(b,e)<r+b.r?0:null;const t=rayCircle(b.px,b.py,dx/len,dy/len,e.x,e.y,r+b.r);return t!==null&&t<=len?t:null;}
function hUpdateShots(dt){
 const marines=hState().marines;
 for(const b of bullets){
  if(b.dead)continue;if(!b.hitIds)b.hitIds=new Set();
  if(b.hKind==='needle'||b.hKind==='overcharge')hTrack(b,enemies,dt,b.hKind==='needle'?dv('halo.needleTurn',2.6):1.5);
  const wall=hTravel(b,dt),hits=[];
  for(const e of enemies){if(e.dead||e.spawn>0||b.hitIds.has(e.id))continue;const t=hSegmentHit(b,e);if(t!==null)hits.push({e,t,marine:false});}
  // Marines do not shoot each other. Player shots stop at the first recruit,
  // including sniper rounds; cover truncates the segment before this search.
  if(b.hKind!=='marine')for(const e of marines){if(e.dead)continue;const t=hSegmentHit(b,e);if(t!==null)hits.push({e,t,marine:true});}
  hits.sort((a,b)=>a.t-b.t);
  for(const {e,t,marine}of hits){
   if(b.dead)break;
   if(!marine)state.hits++;
   if(b.hKind==='rocket'){
    const n=norm(b.x-b.px,b.y-b.py);b.x=b.px+n.x*t;b.y=b.py+n.y*t;
    hBlast(b.x,b.y,96*(1+.3*((b.weaponLevel||1)-1)),b.damage,'rocket',b.owner,true);b.dead=true;
   }else if(marine){hHitMarine(e);b.dead=true;}
   else{b.hitIds.add(e.id);hDamage(e,b.damage,b.hKind==='marine'?'kinetic':b.hKind||'kinetic',b.owner,{x:b.px,y:b.py});if(b.hWeapon!=='sniper'||b.hitIds.size>=2+(b.weaponLevel||1))b.dead=true;}
  }
  if(!b.dead&&(wall||b.t<=0)){b.dead=true;if(b.hKind==='rocket')hBlast(b.x,b.y,96*(1+.3*((b.weaponLevel||1)-1)),b.damage,'rocket',b.owner,true);else if(wall)hBurst(b.x,b.y,b.hKind==='needle'?'#e6a9f8':b.hKind==='plasma'?'#80e4ff':'#dccaa0',.22,false);}
 }
 bullets=bullets.filter(b=>!b.dead);
 const living=hLiving();
 for(const b of enemyBullets){
  if(b.dead)continue;if(b.hKind==='needle')hTrack(b,living,dt,.95);
  const wall=hTravel(b,dt);let hit=null,marine=false,first=Infinity;
  for(const q of living){const d=hSegmentHit(b,q,q.r-1);if(d!==null&&d<first){first=d;hit=q;}}
  for(const m of marines){if(m.dead)continue;const d=hSegmentHit(b,m);if(d!==null&&d<first){first=d;hit=m;marine=true;}}
  if(hit){
   b.dead=true;
   if(b.hKind==='fuel'){const n=norm(b.x-b.px,b.y-b.py);b.x=b.px+n.x*first;b.y=b.py+n.y*first;hBlast(b.x,b.y,62,b.damage||30,'fuel',-1,false,true);}
   else if(marine)hHitMarine(hit);
   else if(coop.running)coopWith(hit,()=>hitPlayer(b.damage||17));else hitPlayer(b.damage||17);
  }else if(wall||b.t<=0){b.dead=true;if(b.hKind==='fuel'&&wall)hBlast(b.x,b.y,62,b.damage||30,'fuel',-1,false,true);else if(wall)hBurst(b.x,b.y,'#84d8ed',.18,false);}
 }
 enemyBullets=enemyBullets.filter(b=>!b.dead);
}
function hCollect(item){if(!isHalo())return false;
 if(item.type==='hMed'){item.collected=true;p.hHP=Math.min(dv('halo.health',100),p.hHP+40);p.hGrenades=p.hGrenades.map(n=>Math.min(4,n+1));floatText('MEDKIT + GRENADES',p.x,p.y-24,'#b9e7a9',1);audio.play('power');return true;}return false;
}
function hStep(dt){
 const h=hState();if(!h||state.phase==='transition')return;h.time+=dt;h.noticeT=Math.max(0,h.noticeT-dt);h.ready=Math.max(0,h.ready-dt);for(const c of h.corpses)c.t-=dt;h.corpses=h.corpses.filter(c=>c.t>0);for(const r of h.racks)if(r.dropped)r.t-=dt;h.racks=h.racks.filter(r=>!r.dropped||r.t>0);if(state.phase!=='combat')return;hGrenadeStep(dt);const living=hLiving();if(!living.length||h.ready>0)return;
 if(!dv('sim.freezeAI',false))for(const drop of h.drops){drop.t-=dt*dv('spawn.rate',1);if(drop.t<=0&&enemies.filter(e=>!e.dead).length+5<=dv('halo.enemyCap',32)){if(!dv('spawn.stop',false)&&!h.spawnStopped){hSquad(drop.x,drop.y,drop.kind);h.waves++;hBurst(drop.x,drop.y,'#a7b8fe',1);}drop.done=true;}}
 h.drops=h.drops.filter(d=>!d.done);
 for(const m of h.marines){
  m.hitT=Math.max(0,m.hitT-dt);if(m.dead)continue;
  const nearest=living.reduce((a,b)=>dist(m,a)<dist(m,b)?a:b,living[0]);
  if(!m.saved&&dist(m,nearest)<30){m.saved=true;hStat('marines');roomRecord().hMarines=h.stats.marines;nearest.hHP=Math.min(dv('halo.health',100),nearest.hHP+25);hBurst(m.x,m.y,'#cadf99',.8);hSetNotice('MARINE RALLIED / '+h.stats.marines+' OF 3 / SQUAD SUPPORT ACTIVE',3);checkSecret();}
  if(!m.saved||dv('sim.freezeAI',false))continue;const offset=(m.id-1)*30,goal=hSafe(nearest.x+offset,nearest.y+37,9),tmp={x:m.x,y:m.y,r:9};if(dist(m,goal)>38){tmp.id=-100-m.id;const next=hRoute(tmp,goal),n=norm(next.x-m.x,next.y-m.y);hMove(tmp,n.x*145*dt,n.y*145*dt);m.x=tmp.x;m.y=tmp.y;}m.fireT-=dt;
  if(m.fireT<=0&&dv('halo.marineFire',true)){const target=enemies.filter(e=>!e.dead&&e.spawn<=0&&!hBlock(m,e)&&dist(m,e)<430).sort((a,b)=>dist(m,a)-dist(m,b))[0];if(target){const a=Math.atan2(target.y-m.y,target.x-m.x);m.aim=a;bullets.push({x:m.x,y:m.y,px:m.x,py:m.y,vx:Math.cos(a)*800,vy:Math.sin(a)*800,angle:a,type:'hShot',hKind:'marine',hWeapon:'assault',t:.7,r:2,damage:dv('halo.marineDamage',1.4),owner:nearest.pid??0,hitIds:new Set(),dead:false});}m.fireT=.65;}
 }
 if(h.stage==='relays'){
  for(const relay of h.relays){if(relay.captured)continue;const allies=hLiving().filter(q=>dist(q,relay)<dv('halo.captureRadius',43));relay.contested=enemies.some(e=>!e.dead&&e.spawn<=0&&dist(e,relay)<dv('halo.contestRadius',75));
   if(allies.length&&!relay.contested){relay.progress=Math.min(1,relay.progress+dt/dv('halo.captureSeconds',4));if(relay.progress>=1){relay.captured=true;hStat('relays');addScore(2000);hRing(relay.x,relay.y,'#c0f5a7',100,.6);hBurst(relay.x,relay.y,'#c0f5a7',1.5);for(const q of hLiving()){q.hShield=dv('halo.shield',75);q.hGrenades=q.hGrenades.map(n=>Math.min(4,n+1));}
    if(relay.id==='armory'){for(const r of h.racks)r.locked=false;for(const q of hLiving())for(const gun of q.hGuns){gun.ammo=hMagazine(gun,q);gun.reload=0;}}
    hSetNotice(relay.id==='comms'?'COMMS SECURED / CAMOUFLAGED ELITES ARE NOW VISIBLE':relay.id==='armory'?'ARMORY SECURED / ROCKET RACK UNLOCKED. WEAPONS REFILLED.':'SHIELD RELAY SECURED / FASTER RECHARGE. RETURN HERE FOR HEALTH.',5);
    hDrop(relay.x,AY(125),relay.id==='comms'?'sword':relay.id==='armory'?'shield':'sniper');}
   }
  }
  if(h.relays.every(r=>r.captured)&&enemies.every(e=>e.dead)&&h.drops.length===0)hHunters();
 }
 const field=h.relays.find(r=>r.id==='shield'&&r.captured);if(field)for(const q of hLiving())if(dist(q,field)<65&&q.hHitT<=0)q.hHP=Math.min(dv('halo.health',100),q.hHP+12*dt);
 if(h.stage==='hunters'&&enemies.every(e=>e.dead)&&!h.drops.length)hBoss();
 if(h.stage==='zealot'&&h.bossDead&&enemies.every(e=>e.dead)&&!h.drops.length)hExtract();
 if(h.stage==='extract'){const inPad=hLiving().some(q=>dist(q,{x:AX(480),y:AY(300)})<dv('halo.evacRadius',85));if(inPad)h.extraction+=dt;if(h.extraction>=dv('halo.evacSeconds',12))hFinish();}
 if(dv('spawn.supplies',true)){h.supplyT-=dt;if(h.supplyT<=0){const q=hLiving()[0],pos=hSafe(q.x+35,q.y+20,10);spawnPickup('hMed',pos.x,pos.y,30);h.supplyT=dv('halo.supplyGap',20);}}
}
function hRing(x,y,color,r=50,life=.4){hLocal.rings.push({x,y,color,r,t:life,max:life});if(hLocal.rings.length>28)hLocal.rings.shift();}
function hBurst(x,y,color,power=1,send=true){const count=Math.round((fx?19:5)*power*dv('halo.particles',1)*dv('fx.particles',1));for(let i=0;i<count;i++){const a=Math.random()*TAU,s=rnd(40,180)*Math.sqrt(power),t=rnd(.18,.6);hLocal.fx.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t,max:t,color,size:rnd(.8,2.5),a,spin:rnd(-8,8)});}const cap=Math.min(900,dv('halo.particleCap',450));if(hLocal.fx.length>cap)hLocal.fx.splice(0,hLocal.fx.length-cap);if(send&&power>=.7)coopEvent('hBurst',{x,y,color,power});}
function hFX(dt){for(const f of hLocal.fx){f.t-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=Math.exp(-3*dt);f.vy*=Math.exp(-3*dt);f.a+=f.spin*dt;}hLocal.fx=hLocal.fx.filter(f=>f.t>0);for(const r of hLocal.rings)r.t-=dt;hLocal.rings=hLocal.rings.filter(r=>r.t>0);}
function hText(text,x,y,size=10,color='#cde4cc',align='center'){upright(x,y,()=>{ctx.save();ctx.font='bold '+Math.max(size,8/Math.max(.25,view.scale))+'px "Courier New",monospace';ctx.textAlign=align;ctx.fillStyle='#030b0a';ctx.fillText(text,x+1,y+2);ctx.fillStyle=color;ctx.fillText(text,x,y);ctx.restore();});}
function hPoly(points,fill,stroke=null,width=1){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function hCircle(x,y,r,color,width=1){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function hIsCloaked(e){const h=hState(),comms=h?.relays.find(r=>r.id==='comms')?.captured;return (e.type==='hStalker'||e.type==='hZealot'&&e.hPhase>=2)&&e.hReveal<=0&&(!comms||e.type==='hZealot')&&h?.time%2.8>(comms?.9:.45)&&e.hAction!=='dash';}
function hDrawGun(id,x,y,a=0,scale=1){const w=H_GUNS[id]||H_GUNS.assault;ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(scale,scale);
 if(id==='sword'){ctx.shadowColor='#83dfff';ctx.shadowBlur=fx?8:0;hPoly([[2,0],[11,-4],[42,-5],[22,0],[42,5],[11,4]],'#bcefff','#4cc9ff');rect(-4,-3,11,6,'#364e5d');}
 else if(id==='needler'){hPoly([[-12,4],[-9,-6],[4,-7],[13,-2],[9,5]],'#593c79','#d29bf0');for(let i=0;i<5;i++)hPoly([[-8+i*4,-5],[-10+i*4,-15+Math.abs(i-2)*2],[-4+i*4,-6]],'#f4a8ec');}
 else if(id==='plasmaPistol'||id==='plasmaRifle'){hPoly([[-9,4],[-12,-3],[-5,-8],[9,-5],[16,0],[10,5]],id==='plasmaRifle'?'#5793b5':'#5b658f','#a3dae5');rect(8,-2,10,4,w.color);}
 else if(id==='rocket'){rect(-13,-8,31,15,'#576b48');rect(-13,-8,31,3,'#a4b787');rect(8,-9,14,4,'#343e3f');rect(8,6,14,4,'#343e3f');rect(-5,-2,15,4,'#1c2929');}
 else{const long=id==='sniper'?43:id==='shotgun'?32:25;hPoly([[-12,-4],[12,-4],[12,-2],[long,-2],[long,2],[10,2],[7,6],[-12,5]],'#718075','#c3cec0');rect(-4,-3,11,5,'#293534');if(id==='sniper'||id==='battle'){rect(-2,-7,13,4,'#172e30');rect(6,-7,4,2,'#85dcd2');}if(id==='magnum'){rect(-8,4,6,6,'#47534d');}}
 ctx.restore();}
function hDrawActor(e,player=false,marine=false){if(player&&drawTacticalRoll(ctx,e))return;
 const type=player?'player':marine?'marine':e.type,a=e.aim||0,cloak=!player&&!marine&&hIsCloaked(e);ctx.save();ctx.translate(e.x,e.y);ellipse(0,5,e.r||12,(e.r||12)*.45,'#01060695');if(cloak)ctx.globalAlpha=.18+.07*Math.sin(clock*19+e.id);
 if(!player&&!marine&&e.spawn>0){ctx.globalAlpha=.4;hCircle(0,0,e.r+9,'#aaceed',1.5);ctx.restore();hText('DROP',e.x,e.y-24,8,'#a2bbd5');return;}
 if(player&&e.invuln>0&&Math.floor(clock*10)%2)ctx.globalAlpha=.55;
 ctx.rotate(a);const c=player?'#809661':marine?'#a6ae82':H_COLORS[type]||'#9abda1',dark=player?'#344c35':marine?'#424c35':type==='hGrunt'?'#695337':'#293f58',size=player?1:marine?.78:type==='hHunter'?1.7:type==='hZealot'?1.35:1;ctx.scale(size,size);
 if(type==='hGrunt'){
  ellipse(-4,0,10,12,'#1d3032');hPoly([[-11,-5],[-12,-11],[2,-9],[7,-5],[7,6],[-3,10],[-10,5]],'#cd8b4c','#ecc18a');rect(-17,-4,9,8,'#75939b');rect(-16,-2,3,4,'#8adee8');ellipse(5,0,6,6,'#657878');rect(6,-3,4,6,'#d1d8c2');rect(10,-2,3,4,'#15272c');rect(-6,-15,10,4,dark);rect(-6,11,10,4,dark);hDrawGun('plasmaPistol',7,10,0,.6);
 }else{
  // Feet, articulated shoulder plates, chest, helmet, and visor.
  const stride=Math.sin(e.walk??clock*5)*2;hPoly([[-12,-9],[-18-stride,-10],[-18,-4],[-7,-3]],dark);hPoly([[-12,9],[-18+stride,10],[-18,4],[-7,3]],dark);
  hPoly([[-11,-8],[-2,-11],[8,-7],[10,0],[7,8],[-2,11],[-12,7]],c,'#c7d7bb',.8);
  hPoly([[-6,-15],[3,-16],[8,-10],[-2,-7],[-8,-10]],c);hPoly([[-6,15],[3,16],[8,10],[-2,7],[-8,10]],c);
  hPoly([[0,-5],[7,-6],[13,-3],[13,3],[7,6],[0,5]],dark);hPoly([[7,-4],[14,-3],[14,3],[7,4]],player?'#ecc773':type==='hZealot'?'#f8dfba':'#abe4f0');rect(-7,-4,5,8,dark);
  if(type==='hHunter'){for(let i=-2;i<=2;i++)ellipse(-12,i*3.3,2.6,2.2,'#ffb164');hPoly([[5,-20],[18,-17],[23,-6],[18,4],[8,0]],'#456db1','#9fc5ec',1.2);hPoly([[3,13],[20,11],[25,17],[18,23],[2,20]],'#344f73','#80a7c6');ellipse(23,16,5,5,'#a0f884');for(let i=0;i<3;i++)hPoly([[-9,-6+i*6],[-20,-7+i*6],[-12,-3+i*6]],'#6e86a9');}
  else if(type==='hJackal'){hDrawGun('plasmaPistol',8,9,0,.7);if(e.hShield>0){ctx.save();ctx.globalAlpha*=.65;ctx.fillStyle='#3abbdd35';ctx.beginPath();ctx.arc(9,0,23,-Math.PI*.46,Math.PI*.46);ctx.closePath();ctx.fill();ctx.strokeStyle=e.hit>0?'#efffff':'#7de8ff';ctx.lineWidth=3;ctx.stroke();for(let i=-2;i<=2;i++)line(20,-15+i*7,28,-10+i*5,'#a4f9ff44',1);ctx.restore();}}
  else if(type==='hStalker'||type==='hZealot'&&e.hPhase>=2)hDrawGun('sword',5,12,-.04,.95);
  else hDrawGun(player?hGun(e)?.id||'assault':marine?'assault':type==='hSniper'?'sniper':'plasmaRifle',7,10,0,.67);
 }
 ctx.restore();
 if(!player&&!marine){if(e.hShield>0&&e.type!=='hJackal'&&!cloak){ctx.save();ctx.globalAlpha=e.hit>0?.9:.22;hCircle(e.x,e.y,e.r+6,'#95c8ff',e.hit>0?2.5:1);ctx.restore();}
 if(e.hNails>0){for(let i=0;i<e.hNails;i++){const n=i*TAU/7;line(e.x+Math.cos(n)*(e.r+2),e.y+Math.sin(n)*(e.r+2),e.x+Math.cos(n)*(e.r+9),e.y+Math.sin(n)*(e.r+9),'#ff99e7',2);}}
 if((e.hit>0||e.hAction==='retreat'||e.hFear>0||dv('halo.enemyBars',false))&&!cloak){upright(e.x,e.y,()=>{rect(e.x-16,e.y-e.r-14,32,3,'#102c2e');rect(e.x-16,e.y-e.r-14,32*e.hp/e.maxHp,3,e.hFear>0?'#e9c279':'#b1bf80');if(e.hShieldMax){rect(e.x-16,e.y-e.r-19,32,2,'#1d344c');rect(e.x-16,e.y-e.r-19,32*e.hShield/e.hShieldMax,2,'#91d4f5');}});}
 }else if(player){if(coop.running){hCircle(e.x,e.y,24,COOP_COLORS[e.pid]||'#bbdf9c',1.5);hText('P'+(e.pid+1)+(e.pid===coop.myId?' / YOU':''),e.x,e.y+34,8,COOP_COLORS[e.pid]||'#bbdf9c');}drawTimedProtection(ctx,e);if(e.hShield>0){ctx.save();ctx.globalAlpha=e.hFlash>.1?.8:.17;hCircle(e.x,e.y,21,'#91deec',e.hFlash>.1?3:1);ctx.restore();}if(e.hSwing>0){ctx.save();ctx.strokeStyle=hGun(e)?.id==='sword'?'#c6f2ff':'#dfe4b4';ctx.lineWidth=4;ctx.beginPath();ctx.arc(e.x,e.y,46,e.hSwingAim-.8,e.hSwingAim+.8);ctx.stroke();ctx.restore();}}
}
function hSurround(){
 const w=view.w,h=view.h;const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#071c20');bg.addColorStop(.55,'#071319');bg.addColorStop(1,'#12231e');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 let seed=913;for(let i=0;i<110;i++){seed=(seed*1664525+1013904223)>>>0;const x=(seed%10000)/10000*w;seed=(seed*1664525+1013904223)>>>0;const y=(seed%10000)/10000*h;ctx.globalAlpha=.15+(i%4)*.1;rect(x,y,i%13===0?2:1,1,'#cee9d9');}ctx.globalAlpha=1;
 ctx.save();ctx.translate(w*.58,h*.3);ctx.rotate(-.52);ctx.scale(1,.3);const radius=Math.max(w,h)*.65;ctx.strokeStyle='#84938916';ctx.lineWidth=58;ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.stroke();ctx.strokeStyle='#b2d1b92c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,radius-25,0,TAU);ctx.stroke();ctx.strokeStyle='#456c6c55';ctx.lineWidth=1;for(let i=0;i<65;i++){const a=i*TAU/65;ctx.beginPath();ctx.moveTo(Math.cos(a)*(radius-27),Math.sin(a)*(radius-27));ctx.lineTo(Math.cos(a)*(radius+28),Math.sin(a)*(radius+28));ctx.stroke();}ctx.restore();
}
function hDrawWorld(){
 const h=hState();if(!h)return;ctx.save();
 // The landing platform follows the screen shape. Cover and actors retain their sizes.
 hPoly([[24,14],[W-36,14],[W-14,36],[W-14,H-36],[W-36,H-14],[36,H-14],[14,H-36],[14,36]],'#182d29','#435b4d',2);
 const g=ctx.createLinearGradient(24,24,W-24,H-24);g.addColorStop(0,'#263831');g.addColorStop(.5,'#30433a');g.addColorStop(1,'#182f32');ctx.fillStyle=g;ctx.fillRect(28,28,W-56,H-56);
 let seed=3221;for(let i=0;i<Math.min(450,W*H/2400);i++){seed=(seed*1664525+1013904223)>>>0;const x=32+(seed%10000)/10000*(W-64);seed=(seed*1664525+1013904223)>>>0;const y=32+(seed%10000)/10000*(H-64);rect(x,y,seed%5+1,seed%3+1,'#62715825');}
 for(let x=34;x<W-28;x+=52)line(x,28,x,H-28,'#94a99710',1);for(let y=34;y<H-28;y+=42)line(28,y,W-28,y,'#bed2b50d',1);
 drawExtendedFloor();
 hPoly([[353,72],[608,72],[651,101],[621,373],[585,461],[374,461],[336,373],[310,101]].map(([x,y])=>[AX(x),AY(y)]),'#41534c44','#7b928240',1);
 for(const sx of[-1,1]){line(AX(480+sx*134),AY(83),AX(480+sx*94),AY(455),'#7b999052',2);line(AX(480+sx*123),AY(87),AX(480+sx*86),AY(452),'#1d32328a',5);}
 const pad=h.stage==='extract',r=pad?dv('halo.evacRadius',85):61;ctx.save();ctx.translate(AX(480),AY(300));for(let n=0;n<3;n++){const rad=r+n*7,points=Array.from({length:6},(_,i)=>[Math.cos(i*TAU/6)*rad,Math.sin(i*TAU/6)*rad]);hPoly(points,n===0?'#1b3031aa':null,pad?'#a9de99':'#607b6e',n===0?2:1);}if(pad){ctx.globalAlpha=.16;ctx.fillStyle='#b8f09d';ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='#d4fac5';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,r+2,-Math.PI/2,-Math.PI/2+TAU*clamp(h.extraction/dv('halo.evacSeconds',12),0,1));ctx.stroke();}ctx.restore();
 if(pad)hText('EXTRACTION',AX(480),AY(300),11,'#d3f4b8');else{line(AX(480)-15,AY(300),AX(480)+15,AY(300),'#748c7666');line(AX(480),AY(300)-15,AX(480),AY(300)+15,'#748c7666');}
 for(let i=0;i<4;i++){const d=doors[i],port=portalList().find(q=>q.side===i);ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);rect(-42,-12,84,18,'#142529');rect(-35,-6,70,5,port?(port.kind==='secret'?'#c2a3ed':'#bad6a0'):'#506b68');ctx.restore();if(port){const pos=adaptiveExitPoint(i);hText(port.label,pos.x,pos.y,10,port.kind==='secret'?'#d7bef3':'#c2e5a6');}}
 for(const b of h.cover){rect(b.x-b.w/2-3,b.y-b.h/2+8,b.w+6,b.h+5,'#081d2480');hPoly([[b.x-b.w/2,b.y-b.h/2],[b.x+b.w/2-7,b.y-b.h/2],[b.x+b.w/2,b.y-b.h/2+7],[b.x+b.w/2,b.y+b.h/2],[b.x-b.w/2+7,b.y+b.h/2],[b.x-b.w/2,b.y+b.h/2-7]],'#435856','#95a9a0',1.2);rect(b.x-b.w/2+5,b.y-b.h/2+4,b.w-10,3,'#c1ccc155');rect(b.x-b.w/2+6,b.y+b.h/2-6,b.w-12,3,'#142e33');line(b.x-5,b.y-6,b.x+5,b.y+6,'#84dfdc',1.5);line(b.x-5,b.y+6,b.x+5,b.y-6,'#84dfdc',1.5);}
 for(const relay of h.relays){const col=relay.captured?'#b1e28c':relay.contested?'#e6bc84':'#80d4ea';ctx.save();ctx.globalAlpha=relay.captured?.16:.08;ellipse(relay.x,relay.y,43,43,col);ctx.globalAlpha=1;hCircle(relay.x,relay.y,43,col,1);hCircle(relay.x,relay.y,34,col+'55',1);if(relay.progress>0){ctx.strokeStyle=col;ctx.lineWidth=4;ctx.beginPath();ctx.arc(relay.x,relay.y,43,-Math.PI/2,-Math.PI/2+relay.progress*TAU);ctx.stroke();}ctx.translate(relay.x,relay.y);hPoly([[-12,-10],[8,-14],[14,2],[7,14],[-13,10]],'#172d36','#9dafaa');rect(-7,-7,13,5,col);line(-7,3,6,3,'#577c80',2);line(-4,7,4,7,'#577c80',1);ctx.restore();hText(relay.name+(relay.captured?' / ONLINE':''),relay.x,relay.y-52,9,col);if(!relay.captured)hText(relay.contested?'CLEAR GUARDS':'STAND HERE',relay.x,relay.y+61,8,'#bfc5ad');}
 for(const rack of h.racks){ctx.save();ctx.translate(rack.x,rack.y);ellipse(0,5,22,12,'#09202ac0');ctx.setLineDash([3,3]);hCircle(0,0,22,rack.locked?'#506b65':'#a3b9a8',1);ctx.setLineDash([]);hDrawGun(rack.gun,0,0,-.2,.72);ctx.restore();if(!rack.dropped||dist(p,rack)<100)hText(rack.locked?'LOCKED':H_GUNS[rack.gun].short,rack.x,rack.y+28,8,rack.locked?'#8b9c86':'#d2dac4');}
 for(const c of h.corpses){ctx.save();ctx.globalAlpha=Math.min(.32,c.t/8);ctx.translate(c.x,c.y);ctx.rotate(c.aim);hPoly([[-9,-7],[8,-4],[13,4],[-4,7]],H_COLORS[c.type]);rect(-15,-4,7,6,'#708582');ctx.restore();}
 drawPerkEffects();for(const item of pickups)upright(item.x,item.y,()=>{if(item.type==='hMed'){rect(item.x-10,item.y-8,20,17,'#e5ded0');rect(item.x-2,item.y-5,4,11,'#a76e53');rect(item.x-6,item.y-1,12,3,'#a76e53');}else drawPickup(item);});
 for(const e of enemies){if(e.dead||e.spawn>0)continue;if(['snipe','fuel','lunge'].includes(e.hAction)&&e.hTimer>0){const length=e.hAction==='snipe'?850:e.hAction==='lunge'?250:440,n={x:Math.cos(e.hAim),y:Math.sin(e.hAim)};let reach=length;for(const box of h.cover){const d=hRectRay(e.x,e.y,n.x,n.y,box);if(d!==null)reach=Math.min(reach,d);}ctx.save();ctx.globalAlpha=.32+.22*Math.sin(clock*14)**2;ctx.setLineDash(e.hAction==='snipe'?[]:[9,6]);line(e.x,e.y,e.x+n.x*reach,e.y+n.y*reach,e.hAction==='snipe'?'#ff9acc':e.hAction==='fuel'?'#c6ff91':'#fac291',e.hAction==='lunge'?e.r*1.1:2);ctx.restore();hText(e.hAction==='snipe'?'BEAM LOCK':e.hAction==='fuel'?'FUEL ROD':'DASH',e.x,e.y-e.r-13,8,'#ffd4b5');}}
 for(const m of h.marines){
  if(m.dead){ctx.save();ctx.globalAlpha=.35;hDrawActor({...m,walk:0},false,true);ctx.restore();hText('M'+(m.id+1)+' / DOWN',m.x,m.y-22,8,'#e5a39d');continue;}
  ctx.save();if(m.hitT>0)ctx.globalAlpha=.45;
  if(!m.saved)hCircle(m.x,m.y,18,'#dddea0',1);
  hDrawActor({...m,aim:m.saved?m.aim:-1,walk:m.saved?clock*7:0},false,true);ctx.restore();
  const color=m.hp<=H_MARINE_HEALTH*.3?'#ff9b94':m.hp<H_MARINE_HEALTH*.8?'#edc980':'#cbe4a3';
  hText((m.saved?'M'+(m.id+1):'RALLY')+' / '+m.hp+'/'+H_MARINE_HEALTH,m.x,m.y-28,8,color);
  upright(m.x,m.y-20,()=>{rect(m.x-15,m.y-22,30,3,'#142525');rect(m.x-15,m.y-22,30*m.hp/H_MARINE_HEALTH,3,color);});
 }
 for(const e of enemies)if(!e.dead)hDrawActor(e);for(const q of hLiving())hDrawActor(q,true);
 for(const drop of h.drops){ctx.save();ctx.globalAlpha=.65;ctx.setLineDash([7,5]);hCircle(drop.x,drop.y,54,'#b6b5fc',2);ctx.setLineDash([]);const lift=50+drop.t*19;ctx.translate(drop.x,drop.y-lift);hPoly([[-72,12],[-54,-4],[-26,-9],[-16,-22],[21,-20],[35,-7],[61,-3],[78,10],[30,6],[18,21],[-15,20],[-29,6]],'#323653','#9388bb',1.5);ellipse(-38,7,9,3,'#a5c2ee');ellipse(43,7,9,3,'#a5c2ee');ctx.restore();hText('PHANTOM / DROP ZONE',drop.x,drop.y+64,9,'#d0c5eb');}
 for(const shot of [...bullets,...enemyBullets]){const col=shot.type==='hEnemy'?(shot.hKind==='needle'?'#f68fde':shot.hKind==='fuel'?'#b8f06e':shot.hKind==='beam'?'#ff9dce':'#6de4ff'):(H_GUNS[shot.hWeapon]?.color||'#cce3b2'),n=norm(shot.vx,shot.vy),len=shot.hKind==='beam'?65:shot.hWeapon==='sniper'?80:shot.hKind==='needle'?16:18;ctx.save();ctx.globalCompositeOperation='lighter';line(shot.x-n.x*len,shot.y-n.y*len,shot.x,shot.y,col+'55',shot.hKind==='fuel'?9:4);line(shot.x-n.x*len*.65,shot.y-n.y*len*.65,shot.x,shot.y,col,shot.r||2);if(shot.hKind==='overcharge'||shot.hKind==='fuel'){ellipse(shot.x,shot.y,shot.r+2,shot.r+2,col+'66');ellipse(shot.x,shot.y,shot.r*.6,shot.r*.6,'#efffc7');}ctx.restore();}
 for(const gr of h.grenades){const col=gr.hostile?'#ff9d8b':gr.kind==='sticky'?'#9ad6ff':'#e7d7a6';ctx.save();ctx.globalAlpha=.2+.23*(1-gr.t/2);ctx.fillStyle=col+'20';ctx.beginPath();ctx.arc(gr.x,gr.y,gr.r,0,TAU);ctx.fill();ctx.setLineDash([5,6]);hCircle(gr.x,gr.y,gr.r,col,1);ctx.setLineDash([]);ctx.globalAlpha=1;const lift=gr.attach?0:Math.sin(Math.min(1,gr.age/.8)*Math.PI)*18;ellipse(gr.x,gr.y,7,4,'#07120ddd');ellipse(gr.x,gr.y-lift,4,5,col);ctx.restore();if(gr.hostile)hText(gr.attach?'STUCK':'GRENADE',gr.x,gr.y+gr.r+10,8,'#ffb39b');}
 for(const gift of sponsorGifts)upright(gift.x,gift.y,()=>drawSponsorGift(gift));
 for(const f of hLocal.fx){ctx.save();ctx.globalAlpha=Math.max(0,f.t/f.max);ctx.globalCompositeOperation='lighter';line(f.x,f.y,f.x-Math.cos(f.a)*f.size*4,f.y-Math.sin(f.a)*f.size*4,f.color,f.size);ctx.restore();}for(const r of hLocal.rings){ctx.save();ctx.globalAlpha=r.t/r.max*.65;hCircle(r.x,r.y,r.r*(1-r.t/r.max),r.color,2);ctx.restore();}drawEffects();
 // A short radar sweep reveals active camouflage without a full-screen flash.
 if(dv('halo.radar',true)){const sweep=h.time%2.8;if(sweep<.5){ctx.save();ctx.globalAlpha=(1-sweep/.5)*.11;hCircle(p.x,p.y,sweep*1000,'#b9edac',1.3);ctx.restore();}}
 if(mouse.active&&!touch.used&&state.mode==='play'){const col=H_GUNS[hGun()?.id]?.color||'#dfedbe';hCircle(mouse.x,mouse.y,9,col,1);line(mouse.x-14,mouse.y,mouse.x-6,mouse.y,col);line(mouse.x+6,mouse.y,mouse.x+14,mouse.y,col);line(mouse.x,mouse.y-14,mouse.x,mouse.y-6,col);}
 ctx.restore();
}
function hThrowSwap(){if(!isHalo()||currentPerk()!=='B'||!canUsePerkAction())return false;const gun=hGun(),a=p.aim;if(!hAction('swap'))return false;bullets.push({x:p.x,y:p.y,px:p.x,py:p.y,vx:Math.cos(a)*540,vy:Math.sin(a)*540,angle:a,type:'hShot',hKind:'kinetic',hWeapon:gun.id,hThrown:true,t:.8,r:9,damage:dv('ability.throwDamage',9)*dv('player.damage',1),owner:p.pid??0,dead:false,hitIds:new Set()});p.hThrowCD=1.2;return true;}
function hPollPad(){if(!isHalo()||state.mode!=='play'){hLocal.pad={};return;}let pad;try{pad=[...(navigator.getGamepads?.()||[])].find(q=>q?.connected);}catch{return;}if(!pad)return;for(const [index,action]of[[3,'swap'],[2,'reload'],[4,'grenade'],[5,'melee'],[12,'type'],[13,'take']]){const pressed=!!pad.buttons[index]?.pressed;if(pressed&&!hLocal.pad[index])hAction(action);hLocal.pad[index]=pressed;}}
function hPractice(stage='relays',primary='assault',secondary='plasmaPistol'){if(!devSessionAllowed())return;devBuiltIn('default');dev.values['test.room']='halo';dev.values['test.lives']=5;dev.values['test.weapon']='blaster';dev.values['halo.startStage']=stage;dev.values['halo.primary']=primary;dev.values['halo.secondary']=secondary;devStart('halo');}
function hGuide(open=true){menuThemeGuide('halo',open!==false);}
function hDev(action){if(!dev.active||!devSessionAllowed()){devStatus('Start a local test first.');return;}if(!isHalo()){devStatus('Enter RINGFALL first.');return;}const old=state.mode;state.mode='play';try{const h=hState();
 if(action==='refill'){p.hHP=dv('halo.health',100);p.hShield=dv('halo.shield',75);p.hHitT=0;p.hGrenades=[4,4];for(const g of p.hGuns){g.ammo=hMagazine(g);g.reload=g.heat=g.lock=g.charge=g.fireT=0;}}
 if(action==='shields')for(const e of enemies){e.hShield=0;e.hRegenT=4;}
 if(action==='relays'){for(const r of h.relays){r.captured=true;r.progress=1;}h.racks.forEach(r=>r.locked=false);}
 if(action==='rally'){h.marines.filter(m=>!m.dead).forEach(m=>m.saved=true);h.stats.marines=h.marines.filter(m=>m.saved).length;roomRecord().hMarines=h.stats.marines;checkSecret();}
 if(action==='hunters'||action==='zealot'||action==='extract'){enemies=[];enemyBullets=[];h.drops=[];h.grenades=[];if(action==='hunters')hHunters();else if(action==='zealot')hBoss();else hExtract();}
 if(action==='finish')hFinish();if(action==='equip'){const id=$('haloDevWeapon').value;p.hGuns[p.hSlot]=hNewGun(id);p.fireT=0;}
 if(action==='squad')hDrop(480,140,'patrol');if(action==='armor'){p.hShield=0;p.hHP=dv('halo.health',100);p.hHitT=4;p.invuln=0;}
 if(action==='phase2'||action==='phase3'){const e=enemies.find(e=>!e.dead&&e.type==='hZealot');if(e){e.hPhase=action==='phase2'?2:3;e.hp=e.maxHp*(4-e.hPhase)/3;e.hShield=e.hShieldMax;e.hPhaseT=0;e.hAction='advance';e.hTimer=0;e.hRecover=0;e.hBurst=0;e.shootT=1;h.bossPhase=e.hPhase;enemyBullets=[];}}
 buildGrid();devStatus('RINGFALL / '+action.toUpperCase()+' applied.');}finally{state.mode=old;hHUD();devReadouts();}}
function hDevSchema(){
 const guns=Object.fromEntries(Object.entries(H_GUNS).map(([k,v])=>[k,v.name]));let g=devGroup('halo','haloMission','RINGFALL / mission test','Select a stage and a two-weapon loadout. These weapons replace the normal room guns.');
 devChoice(g,'halo.startStage','Starting stage','relays',{relays:'Three relays',hunters:'Bonded Hunters',zealot:'Silent Judgment',extract:'Extraction'},'Next room');devChoice(g,'halo.primary','Primary weapon','assault',guns,'Next loadout');devChoice(g,'halo.secondary','Secondary weapon','plasmaPistol',guns,'Next loadout');
 devField(g,'halo.enemyCap','Maximum active enemies',32,8,80,1,'enemies','Next spawn');devField(g,'halo.captureSeconds','Relay capture time',4,.2,30,.1,'s');devField(g,'halo.evacSeconds','Extraction hold time',12,1,90,1,'s');devField(g,'halo.fireRate','Enemy attack frequency',1,0,4,.1,'×');devField(g,'halo.incomingDamage','Incoming damage',1,0,5,.1,'×');
 g=devGroup('halo','haloArmor','Spartan armor and equipment','A hit delays shield recharge. All existing invulnerability effects still block damage.',true);
 devField(g,'halo.health','Player health',100,10,500,5,'HP','Next loadout');devField(g,'halo.shield','Player energy shield',75,10,300,5,'HP');devField(g,'halo.shieldDelay','Shield recharge delay',4,.1,20,.1,'s','Next hit');devField(g,'halo.shieldRate','Shield recharge per second',24,0,150,1,'HP/s');devField(g,'halo.reloadScale','Reload time scale',1,.1,4,.1,'×','Next reload');devField(g,'halo.frags','Starting frag grenades',2,0,4,1,'grenades','Next loadout');devField(g,'halo.stickies','Starting plasma grenades',2,0,4,1,'grenades','Next loadout');devField(g,'halo.grenadeFuse','Player grenade fuse',1.6,.6,5,.1,'s','Next throw');devField(g,'halo.grenadeRadius','Player grenade radius',86,30,180,2,'units','Next throw');devField(g,'halo.fragDamage','Frag blast damage',28,1,100,1,'HP');devField(g,'halo.stickyDamage','Plasma grenade damage',40,1,150,1,'HP');devField(g,'halo.meleeDamage','Melee damage',12,1,100,1,'HP');devField(g,'halo.meleeReach','Melee reach',54,20,160,2,'units');devField(g,'halo.meleeCooldown','Melee cooldown',.8,.2,4,.05,'s');devField(g,'halo.swordReach','Sword reach',82,30,220,2,'units');devField(g,'halo.pickupRange','Weapon pickup range',48,20,200,2,'units');
 g=devGroup('halo','haloSquads','Squads, shields and weak points','Health, speed, radius and score are also in the per-type enemy editor.',true);
 devField(g,'halo.eliteShield','Elite shield health',20,0,100,1,'HP','New spawn');devField(g,'halo.jackalShield','Jackal shield health',28,0,150,1,'HP','New spawn');devField(g,'halo.eliteRetreat','Elites retreat when shields break',true,0,1);devField(g,'halo.eliteDodge','Elites evade shots and grenades',true,0,1);devField(g,'halo.dodgeGap','Time between evasive moves',2.4,.5,10,.1,'s','Next dodge');devField(g,'halo.gruntPanic','Panic after leader death',4.5,0,20,.5,'s','Leader death');devField(g,'halo.enemyRegen','Elite shield recharge',true,0,1);devField(g,'halo.enemyRegenDelay','Enemy shield recharge delay',4.2,.5,20,.1,'s','Next hit');devField(g,'halo.enemyShieldRate','Enemy shield recharge speed',6,0,80,1,'HP/s');devField(g,'halo.plasmaShield','Plasma damage against shields',2.8,.1,10,.1,'×');devField(g,'halo.kineticShield','Ballistic damage against shields',.7,.05,3,.05,'×');devField(g,'halo.precisionBonus','Precision damage without shields',2,1,5,.1,'×');devField(g,'halo.hunterArmor','Hunter front damage scale',.12,.01,1,.01,'×');devField(g,'halo.hunterWeakness','Hunter back / recovery damage',3.4,1,8,.1,'×');devField(g,'halo.hunterWarning','Hunter attack warning',1.2,.4,4,.1,'s');devField(g,'halo.hunterGap','Hunter fuel-rod interval',4.8,1,15,.1,'s');devField(g,'halo.sniperWarning','Sniper warning time',1.25,.4,4,.05,'s');devField(g,'halo.sniperGap','Sniper shot interval',4.3,1,15,.1,'s');devField(g,'halo.sniperSpeed','Enemy beam speed',900,250,1600,25,'units/s');devField(g,'halo.enemyGrenades','Elite grenade attacks',true,0,1);devField(g,'halo.enemyShotSpeed','Enemy shot speed scale',1,.25,3,.05,'×');devField(g,'halo.swordDash','Enemy sword charge speed',470,150,750,10,'units/s');
 g=devGroup('halo','haloBoss','Silent Judgment and mission rules','Boss phase thresholds prevent one hit from skipping a complete phase.',true);devField(g,'halo.bossHP','Zealot body health',210,30,2000,10,'HP','New spawn');devField(g,'halo.bossShield','Zealot shield health',38,0,300,2,'HP','New spawn');devField(g,'halo.holdBoss','Do not defeat the final boss phase',false,0,1);devField(g,'halo.captureRadius','Capture radius',43,20,120,1,'units');devField(g,'halo.contestRadius','Enemy contest radius',75,20,160,1,'units');devField(g,'halo.evacRadius','Extraction pad radius',85,35,180,5,'units');devField(g,'halo.dropWarning','Dropship warning',2.4,1,8,.1,'s','Next drop');devField(g,'halo.supplyGap','Medkit and grenade supply interval',20,3,90,1,'s','Next supply');devField(g,'halo.marineFire','Marine supporting fire',true,0,1);devField(g,'halo.marineDamage','Marine bullet damage',1.4,0,10,.1,'HP','Next shot');
 g=devGroup('halo','haloWeaponRules','Plasma and Needler rules','Hold fire to overcharge the plasma pistol. Release a short press for a normal shot.',true);devField(g,'halo.overchargeTime','Plasma pistol charge time',.8,.2,2,.05,'s');devField(g,'halo.overheatTime','Plasma rifle cooldown',2,.4,6,.1,'s');devField(g,'halo.needleCount','Needles for a supercombine',7,2,15,1,'needles');devField(g,'halo.needleWindow','Needle attachment window',2.2,.5,8,.1,'s');devField(g,'halo.needleBlast','Supercombine damage',30,5,150,1,'HP');devField(g,'halo.needleTurn','Needler tracking rate',2.6,0,8,.1,'rad/s');devField(g,'halo.shotSpeed','Player shot speed scale',1,.25,3,.1,'×');
 for(const [id,w]of Object.entries(H_GUNS)){g=devGroup('halo','haloGun-'+id,'Armory / '+w.name,'Changes apply to the next shot or reload.',true);devField(g,'halo.weapon.'+id+'.damage','Shot damage',w.damage,.1,200,.1,'HP','Next shot');devField(g,'halo.weapon.'+id+'.rate','Fire interval',w.rate,.04,4,.01,'s','Next shot');devField(g,'halo.weapon.'+id+'.reload','Reload time',w.reload,.1,10,.05,'s','Next reload');if(w.speed)devField(g,'halo.weapon.'+id+'.speed','Projectile speed',w.speed,100,3000,25,'units/s','Next shot');}
 g=devGroup('halo','haloVisual','Combat display and effects','All art is drawn in code. No external images or weapon files are loaded.',true);devField(g,'halo.particles','Particle amount',1,0,3,.1,'×');devField(g,'halo.particleCap','Local particle limit',450,50,900,25,'particles');devField(g,'halo.enemyBars','Always show enemy health bars',false,0,1);devField(g,'halo.radar','Visible motion-tracker sweep',true,0,1);
}
function hSetup(){
 const style=document.createElement('style');style.id='haloStyles';style.textContent=`
 .halo-launch{width:100%;margin-top:13px!important;border-color:#91ae77!important;background:linear-gradient(110deg,#34462d,#152c30)!important;color:#d8e9b4!important;letter-spacing:2px}




.halo-room #compactWeapon{display:none}.halo-room #compactProtection{top:calc(9px + var(--safe-top))!important;left:50%!important;transform:translateX(-50%);max-width:200px!important;font-size:8px}.halo-room #touchPulse,.halo-room #exitVehicle{display:none!important}.halo-room .vignette{box-shadow:inset 0 0 28px #0003}.halo-room #devBadge{bottom:6px;left:auto;right:12px;font-size:7px}.halo-room #coopTeam{bottom:calc(166px + var(--safe-bottom))}
 .halo-loadouts{display:grid;grid-template-columns:1fr 1fr;gap:15px;margin:18px 0}.halo-loadouts label{font:9px var(--mono);letter-spacing:1px;color:#b8c8a4}.halo-loadouts select{display:block;width:100%;min-height:44px;background:#0c232b;border:1px solid #6a826e;color:#dfe8ce;padding:8px;margin-top:7px;font:11px var(--mono)}
 @media(max-width:650px){.halo-room #compactProtection{top:calc(37px + var(--safe-top))!important;font-size:7px;max-width:220px!important}.halo-loadouts{gap:9px}.halo-loadouts select{font-size:10px}.halo-room #devBadge{bottom:1px;font-size:5px;padding:1px}}
 @media(max-height:530px) and (min-aspect-ratio:1/1){.halo-room #compactProtection{left:calc(10px + var(--safe-left))!important;top:auto!important;bottom:14px;transform:none;max-width:163px!important;font-size:7px}.halo-room #devBadge{bottom:2px;left:10px;right:auto;font-size:6px}}

 @media(max-height:530px) and (min-aspect-ratio:1/1){




.halo-room #compactProtection{left:calc(9px + var(--safe-left))!important;top:calc(32px + var(--safe-top))!important;bottom:auto;font-size:6px;max-width:194px!important}.halo-room #devBadge{bottom:0;font-size:5px;padding:0 2px}.halo-room #coopTeam{left:auto;right:58px;top:7px;bottom:auto;transform:none}
 }

 @media(prefers-reduced-motion:reduce){.halo-launch{transition:none}}
 `;document.head.append(style);
 const wrap=$('screenWrap');
 const guide=document.createElement('div');guide.id='haloGuide';guide.className='overlay hidden';guide.setAttribute('role','dialog');guide.setAttribute('aria-modal','true');guide.setAttribute('aria-labelledby','haloHeading');const options=Object.entries(H_GUNS).map(([k,v])=>'<option value="'+k+'">'+v.name+'</option>').join('');
 wrap.append(guide);
 const title=document.createElement('button');title.id='haloTry';title.className='secondary halo-launch';title.textContent='TRY HALO / RINGFALL';$('startBtn').after(title);title.onclick=()=>hGuide();
 const help=document.createElement('button');help.className='secondary';help.textContent='RINGFALL / FIELD GUIDE';help.onclick=()=>hGuide();$('pauseHowBtn').after(help);
 const tools=document.createElement('div');tools.className='dev-custom dev-actions';tools.innerHTML='<div class="dev-shortcuts">'+[['relays','FULL MISSION'],['hunters','HUNTER PAIR'],['zealot','SILENT JUDGMENT'],['extract','EXTRACTION']].map(([id,label])=>'<button data-h-stage="'+id+'">'+label+'</button>').join('')+'</div><label for="haloDevWeapon">EQUIP ACTIVE SLOT</label><select id="haloDevWeapon">'+options+'</select>'+[['equip','EQUIP WEAPON'],['refill','RESTORE + REFILL'],['armor','BREAK PLAYER SHIELD'],['shields','STRIP ENEMY SHIELDS'],['relays','CAPTURE ALL RELAYS'],['rally','RALLY ALL MARINES'],['squad','CALL A SQUAD'],['phase2','BOSS PHASE 2'],['phase3','BOSS PHASE 3'],['finish','COMPLETE MISSION']].map(([id,label])=>devButton('halo-'+id,label)).join('');$('dev-panel-halo').prepend(tools);
 $('dev-panel-quick').querySelector('.dev-shortcuts').insertAdjacentHTML('afterbegin','<button data-h-stage="relays">RINGFALL</button><button data-h-stage="hunters">HUNTERS</button><button data-h-stage="zealot">HALO / ZEALOT</button>');
 $('devOverlay').addEventListener('click',e=>{const b=e.target.closest('[data-h-stage]');if(b){dev.values['halo.startStage']=b.dataset.hStage;devStart('halo');}});
 window.addEventListener('keydown',e=>{if(state.mode==='haloGuide'){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();hGuide(false);}else if(e.code==='Tab'){const all=[...guide.querySelectorAll('button:not([hidden]),select')].filter(e=>!e.disabled),first=all[0],last=all[all.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}return;}
  if(!isHalo()||state.mode!=='play'||e.target.closest?.('input,select,textarea'))return;const actions={KeyR:'reload',KeyX:'swap',KeyT:'grenade',KeyG:'type',KeyF:'melee',KeyE:'take'};if(actions[e.code]){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)hAction(actions[e.code]);}
 },true);
}

const DEV_KEY='bmbp-dev-tools-v1';
const ENEMY_SPECS={...X_SPECS,...H_SPECS,...R_SPECS,...T_SPECS,...G_SPECS,...GEO_SPECS,grunt:[1,67,11,100],runner:[1,114,9,150],gunner:[3,53,12,300],tank:[9,37,18,700],mine:[2,37,10,200],jeep:[7,92,18,700],helicopter:[8,104,18,850],zombie:[2,44,11,170],zrunner:[2,96,10,240],zbrute:[6,34,14,500]};
const DEV_NAMES={...X_NAMES,...H_NAMES,...R_NAMES,...T_NAMES,...G_NAMES,grunt:'Grunt',runner:'Runner',gunner:'Gunner',tank:'Tank',mine:'Mine',jeep:'Jeep',helicopter:'Helicopter',zombie:'Zombie',zrunner:'Zombie hunter',zbrute:'Zombie brute',geoDiamond:'Cyan diamond',geoWander:'Purple wanderer',geoWeaver:'Green weaver',geoSpinner:'Pink splitter',geoShard:'Pink shard',geoSnake:'Yellow snake',geoRepulsor:'Red repulsor',geoBlackhole:'Black hole'};
const DEV_TABS={quick:'Quick Test',diagnostics:'Diagnostics',player:'Player + perks',weapons:'Weapons',enemies:'Enemies',rooms:'Rooms + spawns',gauntlet:'Gauntlet',tilt:'TILT / Pinball',robotron:'Robotron / Rescue',halo:'Halo / Ringfall',boss:'The House',effects:'Effects',presets:'Presets'};
const DEV_SCHEMA=Object.create(null),DEV_GROUPS=[];
function devGroup(tab,id,title,note,advanced=false,entity=''){const group={tab,id,title,note,advanced,entity,fields:[]};DEV_GROUPS.push(group);return group;}
function devField(g,key,label,value,min,max,step=1,unit='',when='Live',help=''){
 const f={key,label,value,min,max,step,unit,when,help,type:typeof value==='boolean'?'check':'number',group:g.id,tab:g.tab,entity:g.entity};DEV_SCHEMA[key]=f;g.fields.push(f);return f;
}
function devChoice(g,key,label,value,options,when='Next test',help=''){const f=devField(g,key,label,value,0,0,0,'',when,help);f.type='select';f.options=options;return f;}
const devRoomChoices=Object.fromEntries([...Object.entries(ROOMS),...Object.entries(SECRETS)].map(([id,r])=>[id,r.name+(SECRETS[id]?' · SECRET':'')]));
// Every parent is followed by its secret room. Keep the normal campaign separate.
const DEV_TOUR_ROUTE=Object.freeze(['money','motor','dead','rotor','cross','furnace','last','vault','house','geometry','gauntlet','tilt','robotron','halo','powder','haunted','paint','drift','train'].flatMap(id=>ROOMS[id].secret?[id,ROOMS[id].secret]:[id]));
const DEV_DIAGNOSTIC_KEYS={Backquote:'Backtick (`)',F6:'F6',F7:'F7',F10:'F10'};
const devGunChoices=Object.fromEntries(Object.entries(WEAPONS).map(([id,w])=>[id,w.name]));
{
 let g=devGroup('quick','start','Start a test','Choose any room, including secret rooms. No route or unlock is required.');
 devChoice(g,'test.mode','Test mode','single',{single:'One room',all:'Play all '+DEV_TOUR_ROUTE.length+' maps'});
 devChoice(g,'test.room','Start room','geometry',devRoomChoices);
 devChoice(g,'test.perk','Starting perk','A',Object.fromEntries(Object.entries(STARTING_PERKS).map(([id,perk])=>[id,id+' · '+perk.name])));
 devChoice(g,'test.weapon','Starting weapon','spread',devGunChoices);
 devField(g,'test.lives','Starting lives',3,1,99,1,'lives','Next test / loadout');
 g=devGroup('quick','tour','Play all maps','Visit every normal, themed and secret room once. Each secret follows its parent. Choose a gift when offered; the tour continues after the room clears. F9 pauses for inspection.');
 devField(g,'tour.delay','Wait after a room clears',3,0,15,.5,'s','Next clear');
 devField(g,'tour.refill','Apply selected loadout in every room',false,0,1,1,'','Next room','Off carries your earned inventory and boosts between rooms. On restores the test loadout, lives and room equipment.');
 g=devGroup('quick','loadoutAdvanced','More start options','Inventory, shield, entry door, and simulated team health.',true);
 devChoice(g,'test.stored','Reserve / second linked special','none',{none:'Empty',...Object.fromEntries(Object.entries(devGunChoices).filter(([k])=>k!=='blaster'))});
 devChoice(g,'test.third','Third linked special','none',{none:'Empty',...Object.fromEntries(Object.entries(devGunChoices).filter(([k])=>k!=='blaster'))});
 devField(g,'test.weaponLevel','Specialist starting level',1,1,3,1,'level','Next test / loadout');
 devField(g,'test.shield','Starting shield',0,0,600,.5,'s','Next test / loadout');
 devChoice(g,'test.entry','Entry door','2',{'0':'North','1':'East','2':'South','3':'West'});
 devField(g,'test.skipIntro','Skip room and boss introductions',true,0,1,1,'','Next room');
 devField(g,'test.healthScale','Simulated team health',1,1,4,1,'players','New spawn','Only enemy and boss health change. This does not add players.');
 g=devGroup('quick','helpers','Test controls','These controls apply only after you start or enable a test.');
 devField(g,'player.god','Invulnerable player',false,0,1);
 devField(g,'player.infiniteWeapon','Weapon timers do not decrease',false,0,1);
 devField(g,'player.infiniteAbility','Unlimited wipes and no pull cooldown',false,0,1);
 devField(g,'sim.freezeAI','Freeze enemy and boss behavior',false,0,1,1,'','Live','Existing shots and effects continue.');
 devField(g,'spawn.stop','Pause enemy arrivals and wave timer',false,0,1);
 devField(g,'enemy.fire','Enemies can fire',true,0,1,1,'','New attack','Shots already in flight remain.');
 devField(g,'sim.speed','Game speed',1,.1,3,.1,'×');
 g=devGroup('player','movement','Player settings','Movement and damage settings also use any sponsor boosts from the current run.');
 devField(g,'player.speed','Movement speed',205,20,650,5,'units/s');
 devField(g,'player.damage','Weapon damage multiplier',1,0,20,.1,'×','New shot');
 devField(g,'player.fireRate','Weapon fire frequency',1,.1,8,.1,'×','New shot','2 means twice as many shots per second.');
 devField(g,'player.magnet','Prize attraction range multiplier',1,0,10,.1,'×');
 devField(g,'player.shieldSeconds','Shield pickup duration',12,0,600,.5,'s','Next pickup');
 devField(g,'player.respawnInvuln','Invulnerability after a life is lost',3.8,0,30,.1,'s','Next hit');
 g=devGroup('player','protection','Invulnerability pickup','Collect a gold star to block damage. A second star resets the timer; it does not add time.');
 devField(g,'pickup.invulnerabilitySeconds','Invulnerability pickup duration',INVULNERABILITY_SECONDS,0,120,.5,'s','Next pickup');
 devField(g,'pickup.invulnerabilityDrop','Invulnerability drop chance',.015,0,1,.005,'0–1','Next defeat','0.015 means a 1.5% chance per defeated enemy. This is separate from other drops. Wipes and chain reactions do not drop this item.');
 g=devGroup('player','wipe','A · Wipe Pocket','Capacity changes apply now. Use Refill abilities to fill all slots.',true);
 devField(g,'ability.wipeCapacity','Wipe capacity',1,1,10,1,'wipes');
 devField(g,'ability.wipeCooldown','Time between wipes',.8,0,30,.1,'s','Next use');
 devField(g,'ability.wipeDamage','Wipe damage to enemies',30,0,10000,1,'HP','Next use');
 devField(g,'ability.wipeBossDamage','Wipe damage to the House',95,0,10000,1,'HP','Next use');
 devField(g,'ability.wipeProtection','Protection after a wipe',1.1,0,30,.1,'s','Next use');
 g=devGroup('player','throw','B · Two-Gun Act','The stored weapon keeps its remaining time. Equip a stored weapon in Quick Test.',true);
 devField(g,'ability.throwDamage','Thrown weapon damage',9,0,1000,.5,'HP','Next throw');
 devField(g,'ability.throwSpeed','Thrown weapon speed',520,20,1600,10,'units/s','Next throw');
 devField(g,'ability.throwLife','Thrown weapon flight time',.95,.1,5,.05,'s','Next throw');
 g=devGroup('player','pull','C · Pull','The pull is instant. Flash time changes the display, not the pull duration.',true);
 devField(g,'ability.pullCooldown','Pull cooldown',10,0,120,.5,'s','Next use');
 devField(g,'ability.pullRange','Pull range',71.25,5,1200,5,'units','Next use');
 devField(g,'ability.pullFlash','Pull flash time',.16,.05,1,.01,'s','Next use');
 g=devGroup('player','vehicles','Vehicles','Boarding changes affect the next eligible vehicle. Drive speed applies now.',true);
 devField(g,'vehicle.chance','Boarding chance',.10,0,1,.05,'0–1','Next roll');
 devField(g,'vehicle.band','Boarding health threshold',2,1,20,1,'HP','Next hit');
 devField(g,'vehicle.time','Vehicle life',60,1,600,1,'s','Next board');
 devField(g,'vehicle.armor','Vehicle armor hits',1,1,20,1,'hits','Next board');
 devField(g,'vehicle.entryProtection','Vehicle entry invulnerability',VEHICLE_ENTRY_PROTECTION_SECONDS,0,30,.1,'s','Next board','Damage cannot use armor during this time. The vehicle life timer continues.');
 devField(g,'vehicle.freezeTimer','Vehicle timer does not decrease',false,0,1);
 for(const [id,v]of Object.entries(VEHICLE_STATS))devField(g,'vehicle.'+id+'.drive',v.label+' drive speed',v.drive,20,650,5,'units/s');
 g=devGroup('player','boosts','Sponsor boosts','Set the number of boost stacks for this test. These values apply to the current player.',true);
 for(const [id,v]of Object.entries(BOOSTS))devField(g,'boost.'+id,v.stat,0,0,30,1,'stacks');
 g=devGroup('weapons','weaponAll','All weapons','Duration changes apply to the next pickup or equip action. Existing shots keep their values.');
 devField(g,'weapon.durationScale','Special weapon duration',1,.1,20,.1,'×','Next equip');
 for(const [id,w]of Object.entries(WEAPONS)){
  g=devGroup('weapons','weapon-'+id,w.name,'Edit this weapon. Use Equip to test it now.',false,id);
  devField(g,'weapon.'+id+'.interval','Time between shots',w.rate,.02,3,.001,'s','New shot','Lower values increase fire frequency. The player fire multiplier also applies.');
  devField(g,'weapon.'+id+'.baseDamage','Base damage',w.damage,0,200,.01,'HP','New shot','Per projectile, pellet, ray or flame hit, before multipliers and Specialist upgrades. Themed replacement weapons use their own damage rules.');
  devField(g,'weapon.'+id+'.damage','Damage multiplier',1,0,20,.1,'×','New shot');
  if(id!=='blaster')devField(g,'weapon.'+id+'.seconds','Time per pickup',7,.1,600,.5,'s','Next equip');
  if(!['flame','minigun'].includes(id)){
   devField(g,'weapon.'+id+'.speed','Shot speed',id==='rocket'?410:id==='laser'?880:680,40,1800,10,'units/s','New shot');
   devField(g,'weapon.'+id+'.life','Shot flight time',1.7,.1,8,.1,'s','New shot');
  }
  if(id==='spread'){devField(g,'weapon.spread.pellets','Shots per burst',5,1,15,1,'shots','New shot');devField(g,'weapon.spread.angle','Half spread angle',.26,0,1.5,.01,'rad','New shot');}
  if(id==='rocket')devField(g,'weapon.rocket.blast','Explosion damage radius',61,5,240,1,'units','Impact');
  if(id==='laser')devField(g,'weapon.laser.pierce','Shots pass through enemies',true,0,1,1,'','Impact');
  if(id==='minigun')devField(g,'weapon.minigun.range','Ray length (0 = full arena)',0,0,3000,10,'units','New shot','Full arena follows the world boundaries in either camera view. Dungeon walls still stop shots.');
  if(id==='flame'){
   devField(g,'weapon.flame.bossDamage','Base damage to the House',w.bossDamage,0,200,.01,'HP','New hit','Per flame hit before multipliers. The House takes direct damage only, without a burn.');
   devField(g,'weapon.flame.burnDamage','Base burn damage',w.burnDamage,0,200,.1,'HP/s','New hit','Before player, weapon and burn damage multipliers. Burn ticks every 0.2 seconds.');
   devField(g,'weapon.flame.range','Flame range',172,20,500,5,'units','New shot');
   devField(g,'weapon.flame.angle','Half cone angle',.34,.05,1.4,.01,'rad','New shot');
   devField(g,'weapon.flame.burn','Burn duration',1.65,0,15,.05,'s','New hit');
   devField(g,'weapon.flame.burnPower','Burn damage multiplier',1,0,10,.1,'×','New hit');
  }
 }
 g=devGroup('enemies','enemyAll','All enemies','Per-type settings and these multipliers combine. Health changes preserve the current health percentage.');
 devField(g,'enemy.hp','Health multiplier',1,.1,20,.1,'×','New spawn / apply');
 devField(g,'enemy.speed','Movement speed multiplier',1,0,5,.1,'×','New spawn / apply');
 devField(g,'enemy.frequency','Shot frequency multiplier',1,.1,8,.1,'×','Next attack');
 devField(g,'enemy.bulletSpeed','Enemy shot speed multiplier',1,.1,5,.1,'×','New shot');
 for(const [id,spec]of Object.entries(ENEMY_SPECS)){
  g=devGroup('enemies','enemy-'+id,DEV_NAMES[id],'Spawn this type below, or apply these values to enemies already in the room.',false,id);
  devField(g,'enemy.'+id+'.hp','Base health',spec[0],.1,5000,.1,'HP','New spawn / apply');
  devField(g,'enemy.'+id+'.speed','Base movement speed',spec[1],0,600,1,'units/s','New spawn / apply');
  devField(g,'enemy.'+id+'.radius','Collision radius',spec[2],3,60,1,'units','New spawn / apply');
  devField(g,'enemy.'+id+'.value','Score per kill',spec[3],0,100000,10,'points','New spawn / apply');
  if(Object.hasOwn(X_SPECS,id)||['tEngine','tSentry','gunner','tank','jeep','helicopter','gDemon','gLobber','gSorcerer','gWarden'].includes(id)){
   devField(g,'enemy.'+id+'.frequency','Shot frequency multiplier',1,.1,8,.1,'×','Next attack');
   devField(g,'enemy.'+id+'.bulletSpeed','Shot speed multiplier',1,.1,4,.1,'×','New shot');
  }
 }
 g=devGroup('enemies','enemyGeo','Geometry behavior','Extra settings for splitters, snakes, shields, and black holes.',true);
 devField(g,'geo.children','Shards per splitter',3,0,12,1,'shards','Next death');
 devField(g,'geo.tail','Snake tail length',12,3,30,1,'links','New spawn');
 devField(g,'geo.shield','Repulsor front shield',true,0,1);
 devField(g,'geo.dash','Repulsor charge speed',238,20,600,5,'units/s');
 devField(g,'geo.dashGap','Time between repulsor charges',2.8,.3,15,.1,'s','Next charge');
 devField(g,'geo.pull','Black hole pull strength',1,0,4,.1,'×');
 devField(g,'geo.range','Black hole base pull range',200,20,600,5,'units');
 devField(g,'geo.blast','Black hole base blast radius',158,10,600,5,'units','Next death');
 devField(g,'geo.eat','Enemies before a black hole collapses',14,1,15,1,'enemies');
 g=devGroup('rooms','spawnAll','Arrival controls','The room still uses its normal enemy mix unless you choose an override.');
 devField(g,'spawn.rate','Arrival frequency multiplier',1,.1,8,.1,'×','Next group');
 devField(g,'spawn.freezeClock','Wave timer does not advance',false,0,1,1,'','Live','Enemy arrivals continue. Useful for a long test.');
 devField(g,'spawn.surge','Enable timed enemy surges',true,0,1);
 devField(g,'spawn.warning','Group warning time',.5,.1,3,.05,'s','Next group');
 devField(g,'spawn.supplies','Enable automatic weapon supplies',true,0,1,1,'','Next supply');
 devField(g,'spawn.hazards','Enable room floor attacks',true,0,1,1,'','Next attack','Existing marks remain until they expire or you clear attacks.');
 devChoice(g,'spawn.override','Enemy mix override','room',{room:'Use selected room rules',...DEV_NAMES},'Next spawn','Geometry types require the Geometry room. Other rooms keep their original mix.');
 for(const [id,r]of Object.entries({...ROOMS,...SECRETS})){
  const e=ENCOUNTERS[id]?roomSpawnProfile(id):null;g=devGroup('rooms','room-'+id,r.name,r.challenge,false,id);
  if(e){
   devField(g,'room.'+id+'.seconds','Arrival duration',e.seconds,1,600,1,'s','Restart room');
   devField(g,'room.'+id+'.low','Early target count',e.target[0],1,150,1,'enemies','Next group');
   devField(g,'room.'+id+'.high','Late target count',e.target[1],1,150,1,'enemies','Next group');
   devField(g,'room.'+id+'.cap','Maximum active enemies',e.cap,1,200,1,'enemies','Next spawn');
   devField(g,'room.'+id+'.burst','Base group size',e.burst,1,30,1,'enemies','Next group');
   devField(g,'room.'+id+'.interval','Base group interval',e.interval,.1,15,.05,'s','Next group','Adaptive pacing and group warning time also affect arrivals.');
   devChoice(g,'room.'+id+'.mix','Enemy mix','room',{room:'Original mix',...DEV_NAMES},'Next spawn','Geometry types require the Geometry room.');
   devChoice(g,'room.'+id+'.doors','Arrival doors','original',{original:'Original pattern',all:'All doors',ns:'North + south',ew:'East + west',north:'North only',east:'East only',south:'South only',west:'West only'},'Next group');
  }
  if(r.gun)devChoice(g,'room.'+id+'.gun','First weapon supply',r.gun,devGunChoices,'Restart room');
  if(e||id==='house')devField(g,'room.'+id+'.supply','Time between weapon supplies',id==='house'?10:11.5,.5,120,.5,'s','Next supply');
  if(r.hazard)devField(g,'room.'+id+'.hazard','Time between floor attacks',r.hazard==='heat'?5.2:6.8,.5,60,.1,'s','Next attack');
  if(id==='vault'||id==='goldroom'||id==='coinreturn')devField(g,'room.'+id+'.bonus','Prize room timer',id==='vault'?18:12,1,300,1,'s','Restart room');
 }
 g=devGroup('boss','bossMain','Boss fight','Choose any phase. Restart the boss for a clean test. Phase changes clear old attacks.');
 devChoice(g,'boss.startPhase','Starting phase','1',{'1':'1 · Armored / twin cannons','2':'2 · Breached / spiral + marks','3':'3 · Meltdown / pulse + ram'});
 devField(g,'boss.hp','Base health',850,3,50000,10,'HP','New boss / apply');
 devField(g,'boss.hold','Hold current phase and prevent defeat',false,0,1);
 devField(g,'boss.attacks','Enable boss shots and marked strikes',true,0,1,1,'','New attack','Ram movement has a separate switch below.');
 devField(g,'boss.frequency','Shot frequency multiplier',1,.1,8,.1,'×','Next attack');
 devField(g,'boss.bulletSpeed','Boss shot speed multiplier',1,.1,4,.1,'×','New shot');
 devField(g,'boss.move','Normal movement multiplier',1,0,4,.1,'×');
 devField(g,'boss.adds','Enable reinforcements',true,0,1,1,'','Next group');
 g=devGroup('boss','bossAdvanced','Attack timing','All times use game time. Shot frequency also scales the cannon, spiral, pulse, and mortar timers.',true);
 devField(g,'boss.phaseBreak','Pause between phases',1.8,0,10,.1,'s','Next phase');
 devField(g,'boss.volley','Cannon volley interval',1.55,.15,20,.05,'s','Next volley');
 devField(g,'boss.volleyTell','Cannon warning time',.52,.1,5,.02,'s','Next volley');
 devField(g,'boss.spiral','Spiral shot interval',.24,.08,5,.02,'s','Next shot');
 devField(g,'boss.spiralTurn','Spiral rotation speed',.86,.05,4,.01,'rad/s');
 devField(g,'boss.mortar','Marked strike interval',4.1,.5,30,.1,'s','Next strike');
 devField(g,'boss.mortarTell','Marked strike warning time',1.5,.2,10,.1,'s','Next strike');
 devField(g,'boss.mortarRadius','Marked strike radius',36,8,100,1,'units','Next strike');
 devField(g,'boss.pulse','Pulse interval',3.6,.5,30,.1,'s','Next pulse');
 devField(g,'boss.pulseTell','Pulse warning time',1.05,.1,5,.05,'s','Next pulse');
 devField(g,'boss.ram','Enable ram attack',true,0,1);
 devField(g,'boss.ramSpeed','Ram speed',510,30,1200,10,'units/s');
 devField(g,'boss.ramTell','Ram warning time',1.15,.1,5,.05,'s','Next ram');
 devField(g,'boss.ramGap','Ram interval',5.8,.5,30,.1,'s','Next ram');
 devField(g,'boss.ramRest','Recovery after ram',1.2,.1,10,.1,'s','Next ram');
 devField(g,'boss.addDuration','Reinforcement duration',90,0,600,1,'s');
 devField(g,'boss.addRate','Reinforcement frequency',1,.1,8,.1,'×','Next group');
 devField(g,'boss.addCount','Reinforcement group size multiplier',1,.25,4,.25,'×','Next group');
 g=devGroup('effects','effectsMain','Effects','Performance limits still apply. Settings controls screen effects and neon glow.');
 devField(g,'fx.particles','Explosion spark count multiplier',1,0,3,.1,'×','New effect','Shape fragments and ship trails remain.');
 devField(g,'fx.life','Neon particle life multiplier',1,.1,3,.1,'×','New effect');
 devField(g,'fx.cap','Neon particle limit',1900,100,5000,100,'particles');
 devField(g,'fx.grid','Grid movement strength',1,0,3,.1,'×');
 devField(g,'fx.glow','Neon glow strength',1,0,2,.1,'×');
 devField(g,'fx.shake','Screen shake strength',1,0,2,.1,'×');
 devField(g,'fx.flash','Screen flash strength',1,0,1,.1,'×');
 g=devGroup('diagnostics','diagnosticDisplay','On-screen diagnostics','Choose the information to show during a local test. The on-screen button and selected key toggle both the panel and visual inspection marks. F9 pauses; step through frames to inspect changes.');
 devField(g,'inspect.stats','Show diagnostics',false,0,1);
 devChoice(g,'inspect.key','Toggle key','Backquote',DEV_DIAGNOSTIC_KEYS,'Live','Ignored while typing, holding modifiers, or outside a local test.');
 devChoice(g,'inspect.position','Panel position','top-left',{'top-left':'Top left','top-right':'Top right','bottom-left':'Bottom left','bottom-right':'Bottom right'},'Live');
 devChoice(g,'inspect.size','Text size','normal',{compact:'Compact',normal:'Normal',large:'Large'},'Live');
 g=devGroup('diagnostics','diagnosticFields','Information to inspect','Values refresh four times per second without changing the simulation. Weapon timing follows the active room weapon rules.');
 for(const [key,label,on]of [['player','Player health, lives and protection',true],['movement','Position and movement',false],['weapons','Weapon inventory and timers',true],['timing','Weapon firing and damage tuning',true],['perks','Perks and ability cooldowns',true],['boosts','Earned boost stacks',false],['room','Room and tour progress',false],['performance','Frame rate and entity counts',false],['input','Held keys and aim',false]])devField(g,'inspect.'+key,label,on,0,1);
 g=devGroup('diagnostics','inspect','Visual inspection','Enable Show diagnostics to display these marks over the arena.');
 devField(g,'inspect.boxes','Show collision circles',false,0,1);
 devField(g,'inspect.health','Show enemy health',false,0,1);
 devField(g,'inspect.ids','Show enemy IDs',false,0,1);
 devField(g,'inspect.ranges','Show pull and prize attraction ranges',false,0,1);
 g=devGroup('diagnostics','damageFeedback','Damage feedback','Floating numbers show actual enemy health lost (gold) and Ringfall shield damage (cyan). Local tests only, independently of Show diagnostics.');
 devField(g,'inspect.damageNumbers','Floating damage numbers',true,0,1,1,'','Live','Numbers rise and fade after a hit. Saves with your Dev settings.');
}

{
 let g=devGroup('gauntlet','gntStart','Dungeon tests','Start at the entrance, or go directly to the Hollow King. A hero replaces the blaster only inside this room.');
 devChoice(g,'gnt.hero','Dungeon hero','warrior',Object.fromEntries(Object.entries(G_HEROES).map(([k,v])=>[k,v.name])),'Next room / apply hero');
 devChoice(g,'gnt.startStage','Dungeon start point','dungeon',{dungeon:'Full dungeon',boss:'Hollow King fight'},'Restart room');
 devField(g,'gnt.startPotions','Starting potions',1,0,8,1,'potions','Next room / loadout');
 devField(g,'gnt.holdKing','Do not let the Hollow King die',false,0,1);
 g=devGroup('gauntlet','gntSources','Monster generators','These control generator output, not a timed wave. Individual health and speed are in Enemies.');
 devField(g,'gnt.generators','Generators can spawn monsters',true,0,1);
 devField(g,'gnt.genInterval','Time between spawn groups',3.2,.2,30,.1,'s','Next group');
 devField(g,'gnt.genBurst','Monsters per spawn group',2,1,10,1,'monsters','Next group');
 devField(g,'gnt.cap','Maximum dungeon enemies',65,8,120,1,'enemies','Next spawn');
 devChoice(g,'gnt.mix','Generator monster mix','original',{original:'Use each generator type',...Object.fromEntries(Object.entries(G_NAMES).filter(([k])=>!['gGenerator','gWarden','gDeath'].includes(k)))},'Next spawn');
 devField(g,'gnt.supply','Time between weapon supplies',14,1,120,.5,'s','Next supply');
 g=devGroup('gauntlet','gntHealth','Vitality, food and potions','A hit removes vitality in this room. Zero vitality costs one normal life. Invulnerability still blocks damage. Food does not disappear at full vitality.',true);
 devField(g,'gnt.vitalityScale','Hero vitality multiplier',1,.25,5,.1,'×','Next room / apply hero');
 devField(g,'gnt.damageTaken','Damage taken multiplier',1,0,5,.1,'×','Next hit');
 devField(g,'gnt.hitGrace','Protection after a vitality hit',.65,.1,4,.05,'s','Next hit');
 devField(g,'gnt.drain','Vitality drain per second',.35,0,5,.05,'HP/s','Live','Drain alone cannot kill. It stops during protection and after combat.');
 devField(g,'gnt.foodHeal','Vitality per food pickup',40,1,500,1,'HP','Next pickup');
 devField(g,'gnt.breakableFood','Player shots can destroy food',true,0,1);
 devField(g,'gnt.foodDrop','Food drop chance',.045,0,1,.005,'0–1','Next kill');
 devField(g,'gnt.potionDrop','Potion drop chance',.025,0,1,.005,'0–1','Next kill');
 devField(g,'gnt.potionCap','Potion capacity',3,1,8,1,'potions','Next pickup');
 devField(g,'gnt.potionDamage','Potion damage',22,1,250,1,'HP','Next use','Death is removed by a potion regardless of this value.');
 devField(g,'gnt.potionRadius','Potion range',300,50,1000,10,'units','Next use');
 devField(g,'gnt.chestValue','Cash per treasure chest',2500,0,50000,100,'cash','Next chest');
 g=devGroup('gauntlet','gntThreats','Traps, Death and the King','Existing attacks remain when a control is disabled. Use Clear hostile attacks to remove them.',true);
 devField(g,'gnt.traps','Enable spike traps',true,0,1);
 devField(g,'gnt.trapCycle','Spike trap cycle',5.6,2,20,.1,'s');
 devField(g,'gnt.teleports','Enable floor teleport pads',true,0,1);
 devField(g,'gnt.reaper','Death can enter the dungeon',true,0,1);
 devField(g,'gnt.reaperGap','Time between Death checks',36,5,120,1,'s','Next arrival');
 devField(g,'gnt.lobWarning','Lobbed attack warning time',1.3,.4,4,.1,'s','New attack');
 devField(g,'gnt.lobRadius','Lobbed attack radius',33,10,90,1,'units','New attack');
 devField(g,'gnt.teleportGap','Sorcerer teleport interval',8,1,30,.5,'s','Next teleport');
 devField(g,'gnt.kingAttack','King attack interval',1.9,.5,12,.1,'s','Next attack');
 devField(g,'gnt.kingAdds','King can summon monsters',true,0,1);
 devField(g,'gnt.kingCharge','King can charge in phase 3',true,0,1);
 for(const [id,h]of Object.entries(G_HEROES)){
  g=devGroup('gauntlet','gntHero-'+id,h.name+' / '+h.weapon,'These are permanent dungeon weapons. Special gun pickups keep their original rules.',true);
  devField(g,'gnt.'+id+'.interval','Time between shots',h.rate,.04,2,.01,'s','Next shot');
  devField(g,'gnt.'+id+'.damage','Damage per shot',h.damage,.1,30,.1,'HP','Next shot');
  devField(g,'gnt.'+id+'.shotSpeed','Shot speed',h.shotSpeed,100,1500,10,'units/s','Next shot');
 }
 g=devGroup('gauntlet','gntVisuals','Dungeon effects','Particle limits do not change combat. Screen Shake + Flash also lowers dungeon burst counts.',true);
 devField(g,'gnt.particles','Dungeon particle count multiplier',1,0,3,.1,'×','Next burst');
 devField(g,'gnt.particleCap','Dungeon particle limit',650,50,1500,25,'particles','Next burst');
}

tDevSchema();rDevSchema();hDevSchema();
{
 let g=DEV_GROUPS.find(g=>g.id==='tiltStart');
 devField(g,'tilt.groupSize','Enemies per assault group',20,1,30,1,'enemies','Next group','Original rate: 1 every 3.4 seconds. Default: 20 every 3.4 seconds. Active cap limits simultaneous enemies.');
 devField(g,'tilt.waveSize','Enemies in each assault',192,20,600,1,'enemies','Next room');
 devChoice(g,'tilt.waveMix','Assault enemy mix','mixed',{mixed:'Pinball / studio / mixed',pinball:'Pinball enemies only'},'Next group');
 devField(g,'tilt.waveBreak','Pause between assaults',3,0,10,.5,'s','Next assault');
 devField(g,'tilt.bossAdds','Boss reinforcements per phase',29,0,100,1,'enemies','Next phase');
 g=DEV_GROUPS.find(g=>g.id==='gntThreats');devField(g,'gnt.kingSummonGap','King reinforcement interval',7,2,30,.5,'s','Next summon');
 g=DEV_GROUPS.find(g=>g.id==='gntSources');devField(g,'gnt.skipClassChoice','Skip class choice in Dev tests',false,0,1,1,'','Next room');
}

const dev={active:false,tour:null,returnMode:'title',focus:null,tab:'quick',values:Object.fromEntries(Object.values(DEV_SCHEMA).map(f=>[f.key,f.value])),presets:Object.create(null),lastStatus:'',storageOK:true,enemy:'geoDiamond',weapon:'spread',room:'geometry',query:'',fps:60,frames:0,perfAt:performance.now(),stepBusy:false};
function dv(key,fallback){return dev.active&&!coop.running&&Object.hasOwn(dev.values,key)?dev.values[key]:fallback;}
function devNormalize(f,value,strict=false){
 if(f.type==='check'){if(typeof value==='boolean')return value;if(strict)throw new Error('Use true or false for '+f.label+'.');return f.value;}
 if(f.type==='select'){if(typeof value==='string'&&Object.hasOwn(f.options,value))return value;if(strict)throw new Error('Invalid option for '+f.label+'.');return f.value;}
 if(typeof value!=='number'||!Number.isFinite(value)){if(strict)throw new Error('Enter a finite number for '+f.label+'.');return f.value;}
 const n=clamp(value,f.min,f.max);return f.step===1?Math.round(n):Math.round(n*100000)/100000;
}
function devClean(values,strict=false){
 if(!values||typeof values!=='object'||Array.isArray(values))throw new Error('The preset must contain a settings object.');
 const out={};for(const f of Object.values(DEV_SCHEMA))out[f.key]=Object.hasOwn(values,f.key)?devNormalize(f,values[f.key],strict):f.value;
 return out;
}
try{const s=JSON.parse(localStorage.getItem(DEV_KEY)||'null');if(s?.version===1){dev.values=devClean(s.values);if(s.presets&&typeof s.presets==='object')for(const [name,values]of Object.entries(s.presets).slice(0,20))if(name.length<=40)try{dev.presets[name]=devClean(values);}catch{}}}catch{dev.storageOK=false;}
function devPersist(){try{localStorage.setItem(DEV_KEY,JSON.stringify({version:1,values:dev.values,presets:dev.presets}));dev.storageOK=true;}catch{dev.storageOK=false;}}
function devStatus(text){dev.lastStatus=text;const el=$('devStatus');if(el)el.textContent=text;}
function devChanged(){return Object.values(DEV_SCHEMA).filter(f=>dev.values[f.key]!==f.value).length;}
function devSessionAllowed(){return coop.role==='solo'&&!coop.running&&!coop.starting;}
function devActivate(){
 if(!devSessionAllowed())return false;
 if(!dev.active){recordCheckpoint();records.run=null;if(p)p.record=null;dev.active=true;geoPractice=false;$('geoExitPractice').hidden=true;}
 if(state)state.devTest=true;
 return true;
}
function devDisable(){dev.active=false;dev.tour=null;floaters=floaters.filter(f=>!f.damage);records.run=null;if(p)p.record=null;for(const id of ['devDock','devBadge','devInspectBar','devDiagnostics'])$(id)?.setAttribute('hidden','');}
function devProfile(id){
 const b=roomSpawnProfile(id);if(!dev.active)return b;
 const cap=dv('room.'+id+'.cap',b.cap),low=Math.min(cap,dv('room.'+id+'.low',b.target[0])),high=Math.min(cap,dv('room.'+id+'.high',b.target[1]));
 return{seconds:dv('room.'+id+'.seconds',b.seconds),target:[low,Math.max(low,high)],cap,burst:Math.min(cap,dv('room.'+id+'.burst',b.burst)),interval:dv('room.'+id+'.interval',b.interval)/dv('spawn.rate',1)};
}
function devEnemyTune(e){
 if(!dev.active)return;
 if(!e.devBase)e.devBase={hp:e.baseHp,speed:e.speed,r:e.r,value:e.value};
 const fraction=e.maxHp?clamp(e.hp/e.maxHp,0,1):1,base=e.devBase,k='enemy.'+e.type+'.';
 e.baseHp=dv(k+'hp',base.hp)*dv('enemy.hp',1)*(e.type==='hZealot'?dv('halo.bossHP',H_SPECS.hZealot[0])/H_SPECS.hZealot[0]:1);e.hpScale=dev.values['test.healthScale'];e.maxHp=e.baseHp*e.hpScale;e.hp=Math.max(.001,e.maxHp*fraction);
 e.speed=dv(k+'speed',base.speed)*dv('enemy.speed',1);e.r=dv(k+'radius',base.r);e.value=dv(k+'value',base.value);
}
function devBossTune(){if(!boss||!dev.active)return;const ratio=boss.hp/boss.maxHp;boss.baseHp=dev.values['boss.hp'];boss.hpScale=dev.values['test.healthScale'];boss.maxHp=boss.baseHp*boss.hpScale;boss.hp=Math.max(.001,boss.maxHp*ratio);}
function devWeaponTime(type=p?.weapon,q=p){return weaponDurationValue(type,q);}
function devApplyLive(key){
 if(key==='inspect.damageNumbers'&&!dev.values[key])floaters=floaters.filter(f=>!f.damage);
 if(!dev.active)return;
 if(key==='fx.cap')geo.particles.splice(0,Math.max(0,geo.particles.length-dev.values[key]));
 if(key?.startsWith('boost.'))state.boosts[key.slice(6)]=dev.values[key];
 state.nukes=Math.min(state.nukes,wipeCapacity());
 if(key==='enemy.fire'&&!dev.values[key]){for(const e of enemies){e.lock=false;e.tell=0;}}
 updateHUD(true);devReadouts();devUpdateBadge();
}
function devLoadout(){
 if(!dev.active)return;
 p.vehicle=null;p.r=10;p.deadT=0;state.deathWait=0;state.lives=dev.values['test.lives'];p.shield=dev.values['test.shield'];p.invulnerabilityT=0;p.invulnerabilityMax=INVULNERABILITY_SECONDS;p.invuln=dev.values['test.skipIntro']?0:2.5;
 state.perk=dev.values['test.perk'];state.nukes=currentPerk()==='A'?wipeCapacity():0;state.nukeCD=0;state.pullCD=0;state.pullT=0;
 for(const k of Object.keys(BOOSTS))state.boosts[k]=dev.values['boost.'+k];
 devEquip(dev.values['test.weapon']);if(currentPerk()==='E')for(const key of ['test.stored','test.third'])if(dev.values[key]!=='none')pickupSpecialWeapon(dev.values[key]);if(currentPerk()==='F')p.weaponLevel=Math.round(dev.values['test.weaponLevel']);p.storedWeapon=currentPerk()==='B'&&dev.values['test.stored']!=='none'?dev.values['test.stored']:null;
 p.storedWeaponMax=p.storedWeapon?devWeaponTime(p.storedWeapon):0;p.storedWeaponT=p.storedWeaponMax;if(isGauntlet()){gSetHero(p,dev.values['gnt.hero'],true);p.gPotions=Math.min(dev.values['gnt.startPotions'],dev.values['gnt.potionCap']);p.gPotionCD=0;}if(isHalo()){hPlayerInit(p,true);if(currentPerk()==='F')for(const gun of p.hGuns)gun.level=Math.round(dev.values['test.weaponLevel']);}updateHUD(true);
}
function devEquip(type){if(!dev.active||!WEAPONS[type])return;resetWeaponInventory(type);updateHUD(true);}
function devSetBossPhase(phase){
 if(!dev.active||!boss||boss.dead)return false;
 phase=clamp(Math.round(phase),1,3);const b=boss;b.phase=phase;b.hp=b.maxHp*(4-phase)/3;b.y=178;b.x=480;b.t=0;b.phaseT=0;b.combatT=0;b.transitionT=0;
 b.tell=b.charge=b.recovery=b.volleyTell=b.coreTell=0;b.shotT=.8;b.ringT=1.5;b.mortarT=2.8;b.chargeT=3.8;b.addsT=9;b.aimLocks=[];b.sweepAngle=0;b.damageFxT=0;
 state.phase='boss';state.phaseT=0;state.banner=null;enemyBullets=[];hazards=[];return true;
}
function devEnterRoom(id,clean=true){
 if(!dev.active||!Object.hasOwn(devRoomChoices,id))return;
 if(clean){delete circuit.records[id];if(SECRETS[id]){roomRecord(SECRETS[id].parent).cleared=true;roomRecord(SECRETS[id].parent).gift=true;roomRecord(SECRETS[id].parent).secretUnlocked=true;}}
 circuit.travel=null;state.transitionTo=null;state.win=false;state.deathWait=0;state.freeze=0;state.exitIdle=null;
 enterCircuitRoom(id,Number(dev.values['test.entry']));
 if(id==='house'){devBossTune();if(dev.values['test.skipIntro']||dev.values['boss.startPhase']!=='1')devSetBossPhase(Number(dev.values['boss.startPhase']));}
 if(dev.values['test.skipIntro']){state.banner=null;if(['bonus','secretBonus'].includes(state.phase))state.phaseT=2;}
 dev.room=id;devUpdateBadge();
}
function devStart(id=dev.values['test.room'],phase=null,all=false){
 if(!devSessionAllowed()){devStatus('Leave online co-op before you start a local test.');return;}
 if(!Object.hasOwn(devRoomChoices,id))return;
 roomEditorEndSession();
 dev.tour=null;if(all)menuUI.practice=null;
 if(phase!==null)dev.values['boss.startPhase']=String(phase);
 dev.values['test.room']=id;devPersist();devActivate();clearInterval(perkTimer);perkTimer=0;audio.init();audio.resetVoice();
 resetRun(false);state.devTest=true;state.mode='play';state.perk=dev.values['test.perk'];
 if(all)dev.tour={active:true,index:0,wait:null,finished:false};
 devEnterRoom(id);circuit.path=[id];circuit.edges=[];devLoadout();audio.stopVoice();
 dev.returnMode='play';setOverlay(null);$('devDock').hidden=true;clearInputs();canvas.focus({preventScroll:true});touchHintUntil=clock+4;updateHUD(true);devUpdateBadge();
}
function devStartAll(){devStart(DEV_TOUR_ROUTE[0],null,true);}
function devTourNextId(){return DEV_TOUR_ROUTE[(dev.tour?.index??-1)+1]||'finish';}
function devTourEntered(id){
 const index=DEV_TOUR_ROUTE.indexOf(id);if(index<0)return;
 dev.tour.index=index;dev.tour.wait=null;
 if(dev.values['tour.refill'])devLoadout();
}
function devTourNext(){
 if(!dev.active||!dev.tour?.active||!devSessionAllowed()||!['play','devStep'].includes(state.mode))return;
 const next=devTourNextId();
 if(next==='finish'){dev.tour.active=false;dev.tour.finished=true;endRun(true);return;}
 devEnterRoom(next);clearInputs();devReadouts();devUpdateBadge();
}
function devTourStep(dt){
 if(!dev.active||!dev.tour?.active||!devSessionAllowed()||state.mode!=='play'||dev.stepBusy||arcadeInputBlocked()||state.gClassChoice?.active||p.deadT>0||state.lives<=0||state.deathWait>0)return;
 if(!['exit','bonusEnd','secretExit','victoryExit'].includes(state.phase)){dev.tour.wait=null;return;}
 if(dev.tour.wait===null)dev.tour.wait=dev.values['tour.delay'];
 dev.tour.wait=Math.max(0,dev.tour.wait-dt);
 if(dev.tour.wait===0)devTourNext();
}
function devTourLabel(){
 if(!dev.tour)return 'Single room';
 const next=devTourNextId();return (dev.tour.finished?'Tour finished':('Map '+(dev.tour.index+1)+' / '+DEV_TOUR_ROUTE.length))+' · '+roomDef().short+(dev.tour.wait!==null?' · next in '+dev.tour.wait.toFixed(1)+' s':'')+(dev.tour.active?' · '+(next==='finish'?'Finish next':'Next: '+roomDef(next).short):'');
}
function devResume(){if(!dev.active)return;if(state.mode==='end'||dev.returnMode==='end'||state.lives<=0){devStatus('Start a new test to continue.');return;}state.mode='play';setOverlay(null);$('devDock').hidden=true;clearInputs();audio.init();canvas.focus({preventScroll:true});devUpdateBadge();}
function devExit(){if(!devSessionAllowed())return;roomEditorEndSession();devDisable();geoPractice=false;clearInterval(perkTimer);perkTimer=0;audio.stopVoice();resetRun(true);setOverlay('titleOverlay');$('startBtn').focus({preventScroll:true});updateHUD(true);devUpdateBadge();}
function devOpen(){
 if(!state||!['title','play','pause','end','devStep','dev'].includes(state.mode))return;
 if(state.mode==='dev'){devClose();return;}
 dev.returnMode=state.mode;dev.focus=document.activeElement;state.mode='dev';clearInputs();audio.stopVoice();setOverlay('devOverlay');$('devDock').hidden=true;
 devSyncUI();devSelectTab(dev.tab);$('devClose').focus({preventScroll:true});
}
function devClose(){
 if(state.mode!=='dev')return;
 state.mode=dev.returnMode;setOverlay({title:'titleOverlay',pause:'pauseOverlay',end:'endOverlay',devStep:null}[state.mode]||null);
 $('devDock').hidden=state.mode!=='devStep';clearInputs();(dev.focus?.isConnected?dev.focus:canvas).focus({preventScroll:true});updateHUD(true);devUpdateBadge();
}
function devInspect(){if(!dev.active){devStatus('Start a test first.');return;}if(state.mode==='end'||dev.returnMode==='end'||state.lives<=0){devStatus('Start a new test to inspect it.');return;}state.mode='devStep';dev.returnMode='devStep';setOverlay(null);$('devDock').hidden=false;clearInputs();audio.stopVoice();$('devStepOne').focus({preventScroll:true});devUpdateBadge();}
function devAdvance(frames){
 if(!dev.active||dev.stepBusy||!['dev','devStep'].includes(state.mode))return;
 dev.stepBusy=true;const back=state.mode;state.mode='play';clearInputs();
 try{for(let i=0;i<frames&&state.mode==='play';i++)update(STEP);if(state.mode==='play')state.mode=back;else dev.returnMode=state.mode;}
 finally{dev.stepBusy=false;setOverlay(state.mode==='dev'?'devOverlay':state.mode==='end'?'endOverlay':null);$('devDock').hidden=state.mode!=='devStep';updateHUD(true);devReadouts();}
}
function devAction(action){
 if(!devSessionAllowed()){devStatus('Dev tools are local only. Leave the online game first.');return;}
 if(action==='tourStart'){devStartAll();return;}
 if(action.startsWith('halo-')){hDev(action.slice(5));return;}if(action.startsWith('rob-')){rDev(action.slice(4));return;}if(action.startsWith('tilt-')){tDev(action.slice(5));return;}if(action==='enable'){
  if(['title','end'].includes(dev.returnMode)){devStatus('Choose a room and select Start test.');return;}
  devActivate();devUpdateBadge();devStatus('Current run is now a test. No further player records will be saved.');devSyncUI();return;
 }
 if(!dev.active){devStatus('Start a test, or select Enable on this run first.');return;}
 const back=state.mode;state.mode='play';
 try{
  switch(action){
   case'loadout':devLoadout();break;
   case'restart':devEnterRoom(circuit.current);devLoadout();break;
   case'jump':devEnterRoom(dev.values['test.room']);break;
   case'roomJump':devEnterRoom(dev.room);break;
   case'heal':state.lives=dev.values['test.lives'];state.deathWait=0;p.deadT=0;p.invuln=2.5;p.shield=dev.values['test.shield'];break;
   case'refill':if(currentPerk()==='E'){for(const slot of p.weaponSlots||[])slot.t=slot.max=weaponTime(slot.type);syncTripleLoadout();}if(isHalo())hDev('refill');state.nukes=wipeCapacity();state.nukeCD=0;state.pullCD=0;p.weaponT=p.weapon==='blaster'?0:devWeaponTime(p.weapon);p.weaponMax=devWeaponTime(p.weapon);if(p.storedWeapon)p.storedWeaponT=p.storedWeaponMax=devWeaponTime(p.storedWeapon);break;
   case'clearAttacks':enemyBullets=[];hazards=[];if(isHalo())hState().grenades=[];break;
   case'clearEnemies':enemies=isX()?enemies.filter(e=>X_BOSSES.includes(e.type)):isTilt()?enemies.filter(e=>e.type==='tEngine'):isGauntlet()?enemies.filter(e=>['gGenerator','gWarden'].includes(e.type)):[];buildGrid();break;
   case'endArrivals':if(isX())xData().spawnStopped=true;if(isHalo()){hState().spawnStopped=true;hState().drops=[];}if(isRobotron())rState().spawnStopped=true;if(isTilt())tState().spawnStopped=true;if(isGauntlet())gDev('seals');if(state.encounter){state.encounter.closed=true;state.encounter.elapsed=state.encounter.duration;state.encounter.pending=[];}break;
   case'finishRoom':
    if(isX()){xFinish();break;}
    if(isHalo()){hFinish();break;}
    if(isRobotron()){rFinish();break;}
    if(isTilt()){tFinish();break;}
    if(isGauntlet()){const g=gState();g.stage='clear';g.gate=g.flanks=g.crown=g.bossDead=true;enemies=[];enemyBullets=[];hazards=[];clearWave();break;}
    if(['bonus','secretBonus'].includes(state.phase))finishPrizeRoom();
    else if(circuit.current==='house'&&boss&&!boss.dead){const held=dev.values['boss.hold'];dev.values['boss.hold']=false;state.phase='boss';try{for(let i=0;i<3&&!boss.dead;i++){boss.transitionT=0;damageBoss(boss.maxHp+1);}}finally{dev.values['boss.hold']=held;}}
    else if(state.phase==='combat'||state.phase==='intro'){enemies=[];if(state.encounter){state.encounter.closed=true;state.encounter.pending=[];}clearWave();}break;
   case'unlock':{if(!roomDef().secret){devStatus('This room has no secret door.');return;}const r=roomRecord();r.secretUnlocked=true;state.caption='DEV: secret door unlocked.';break;}
   case'gift':{if(sponsorGifts.length){sponsorGifts[0].lock=0;chooseSponsorGift(sponsorGifts[0]);}break;}
   case'equip':devEquip(dev.weapon);break;
   case'applyEnemies':for(const e of enemies)if(!e.dead)devEnemyTune(e);buildGrid();break;
   case'applyBoss':devBossTune();break;
   case'phase':devSetBossPhase(Number(dev.values['boss.startPhase']));break;
   case'spawn':{
    if(isXEnemy({type:dev.enemy})&&X_ENEMY_THEME[dev.enemy]!==circuit.current){devStatus(X_NAMES[dev.enemy]+' requires '+ROOMS[X_ENEMY_THEME[dev.enemy]].name+'.');return;}
    if(isX()&&X_BOSSES.includes(dev.enemy)){xData().ready=0;xAwaken();devStatus('Finale selected. Restart the room first if it is already clear.');return;}
    if(isHEnemy({type:dev.enemy})&&!isHalo()){devStatus('Halo enemies require RINGFALL.');return;}if(isREnemy({type:dev.enemy})&&!isRobotron()){devStatus('Robotron enemies require the Robotron room.');return;}
    if(isTEnemy({type:dev.enemy})&&!isTilt()){devStatus('Pinball enemies require the TILT room.');return;}
    if(isGEnemy({type:dev.enemy})&&!isGauntlet()){devStatus('Dungeon enemies require the Gauntlet room.');return;}
    if(isGeoEnemy({type:dev.enemy})&&!isGeoRoom()){devStatus('Geometry enemies need the Geometry room. Select its shortcut in Quick Test.');return;}
    const count=clamp(Number($('devSpawnCount').value)||1,1,50),side=Number($('devSpawnDoor').value);
    let added=0,live=hostileCount();for(let i=0;i<count&&live<200;i++){spawnEnemy(dev.enemy,side<0?i%4:side);added++;live++;}buildGrid();devStatus('Spawned '+added+' '+DEV_NAMES[dev.enemy]+'. Limit: 200 active enemies.');return;
   }
   case'pickup':{const type=$('devPickup').value;if(Object.hasOwn(devGunChoices,type)||['shield','invulnerability','nuke','heart','cash','gold','geom','gFood','gPotion','gKey','gChest'].includes(type))spawnPickup(type,clamp(p.x+70,AX(115),AX(840)),clamp(p.y-20,AY(125),AY(440)),120);break;}
   case'invulnerability':{if(p.deadT>0||state.lives<=0||state.phase==='transition'){devStatus('Restore the player or finish the transition first.');return;}collect(spawnPickup('invulnerability',p.x,p.y));pickups=pickups.filter(i=>!i.collected);break;}
   case'clearProtection':p.invulnerabilityT=0;p.invuln=0;if(p.vehicle)p.vehicle.entryInvulnT=0;break;
   case'collect':for(const i of pickups.slice())collect(i);pickups=pickups.filter(i=>!i.collected);break;
   case'board':{if(isX()){devStatus('These theme rooms use their own movement and room actions.');return;}if(isGeoRoom()){devStatus('Vehicles cannot be boarded in the Geometry room.');return;}const e=spawnEnemy($('devVehicle').value,0);e.x=p.x;e.y=p.y;e.spawn=0;e.claimable=true;boardVehicle(e);break;}
   case'burst':if(!isGeoRoom()){devStatus('Open the Geometry room to test a neon burst.');return;}geoBurst(480,280,GEO_COLORS[dev.enemy]||'#58dfff',24,isGeoEnemy({type:dev.enemy})?dev.enemy:'geoDiamond');break;
   case'bigBurst':if(isGeoRoom())geoBurst(480,280,'#ff653b',80,'geoBlackhole');else explode(480,280,80);break;
   case'clearEffects':tLocal.fx=[];tLocal.trails.clear();particles=[];floaters=[];explosions=[];decals=[];flames=[];shotLines=[];geo.particles=[];geo.waves=[];break;
  }
  if(dev.returnMode==='end'&&state.lives>0&&!state.win&&['restart','jump','roomJump','heal','loadout'].includes(action))dev.returnMode='play';
  devStatus('Applied: '+(DEV_ACTION_NAMES[action]||action)+'.');
 }finally{if(state.mode==='play')state.mode=back;devSyncUI();devUpdateBadge();updateHUD(true);}
}
const DEV_ACTION_NAMES={loadout:'selected loadout',restart:'restart room',jump:'jump to selected room',roomJump:'open room',heal:'restore lives and shield',refill:'refill weapons and abilities',clearAttacks:'clear hostile attacks',clearEnemies:'remove enemies',endArrivals:'end arrivals',finishRoom:'complete room',unlock:'unlock secret door',gift:'take first gift',equip:'equip weapon',applyEnemies:'apply enemy values',applyBoss:'apply boss health',phase:'set boss phase',pickup:'place pickup',invulnerability:'invulnerability pickup',clearProtection:'clear timed protection',collect:'collect all pickups',board:'board vehicle',burst:'neon burst',bigBurst:'large burst',clearEffects:'clear effects'};
function devFieldHTML(f){
 const id='dev-'+f.key.replaceAll('.','-'),v=dev.values[f.key],label=escapeHTML(f.label),help=f.help?'<span class="dev-help">'+escapeHTML(f.help)+'</span>':'';
 let input=f.type==='check'?'<input type="checkbox" id="'+id+'" data-dev="'+f.key+'" '+(v?'checked':'')+'>':f.type==='select'?'<select id="'+id+'" data-dev="'+f.key+'">'+devOptions(f.options,v)+'</select>':'<span class="dev-number"><input id="'+id+'" data-dev="'+f.key+'" type="number" inputmode="decimal" min="'+f.min+'" max="'+f.max+'" step="any" value="'+v+'"><span>'+escapeHTML(f.unit)+'</span></span>';
 return '<div class="dev-field '+(f.type==='check'?'dev-check ':'')+'" data-field="'+f.key+'"><label for="'+id+'">'+label+'<small>'+f.when+'</small></label>'+input+help+'</div>';
}
function devOptions(options,value){return Object.entries(options).map(([k,v])=>'<option value="'+escapeHTML(k)+'" '+(k===String(value)?'selected':'')+'>'+escapeHTML(v)+'</option>').join('');}
function devButton(action,title,cls=''){return '<button class="dev-button '+cls+'" data-action="'+action+'">'+title+'</button>';}
function devResetGroup(id){const g=DEV_GROUPS.find(g=>g.id===id);if(!g)return;for(const f of g.fields){dev.values[f.key]=f.value;devApplyLive(f.key);}devPersist();devSyncUI();devStatus(g.title+' settings reset.');}
function devSelectTab(tab){dev.tab=DEV_TABS[tab]?tab:'quick';for(const el of document.querySelectorAll('[data-dev-tab]')){const selected=el.dataset.devTab===dev.tab;el.setAttribute('aria-selected',String(selected));el.tabIndex=selected?0:-1;}devFilter();$('devBody').scrollTop=0;menuDevSync();}
function devFilter(){
 const query=dev.query.toLowerCase().trim();let found=0;
 for(const section of document.querySelectorAll('[data-dev-panel]'))section.hidden=!query&&section.dataset.devPanel!==dev.tab;
 for(const g of DEV_GROUPS){
  const el=$('dev-group-'+g.id);let count=0;
  for(const f of g.fields){const match=!query||[f.label,f.key,f.help,g.title,DEV_TABS[g.tab]].join(' ').toLowerCase().includes(query);el.querySelector('[data-field="'+f.key+'"]').hidden=!match;if(match)count++;}
  const entityVisible=!g.entity||(g.tab==='weapons'?g.entity===dev.weapon:g.tab==='enemies'?g.entity===dev.enemy:g.entity===dev.room);
  el.hidden=query?count===0:!entityVisible;
  if(query&&count)el.open=true;
  if(query||g.tab===dev.tab)found+=count;
 }
 for(const el of document.querySelectorAll('.dev-custom'))el.hidden=!!query;
 $('devSearchNote').hidden=!query;$('devSearchNote').textContent=found+' matching settings. Clear the search to show actions.';
}
function devSyncUI(){
 if(!$('devOverlay'))return;
 for(const f of Object.values(DEV_SCHEMA)){const input=$('dev-'+f.key.replaceAll('.','-'));if(f.type==='check')input.checked=dev.values[f.key];else input.value=dev.values[f.key];input.closest('.dev-field').classList.toggle('dev-changed',dev.values[f.key]!==f.value);}
 $('devEnabled').textContent=dev.active?'TEST ACTIVE · RECORDS OFF':'TOOLS OFF · NORMAL PLAY IS UNCHANGED';
 $('devChangeCount').textContent=devChanged()+' changed settings';
 $('devStart').textContent=dev.values['test.mode']==='all'?'PLAY ALL '+DEV_TOUR_ROUTE.length+' MAPS':'START TEST';
 $('devTourStatus').textContent=devTourLabel();
 const allowed=devSessionAllowed();$('devNetworkNote').hidden=allowed;$('devNetworkNote').textContent='Dev Mode is for local tests only. Leave online co-op to use these controls.';
 for(const el of document.querySelectorAll('#devOverlay [data-action],#devOverlay [data-start],#devOverlay [data-gauntlet],#devOverlay [data-gnt-start],#devStart,#devResume,#devInspect,#devExit'))el.disabled=!allowed||(!dev.active&&['devResume','devInspect','devExit'].includes(el.id))||(dev.returnMode==='end'&&['devResume','devInspect'].includes(el.id));
 for(const el of document.querySelectorAll('#devOverlay [data-dev]'))el.disabled=!allowed;
 $('devEnable').disabled=!allowed||dev.active||['title','end'].includes(dev.returnMode);
 $('devPresetList').innerHTML=devOptions({none:'Choose a saved preset',...Object.fromEntries(Object.keys(dev.presets).map(n=>[n,n]))},'none');
 devStatus(dev.lastStatus||'Choose a room. Select Start test.');devFilter();devReadouts();menuDevSync();
}
function devSavePreset(){
 const name=$('devPresetName').value.trim().slice(0,40);if(!name){devStatus('Enter a preset name.');return;}
 if(!Object.hasOwn(dev.presets,name)&&Object.keys(dev.presets).length>=20){devStatus('The limit is 20 presets. Delete one first.');return;}
 Object.defineProperty(dev.presets,name,{value:{...dev.values},enumerable:true,writable:true,configurable:true});devPersist();devSyncUI();$('devPresetList').value=name;devStatus(dev.storageOK?'Preset saved: '+name+'.':'Preset saved for this page only. Browser storage is not available.');
}
function devLoadValues(values,name){dev.values=devClean(values,true);devApplyLive('inspect.damageNumbers');for(const k of Object.keys(BOOSTS))devApplyLive('boost.'+k);devPersist();devSyncUI();devStatus(name+' loaded. Restart a test to apply all values.');}
function devBuiltIn(id){
 const next=Object.fromEntries(Object.values(DEV_SCHEMA).map(f=>[f.key,f.value]));
 if(id==='gauntlet')Object.assign(next,{'test.room':'gauntlet','test.weapon':'blaster','test.lives':5,'gnt.hero':'warrior','gnt.startStage':'dungeon','player.god':false,'player.infiniteWeapon':false});
 if(id==='geometry')Object.assign(next,{'test.room':'geometry','test.weapon':'spread','player.god':true,'player.infiniteWeapon':true});
 if(id==='boss')Object.assign(next,{'test.room':'house','test.weapon':'blaster','player.god':true,'boss.hold':true,'boss.adds':false});
 if(id==='weapon')Object.assign(next,{'test.room':'cross','test.weapon':'minigun','player.god':true,'player.infiniteWeapon':true,'spawn.stop':true,'enemy.fire':false,'inspect.stats':true,'inspect.health':true});
 if(id==='stress')Object.assign(next,{'test.room':'geometry','player.god':true,'player.infiniteWeapon':true,'spawn.freezeClock':true,'spawn.rate':3,'room.geometry.cap':150,'room.geometry.low':100,'room.geometry.high':150,'room.geometry.burst':12});
 devLoadValues(next,{gauntlet:'Gauntlet dungeon preset',geometry:'Wars of Geometry effects preset',boss:'Boss patterns preset',weapon:'Weapon test preset',stress:'Busy arena preset'}[id]||'Default settings');
}
function devDownload(name,value){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
// Read-only telemetry: use the same room-specific tuning helpers as firing does.
function devStandardDamageStats(id,level,power){
 const w=WEAPONS[id],baseDamage=weaponBaseDamage(id),damageMultiplier=power*dv('weapon.'+id+'.damage',1)*weaponLevelDamageScale(id,level);
 const stats={baseDamage,damageMultiplier,damage:baseDamage*damageMultiplier,damageBasis:id==='spread'?'Per pellet':id==='rocket'?'Per blast; wall / expiry blasts deal 80%':id==='minigun'?'Per ray hit':id==='flame'?'Per direct flame hit':'Per projectile'};
 if(id==='flame'){
  stats.baseBossDamage=dv('weapon.flame.bossDamage',w.bossDamage);stats.bossDamage=stats.baseBossDamage*damageMultiplier;
  stats.baseBurnDamage=dv('weapon.flame.burnDamage',w.burnDamage);stats.burnDamage=stats.baseBurnDamage*damageMultiplier*dv('weapon.flame.burnPower',1);
 }
 return stats;
}
function devWeaponStats(){
 const power=(1+bonusValue('damage'))*dv('player.damage',1),rate=1+bonusValue('rate');
 if(isHalo()&&p.hGuns)return p.hGuns.map((gun,i)=>({id:gun.id,name:H_GUNS[gun.id].name,family:'Ringfall',active:i===(p.hSlot||0)||currentPerk()==='E',level:hGunLevel(gun),ammo:gun.ammo,magazine:hMagazine(gun),reload:gun.reload,heat:gun.heat,lock:gun.lock,charge:gun.charge,cooldown:currentPerk()==='E'?gun.fireT:p.fireT,interval:gun.id==='plasmaPistol'?null:hFireInterval(hWeaponValue(gun,'rate')),baseDamage:hWeaponValue(gun,'damage'),damage:hWeaponValue(gun,'damage')*power,damageMultiplier:power,damageBasis:gun.id==='shotgun'?'Per pellet':gun.id==='sword'?'Per strike':gun.id==='plasmaPistol'?'Normal shot; overcharge uses separate damage':'Per projectile',speed:hWeaponValue(gun,'speed')*dv('halo.shotSpeed',1),cadence:gun.id==='plasmaPistol'?'Tap release / charge '+hChargeTime(gun).toFixed(2)+' s':gun.id==='battle'?'Burst cycle':'Fire interval'}));
 let slots=currentPerk()==='E'?(p.weaponSlots||[]):[{type:p.weapon,t:p.weaponT,max:p.weaponMax,fireT:p.fireT}];
 if(p.vehicle)slots=[{type:VEHICLE_STATS[p.vehicle.type].gun,t:0,max:0,fireT:p.fireT}];
 const stats=slots.map(slot=>{
  const id=slot.type,w=WEAPONS[id]||WEAPONS.blaster,s={id,name:w.name,family:p.vehicle?'Vehicle':'Standard',active:true,level:specialistLevel(p,id),seconds:slot.t||0,maxSeconds:slot.max||0,cooldown:slot.fireT||0,interval:dv('weapon.'+id+'.interval',w.rate)/rate/specializationScale(id)/dv('player.fireRate',1),damageMultiplier:power*dv('weapon.'+id+'.damage',1),cadence:'Fire interval'};
  if(isPaint())Object.assign(s,{name:INK_WEAPONS[id].name,family:'Paint',interval:INK_WEAPONS[id].kind==='charger'?null:INK_WEAPONS[id].rate/rate,baseDamage:INK_WEAPONS[id].damage,damage:inkHitDamage(id,s.level,p.inkCharge||0)*power,damageMultiplier:power,damageBasis:id==='laser'?'Current charge; 2–10 HP before boosts':id==='rocket'||id==='minigun'?'Per swing hit':'Per ink projectile',charge:p.inkCharge||0,guard:p.inkGuardT||0,cadence:INK_WEAPONS[id].kind==='charger'?'Release shot / charge 0.72 s':'Fire interval'});
  else if(isGauntlet()&&!p.vehicle&&id==='blaster'){const h=gHero(),key='gnt.'+p.gHero+'.';Object.assign(s,{name:h.weapon,family:'Gauntlet',interval:dv(key+'interval',h.rate)/rate/dv('player.fireRate',1),baseDamage:dv(key+'damage',h.damage),damage:dv(key+'damage',h.damage)*power,damageMultiplier:power,damageBasis:'Per projectile',speed:dv(key+'shotSpeed',h.shotSpeed)});}
  else if(isRobotron()&&!p.vehicle&&id==='blaster')Object.assign(s,{name:'RESCUE BLASTER',family:'Robotron',interval:dv('rob.blasterInterval',.11)/rate/dv('player.fireRate',1)/(rState()?.overdrive>0?1.55:1),baseDamage:dv('rob.blasterDamage',1.25),damage:dv('rob.blasterDamage',1.25)*power,damageMultiplier:power,damageBasis:'Per projectile',speed:dv('rob.blasterSpeed',760)});
  else Object.assign(s,devStandardDamageStats(id,s.level,power));
  return s;
 });
 if(currentPerk()==='B'&&p.storedWeapon)stats.push({id:p.storedWeapon,name:WEAPONS[p.storedWeapon].name,family:'Reserve',active:false,level:1,seconds:p.storedWeaponT,maxSeconds:p.storedWeaponMax,...devStandardDamageStats(p.storedWeapon,1,power)});
 return stats;
}
function devDiagnosticSections(){
 const num=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—',sec=v=>num(v)+' s',weapons=devWeaponStats(),chosen=selectedPerk(),effective=currentPerk(),rows=[];
 const add=(id,title,values)=>rows.push({id,title,values});
 add('player','Player',[
  ['Lives',state.lives],...(isHalo()?[['Health',num(p.hHP,0)+' / '+dv('halo.health',100)],['Energy shield',num(p.hShield,1)+' / '+dv('halo.shield',75)]]:isGauntlet()?[['Vitality',num(p.gHP,1)+' / '+num(p.gHPMax,0)]]:[]),
  ['Shield timer',sec(p.shield)],['Invulnerability',sec(p.invulnerabilityT||0)],['Respawn protection',sec(p.invuln)],['God mode',dv('player.god',false)?'On':'Off'],['Vehicle',p.vehicle?p.vehicle.type+' · armor '+p.vehicle.hp:'None']
 ]);
 add('movement','Position + movement',[['Position',num(p.x,1)+', '+num(p.y,1)],['Moving',p.moving?'Yes':'No'],['Base walk setting',dv('player.speed',p.speed)+' units/s'],['Speed boost',num(1+bonusValue('speed'))+'×'],['Aim',num(p.aim*180/Math.PI,1)+'°'],['Roll cooldown',sec(p.rollCD||0)]]);
 add('weapons','Weapon inventory',weapons.flatMap((w,i)=>[[String(i+1)+'. '+w.name,w.family+' · '+(w.active?'active':'stored')],['Level',w.level],...(w.ammo!==undefined?[['Ammo',w.ammo+' / '+w.magazine],['Reload',sec(w.reload)],['Heat / lock',num(w.heat*100,0)+'% / '+sec(w.lock)]]:[['Weapon timer',w.id==='blaster'||p.vehicle?'Unlimited':num(w.seconds,1)+' / '+num(w.maxSeconds,1)+' s']]),...(w.charge!==undefined?[['Charge',sec(w.charge)]]:[]),...(w.guard!==undefined?[['Brella guard',sec(w.guard)]]:[])]));
 add('timing','Weapon firing',weapons.filter(w=>w.active).flatMap(w=>[[w.name,w.cadence],...(w.interval!==null?[['Interval',num(w.interval,3)+' s · '+num(1/w.interval,2)+' cycles/s']]:[]),['Cooldown',sec(w.cooldown)],['Base damage',num(w.baseDamage)+' HP'],['Damage multiplier',num(w.damageMultiplier)+'×'],['Hit damage',num(w.damage)+' HP'],['Damage basis',w.damageBasis+' · before target modifiers'],...(w.burnDamage!==undefined?[['Base burn damage',num(w.baseBurnDamage)+' HP/s'],['Burn damage',num(w.burnDamage)+' HP/s'],['Base damage to the House',num(w.baseBossDamage)+' HP'],['Hit damage to the House',num(w.bossDamage)+' HP']]:[]),...(w.speed!==undefined?[['Projectile speed',num(w.speed,0)+' units/s']]:[])]));
 add('perks','Perk + abilities',[['Selected perk',chosen?chosen+' · '+STARTING_PERKS[chosen].name:'None'],['Effective perk',effective?effective+' · '+STARTING_PERKS[effective].name:'Disabled in this room'],['Wipes / cooldown',state.nukes+' / '+sec(state.nukeCD)],['Pull cooldown',sec(state.pullCD)],...(isGauntlet()?[['Potions / cooldown',(p.gPotions||0)+' / '+sec(p.gPotionCD||0)]]:[]),...(isHalo()?[['Grenades',(p.hGrenades||[]).join(' / ')],['Melee cooldown',sec(p.hMeleeCD||0)]]:[])]);
 add('boosts','Earned bonuses',Object.keys(BOOSTS).map(id=>[BOOSTS[id].stat,bonusText(id,bonusValue(id))]));
 add('room','Room + tour',[['Room',roomDef().name],['Phase',state.phase],['Game time',sec(state.t)],['Tour',devTourLabel()],['Secret',roomRecord().secretUnlocked?'Unlocked':'Locked'],['Arrivals',state.encounter?(state.encounter.closed?'Ended':sec(Math.max(0,state.encounter.duration-state.encounter.elapsed))):'None']]);
 add('performance','Performance',[['Frame rate',Math.round(dev.fps)+' FPS'],['Simulation speed',dv('sim.speed',1)+'×'],['Enemies',hostileCount()],['Shots: player / enemy',bullets.length+' / '+enemyBullets.length],['Particles',devParticleCount()]]);
 add('input','Input',[['Held keys',[...keys].join(', ')||'None'],['Aim',num(p.aim*180/Math.PI,1)+'°'],['Mouse firing',mouse.down?'Yes':'No'],['Touch movement',touch.move?'Active':'Idle'],['Touch aim',touch.aim?'Active':'Idle']]);
 return rows;
}
function devDiagnosticsVisible(){return dev.active&&devSessionAllowed()&&['play','devStep'].includes(state.mode)&&!state.roomBriefing&&!state.entrance?.active&&!state.gClassChoice?.active;}
function devToggleDiagnostics(){
 if(!devDiagnosticsVisible())return;
 dev.values['inspect.stats']=!dev.values['inspect.stats'];devPersist();devReadouts();devUpdateBadge();
}
function devRenderDiagnostics(){
 const panel=$('devDiagnostics'),bar=$('devInspectBar');if(!panel||!state)return;
 const visible=devDiagnosticsVisible(),enabled=dev.values['inspect.stats'];bar.hidden=!visible;panel.hidden=!visible||!enabled;
 if(visible){const bonuses=$('hudBonuses');bar.style.setProperty('--dev-toolbar-top',(bonuses.offsetParent?bonuses.parentElement.offsetTop+bonuses.offsetTop+bonuses.offsetHeight+8:58)+'px');}
 const toggle=$('devDiagToggle'),toggleLabel=(enabled?'STATS ON':'STATS OFF')+' · '+(dev.values['inspect.key']==='Backquote'?'`':dev.values['inspect.key']);
 // Replacing a pressed button's text node can cancel its click in WebKit.
 if(toggle.textContent!==toggleLabel)toggle.textContent=toggleLabel;toggle.setAttribute('aria-pressed',String(enabled));
 const next=$('devTourNext'),nextLabel=devTourNextId()==='finish'?'FINISH TOUR':'NEXT MAP';
 next.hidden=!dev.tour?.active;if(next.textContent!==nextLabel)next.textContent=nextLabel;
 $('devTourProgress').hidden=!dev.tour;$('devTourProgress').textContent=devTourLabel();
 if(!visible||!enabled)return;
 panel.style.setProperty('--dev-toolbar-bottom',(bar.offsetTop+bar.offsetHeight)+'px');
 panel.dataset.position=dev.values['inspect.position'];panel.dataset.size=dev.values['inspect.size'];
 const sections=devDiagnosticSections().filter(s=>dev.values['inspect.'+s.id]);
 const html=sections.length?sections.map(s=>'<section data-diagnostic="'+s.id+'"><h3>'+escapeHTML(s.title)+'</h3><dl>'+s.values.map(([k,v])=>'<div><dt>'+escapeHTML(k)+'</dt><dd>'+escapeHTML(v)+'</dd></div>').join('')+'</dl></section>').join(''):'<p>Choose information in Dev Mode → Diagnostics.</p>';
 if(dev.diagHTML!==html){dev.diagHTML=html;panel.innerHTML=html;}
}
function devParticleCount(){return particles.length+geo.particles.length+gRuntime.fx.length+tLocal.fx.length+rLocal.bits.length;}
function devSnapshot(){return {version:1,build:COOP_BUILD,viewport:{width:view.w,height:view.h,scale:view.scale,rotation:view.rotation,viewMode:cameraMode(),cameraX:view.cameraX,cameraY:view.cameraY,turnProgress:view.turnProgress,worldWidth:W,worldHeight:H,frame:adaptive.frame,adaptive:adaptive.kind},testActive:dev.active,tour:dev.tour?{...dev.tour,route:[...DEV_TOUR_ROUTE],next:devTourNextId()}:null,diagnostics:state&&p?devDiagnosticSections():[],weaponStats:state&&p?devWeaponStats():[],settings:{...dev.values},state:state?{room:circuit?.current,mode:state.mode,phase:state.phase,time:state.t,lives:state.lives,score:state.score,perk:state.perk,wipes:state.nukes,pullCooldown:state.pullCD,arrival:state.encounter?{elapsed:state.encounter.elapsed,duration:state.encounter.duration,closed:state.encounter.closed,pending:state.encounter.pending.length}:null}:null,ringfall:hState()?{...hState()}:null,robotron:rState()?{...rState()}:null,pinball:tState()?{...tState()}:null,dungeon:gState()?{...gState()}:null,player:p?{hero:p.gHero,vitality:p.gHP,potions:p.gPotions,x:p.x,y:p.y,weapon:p.weapon,weaponSeconds:p.weaponT,shield:p.shield,invulnerabilitySeconds:p.invulnerabilityT||0,vehicleEntrySeconds:p.vehicle?.entryInvulnT||0,vehicleArmor:p.vehicle?.hp??null}:null,boss:boss?{hp:boss.hp,maxHp:boss.maxHp,phase:boss.phase}:null,counts:{enemies:hostileCount(),playerShots:bullets.length,enemyShots:enemyBullets.length,particles:devParticleCount()},enemies:enemies.filter(e=>!e.dead).map(e=>({id:e.id,type:e.type,x:e.x,y:e.y,hp:e.hp,maxHp:e.maxHp,speed:e.speed,radius:e.r,shotTimer:e.shootT})),fps:Math.round(dev.fps)};}
function devReadouts(){
 if(!$('devReadout')||!state)return;
 devRenderDiagnostics();if($('devTourStatus'))$('devTourStatus').textContent=devTourLabel();
 const wave=state.encounter,data=[['Room',roomDef().short],['Phase',state.phase],['Game time',state.t.toFixed(2)+' s'],['Frame rate',Math.round(dev.fps)+' FPS'],['Enemies',hostileCount()],['Shots',bullets.length+' / '+enemyBullets.length],['Particles',devParticleCount()],['Robotron wave',rState()?.wave??'None'],['Humans saved',rState()?.rescued??0],['Humans lost',rState()?.lost??0],['Rescue EMP',rState()?.emp??0],['Steel balls',tState()?.balls.length??0],['Table stage',tState()?.stage||'None'],['Magnet heat',tState()?Math.round(tState().heat)+'%':'None'],['Arrivals',wave?(wave.closed?'Ended':Math.max(0,wave.duration-wave.elapsed).toFixed(1)+' s'):'None'],['Weapon',p.weapon+' / '+p.weaponT.toFixed(1)+' s'],['Invulnerability',(p.invulnerabilityT||0).toFixed(2)+' s'],['Vehicle entry',(p.vehicle?.entryInvulnT||0).toFixed(2)+' s'],['Pull cooldown',(state.pullCD||0).toFixed(1)+' s'],['Boss',boss?boss.hp.toFixed(1)+' / '+boss.maxHp+' · phase '+boss.phase:'None'],['Records',dev.active?'OFF':'Normal']];
 $('devReadout').innerHTML=data.map(([l,v])=>'<div><dt>'+escapeHTML(l)+'</dt><dd>'+escapeHTML(v)+'</dd></div>').join('');
 $('devDockStats').textContent='t '+state.t.toFixed(2)+' s · '+hostileCount()+' enemies · '+enemyBullets.length+' hostile shots';

}
function devUpdateBadge(){if(!$('devBadge'))return;$('devBadge').hidden=!dev.active;$('devBadge').textContent='DEV TEST · RECORDS OFF'+(state.mode==='devStep'?' · PAUSED':'');devRenderDiagnostics();}
function devDrawDebug(){
 if(!dev.active||!devSessionAllowed()||!dev.values['inspect.stats']||!['play','devStep','dev','pause'].includes(state.mode)||state.entrance?.active||!!state.roomBriefing)return;
 ctx.save();if(adaptive.kind&&adaptive.frame){const f=adaptive.frame;ctx.beginPath();ctx.rect(f.x,f.y,f.w,f.h);ctx.clip();}ctx.translate(view.cx,view.cy);ctx.rotate(view.rotation);ctx.scale(view.scale,view.scale);ctx.translate(-W/2,-H/2);
 ctx.lineWidth=1/view.scale;
 if(dev.values['inspect.ranges']){ctx.strokeStyle='#70edca';for(const radius of[dv('ability.pullRange',PERK_PULL_RANGE),pickupRange()]){ctx.beginPath();ctx.arc(p.x,p.y,radius,0,TAU);ctx.stroke();}}
 if(dev.values['inspect.boxes']){
  for(const q of [p,...enemies.filter(e=>!e.dead),...(boss&&!boss.dead?[boss]:[]),...bullets,...enemyBullets]){ctx.strokeStyle=q===p?'#6effbb':q.type&&q.vx!==undefined?'#ffba66':'#ff678d';ctx.beginPath();ctx.arc(q.x,q.y,Math.max(1,q.r||4),0,TAU);ctx.stroke();}
 }
 if(dev.values['inspect.health']||dev.values['inspect.ids'])for(const q of enemies.filter(e=>!e.dead))upright(q.x,q.y,()=>{ctx.font='9px monospace';ctx.textAlign='center';ctx.fillStyle='#ffffff';ctx.strokeStyle='#06121c';ctx.lineWidth=3;const text=(dev.values['inspect.ids']?'#'+q.id+' ':'')+(dev.values['inspect.health']?q.hp.toFixed(1)+'/'+q.maxHp.toFixed(1):'');ctx.strokeText(text,q.x,q.y-q.r-8);ctx.fillText(text,q.x,q.y-q.r-8);});
 ctx.restore();
}
function devSetup(){
 const title=document.createElement('button');title.id='devTitle';title.className='secondary dev-launch';title.textContent='DEV MODE / PLAYTEST TOOLS';$('coopOpen').before(title);
 const pause=document.createElement('button');pause.id='devPause';pause.className='secondary';pause.textContent='DEV MODE / PLAYTEST TOOLS';$('restartBtn').before(pause);
 const end=document.createElement('button');end.id='devEnd';end.className='secondary';end.textContent='DEV MODE / PLAYTEST TOOLS';$('againBtn').after(end);
 const wrap=document.querySelector('.screen-wrap'),overlay=document.createElement('div');overlay.id='devOverlay';overlay.className='overlay hidden dev-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','devHeading');
 const starts='<div class="dev-custom"><div class="dev-shortcuts"><button data-gnt-start="dungeon">GAUNTLET DUNGEON</button><button data-gnt-start="boss">HOLLOW KING</button><button data-start="geometry">WARS OF GEOMETRY</button><button data-start="house" data-phase="1">BOSS · PHASE 1</button><button data-start="house" data-phase="2">BOSS · PHASE 2</button><button data-start="house" data-phase="3">BOSS · PHASE 3</button><button data-start="vault">PRIZE RUSH</button></div></div>';
 const actions='<section class="dev-custom dev-action-box"><h3>Current test</h3><div class="dev-actions">'+[['loadout','Apply selected loadout'],['restart','Restart current room'],['jump','Jump to selected room'],['heal','Restore lives + shield'],['refill','Refill weapons + abilities'],['invulnerability','Grant invulnerability'],['clearProtection','Clear timed protection'],['clearAttacks','Clear hostile attacks'],['clearEnemies','Remove enemies'],['endArrivals','End enemy arrivals'],['finishRoom','Complete room'],['gift','Take first gift'],['unlock','Unlock secret door']].map(([k,v])=>devButton(k,v)).join('')+'</div><p>Jump keeps your loadout. Restart applies the selected loadout. Complete room keeps the gift and exit sequence.</p></section>';
 const presets='<section class="dev-custom dev-action-box"><h3>Built-in test setups</h3><p>Load a setup, then select Start test. Loading does not start a run.</p><div class="dev-actions"><button data-preset="gauntlet">GAUNTLET DUNGEON</button><button data-preset="geometry">WARS OF GEOMETRY FX</button><button data-preset="boss">BOSS PATTERNS</button><button data-preset="weapon">WEAPON TEST</button><button data-preset="stress">BUSY ARENA</button></div><h3>Save a setup</h3><label class="dev-select-label" for="devPresetName">Preset name</label><input id="devPresetName" maxlength="40" placeholder="For example: Slow green squares"><div class="dev-actions"><button id="devPresetSave">SAVE PRESET</button></div><label class="dev-select-label" for="devPresetList">Saved presets</label><select id="devPresetList"></select><div class="dev-actions"><button id="devPresetLoad">LOAD SELECTED</button><button id="devPresetDelete">DELETE SELECTED</button></div><h3>Move settings between copies</h3><div class="dev-actions"><button id="devExport">EXPORT SETTINGS</button><button id="devImport">IMPORT SETTINGS</button><button id="devReport">EXPORT TEST REPORT</button></div><input id="devImportFile" type="file" accept=".json,application/json" hidden><p>Settings files contain values only. Unknown fields are ignored. Numbers are limited to safe ranges. A test report includes settings, room state, and enemy state. It is not a saved game.</p><details class="dev-danger"><summary>Reset all settings</summary><p>This resets Dev Mode values. It does not remove named presets or player records.</p><button id="devResetAll">RESET DEV SETTINGS</button></details><p id="devStorageNote"></p></section>';
 const body=Object.entries(DEV_TABS).map(([tab])=>{
  let html=tab==='quick'?'<section class="dev-custom dev-action-box"><h3>Play all maps</h3><p>Tour all '+DEV_TOUR_ROUTE.length+' rooms, including secret rooms. Start at The Money Pit and advance after each clear.</p>'+devButton('tourStart','PLAY ALL '+DEV_TOUR_ROUTE.length+' MAPS')+'<p id="devTourStatus"></p></section>'+starts:'';
  if(tab==='weapons')html+='<div class="dev-custom dev-picker"><label for="devWeaponSelect">Weapon</label><select id="devWeaponSelect">'+devOptions(devGunChoices,dev.weapon)+'</select>'+devButton('equip','EQUIP')+'</div>';
  if(tab==='enemies')html+='<div class="dev-custom dev-picker"><label for="devEnemySelect">Enemy type</label><select id="devEnemySelect">'+devOptions(DEV_NAMES,dev.enemy)+'</select>'+devButton('applyEnemies','APPLY VALUES TO LIVE ENEMIES')+'</div>';
  if(tab==='rooms')html+='<div class="dev-custom dev-picker"><label for="devRoomSelect">Room to edit</label><select id="devRoomSelect">'+devOptions(devRoomChoices,dev.room)+'</select>'+devButton('roomJump','OPEN THIS ROOM')+'</div>';
  html+=DEV_GROUPS.filter(g=>g.tab===tab).sort((a,b)=>tab==='quick'?['start','tour','helpers','loadoutAdvanced'].indexOf(a.id)-['start','tour','helpers','loadoutAdvanced'].indexOf(b.id):0).map(g=>'<details class="dev-group" id="dev-group-'+g.id+'" '+(!g.advanced?'open':'')+'><summary>'+escapeHTML(g.title)+'</summary><div class="dev-group-body"><p>'+escapeHTML(g.note)+'</p><div class="dev-fields">'+g.fields.map(devFieldHTML).join('')+'</div><button class="dev-reset" data-reset="'+g.id+'">RESET THIS SECTION</button></div></details>').join('');
  if(tab==='quick')html+=actions;
  if(tab==='gauntlet')html+='<section class="dev-custom dev-action-box"><h3>Dungeon controls</h3><div class="dev-actions"><button data-gnt-start="dungeon">START FULL DUNGEON</button><button data-gnt-start="boss">START HOLLOW KING</button>'+[['hero','Apply hero'],['vitality','Restore vitality'],['keys','Give 2 keys'],['potions','Fill potions'],['food','Place food'],['seals','Destroy generators'],['king','Jump to King'],['killKing','Defeat King'],['death','Spawn Death'],['burst','Dungeon burst']].map(([key,label])=>'<button data-gauntlet="'+key+'">'+label+'</button>').join('')+'</div><p>Remove enemies keeps generators and the King. Complete room keeps the normal gift and exit sequence. The relic treasury unlocks after all four chests are opened.</p></section>';
  if(tab==='player')html+='<div class="dev-custom dev-action-box"><h3>Pickups + vehicles</h3><label for="devPickup">Pickup type</label><select id="devPickup">'+devOptions({...devGunChoices,shield:'SHIELD',invulnerability:'INVULNERABILITY / GOLD STAR',nuke:'WIPE',heart:'EXTRA LIFE',cash:'CASH',gold:'GOLD',geom:'GEOM',gFood:'DUNGEON FOOD',gPotion:'MAGIC POTION',gKey:'DUNGEON KEY',gChest:'TREASURE CHEST'},'shield')+'</select><div class="dev-actions">'+devButton('pickup','PLACE PICKUP')+devButton('collect','COLLECT ALL PICKUPS')+devButton('invulnerability','GRANT INVULNERABILITY')+devButton('clearProtection','CLEAR TIMED PROTECTION')+'</div><label for="devVehicle">Vehicle</label><select id="devVehicle">'+devOptions({jeep:'JEEP',helicopter:'HELICOPTER',tank:'TANK'},'jeep')+'</select><div class="dev-actions">'+devButton('board','BOARD VEHICLE')+'</div></div>';
  if(tab==='enemies')html+='<div class="dev-custom dev-action-box"><h3>Manual spawn</h3><p>Uses the selected enemy type. Geometry enemies can spawn only in the Geometry room.</p><div class="dev-fields"><label for="devSpawnCount">Count<input id="devSpawnCount" type="number" min="1" max="50" value="1"></label><label for="devSpawnDoor">Door<select id="devSpawnDoor">'+devOptions({'-1':'All doors','0':'North','1':'East','2':'South','3':'West'},'-1')+'</select></label></div><div class="dev-actions">'+devButton('spawn','SPAWN SELECTED')+devButton('clearEnemies','REMOVE ALL ENEMIES')+'</div></div>';
  if(tab==='boss')html+='<div class="dev-custom dev-actions"><button data-start="house">RESTART BOSS TEST</button>'+devButton('phase','SET PHASE NOW')+devButton('applyBoss','APPLY BOSS HEALTH')+devButton('finishRoom','DEFEAT BOSS')+'</div>';
  if(tab==='effects')html+='<div class="dev-custom dev-actions">'+devButton('burst','NEON BURST')+devButton('bigBurst','LARGE BURST')+devButton('clearEffects','CLEAR EFFECTS')+'</div><dl id="devReadout" class="dev-readout"></dl>';
  if(tab==='presets')html+=presets;
  return '<section id="dev-panel-'+tab+'" role="tabpanel" aria-labelledby="dev-tab-'+tab+'" data-dev-panel="'+tab+'" '+(tab!=='quick'?'hidden':'')+'>'+html+'</section>';
 }).join('');
 overlay.innerHTML='<div class="dev-shell"><header class="dev-head"><div><div class="dev-eyebrow">BMBP / LOCAL TEST LAB</div><h2 id="devHeading">DEV MODE</h2><p id="devEnabled"></p></div><button id="devClose" aria-label="Close Dev Mode">BACK <span>ESC</span></button></header><div class="dev-note" id="devNetworkNote" hidden></div><div class="dev-layout"><aside class="dev-sidebar"><nav role="tablist" aria-label="Dev Mode sections">'+Object.entries(DEV_TABS).map(([k,v],i)=>'<button id="dev-tab-'+k+'" role="tab" aria-selected="'+(i===0)+'" aria-controls="dev-panel-'+k+'" data-dev-tab="'+k+'" tabindex="'+(i===0?0:-1)+'"><span>'+String(i+1).padStart(2,'0')+'</span>'+v+'</button>').join('')+'</nav><div class="dev-sidebar-note"><b id="devChangeCount"></b><p>Saved values do not enable Dev Mode. A normal game uses its original rules.</p><p>F8 · Dev panel<br>F9 · Pause + inspect</p></div></aside><div class="dev-main"><div class="dev-search"><label class="sr-only" for="devSearch">Find a setting</label><input id="devSearch" type="search" placeholder="Find a setting: pull, fire, health…" autocomplete="off"><button id="devClearSearch" aria-label="Clear search">CLEAR</button></div><div id="devBody" class="dev-body"><p id="devSearchNote" hidden></p>'+body+'</div></div></div><footer class="dev-foot"><div class="dev-status-row"><span id="devStatus" role="status" aria-live="polite"></span><span class="dev-number-note">Number fields apply on Enter or when you leave the field.</span></div><div class="dev-footer-actions"><button id="devStart" class="dev-primary">START TEST</button><button id="devEnable" data-action="enable">ENABLE ON THIS RUN</button><button id="devResume">RESUME TEST</button><button id="devInspect">PAUSE + INSPECT</button><button id="devExit" class="dev-end">END TEST</button></div></footer></div>';
 wrap.append(overlay);
 const badge=document.createElement('button');badge.id='devBadge';badge.hidden=true;badge.textContent='DEV TEST · RECORDS OFF';badge.setAttribute('aria-label','Open Dev Mode');wrap.append(badge);
 const inspectBar=document.createElement('div');inspectBar.id='devInspectBar';inspectBar.hidden=true;inspectBar.innerHTML='<button id="devDiagToggle" aria-controls="devDiagnostics" aria-pressed="false">SHOW STATS</button><button id="devTourNext" hidden>NEXT MAP</button><span id="devTourProgress" hidden></span>';wrap.append(inspectBar);
 const diagnostics=document.createElement('aside');diagnostics.id='devDiagnostics';diagnostics.hidden=true;diagnostics.tabIndex=0;diagnostics.setAttribute('aria-label','Live test diagnostics');wrap.append(diagnostics);
 const diagnosticStyle=document.createElement('style');diagnosticStyle.textContent=`
 #devInspectBar{position:absolute;z-index:8;top:var(--dev-toolbar-top,max(58px,env(safe-area-inset-top)));left:max(12px,env(safe-area-inset-left));display:flex;flex-wrap:wrap;gap:5px;width:min(310px,calc(100% - 86px));pointer-events:auto}
 #devInspectBar[hidden],#devDiagnostics[hidden],#devInspectBar [hidden]{display:none!important}
 #devInspectBar button{flex:1;min-height:44px;padding:6px 8px;border:1px solid #6dceea;border-radius:7px;background:#071a2ef2;color:#f4faff;box-shadow:0 2px 6px #0008;font:bold 11px/1.2 system-ui,sans-serif;letter-spacing:0;white-space:nowrap}
 #devInspectBar button[aria-pressed=true]{background:#133e54;border-color:#9de8cf}
 #devTourProgress{width:100%;padding:4px 6px;border-radius:4px;background:#071a2ef2;color:#e4f6ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:10px/1.4 system-ui,sans-serif}
 #devDiagnostics{position:absolute;z-index:8;top:calc(var(--dev-toolbar-bottom,104px) + 8px);left:max(12px,env(safe-area-inset-left));width:320px;max-width:calc(100% - 24px);max-height:min(48%,calc(100% - var(--dev-toolbar-bottom,104px) - 24px));overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:10px 12px;border:1px solid #6dceea;border-radius:8px;background:#061323f2;color:#eff8ff;box-shadow:0 4px 16px #0008;font:12px/1.45 Consolas,monospace;letter-spacing:0;text-transform:none;pointer-events:auto}
 #devDiagnostics[data-size=compact]{font-size:10px}#devDiagnostics[data-size=large]{font-size:15px}
 #devDiagnostics[data-position$=right]{left:auto;right:max(12px,env(safe-area-inset-right))}
 #devDiagnostics[data-position^=bottom]{top:auto;bottom:max(116px,env(safe-area-inset-bottom))}
 #screenWrap:has(#hudBonuses[open]) #devDiagnostics[data-position^=bottom]{top:calc(var(--dev-toolbar-bottom,104px) + 8px);bottom:auto}
 @media(min-width:600px) and (max-height:450px){
 #screenWrap:has(#hudBonuses[open]) #devInspectBar{top:max(58px,env(safe-area-inset-top));left:auto;right:calc(66px + env(safe-area-inset-right));width:min(310px,calc(100% - 340px))}
 #screenWrap:has(#hudBonuses[open]) #devDiagnostics{left:auto;right:max(12px,env(safe-area-inset-right))}
 }
 #devDiagnostics section+section{margin-top:10px;border-top:1px solid #5a799766;padding-top:8px}
 #devDiagnostics h3{margin:0 0 5px;color:#9de8cf;font:700 1em/1.3 system-ui,sans-serif;text-transform:none;letter-spacing:0}
 #devDiagnostics dl{margin:0}#devDiagnostics dl div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:2px 0}#devDiagnostics dt{color:#b9cbdc}#devDiagnostics dd{margin:0;text-align:right;overflow-wrap:anywhere}#devDiagnostics p{margin:0;font:inherit}
 #devInspectBar button:focus-visible,#devDiagnostics:focus-visible{outline:3px solid #ffe76c;outline-offset:2px}
 `;document.head.append(diagnosticStyle);
 for(const node of [inspectBar,diagnostics])for(const event of ['pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchend','wheel'])node.addEventListener(event,e=>e.stopPropagation(),{passive:true});
 $('devDiagToggle').onclick=devToggleDiagnostics;$('devTourNext').onclick=devTourNext;
 const dock=document.createElement('section');dock.id='devDock';dock.hidden=true;dock.setAttribute('aria-label','Paused test controls');dock.innerHTML='<strong>PAUSED / INSPECT</strong><span id="devDockStats"></span><div><button id="devStepOne">STEP 1 FRAME</button><button id="devStepSecond">ADVANCE 1 SECOND</button><button id="devDockResume">RESUME</button><button id="devDockMenu">DEV PANEL</button></div>';wrap.append(dock);
 for(const el of[title,pause,end,badge])el.onclick=devOpen;
 $('devClose').onclick=devClose;$('devStart').onclick=()=>dev.values['test.mode']==='all'?devStartAll():devStart();$('devResume').onclick=devResume;$('devInspect').onclick=devInspect;$('devExit').onclick=devExit;
 $('devStepOne').onclick=()=>devAdvance(1);$('devStepSecond').onclick=()=>devAdvance(60);$('devDockResume').onclick=devResume;$('devDockMenu').onclick=devOpen;
 overlay.addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button)return;
  if(button.dataset.devTab)devSelectTab(button.dataset.devTab);
  if(button.dataset.action)devAction(button.dataset.action);
  if(button.dataset.start)devStart(button.dataset.start,button.dataset.phase?Number(button.dataset.phase):null);
  if(button.dataset.reset)devResetGroup(button.dataset.reset);
  if(button.dataset.preset)devBuiltIn(button.dataset.preset);
 });
 overlay.addEventListener('change',e=>{
  const key=e.target.dataset.dev;if(!key||!Object.hasOwn(DEV_SCHEMA,key))return;const f=DEV_SCHEMA[key],raw=f.type==='check'?e.target.checked:f.type==='number'?(e.target.value.trim()===''?NaN:Number(e.target.value)):e.target.value;
  try{dev.values[key]=devNormalize(f,raw,true);devApplyLive(key);devPersist();devSyncUI();devStatus(f.label+' set. '+(dev.active?f.when+'.':'Start a test to use it.'));}catch(error){devSyncUI();devStatus(error.message);}
 });
 $('devSearch').oninput=e=>{dev.query=e.target.value;devFilter();};$('devClearSearch').onclick=()=>{dev.query='';$('devSearch').value='';devFilter();$('devSearch').focus();};
 for(const [id,key]of[['devEnemySelect','enemy'],['devWeaponSelect','weapon'],['devRoomSelect','room']])$(id).onchange=e=>{dev[key]=e.target.value;devFilter();};
 $('devPresetSave').onclick=devSavePreset;$('devPresetLoad').onclick=()=>{const n=$('devPresetList').value;if(Object.hasOwn(dev.presets,n))devLoadValues(dev.presets[n],n);else devStatus('Choose a saved preset first.');};
 $('devPresetDelete').onclick=()=>{const n=$('devPresetList').value;if(Object.hasOwn(dev.presets,n)){delete dev.presets[n];devPersist();devSyncUI();devStatus('Deleted preset: '+n+'.');}};
 $('devResetAll').onclick=()=>devBuiltIn('default');
 $('devExport').onclick=()=>devDownload('bmbp-dev-settings.json',{version:1,kind:'bmbp-dev-settings',values:dev.values});
 $('devReport').onclick=()=>devDownload('bmbp-test-report.json',devSnapshot());
 $('devImport').onclick=()=>$('devImportFile').click();
 $('devImportFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>250000)throw new Error('The settings file is too large. Maximum size: 250 KB.');const data=JSON.parse(await file.text());if(data.version!==1||data.kind!=='bmbp-dev-settings')throw new Error('This is not a version 1 Dev Mode settings file.');devLoadValues(data.values,'Imported settings');}catch(error){devStatus('Import failed. '+error.message);}finally{e.target.value='';}};
 window.addEventListener('keydown',e=>{
  const editing=e.target.closest?.('input,select,textarea,[contenteditable=true]');
  if(e.code===dev.values['inspect.key']&&!editing&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&devDiagnosticsVisible()){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)devToggleDiagnostics();return;}
  if(e.target.closest?.('#devInspectBar,#devDiagnostics')&&['Space','Enter','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)){e.stopImmediatePropagation();return;}
  if(e.code==='F8'&&!editing){e.preventDefault();e.stopImmediatePropagation();devOpen();return;}
  if(e.code==='F9'&&dev.active&&!editing){e.preventDefault();e.stopImmediatePropagation();state.mode==='devStep'?devResume():devInspect();return;}
  if(state.mode!=='dev'&&state.mode!=='devStep')return;
  e.stopImmediatePropagation();
  if(e.code==='Escape'){e.preventDefault();state.mode==='dev'?devClose():devOpen();return;}
  if(e.code==='Enter'&&e.target.matches('input[type=number]')){e.preventDefault();e.target.blur();return;}
  if(state.mode==='devStep'&&e.code==='Period'){e.preventDefault();devAdvance(1);return;}
  if(e.code==='Tab'){
   const targets='button,input,select,summary,[tabindex="0"]',nodes=state.mode==='dev'?[...overlay.querySelectorAll(targets)]:[...dock.querySelectorAll(targets),...inspectBar.querySelectorAll('button'),diagnostics],items=nodes.filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
   const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
  }
  if(e.target.dataset.devTab&&['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.code)){
   e.preventDefault();const tabs=Object.keys(DEV_TABS),i=tabs.indexOf(dev.tab),next=e.code==='Home'?0:e.code==='End'?tabs.length-1:(i+(['ArrowDown','ArrowRight'].includes(e.code)?1:-1)+tabs.length)%tabs.length;devSelectTab(tabs[next]);$('dev-tab-'+tabs[next]).focus();
  }
 },true);
 setInterval(()=>{if(state.mode==='dev'||dev.active){devReadouts();devUpdateBadge();}if(state.mode==='dev')$('devStorageNote').textContent=dev.storageOK?'Settings and presets are stored in this browser.':'Browser storage is not available. Export settings before you close this page.';},250);
 devSyncUI();
}
// Wrap the existing local/co-op boundary. Dev controls never change online simulation.
const devBaseUpdate=update;
update=function(dt){
 if(dev.active&&state.mode==='play'){
  if(dev.values['player.infiniteAbility']){state.nukes=wipeCapacity();state.nukeCD=0;state.pullCD=0;}
  if(dev.values['player.infiniteWeapon']&&p.weapon!=='blaster')p.weaponT=Math.max(p.weaponT,dt+.01);
 }
 const result=devBaseUpdate(dt);devTourStep(dt);return result;
};
const devBaseRender=render;
render=function(){devBaseRender();devDrawDebug();dev.frames++;const now=performance.now(),delta=now-dev.perfAt;if(delta>=500){dev.fps=dev.frames*1000/delta;dev.frames=0;dev.perfAt=now;}};
const devBaseBossStart=startBoss;
startBoss=function(){devBaseBossStart();if(dev.active){devBossTune();if(dev.values['test.skipIntro']||dev.values['boss.startPhase']!=='1')devSetBossPhase(Number(dev.values['boss.startPhase']));}};
const devBaseEnd=endRun;
endRun=function(won){devBaseEnd(won);if(dev.active){if(won&&dev.tour){dev.tour.active=false;dev.tour.finished=true;dev.tour.wait=null;}$('endEyebrow').textContent=dev.tour?.finished?'MAP TOUR COMPLETE':'DEV TEST COMPLETE';$('endNote').textContent='No test scores or player records were saved. '+(dev.tour?'Restart to tour all '+DEV_TOUR_ROUTE.length+' maps again.':'Open Dev Mode to test another room.');$('endRankLabel').textContent='LOCAL TEST';$('endRank').textContent='RECORDS OFF';}devUpdateBadge();};
// RESPONSIVE ROOM GEOMETRY
// Anchors can move. World distances, speeds, collision radii and timers do not change.
// Only Ringfall, Robotron and TILT use this coordinate space. Older rooms keep their rules.
const adaptive={kind:null,frame:null,key:'',busy:false};
function AP(q){return {...q};}
const ADAPTIVE_DOORS=doors.map(d=>({x:d.x,y:d.y,sx:d.sx,sy:d.sy,a:d.a}));
const ADAPTIVE_BUMPERS=T_BUMPERS.map(q=>({...q})),ADAPTIVE_TARGETS=T_TARGETS.map(q=>({...q}));
function adaptiveTheme(theme=room){return ['halo','robotron','tilt'].includes(theme);}
function AX(x){return x;}
function AY(y){return y;}
function adaptiveReset(){
 adaptive.kind=null;adaptive.key='';adaptive.frame=null;W=960;H=560;
 Object.assign(BOUNDS,{l:12,r:948,t:22,b:538});doors.forEach((d,i)=>Object.assign(d,ADAPTIVE_DOORS[i]));
 T_BUMPERS.forEach((q,i)=>Object.assign(q,ADAPTIVE_BUMPERS[i]));T_TARGETS.forEach((q,i)=>Object.assign(q,ADAPTIVE_TARGETS[i]));
 tLocal.canvas=null;document.body.classList.remove('adaptive-room');delete document.body.dataset.arenaLayout;delete document.body.dataset.arenaTight;
 if(typeof view!=='undefined')view.portrait=view.h>view.w;
}
function adaptiveExitPoint(side){const d=doors[side];return {x:d.x-[0,1,0,-1][side]*40,y:d.y-[-1,0,1,0][side]*40};}
function adaptiveFrame(){return{x:0,y:0,w:view.w,h:view.h,mode:view.h>view.w?'portrait':'wide',portrait:view.h>view.w};}
function adaptivePrepare(theme){
 if(adaptive.busy)return;adaptive.busy=true;
 try{
  // All themes use identical world dimensions, zoom rules, and screen controls.
  const key=theme+':'+view.w+':'+view.h;
  if(adaptive.key!==key){
   adaptive.key=key;W=960;H=560;adaptive.kind=adaptiveTheme(theme)?theme:null;
   Object.assign(BOUNDS,{l:12,r:948,t:22,b:538});
   doors.forEach((d,i)=>Object.assign(d,ADAPTIVE_DOORS[i]));
   const f=adaptiveFrame();adaptive.frame=f;view.portrait=f.portrait;
   document.body.classList.toggle('portrait-room',view.portrait);
   document.body.classList.toggle('adaptive-room',!!adaptive.kind);
   document.body.dataset.arenaLayout=f.mode;delete document.body.dataset.arenaTight;
  }
  cameraLayout();
  cameraButtonSync();
  if(state&&!(coop.running&&coop.role==='client')&&(state.arenaSize?.kind!=='shared'||state.arenaSize.w!==960||state.arenaSize.h!==560))state.arenaSize={kind:'shared',w:960,h:560};
 }finally{adaptive.busy=false;}
}
function adaptiveLayout(){adaptivePrepare(room);}
function adaptiveSetupStyles(){
 const style=document.createElement('style');style.id='adaptiveRoomStyles';style.textContent=`

























































 /* All three arenas use the whole free rectangle, with no aspect-ratio gutters. */



 body.adaptive-room #compactProtection{left:calc(12px + var(--safe-left))!important;top:calc(35px + var(--safe-top))!important;bottom:auto!important;max-width:calc(100% - 140px)!important;font-size:8px}
 body.adaptive-room #touchHint{display:none!important}

 body.adaptive-room #devBadge{font-size:6px;bottom:2px;left:10px;right:auto;padding:2px 4px;pointer-events:none}
 body.adaptive-room #coopTeam{top:calc(8px + var(--safe-top));bottom:auto;left:auto;right:calc(65px + var(--safe-right));transform:none}






 body.adaptive-room:not([data-arena-layout=side]).tilt-room .exit-vehicle,body.adaptive-room:not([data-arena-layout=side]).robotron-room .exit-vehicle{left:calc(12px + var(--safe-left));bottom:calc(15px + var(--safe-bottom));transform:none}











 body.adaptive-room #compactProtection{transform:none!important}
 `;document.head.append(style);
}

// SHARED ARCADE PRESENTATION / v11
// Simulation state belongs to the host. The camera and pointer gestures are local.
const arcadeBaseAnnounce=announce;
announce=function(title,caption,voice='',duration=2.5,sub=''){
 arcadeBaseAnnounce(title,caption,voice,Math.min(2.2,duration),'');
};
const arcadeBaseOffer=offerSponsorGifts;
offerSponsorGifts=function(){arcadeBaseOffer();state.giftChoiceLeft=10;};
const arcadeBaseUpdate=update;
update=function(dt){
 const playing=state.mode==='play',before=state.phase;
 arcadeBaseUpdate(dt);
 if(!playing||state.mode!=='play'||coop.running&&coop.role==='client')return;
 if(before==='intermission'&&state.phase==='intermission'&&!state.giftChosen&&sponsorGifts.length){
  state.giftChoiceLeft=Math.max(0,(state.giftChoiceLeft??10)-dt);
  if(state.giftChoiceLeft<=1e-7){
   // Resolve each unclaimed seat, including dead or disconnected contestants.
   for(const collector of coop.running?coop.players:[p]){
    const gift=personalGifts(collector)[0];
    if(gift){gift.lock=0;if(coop.running)coopWith(collector,()=>chooseSponsorGift(gift));else chooseSponsorGift(gift);}
   }
  }
 }
 if(isGauntlet())for(const q of coop.running?coop.players:[p])if(!q.gChosen){
  q.gChoiceLeft=Math.max(0,(q.gChoiceLeft??10)-dt);
  if(q.gChoiceLeft<=1e-7)gSetHero(q,q.gHero||'warrior',false);
 }
};
// No room-specific dashboard is mounted into the visible play surface.
function arcadeHideRoomHUD(theme){
 const active=room===theme;
 document.body.classList.toggle(theme==='gauntlet'?'gauntlet-room':theme==='halo'?'halo-room':theme==='robotron'?'robotron-room':'tilt-room',active);
}
function hHUD(){arcadeHideRoomHUD('halo');}
function rHUD(){arcadeHideRoomHUD('robotron');}
function tHUD(){arcadeHideRoomHUD('tilt');}
function gHUD(){arcadeHideRoomHUD('gauntlet');}
function arcadeAction(hold=false){
 if(state.mode!=='play'||p.deadT>0||state.lives<=0)return false;
 if(p.vehicle)return leaveVehicle(false);
 if(isX())return xAction();
 if(isHalo())return hAction(hold?'melee':'grenade');
 if(isRobotron())return rEMP();
 if(isTilt())return tMagnet();
 if(isGauntlet())return gPotion();
 return false;
}
const arcadeBaseHUD=updateHUD;
updateHUD=function(force=false){
 arcadeBaseHUD(force);
 const action=$('exitVehicle'),gunLabel=$('compactWeapon');
 let label='EXIT',usable=!!p.vehicle;
 if(!p.vehicle){
  if(isX()){label=xActionLabel();usable=true;}
   else if(isHalo()){label=p.hGrenadeKind?'PLASMA':'FRAG';usable=true;}
  else if(isRobotron()){label='EMP';usable=true;}
  else if(isTilt()){const t=tState();label=t?.balls.some(b=>b.held===(p.pid??0))?'LAUNCH':t?.lockT>0?'COOL '+Math.ceil(t.lockT)+'s':'MAGNET';usable=true;}
  else if(isGauntlet()){label='POTION';usable=true;}
 }
 action.hidden=!usable;action.disabled=state.mode!=='play'||p.deadT>0||state.lives<=0;
 const count=isHalo()?p.hGrenades?.[p.hGrenadeKind??0]:isRobotron()?rState()?.emp:isGauntlet()?p.gPotions:null;
 hudText(action,!p.vehicle&&Number.isFinite(count)?label+' '+count:label);action.setAttribute('aria-label',p.vehicle?'Leave vehicle':isX()?xControls():isHalo()?'Tap to throw a grenade. Hold to strike.':label==='EMP'?'Use rescue EMP':label.startsWith('COOL ')?'Magnet cooling. '+Math.ceil(tState()?.lockT||0)+' seconds.':label==='MAGNET'?'Catch a nearby steel ball':label==='LAUNCH'?'Launch the held steel ball':label==='POTION'?'Use a magic potion':'Leave vehicle');
 if(isHalo()&&p.hGuns){
  const gun=hGun(),w=H_GUNS[gun.id];
  const gunStatus=g=>g.reload>0?'RELOAD':g.lock>0?'COOLING':g.charge>0?'CHARGING':hInfiniteAmmo()?'∞':String(g.ammo),status=gunStatus(gun);
  const short={assault:'ASSAULT',battle:'BURST',magnum:'MAGNUM',plasmaPistol:'PLASMA P',plasmaRifle:'PLASMA R',needler:'NEEDLER',shotgun:'SHOTGUN',sniper:'SNIPER',rocket:'ROCKETS',sword:'SWORD'};
  hudText(gunLabel,currentPerk()==='E'?p.hGuns.map(g=>short[g.id]+' '+gunStatus(g)).join(' + '):w.short+(currentPerk()==='F'?' LV '+hGunLevel(gun):'')+' / '+status);gunLabel.style.color=w.color;
  gunLabel.setAttribute('role','button');gunLabel.tabIndex=0;
  gunLabel.setAttribute('aria-label',(currentPerk()==='E'?p.hGuns.map(g=>H_GUNS[g.id].name+'. '+gunStatus(g)).join('. ')+'. All guns fire together':w.name+(currentPerk()==='F'?' level '+hGunLevel(gun):'')+'. '+status)+'. Tap to swap. Hold to change grenade type.');
  $('compactLives').setAttribute('aria-label',state.lives+' lives. '+Math.ceil(p.hHP)+' health. '+Math.ceil(p.hShield)+' shield.');
 }else{gunLabel.removeAttribute('role');gunLabel.removeAttribute('tabindex');gunLabel.removeAttribute('aria-label');}
 $('openMap').hidden=portalList().length===0;
};
// A short objective uses the same existing circuit status line in every room.
function arcadeObjective(){
 if(state.phase==='intermission'&&sponsorGifts.length)return (personalGifts().length?'PICK YOUR BONUS':'WAITING FOR TEAM')+' / '+Math.ceil(state.giftChoiceLeft??10)+'s';
 const clearPorts=portalList();if(clearPorts.length)return 'CLEAR / '+clearPorts[0].label;
 if(isX())return xObjective();
 if(isHalo()){
  const h=hState();if(!h)return '';
  if(h.stage==='relays')return 'RELAYS '+h.relays.filter(q=>q.captured).length+'/3';
  if(h.stage==='hunters')return 'HUNTERS '+enemies.filter(e=>!e.dead&&e.type==='hHunter').length;
  if(h.stage==='zealot')return 'SILENT JUDGMENT';
  if(h.stage==='extract')return 'HOLD / '+Math.ceil(Math.max(0,dv('halo.evacSeconds',12)-h.extraction))+'s';
 }
 if(isRobotron()){const r=rState();return r?'WAVE '+r.wave+'/5 / SAVED '+r.rescued+(r.stage==='rescue'?' / RESCUE '+Math.ceil(r.breakT||0)+'s':''):'';}
 if(isTilt()){const t=tState();return !t?'':t.stage==='banks'?'TARGETS '+t.targets.filter(Boolean).length+'/9':t.stage==='multiball'?'MULTIBALL '+Math.ceil(t.multiT)+'s':t.stage==='boss'?'TILT ENGINE':'';}
 if(isGauntlet()){const g=gState();return !g?'':g.stage==='boss'?'THE HOLLOW KING':'SEALS '+g.destroyed+'/4 / KEYS '+g.keys;}
 if(state.phase==='combat'){const e=state.encounter;return e&&!e.closed?'INCOMING '+incomingSeconds()+'s':hostileCount()+' LEFT';}
 if(['bonus','secretBonus'].includes(state.phase))return Math.ceil(state.bonusT)+'s';
 return '';
}
const ARCADE_BOSS_TYPES=new Set(['hZealot','tEngine','gWarden']),ARCADE_MARKER_TYPES=new Set(['hZealot','hHunter','tEngine','gWarden']),ARCADE_PASSIVE_TYPES=new Set(['rHulk','rElectrode']);
function arcadeBoss(){
 if(isX()){const q=xBoss();return q?{q,name:X_NAMES[q.type]}:null;}
 if(boss&&!boss.dead)return {q:boss,name:'THE HOUSE'};
 const q=enemies.find(e=>!e.dead&&ARCADE_BOSS_TYPES.has(e.type));
 return q?{q,name:q.type==='hZealot'?'SILENT JUDGMENT':q.type==='tEngine'?'TILT ENGINE':'THE HOLLOW KING'}:null;
}
function arcadeBossHint(){
 if(!THEMED_ROOMS.has(circuit.current))return '';
 const chief=arcadeBoss();
 if(!chief)return isHalo()&&hState()?.stage==='hunters'?'FLANK HUNTERS / SHOOT THEIR BACKS':'';
 const q=chief.q;
 if(isXEnemy(q))return xBossHint(q);
 if(q.type==='tEngine')return q.spawn>0||q.tPause>0||!q.tOpen?'CATCH A BALL / WAIT FOR OPEN CORE':'CORE OPEN / LAUNCH A STEEL BALL';
 if(q.spawn>0||q.gPause>0||q.hPhaseT>0||q.transitionT>0||state.phase==='bossIntro'||isHalo()&&hState()?.ready>0)return 'PHASE CHANGE / WAIT TO ATTACK';
 if(q.type==='hZealot')return q.hShield>0?'BREAK THE SHIELD WITH PLASMA':'SHIELD DOWN / FIRE NOW';
 if(q.type==='gWarden')return 'SHOOT THE KING / DODGE THE SPELLS';
 return '';
}
function syncBossHint(){
 const el=$('bossHint');if(!el)return;
 const hint=['play','devStep'].includes(state.mode)?arcadeBossHint():'';
 hudText(el,hint);hudHidden(el,!hint);el.classList.toggle('protected',timedProtection(p)>0);
}
function drawCircuitHUD(){
 if(state.mode!=='play')return;
 const x=view.safe.l+12,y=view.safe.t+65+(timedProtection(p)>0?16:0),max=view.w-view.safe.l-view.safe.r-78;
 const objective=arcadeObjective();
 const stage=roomEditor.test?-1:CIRCUIT_ROUTE.indexOf(circuit.current),title=(stage>=0?(stage+1)+'/'+CIRCUIT_ROUTE.length+' ':'')+roomDef().short+' / '+objective;
 if(showHud&&objective)fittedText(title,x,y,max,Math.min(1,max/Math.max(1,textWidth(title,1))),C.cyan,'left');
 // Health is attached to the character, not an extra screen panel.
 const players=coop.running?coopLiving():p.deadT<=0&&state.lives>0?[p]:[];
 for(const q of players){
  if(!isHalo()&&!isGauntlet())continue;
  const v=worldToScreen(q.x,q.y),hp=isHalo()?q.hHP:q.gHP,maxHP=isHalo()?dv('halo.health',100):q.gHPMax;
  if(v.x<20||v.x>view.w-20||v.y<90||v.y>view.h-18)continue;
  const w=28,x=v.x-w/2,y=v.y+23*view.scale;
  rect(x-1,y-1,w+2,5,'#07121dc9');rect(x,y,w*clamp(hp/(maxHP||1),0,1),3,C.cyan);
  if(isHalo()&&q.hShield>0){rect(x-1,y+5,w+2,4,'#07121dc9');rect(x,y+6,w*clamp(q.hShield/dv('halo.shield',75),0,1),2,'#a0dfff');}
 }
};
function drawExpansionHUD(){}
function drawArenaHUD(){
 if(!['play','devStep'].includes(state.mode))return;
 const cx=view.w/2,top=view.safe.t+89+(timedProtection(p)>0?16:0),max=view.w-view.safe.l-view.safe.r-24;
 const chief=arcadeBoss();
 if(chief&&showHud){const width=Math.min(300,max),x=cx-width/2,q=chief.q;rect(x,top,width,4,'#26363c');rect(x,top,width*clamp(q.hp/q.maxHp,0,1),4,C.pink);for(const f of[1/3,2/3])rect(x+width*f,top,2,4,'#07121d');fittedText('PHASE '+(q.xPhase||q.tPhase||q.gPhase||q.hPhase||q.phase||1)+'/3',x+width,top-12,90,.7,C.pink,'right');}
 if(state.banner&&state.banner.time>0){
  const b=state.banner,y=arcadeBossHint()?top+52:chief?top+17:top,available=Math.min(440,max),size=Math.min(2,available/Math.max(1,textWidth(b.text,1)));
  ctx.globalAlpha=clamp(b.time/.25,0,1);fittedText(b.text,cx,y,available,size,C.gold);ctx.globalAlpha=1;
 }
 if(state.phase==='transition'){
  rect(0,0,view.w,view.h,'#07101bed');
  fittedText('NEXT ON BMBP',cx,view.h/2-22,max,1,C.cyan);
  fittedText(state.transitionTo==='finish'?'CASH OUT':roomDef(state.transitionTo).short,cx,view.h/2,max,3,C.gold);
 }
};
// Reuse the existing off-screen markers. No map panel is required to find an exit.
function adaptiveMarkers(){
 if(state.mode!=='play')return;
 const targets=[],ports=portalList();
 for(const q of coop.running?coopLiving():[])if(q.pid!==coop.myId)targets.push({x:q.x,y:q.y,label:'P'+(q.pid+1),color:COOP_COLORS[q.pid],priority:0});
 for(const port of ports)targets.push({x:doors[port.side].x,y:doors[port.side].y,label:port.kind==='secret'?'SECRET':'EXIT',color:port.kind==='secret'?C.pink:C.cyan,priority:1});
 if(state.phase==='intermission')for(const g of personalGifts())targets.push({x:g.x,y:g.y,label:'GIFT',priority:1});
 if(isHalo()){const h=hState();for(const r of h?.relays||[])if(!r.captured)targets.push({x:r.x,y:r.y,label:r.name,priority:2});if(h?.stage==='extract')targets.push({x:480,y:300,label:'EVAC',priority:1});}
 if(isRobotron())for(const q of rState()?.humans||[])if(q.status==='alive')targets.push({x:q.x,y:q.y,label:'HUMAN',priority:2});
 if(isTilt()){for(const b of tState()?.balls||[])if(b.held<0)targets.push({x:b.x,y:b.y,label:'BALL',priority:1});if(tState()?.stage==='banks')for(let i=0;i<T_TARGETS.length;i++)if(!tState().targets[i])targets.push({x:T_TARGETS[i].x,y:T_TARGETS[i].y,label:'TARGET',priority:2});}
 if(isGauntlet())for(const e of enemies)if(!e.dead&&e.type==='gGenerator')targets.push({x:e.x,y:e.y,label:'SEAL',priority:2});
 const remaining=enemies.filter(e=>!e.dead&&!e.claimable&&!ARCADE_PASSIVE_TYPES.has(e.type));
 for(const e of remaining)if(ARCADE_MARKER_TYPES.has(e.type)||remaining.length<=3)targets.push({x:e.x,y:e.y,label:'!',priority:3,color:C.pink});
 targets.sort((a,b)=>a.priority-b.priority||dist(a,p)-dist(b,p));
 const l=view.safe.l+27,r=view.w-view.safe.r-27,t=view.safe.t+122,b=view.h-view.safe.b-90,used=[];
 ctx.save();ctx.font='bold 8px "Courier New",monospace';ctx.textAlign='center';
 for(const q of targets){
  const v=worldToScreen(q.x,q.y);if(v.x>=view.safe.l+10&&v.x<=view.w-view.safe.r-10&&v.y>=view.safe.t+10&&v.y<=view.h-view.safe.b-10)continue;
  const x=clamp(v.x,l,r),y=clamp(v.y,t,b);if(used.some(a=>Math.hypot(a.x-x,a.y-y)<37))continue;
  used.push({x,y});if(used.length>6)break;const a=Math.atan2(v.y-y,v.x-x);
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.strokeStyle=q.color||C.cyan;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-4,-4);ctx.lineTo(2,0);ctx.lineTo(-4,4);ctx.stroke();ctx.restore();
  ctx.fillStyle=q.color||C.cyan;ctx.fillText(q.label,x,y+14);
 }
 ctx.restore();
};
// Position gifts with world coordinates only. A resize cannot move a shared prize.
function layoutSponsorGifts(){
 const cy=isHalo()?365:isGauntlet()?360:280;
 sponsorGifts.forEach(gift=>{gift.x=329+gift.index*151;gift.y=cy;gift.lock=.75;if(isGauntlet())Object.assign(gift,gSafe(gift.x,gift.y,22));if(isHalo())Object.assign(gift,hSafe(gift.x,gift.y,23));});
};
// Short room starts use the existing banner and never open a modal.
const arcadeHStart=hStart;hStart=function(){arcadeHStart();announce('RINGFALL','Capture three relays.','',2);};
const arcadeRStart=rStart;rStart=function(){arcadeRStart();announce('LAST HUMAN','Save the humans.','',2);};
function arcadeBindGesture(el,tap,hold){
 let press=null;
 const stop=()=>{if(press){clearTimeout(press.timer);press=null;}};
 el.addEventListener('pointerdown',e=>{
  if(el.disabled||state.mode!=='play'||e.pointerType==='mouse'&&e.button!==0)return;
  e.preventDefault();e.stopPropagation();stop();const current={id:e.pointerId,held:false,x:e.clientX,y:e.clientY,room:circuit.current};press=current;
  try{el.setPointerCapture(e.pointerId);}catch{}
  if(hold)current.timer=setTimeout(()=>{if(press===current&&state.mode==='play'&&circuit.current===current.room){current.held=true;hold();updateHUD(true);}},450);
 });
 el.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>22)stop();});
 el.addEventListener('pointerup',e=>{if(!press||press.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();const current=press;stop();if(!current.held&&state.mode==='play'&&circuit.current===current.room)tap();updateHUD(true);});
 el.addEventListener('pointercancel',stop);el.addEventListener('lostpointercapture',stop);window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 el.addEventListener('click',e=>{if(e.detail===0&&state.mode==='play'&&!el.disabled){e.preventDefault();tap();}});
}
const arcadeDevStart=devStart;
devStart=function(...args){arcadeDevStart(...args);if(state.mode==='play')enterImmersive();};
function arcadeSetup(){
 document.body.classList.add('arcade-ui');
 // Native fullscreen needs a local gesture. Keep the viewport layout if unsupported.
 $('coopReady').addEventListener('click',()=>enterImmersive());
 canvas.addEventListener('pointerdown',()=>{if(state.mode==='play')enterImmersive();},{passive:true});
 const style=document.createElement('style');style.id='sharedArcadeUI';style.textContent=`

 body.arcade-ui .compact-hud{position:absolute!important;left:calc(12px + var(--safe-left))!important;top:calc(12px + var(--safe-top))!important;right:auto!important;transform:none!important;gap:12px!important;max-width:calc(100% - 78px - var(--safe-left) - var(--safe-right))!important}
 body.arcade-ui #compactScore{font-size:17px!important}body.arcade-ui .compact-lives{font-size:13px!important}
 body.arcade-ui #compactWeapon{position:absolute!important;left:0!important;top:24px!important;display:block!important;font-size:10px!important;max-width:none!important;width:max-content!important;max-width:calc(100vw - 82px - var(--safe-left) - var(--safe-right))!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:30px;pointer-events:auto;cursor:default;touch-action:manipulation}
 body.arcade-ui #compactWeapon[role=button]{cursor:pointer}
 body.arcade-ui #compactProtection{position:absolute!important;left:calc(12px + var(--safe-left))!important;top:calc(57px + var(--safe-top))!important;bottom:auto!important;right:auto!important;transform:none!important;font-size:8px!important;max-width:calc(100% - 80px)!important}
 body.arcade-ui #touchPulse,body.arcade-ui #exitVehicle{position:absolute!important;top:auto!important;bottom:calc(26px + var(--safe-bottom))!important;transform:none!important;width:58px!important;height:48px!important;min-height:48px!important;min-width:48px!important;padding:4px!important;border:1px solid #69e3d155!important;border-radius:10px!important;background:#11252bab!important;color:var(--cyan)!important;font:700 9px/1.3 var(--mono)!important;z-index:5;touch-action:none}
 body.arcade-ui #touchPulse{left:calc(50% - 64px)!important;right:auto!important}
 body.arcade-ui #exitVehicle{left:calc(50% + 6px)!important;right:auto!important}
 body.arcade-ui #exitVehicle[hidden]{display:none!important}
 body.arcade-ui.touch-mode:not(.theme-perks-off)[data-mode=play] #touchPulse,body.arcade-ui.touch-mode[data-mode=play] #exitVehicle:not([hidden]){display:block!important}
 body.arcade-ui.theme-perks-off #exitVehicle{left:calc(50% - 29px)!important;right:auto!important}
 body.arcade-ui:not(.touch-mode) #touchPulse,body.arcade-ui:not(.touch-mode) #exitVehicle,body.arcade-ui:not([data-mode=play]) #touchPulse,body.arcade-ui:not([data-mode=play]) #exitVehicle{display:none!important}
 .coop-revive{position:absolute;left:50%;bottom:calc(116px + var(--safe-bottom));transform:translateX(-50%);width:min(420px,calc(100% - 28px));box-sizing:border-box;padding:15px 18px;background:#071923f5;border:1px solid #90bfb5;border-radius:10px;box-shadow:0 8px 28px #0007;color:#e2eee5;font:13px/1.5 var(--mono);text-align:center;z-index:6;pointer-events:auto}
  .coop-revive[hidden],.coop-revive button[hidden]{display:none!important}
  .coop-revive strong{display:block;font-size:16px;color:#f4cf61}
  .coop-revive p{margin:7px 0}.coop-revive p:empty{display:none}
  .coop-revive button{width:100%;min-height:44px;margin-top:6px;padding:9px 10px;border:1px solid #76cbbb;border-radius:6px;background:#183b3e;color:#defcf1;font:700 12px/1.4 var(--mono);touch-action:manipulation}
  .coop-revive button:disabled{opacity:.6;cursor:default}
  @media(max-height:500px){.coop-revive{bottom:calc(32px + var(--safe-bottom));padding:10px 14px;font-size:11px}.coop-revive strong{font-size:14px}.coop-revive p{margin:5px 0}}
  body.arcade-ui #coopTeam{position:absolute!important;bottom:calc(5px + var(--safe-bottom))!important;top:auto!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;gap:4px!important}
 body.arcade-ui #coopTeam span{font-size:8px!important;padding:2px 5px!important}
 body.arcade-ui #coopNotice{top:auto!important;bottom:calc(80px + var(--safe-bottom))!important;max-width:calc(100% - 24px)!important;font-size:8px!important}
 body.arcade-ui #touchHint{display:none!important}
 body.arcade-ui #devBadge{left:auto!important;right:calc(10px + var(--safe-right))!important;bottom:3px!important;font-size:6px!important;pointer-events:none}
 body.arcade-ui #openMap{min-width:44px!important;width:44px!important;right:calc(61px + var(--safe-right))!important}
 body.arcade-ui .perk-card{width:min(700px,100%);padding:16px}.arcade-ui .perk-card h2{font-size:27px}.arcade-ui .perk-card>.card-eyebrow{margin-bottom:8px}.arcade-ui .perk-card>p{font-size:10px;margin-bottom:8px}.arcade-ui .perk-countdown{margin-bottom:10px}
 .arcade-ui .perk-choice{min-height:118px;padding:12px}.arcade-ui .perk-choice b{font-size:21px}.arcade-ui .perk-choice span{font-size:10px}.arcade-ui .perk-choice strong{display:none}
 @media(max-width:700px){.arcade-ui .perk-grid{grid-template-columns:1fr;gap:8px}.arcade-ui .perk-choice{min-height:84px}.arcade-ui .perk-choice b{font-size:19px;margin-bottom:5px}}
 @media(orientation:landscape) and (max-height:540px){.arcade-ui .perk-grid{grid-template-columns:repeat(3,1fr)}.arcade-ui .perk-choice{min-height:108px}.arcade-ui .perk-card>p{display:none}}

 `;document.head.append(style);
 $('touchPulse').style.removeProperty('display');
 $('coopClaimLife').addEventListener('pointerdown',e=>e.stopPropagation());
 $('coopClaimLife').addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation();});
 $('coopClaimLife').addEventListener('click',()=>{if(coopClaimLife())canvas.focus({preventScroll:true});});
 $('perkA').querySelector('span').textContent='Store one screen wipe. Use your perk to clear threats.';
 $('perkB').querySelector('span').textContent='Carry two special guns. Use your perk to throw and swap.';
 $('perkC').querySelector('span').textContent='Use your perk to pull nearby items. Recharges in 10 seconds.';
 // Test shortcuts enter at once. Detailed tuning stays in Dev Mode.
 arcadeBindGesture($('exitVehicle'),()=>arcadeAction(false),()=>{if(isHalo())arcadeAction(true);else arcadeAction(false);});
 arcadeBindGesture($('compactWeapon'),()=>{if(isHalo())hAction('swap');},()=>{if(isHalo())hAction('type');});
 $('compactWeapon').addEventListener('keydown',e=>{if(isHalo()&&state.mode==='play'&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();if(!e.repeat)hAction('swap');}});
 $('touchPulse').addEventListener('click',e=>{if(e.detail===0&&state.mode==='play'&&!$('touchPulse').disabled){e.preventDefault();usePerkAction();}});
 const note=document.createElement('p');note.className='small-print';note.textContent='The same controls apply in every room. On touch screens, your perk and room action stay at the bottom. Room controls are available below.';$('pauseHowBtn').before(note);
}


// LOCAL VIEW / LINEAR ROUTE. Camera settings never enter a network packet.
const CAMERA_KEY='bmbp-camera-v1',cameraChoices={portrait:null,landscape:null};
try{const saved=JSON.parse(localStorage.getItem(CAMERA_KEY)||'null');for(const axis of ['portrait','landscape'])if(['all','near'].includes(saved?.[axis]))cameraChoices[axis]=saved[axis];}catch{}
function cameraAxis(){return view.h>view.w?'portrait':'landscape';}
function cameraMode(){const axis=cameraAxis();return cameraChoices[axis]||(axis==='portrait'?'near':'all');}
const cameraMotion={key:null,ready:false,from:null,start:0,duration:1000};
const cameraReducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function cameraDepth(q){return q.x*Math.sin(view.rotation)+q.y*Math.cos(view.rotation);}
function cameraTarget(){
 const all=cameraMode()==='all',safe=all?{l:0,r:0,t:0,b:0}:view.safe;
 const aw=Math.max(1,view.w-safe.l-safe.r),ah=Math.max(1,view.h-safe.t-safe.b);
 const turn=all&&cameraAxis()==='portrait',rotation=turn?Math.PI/2:0,fit=Math.min(aw/W,ah/H);
 const scale=all?Math.min(aw/(turn?ARENA_FRAME.h:ARENA_FRAME.w),ah/(turn?ARENA_FRAME.w:ARENA_FRAME.h)):Math.max(aw/W,ah/H,fit*1.65);
 const hx=aw/scale/2,hy=ah/scale/2,local=coop.running?coopLocal():p;
 const focus=local&&['play','pause','map','dev','devStep','netwait','help','classChoice'].includes(state?.mode)?coopRenderPosition(local):{x:W/2,y:H/2};
 return{rotation,scale,cameraX:all||hx>=W/2?W/2:clamp(focus.x,hx,W-hx),cameraY:all||hy>=H/2?H/2:clamp(focus.y,hy,H-hy),focus,aw,ah,left:safe.l,top:safe.t};
}

function cameraLayout(now=performance.now()){
 const to=cameraTarget(),key=cameraAxis()+':'+cameraMode();
 if(key!==cameraMotion.key){
  const ready=cameraMotion.ready;
  cameraMotion.from=ready?{rotation:view.rotation,scale:view.scale,cameraX:view.cameraX??W/2,cameraY:view.cameraY??H/2}:to;
  cameraMotion.start=now;cameraMotion.duration=ready&&state?.mode!=='title'&&!cameraReducedMotion.matches?1000:0;
  cameraMotion.key=key;cameraMotion.ready=true;
 }
 const duration=cameraReducedMotion.matches?0:cameraMotion.duration;
 const t=duration?clamp((now-cameraMotion.start)/duration,0,1):1;
 // Smooth start and stop. Repeated taps reverse from the current displayed pose.
 const blend=t*t*t*(t*(t*6-15)+10),from=cameraMotion.from;
 view.rotation=from.rotation+(to.rotation-from.rotation)*blend;
 view.scale=Math.exp(Math.log(from.scale)+(Math.log(to.scale)-Math.log(from.scale))*blend);
 view.cameraX=from.cameraX+(to.cameraX-from.cameraX)*blend;
 view.cameraY=from.cameraY+(to.cameraY-from.cameraY)*blend;
 view.turnProgress=t;
 const delta=screenVector(W/2-view.cameraX,H/2-view.cameraY);
 view.cx=to.left+to.aw/2+delta.x*view.scale;
 view.cy=to.top+to.ah/2+delta.y*view.scale;
 // Keep the local player visible while the camera turns and recenters.
 if(t>0&&t<1){
  const at=worldToScreen(to.focus.x,to.focus.y),margin=Math.min(24,to.aw*.06,to.ah*.06);
  const dx=clamp(at.x,view.safe.l+margin,view.w-view.safe.r-margin)-at.x;
  const dy=clamp(at.y,view.safe.t+margin,view.h-view.safe.b-margin)-at.y;
  view.cx+=dx;view.cy+=dy;
  const shift=worldVector(dx/view.scale,dy/view.scale);view.cameraX-=shift.x;view.cameraY-=shift.y;
 }
}

function cameraButtonSync(){
 const el=$('arenaView');if(!el)return;
 const all=cameraMode()==='all',action=all?'NEAR':'ALL';
 if(el.dataset.view===cameraMode())return;
 el.dataset.view=cameraMode();el.setAttribute('aria-pressed',String(all));
 el.setAttribute('aria-label',all?'Full arena view. Switch to close view.':'Close view. Show the full arena.');
 el.title=all?'Close view (Z)':'Full arena (Z)';el.querySelector('span').textContent=action;
 el.querySelector('path').setAttribute('d',all?'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5':'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5');
}
function toggleArenaView(){
 if(state?.mode!=='play')return;
 cameraChoices[cameraAxis()]=cameraMode()==='all'?'near':'all';
 try{localStorage.setItem(CAMERA_KEY,JSON.stringify(cameraChoices));}catch{}
 adaptiveLayout();cameraButtonSync();
 // Input is projected through the current camera on every frame of the turn.
 if(mouse.active&&Number.isFinite(mouse.sx)&&Number.isFinite(mouse.sy)){const r=canvas.getBoundingClientRect(),m=screenToWorld(mouse.sx-r.left,mouse.sy-r.top);mouse.x=m.x;mouse.y=m.y;}
 $('a11yStatus').textContent=cameraMode()==='all'?(cameraAxis()==='portrait'?'Full portrait arena. Controls follow the screen.':'Full arena view.'):'Close view follows your player.';
}
// Playtest circuit: themes stay in practice; secrets are earned side trips.
const CIRCUIT_MODE='circuit';
const CIRCUIT_ROUTE=Object.freeze(['money','motor','dead','rotor','cross','furnace','last','vault','house']);
function circuitMain(id){return CIRCUIT_ROUTE.includes(id)?id:CIRCUIT_ROUTE.includes(SECRETS[id]?.parent)?SECRETS[id].parent:null;}
function circuitNext(id=circuit?.current){const i=CIRCUIT_ROUTE.indexOf(id);return SECRETS[id]?.parent||(i<0?null:CIRCUIT_ROUTE[i+1]||'finish');}
function startRoute(){if(coop.role!=='solo'||coop.running)return;startGame();}
function routeLobbySync(){const note=$('coopRouteNote');if(note)note.textContent='9 normal levels, one route. Secret rooms open only when your team meets their requirements.';}

function viewRouteSetup(){
 const style=document.createElement('style');style.id='viewRouteStyle';style.textContent=`
 #arenaView{display:none;position:absolute;right:calc(9px + var(--safe-right));top:calc(58px + var(--safe-top));z-index:5;width:44px;height:44px;padding:4px;border:1px solid #9bc4be50;border-radius:9px;background:#0d1c25bf;color:#d3e8dc;align-items:center;justify-content:center;flex-direction:column;gap:1px;touch-action:manipulation;font:700 8px var(--mono)}
 body[data-mode=play] #arenaView{display:flex}#arenaView svg{width:20px;height:20px}#arenaView:hover{border-color:var(--cyan)}#arenaView[aria-pressed=true]{color:var(--cyan);border-color:#69e3d180}
 #coopRouteNote{font:13px/1.6 var(--menu-font);color:#a7c0c6;margin:6px 0 13px}
 `;document.head.append(style);
 const zoom=document.createElement('button');zoom.id='arenaView';zoom.type='button';zoom.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><span>ALL</span>';zoom.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();e.stopPropagation();toggleArenaView();});zoom.onclick=e=>{if(e.detail===0&&!e.pointerType)toggleArenaView();};zoom.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)toggleArenaView();}});$('screenWrap').append(zoom);cameraButtonSync();
 zoom.addEventListener('pointerdown',e=>e.stopPropagation());
 window.addEventListener('keydown',e=>{if(e.code==='KeyZ'&&!e.repeat&&state?.mode==='play'&&!(e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable=true]'))){e.preventDefault();e.stopImmediatePropagation();toggleArenaView();}},true);
 const mode=document.createElement('div');mode.id='menuCoopRoute';mode.innerHTML='<span class="coop-label">PLAYTEST CIRCUIT</span><p id="coopRouteNote"></p>';$('coopConnect').before(mode);routeLobbySync();
 const help=document.createElement('p');help.className='small-print';help.textContent='View: ALL shows the full arena. In portrait, the arena turns to fit the tall screen. NEAR returns to the close view. Up stays up during the one-second turn. Z also changes the view. Each screen direction keeps its choice.';$('pauseHowBtn').after(help);
 const mapBase=openMap;openMap=function(){mapBase();if(state.mode!=='map')return;document.querySelector('.map-head p').textContent='One route through every normal level. Earn optional secret rooms.';document.querySelector('.map-key').innerHTML='<span>ARROWS: LEVEL ORDER</span><span>GREEN: YOUR PROGRESS</span><span>DIAMOND: OPTIONAL SECRET</span>';};

}


// ARENA REFINEMENT / 13. The simulation is identical on every device.
function drawExtendedFloor(){
 const palette=isTilt()?['#153b39','#73baad']:isRobotron()?['#000208','#ff524c']:isHalo()?['#273c35','#728e7b']:isGauntlet()?['#272b29','#8c8970']:isGeoRoom()?['#020815','#17657c']:room==='vault'?['#343a32','#aa9958']:['#2c3e43','#557b7b'];
 ctx.save();ctx.beginPath();ctx.rect(-960,-560,2880,1680);ctx.rect(72,82,816,395);ctx.clip('evenodd');
 ctx.fillStyle=palette[0];ctx.fillRect(-960,-560,2880,1680);
 if(!isRobotron()){
  ctx.globalAlpha=isGeoRoom()?.5:.18;ctx.strokeStyle=palette[1];ctx.lineWidth=.6;ctx.beginPath();
  const cell=isGauntlet()?32:40;
  for(let x=0;x<=960;x+=cell){ctx.moveTo(x,10);ctx.lineTo(x,550);}
  for(let y=10;y<=550;y+=cell){ctx.moveTo(0,y);ctx.lineTo(960,y);}
  ctx.stroke();ctx.globalAlpha=1;
 }
 ctx.restore();ctx.save();ctx.strokeStyle=palette[1];ctx.lineWidth=3;ctx.strokeRect(3,13,954,534);
 // A narrow rail, not unused cabinet space. Gate centers match collision checks.
 for(let i=0;i<4;i++){
  const d=doors[i],open=hasOpenDoor(i);ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);
  ctx.fillStyle=palette[0];ctx.fillRect(-32,-7,64,15);ctx.fillStyle=open?'#7cf4c5':palette[1];ctx.fillRect(-28,-2,56,4);
  if(open){ctx.globalAlpha=.2;ctx.fillRect(-30,2,60,14);}ctx.restore();
 }
 ctx.restore();
}

const T_ASSAULT_NAMES=['COIL RUSH','HOUSE RAID','JACKPOT RIOT'];
function tAssaultInit(done=false){return{wave:1,waveSize:Math.round(dv('tilt.waveSize',192)),left:done?0:Math.round(dv('tilt.waveSize',192)),totalSpawned:0,pulse:0,gap:1,breakT:0,done};}
const refineTInit=tInit;
tInit=function(returning=false){refineTInit(returning);tState().assault=tAssaultInit(returning);};
function tSpawnAssaultGroup(count,wave,bossGroup=false){
 let made=0;const t=tState();if(!t)return 0;const a=t.assault,group=a.pulse++,players=coopLiving();
 for(let i=0;i<count;i++){
  let pos=null;
  for(let attempt=0;attempt<24;attempt++){
   const side=(group+i+attempt)%4,u=.09+((i*37+group*17+attempt*23)%83)/100;
   const v=side===0?{x:BOUNDS.l+u*(BOUNDS.r-BOUNDS.l),y:BOUNDS.t+30}:side===1?{x:BOUNDS.r-30,y:BOUNDS.t+u*(BOUNDS.b-BOUNDS.t)}:side===2?{x:BOUNDS.l+u*(BOUNDS.r-BOUNDS.l),y:BOUNDS.b-30}:{x:BOUNDS.l+30,y:BOUNDS.t+u*(BOUNDS.b-BOUNDS.t)};
   if(players.every(q=>dist(q,v)>130)&&T_BUMPERS.every(q=>dist(q,v)>q.r+22)){pos=v;break;}
  }
  if(!pos)continue;
  const n=(a.totalSpawned+i)%20,pin=dv('tilt.waveMix','mixed')==='pinball'||wave===1||bossGroup;
  const type=pin?(n<14?'tMite':n<18?'tSentry':'tThief'):wave===2?(n<11?'grunt':n<17?'runner':'gunner'):(n<8?'tMite':n<12?'runner':n<16?'tSentry':n<18?'gunner':'tThief');
  const e=spawnEnemy(type,(group+i)%4);e.x=pos.x;e.y=pos.y;e.spawn=1.2;e.shootT=1.5+(i%7)*.18;made++;
 }
 a.totalSpawned+=made;return made;
}
function tAssaultStep(dt){
 const t=tState();if(!t||dv('spawn.stop',false)||dv('sim.freezeAI',false)||t.spawnStopped)return;
 const a=t.assault||(t.assault=tAssaultInit(t.stage!=='banks'));
 const cap=Math.min(140,Math.max(0,dv('tilt.enemyCap',120))),live=enemies.filter(e=>!e.dead&&e.type!=='tEngine').length;
 if(t.stage==='boss'){
  const e=enemies.find(e=>!e.dead&&e.type==='tEngine');if(!e||e.spawn>0||e.tPause>0)return;
  if(!t.bossAssault||t.bossAssault.phase!==e.tPhase)t.bossAssault={phase:e.tPhase,left:dv('tilt.bossAdds',29),gap:3};
  const b=t.bossAssault;b.gap-=dt*dv('spawn.rate',1);
  if(b.left>0&&b.gap<=0&&live<Math.min(cap,72)){const made=tSpawnAssaultGroup(Math.min(6,b.left,Math.min(cap,72)-live),e.tPhase,true);b.left-=made;b.gap=made?4.8:.25;}
  return;
 }
 if(a.done||t.stage!=='banks')return;
 if(a.left<=0&&live===0){
  if(a.wave===3){a.done=true;tNotice('ASSAULTS CLEAR / FINISH THE TARGET BANKS',3);if(t.targets.every(Boolean))tMultiball();return;}
  a.wave++;a.left=a.waveSize;a.breakT=dv('tilt.waveBreak',3);a.gap=0;
  announce('TILT / '+a.wave+' OF 3',T_ASSAULT_NAMES[a.wave-1],'',1.6);enemyBullets=[];
 }
 if(a.breakT>0){a.breakT=Math.max(0,a.breakT-dt);return;}
 a.gap-=dt*dv('spawn.rate',1);
 if(a.left>0&&a.gap<=0&&live<cap){
  const made=tSpawnAssaultGroup(Math.min(Math.round(dv('tilt.groupSize',20)),a.left,cap-live),a.wave);
  a.left-=made;a.gap=made?dv('tilt.spawnGap',3.4):.25;
 }
}
const refineTMultiball=tMultiball;
tMultiball=function(){const t=tState();if(t?.assault&&!t.assault.done){tNotice('BANKS CLEAR / FINISH THE ASSAULTS',3);return;}return refineTMultiball();};
const refineTSkip=tSkipBoss;
tSkipBoss=function(){if(tState())tState().assault=tAssaultInit(true);return refineTSkip();};
const refineTStart=tStart;
tStart=function(){refineTStart();const t=tState();if(dev.active&&dv('tilt.startStage','banks')==='multiball'){t.assault=tAssaultInit(true);tMultiball();}announce(t.stage==='banks'?'TILT / COIL RUSH':'TILT',t.stage==='banks'?'Clear three assaults. Break the target banks.':'Break the target banks.','',2);};
// Standard shots and steel balls retain their old rules. Boss shutters still gate damage.
const refineTEnemy=tEnemyUpdate;
tEnemyUpdate=function(e,dt){
 if(e.type!=='tEngine')return refineTEnemy(e,dt);
 if(e.spawn>0)return;e.tPause=Math.max(0,(e.tPause||0)-dt);if(e.tPause>0)return;
 e.tAge+=dt;const phase=e.tPhase;
 const cycle=Math.max(2,dv('tilt.bossCycle',6.4)-(phase-1)*.6),window=Math.min(cycle-.7,dv('tilt.bossOpen',3.4)-(phase-1)*.25);
 e.tOpen=(e.tAge%cycle)>=cycle-window;
 if(!e.tOpen&&phase>1){const targetX=480+Math.sin(e.tAge*.65)*(phase===3?145:80);e.x+=clamp(targetX-e.x,-140*dt,140*dt);}
 e.shootT-=dt*dv('enemy.frequency',1)*dv('enemy.tEngine.frequency',1);
 if(e.shootT<=.7&&e.tTell<=0){e.aim=Math.atan2(p.y-e.y,p.x-e.x);e.tTell=.7;}
 e.tTell=Math.max(0,Math.min(e.tTell,e.shootT));
 if(e.shootT<=0){
  e.tAttack=(e.tAttack||0)+1;e.tTell=0;e.shootT=dv('tilt.bossFireGap',1.65)/(1+(phase-1)*.16);
  if(dv('enemy.fire',true)){
   const shot=(a,speed,bank=false)=>{if(enemyBullets.length>=180)return;enemyBullets.push({x:e.x+Math.cos(a)*44,y:e.y+Math.sin(a)*44,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:4,t:6,type:bank?'tiltBank':'tilt',tBounces:0,dead:false});};
   const speed=(155+phase*18)*dv('enemy.bulletSpeed',1)*dv('enemy.tEngine.bulletSpeed',1);
   if(phase===1||e.tAttack%2){for(let k=-phase-2;k<=phase+2;k++)shot(e.aim+k*.16,speed,phase===1);}
   else{
    const n=phase===3?22:18,offset=e.tAttack*.31;
    // Two open gaps make each rotating ring avoidable on either screen orientation.
    for(let k=0;k<n;k++)if(k%Math.floor(n/2)>1)shot(offset+k*TAU/n,speed*.85,true);
   }
   audio.play('enemyShot');
  }
  if(phase>=2&&dv('spawn.hazards',true)){
   for(const q of coopLiving()){
    const pos={x:clamp(q.x,BOUNDS.l+36,BOUNDS.r-36),y:clamp(q.y,BOUNDS.t+36,BOUNDS.b-36)};
    if(hazards.length<24)hazards.push({...pos,r:phase===3?42:34,t:1.25,max:1.25,dead:false});
   }
  }
 }
 if(phase===3&&!e.tOpen)for(const b of tState()?.balls||[])if(b.held<0){const d=dist(b,e)||1;b.vx+=(e.x-b.x)/d*155*dt;b.vy+=(e.y-b.y)/d*155*dt;}
};
function tBossWarning(){
 const e=enemies.find(q=>q.type==='tEngine'&&!q.dead);if(!e||e.tTell<=0||e.spawn>0)return;
 ctx.save();ctx.globalAlpha=.28;ctx.setLineDash([9,9]);line(e.x,e.y,e.x+Math.cos(e.aim)*600,e.y+Math.sin(e.aim)*600,'#ffd998',2);ctx.restore();
}
// Keep the single shared objective line. There is no separate combat dashboard.
const refineArcadeObjective=arcadeObjective;
arcadeObjective=function(){
 if(isTilt()){
  const t=tState(),a=t?.assault;if(t?.stage==='banks'&&a){const targets='TARGETS '+t.targets.filter(Boolean).length+'/9';return a.done?targets:'ASSAULT '+a.wave+'/3 / '+(a.left+enemies.filter(e=>!e.dead&&e.type!=='tEngine').length)+' LEFT / '+targets;}
 }
 return refineArcadeObjective();
};

// A host-owned, bounded entry choice. No combat, cooldown, food or protection timer runs here.
let gChoiceSerial=0;
function gChoicePeople(){return coop.running?coop.players.filter(q=>q.connected&&coopLife(q)>0):[p];}
function gChoiceDefault(q){return G_HEROES[q.gHero]?q.gHero:'warrior';}
function gChoiceBegin(){
 if(!isGauntlet()||gState()?.stage==='clear'||dev.active&&dv('gnt.skipClassChoice',false))return;
 if(coop.running&&coop.role==='client')return;
 state.gClassChoice={active:true,token:String(coop.runEpoch)+':'+(++gChoiceSerial)+':'+circuit.path.length,left:10,chosen:{}};
 for(const q of gChoicePeople())q.gChosen=false;
 state.mode='classChoice';clearInputs();audio.stopVoice();setOverlay('gClassOverlay');gChoiceUI();
 try{gClassPad.confirm=!!Array.from(navigator.getGamepads?.()||[]).find(Boolean)?.buttons[0]?.pressed;}catch{gClassPad.confirm=false;}gClassPad.index=0;gClassPad.axis=0;
 $('gClass-warrior')?.focus({preventScroll:true});if(coop.running){coopSave();coopBroadcast(coopSnapshot());}
}
function gChoiceAccept(q,hero,token){
 const c=state.gClassChoice;if(!c?.active||!isGauntlet()||token!==c.token||!Object.hasOwn(G_HEROES,hero)||!q||q.connected===false||!gChoicePeople().includes(q)||c.chosen[q.pid??0])return false;
 c.chosen[q.pid??0]=hero;gSetHero(q,hero,false);q.gChosen=true;
 if(gChoicePeople().every(q=>c.chosen[q.pid??0]))gChoiceFinish();else{gChoiceUI();if(coop.running){coopSave();coopBroadcast(coopSnapshot());}}return true;
}
function gChoiceFinish(){
 const c=state.gClassChoice;if(!c?.active)return;
 for(const q of gChoicePeople()){const hero=c.chosen[q.pid??0]||gChoiceDefault(q);c.chosen[q.pid??0]=hero;gSetHero(q,hero,false);q.gChosen=true;q.gChoiceLeft=0;q.invuln=Math.max(q.invuln||0,2.5);}
 c.active=false;c.left=0;state.mode='play';state.banner=null;clearInputs();setOverlay(null);$('gClassOverlay')?.classList.add('hidden');
 announce('THE GAUNTLET','Destroy the generators. Open the gold gate.','',1.8);canvas.focus({preventScroll:true});updateHUD(true);
 if(coop.running){coopSave();coopBroadcast(coopSnapshot());}
}
function gChoiceSelect(hero){
 if(!state.gClassChoice?.active||!Object.hasOwn(G_HEROES,hero))return;
 if(coop.running&&coop.role==='client'){coopSend(coop.hostLink,{t:'gclass',token:state.gClassChoice.token,hero});return;}
 gChoiceAccept(coop.running?coopLocal():p,hero,state.gClassChoice.token);
}
function gChoiceUI(){
 const el=$('gClassOverlay');if(!el)return;
 const c=state?.gClassChoice,active=isGauntlet()&&c?.active&&['classChoice','netwait','play'].includes(state.mode);
 el.classList.toggle('hidden',!active);if(!active)return;
 const q=coop.running?coopLocal():p,chosen=c.chosen[q.pid??0],eligible=gChoicePeople().includes(q),n=gChoicePeople().length,ready=gChoicePeople().filter(q=>c.chosen[q.pid??0]).length;
 $('gClassTimer').textContent=(chosen?'START IN ':('AUTO: '+G_HEROES[gChoiceDefault(q)].name+' IN '))+Math.max(0,c.left).toFixed(1)+'s';
 $('gClassStatus').textContent=!eligible?'WAITING FOR THE TEAM':chosen?(G_HEROES[chosen].name+' SELECTED'+(n>1?' / '+ready+'/'+n+' READY':'')):'Choose one class. Combat is paused.';
 for(const b of el.querySelectorAll('[data-gclass]')){b.disabled=!!chosen||!eligible;b.setAttribute('aria-pressed',String(b.dataset.gclass===chosen));}
 $('coopWait').hidden=true;
}
let gClassPad={axis:0,confirm:false,index:0,next:0};
function gChoicePad(){
 if(state.mode!=='classChoice'){if(gClassPad.cols||gClassPad.axis||gClassPad.confirm||gClassPad.index||gClassPad.next)gClassPad={axis:0,confirm:false,index:0,next:0};return false;}
 let pad;try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);}catch{return true;}if(!pad)return true;
 const buttons=[...$('gClassOverlay').querySelectorAll('button:not(:disabled)')],confirm=!!pad.buttons[0]?.pressed;
 if(!buttons.length){gClassPad.confirm=confirm;return true;}
 const cols=gClassPad.cols||(gClassPad.cols=getComputedStyle($('gClassOverlay').querySelector('.gclass-grid')).gridTemplateColumns.split(' ').length);
 const x=(pad.buttons[15]?.pressed?1:0)-(pad.buttons[14]?.pressed?1:0)+(Math.abs(pad.axes[0]||0)>.65?Math.sign(pad.axes[0]):0),y=(pad.buttons[13]?.pressed?1:0)-(pad.buttons[12]?.pressed?1:0)+(Math.abs(pad.axes[1]||0)>.65?Math.sign(pad.axes[1]):0),dir=x?Math.sign(x):y?Math.sign(y)*cols:0,now=performance.now();
 const focused=buttons.indexOf(document.activeElement);if(focused>=0)gClassPad.index=focused;
 if(dir&&(dir!==gClassPad.axis||now>=gClassPad.next)){gClassPad.index=(gClassPad.index+dir+buttons.length)%buttons.length;buttons[gClassPad.index].focus({preventScroll:true});gClassPad.next=now+220;}
 gClassPad.axis=dir;
 if(confirm&&!gClassPad.confirm)gChoiceSelect(buttons[gClassPad.index].dataset.gclass);
 gClassPad.confirm=confirm;padPrevious={confirm,start:!!pad.buttons[9]?.pressed,back:!!pad.buttons[1]?.pressed,map:!!pad.buttons[8]?.pressed};return true;
}
const refineGStart=gStart;
gStart=function(){refineGStart();gChoiceBegin();};
const refineDevStart=devStart;
devStart=function(...args){refineDevStart(...args);if(state.gClassChoice?.active){state.mode='classChoice';setOverlay('gClassOverlay');gChoiceUI();}};
const refineUpdate=update;
update=function(dt){
 if(state.gClassChoice?.active&&isGauntlet()){
  if(!coop.running||coop.role==='host'){
   state.mode='classChoice';if(!document.hidden)state.gClassChoice.left=Math.max(0,state.gClassChoice.left-dt);
   if(state.gClassChoice.left<=.00001||gChoicePeople().every(q=>state.gClassChoice.chosen[q.pid??0]))gChoiceFinish();
  }
  gChoiceUI();return;
 }
 return refineUpdate(dt);
};
const refineCoopMessage=coopMessage;
coopMessage=function(link,msg){
 if(msg?.t==='gclass'){
  if(coop.role==='host'&&coop.running&&link?.accepted){const q=coop.players.find(q=>q.pid===link.pid&&q.connected);gChoiceAccept(q,msg.hero,msg.token);}return;
 }
 return refineCoopMessage(link,msg);
};
const refineCoopReceive=coopReceiveState;
coopReceiveState=function(msg){
 const previous=coop.lastSnapshot;refineCoopReceive(msg);if(coop.lastSnapshot===previous)return;
 if(isGauntlet()&&state.gClassChoice?.active){coop.localMenu=null;state.mode='classChoice';setOverlay('gClassOverlay');gChoiceUI();}
 else $('gClassOverlay')?.classList.add('hidden');
};
const refineHUD=updateHUD;
updateHUD=function(...args){refineHUD(...args);gChoiceUI();syncBossHint();};
function refineSetup(){
 const style=document.createElement('style');style.textContent=`
 #gClassOverlay{background:#04101add;z-index:25!important}
 #gClassOverlay .modal-card{width:min(680px,100%);text-align:center;padding:20px!important}
 #gClassOverlay h2{font-size:29px!important;margin:4px 0 10px!important}
 #gClassOverlay .card-eyebrow{margin-bottom:8px}
 .gclass-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
 .gclass-grid button{min-height:113px;padding:14px 10px;background:#132832;border:1px solid #4e6562;text-align:left;color:#d9e8df;touch-action:manipulation}
 .gclass-grid button:hover,.gclass-grid button:focus-visible,.gclass-grid button[aria-pressed=true]{border-color:var(--hero);background:#1e373d}
 .gclass-grid b{display:block;font:24px var(--display);color:var(--hero);margin:0 0 8px}
 .gclass-grid strong{display:block;font:10px var(--mono);color:var(--hero);margin-bottom:7px}
 .gclass-grid span{display:block;font:10px/1.45 var(--mono)}
 #gClassTimer{font:bold 12px var(--mono);color:var(--cyan);font-variant-numeric:tabular-nums}
 #gClassStatus{font-size:10px!important;min-height:15px;margin:8px 0!important}
 @media(max-height:460px) and (min-width:600px){#gClassOverlay .modal-card{width:100%;padding:12px!important}.gclass-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}.gclass-grid button{min-height:102px;padding:10px 8px}.gclass-grid b{font-size:22px}#gClassOverlay h2{font-size:23px!important;margin:0 0 6px!important}}
 `;document.head.append(style);
 const panel=document.createElement('div');panel.id='gClassOverlay';panel.className='overlay hidden';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','gClassHeading');panel.tabIndex=-1;
 panel.innerHTML='<div class="modal-card"><div class="card-eyebrow">THE GAUNTLET / CLASS SELECT</div><h2 id="gClassHeading">CHOOSE YOUR CLASS.</h2><div id="gClassTimer" role="timer">AUTO: WARRIOR IN 10.0s</div><div class="gclass-grid">'+Object.entries(G_HEROES).map(([id,h])=>'<button id="gClass-'+id+'" type="button" data-gclass="'+id+'" style="--hero:'+h.color+'"><b>'+h.name+'</b><strong>'+h.weapon+'</strong><span>'+h.desc+'</span></button>').join('')+'</div><p id="gClassStatus" aria-live="polite">Choose one class. Combat is paused.</p></div>';
 $('screenWrap').append(panel);panel.addEventListener('click',e=>{const b=e.target.closest('[data-gclass]');if(b&&!b.disabled)gChoiceSelect(b.dataset.gclass);});
 window.addEventListener('keydown',e=>{
  if(state?.mode!=='classChoice')return;
  if(e.code==='Tab'){
   const list=[...panel.querySelectorAll('button:not(:disabled)')];if(!list.length){e.preventDefault();panel.focus();}else{const i=list.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();list.at(-1).focus();}else if(!e.shiftKey&&(i<0||i===list.length-1)){e.preventDefault();list[0].focus();}}
  }else if(/^Digit[1-4]$/.test(e.code)){e.preventDefault();gChoiceSelect(Object.keys(G_HEROES)[Number(e.code.slice(-1))-1]);}
  else if(!['Enter','Space'].includes(e.code))e.preventDefault();
  e.stopImmediatePropagation();
 },true);
 // Existing room hints reflect the new rules, without adding an intro screen.
 ROOMS.tilt.challenge='Clear three 192-enemy assaults and break all nine targets. Then defeat all three Tilt Engine phases. Steel balls damage the open core.';
 ROOMS.tilt.spawn='576 attackers in three assaults / 20 per group / 120 active maximum';
 ROOMS.gauntlet.challenge='Choose one of four classes. Destroy four generators, open the gold gate, and defeat the three-phase Hollow King.';
}

const MENU_REFRESH_CSS=`/* Menu refresh. These rules do not change the arena or its controls. */
.boss-hint{position:absolute;z-index:5;top:calc(101px + var(--safe-top));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);margin:0;padding:5px 9px;border:1px solid #bba35f66;border-radius:3px;background:#081821e6;color:#f8e39a;font:700 11px/1.4 var(--mono);text-align:center;pointer-events:none}
.boss-hint.protected{top:calc(117px + var(--safe-top))}.boss-hint[hidden]{display:none}
.coop-perk-choice{margin:16px 0}.coop-seat-perk{display:block;font:9px/1.5 var(--mono);color:#a5d8cb;margin-top:3px}
body.menu-ui{--menu-font:"Segoe UI",system-ui,sans-serif;--menu-border:#35505a;--menu-muted:#a0b6bc;--menu-surface:#10232d;--menu-ink:#e8efdf;--menu-accent:#f4cf61}
.menu-ui .overlay{padding:calc(22px + var(--safe-top)) calc(22px + var(--safe-right)) calc(22px + var(--safe-bottom)) calc(22px + var(--safe-left));background:#041019dc;backdrop-filter:blur(5px)}
.menu-ui #titleOverlay{background:linear-gradient(90deg,#041019aa,#04101977,#041019aa);backdrop-filter:blur(2px)}
.menu-ui .overlay.hidden,.menu-ui .overlay [hidden]{display:none!important}
.menu-ui .overlay :is(button,a,input,select,summary):focus-visible{outline:3px solid #8aefe0!important;outline-offset:3px}
.menu-ui .overlay :is(button,select,input,summary){touch-action:manipulation}
.menu-ui .overlay select,.menu-ui .overlay input:not([type=checkbox]):not([type=range]){min-height:44px;border:1px solid #46636c;background:#081b25;color:#e6efe7;padding:10px 12px;font:14px var(--menu-font);border-radius:3px;max-width:100%}
.menu-ui .overlay select{width:100%}
.menu-ui .overlay .secondary{min-height:44px;padding:11px 16px;font:700 13px/1.4 var(--menu-font)!important;letter-spacing:.35px;background:#192f39;border-color:#405d66;border-radius:3px}
.menu-ui .overlay .primary{border-radius:3px;box-shadow:0 3px 0 #97773d;letter-spacing:.7px;line-height:1.4;transform:none;transition:background .1s}
.menu-ui .overlay .tool{font:700 12px/1.5 var(--menu-font);min-height:44px}
.menu-ui .overlay .text-button{font-size:13px;letter-spacing:.2px;min-height:44px}
.menu-ui .overlay p{font-family:var(--menu-font);font-size:14px;line-height:1.65}
.menu-ui #titleOverlay .title-card{width:1040px!important;max-width:100%;max-height:100%;padding:28px 32px 18px!important;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;text-align:left;transform:none!important;border:1px solid #5b756d;box-shadow:0 0 0 5px #0817209c,0 20px 85px #0006;background:linear-gradient(125deg,#172c35fa,#0c1c27fc 65%);scrollbar-width:thin;scrollbar-color:#526c6d #0b1c25}
.menu-ui #titleOverlay .title-card:before,.menu-ui #titleOverlay .title-card:after{display:none}
.menu-mast{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:24px}
.menu-brand-line{display:flex;align-items:center;gap:9px;font:bold 12px/1.5 var(--menu-font);letter-spacing:2px;color:#95d9c9}
.menu-brand-line:before{content:'';display:block;width:8px;height:8px;background:var(--yellow);box-shadow:4px 4px 0 #8a6c38}
.menu-ui #titleOverlay h1{font:900 48px/.98 var(--display);letter-spacing:-1px;color:var(--yellow);margin:12px 0 10px;text-shadow:2px 3px 0 #6e522c}
.menu-tagline{color:#adbec0;font:14px/1.6 var(--menu-font);margin:0}
.menu-best{border:1px solid #3a514e;border-top:2px solid #c4ae65;padding:12px 16px;min-width:152px;text-align:right;background:#0d2029;flex-shrink:0}
.menu-best span{display:block;color:#91aaa9;font-size:11px;letter-spacing:1.4px;margin-bottom:7px}
.menu-best b{font:700 19px var(--menu-font);color:var(--yellow);font-variant-numeric:tabular-nums}
.menu-section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;min-height:24px}
.menu-section-head h2{font:700 12px/1.5 var(--menu-font);color:#bdcdc8;letter-spacing:1.7px;margin:0}
.menu-section-head h2 span{color:#68878a;margin-right:9px}
.menu-ui #titleMap{font-size:12px;min-height:24px;padding:0;line-height:1.5;letter-spacing:.3px;text-decoration:none}
.menu-ui #titleMap:hover{text-decoration:underline;text-underline-offset:4px}
.menu-mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.menu-ui #titleOverlay .menu-mode{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;width:100%;min-height:154px;margin:0!important;padding:18px 22px!important;gap:12px;text-align:left;overflow:hidden;border:1px solid #679d92;border-radius:3px;background:linear-gradient(120deg,#203c40,#132d37);color:#dcf4e8;box-shadow:0 3px 0 #08141b;font:14px var(--menu-font);letter-spacing:0;transition:background .15s,transform .15s,border-color .15s}
.menu-ui #titleOverlay .menu-mode:hover{transform:translateY(-2px);border-color:#9cf3d7;background:#23444a}
.menu-ui #titleOverlay .menu-mode--primary{background:linear-gradient(110deg,#f4cf61,#f7d879);color:#17262c;border-color:#ffe9ac;box-shadow:0 3px 0 #a07c3f}
.menu-ui #titleOverlay .menu-mode--primary:hover{background:#ffe395;border-color:#fff2ca}
.menu-mode-top{position:relative;z-index:1;display:block}
.menu-mode-kicker{display:block;font:700 11px/1.4 var(--menu-font);letter-spacing:1.8px;opacity:.8;margin-bottom:9px}
.menu-mode-title{display:block;font:900 28px/1.1 var(--display);letter-spacing:.3px}
.menu-ui #titleOverlay .menu-mode small{display:block;font:14px/1.5 var(--menu-font);letter-spacing:0;margin-top:7px;max-width:90%}
.menu-mode-action{display:flex;align-items:center;gap:10px;font:700 12px/1.4 var(--menu-font);letter-spacing:.7px}
.menu-mode-action svg{width:17px;height:17px}
.menu-mode-art{position:absolute;right:18px;top:23px;opacity:.16;pointer-events:none}
.menu-mode-art svg{width:82px;height:82px;stroke-width:1.1}
.menu-featured{margin-top:25px;padding-top:20px;border-top:1px solid #35505a}
.menu-section-note{color:#91aaa9;font:12px/1.4 var(--menu-font);margin:0}
.menu-theme-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.menu-ui #titleOverlay .menu-theme{--theme:#92bd85;position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:12px;min-height:153px;width:100%;margin:0!important;padding:15px 14px!important;text-align:left;border:1px solid #365059!important;border-top:2px solid var(--theme)!important;border-radius:3px;background:#10242e!important;color:#e5ece4!important;font:14px var(--menu-font)!important;letter-spacing:0!important;transition:background .15s,border-color .15s,transform .15s}
.menu-ui #titleOverlay .menu-theme:hover{background:#1a333d!important;border-color:var(--theme)!important;transform:translateY(-2px);box-shadow:none}
.menu-theme-symbol{display:flex;align-items:center;justify-content:space-between;width:100%;color:var(--theme)}
.menu-theme-symbol svg{width:28px;height:28px;stroke-width:1.5}
.menu-theme-index{font:12px var(--menu-font);opacity:.65}
.menu-theme-name{display:block;font:700 14px/1.3 var(--menu-font);letter-spacing:0}
.menu-theme-kind{display:block;font:12px/1.5 var(--menu-font);color:#9cb6bb;margin-top:5px}
.menu-theme-open{font:700 11px/1.5 var(--menu-font);letter-spacing:.4px;color:var(--theme)}
.menu-utility-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding-top:20px;margin-top:21px;border-top:1px solid #35505a}
.menu-ui #titleOverlay .menu-utility{display:flex;align-items:center;gap:10px;text-align:left;min-height:49px;padding:8px 10px;border:1px solid transparent;background:transparent;color:#bdcfd0;font:700 13px/1.3 var(--menu-font)!important;letter-spacing:0!important;margin:0!important;width:100%;border-radius:3px}
.menu-ui #titleOverlay .menu-utility:hover{background:#19323b;border-color:#375861;color:#dcfff1}
.menu-utility svg{width:21px;height:21px;color:#83bfbc}
.menu-utility small{display:block;color:#8ca6ac;font:12px/1.5 var(--menu-font);margin-top:3px}
.menu-title-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:9px;padding-top:8px}
.menu-ui #titleOverlay .menu-title-foot .text-button{color:#8da7a9;font-size:12px;min-height:36px;text-decoration:none;padding:7px 0;margin:0;width:auto;border:0;background:none}
.menu-ui #titleOverlay .menu-title-foot .text-button:hover{color:var(--yellow)}
.menu-ui .policy-links{display:flex;gap:16px;margin:0;font-size:11px;letter-spacing:.4px}
.menu-ui .policy-links a{display:inline-flex;align-items:center;min-height:36px;color:#89a1a7;text-underline-offset:4px}
/* Shared dialog structure: fixed header and actions, one scroll area. */
.menu-ui .overlay .menu-dialog{display:flex;flex-direction:column;min-height:0;max-width:100%;max-height:100%;width:780px;overflow:hidden;padding:0!important;text-align:left;border:1px solid #4c6b70;border-top:2px solid var(--menu-accent);border-radius:4px;background:linear-gradient(125deg,#142933,#0c1e29);box-shadow:0 16px 70px #0007}
.menu-header{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:22px 26px 19px;border-bottom:1px solid #304b56;flex:none;background:#132a34}
.menu-header>div{min-width:0}
.menu-ui .menu-header .card-eyebrow{color:#8dbab4;font:700 11px/1.5 var(--menu-font)!important;letter-spacing:1.5px;margin:0 0 9px!important}
.menu-ui .menu-header h2{color:#f3d477;font:900 32px/1.1 var(--display)!important;letter-spacing:.2px!important;margin:0!important}
.menu-ui .menu-header p{color:#9fb8bd;font:13px/1.6 var(--menu-font)!important;margin:9px 0 0!important;max-width:560px}
.menu-header>button{flex:none;margin:0!important;min-width:74px}
.menu-body{padding:24px 26px;overflow:auto;min-height:0;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#56787a #0a1d27}
.menu-body>p:first-child{margin-top:0}
.menu-footer{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:17px 26px 20px;border-top:1px solid #304b56;flex:none;background:#10252f}
.menu-footer .primary{width:auto;min-width:200px}
.menu-ui .menu-footer p{color:#9bb4b8;font:13px/1.5 var(--menu-font)!important;margin:0!important}
.menu-footer .secondary{margin:0!important}
.menu-tabs{display:flex;gap:5px;padding:12px 26px 0;flex:none;background:#132a34;border-bottom:1px solid #304b56}
.menu-tabs button{position:relative;min-height:44px;padding:10px 17px;border:0;border-bottom:3px solid transparent;background:transparent;color:#9fb8bd;font:700 13px var(--menu-font);letter-spacing:.3px}
.menu-tabs button[aria-selected=true]{color:#d9eee5;border-bottom-color:var(--yellow);background:#1b343e}
.menu-tabs button:hover{color:#fff}
.menu-ui .menu-body .small-print{font-size:13px!important;line-height:1.65!important;color:#99b1b8!important}
.menu-panel-title{font:700 12px/1.4 var(--menu-font);letter-spacing:1.3px;color:#93b9b9;margin:0 0 15px}
/* Theme guides. */
.menu-ui .theme-dialog{--menu-accent:var(--theme);width:800px!important}
.theme-intro{display:flex;gap:18px;align-items:center;padding:18px;background:#0a1d27;border:1px solid #314c55;margin-bottom:21px}
.theme-intro>svg{width:48px;height:48px;stroke:var(--theme);flex:none;stroke-width:1.3}
.menu-ui .theme-intro p{margin:0!important;color:#c3d4d3;font-size:14px!important;line-height:1.7}
.theme-rule-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.theme-rule{padding:16px;border:1px solid #314b56;background:#112730}
.theme-rule-number{font:700 12px var(--menu-font);color:var(--theme)}
.theme-rule h3{font:700 13px/1.5 var(--menu-font);margin:12px 0 8px;color:#e3ece3}
.menu-ui .theme-rule p{font-size:13px!important;color:#a7bdc2;margin:0!important}
.menu-details{margin-top:20px;border-top:1px solid #35515a;padding-top:4px}
.menu-details summary{min-height:44px;padding:13px 0;cursor:pointer;color:#b6d2ce;font:700 13px/1.5 var(--menu-font)}
.menu-details p{color:#adc3c8;font-size:13px!important;margin:4px 0 12px}
.menu-details summary::marker{color:var(--cyan)}
/* Pause menu and settings. */
.menu-ui #pauseOverlay .menu-dialog{width:760px}
.menu-pause-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
.menu-action-list{display:flex;flex-direction:column;gap:9px}
.menu-ui .menu-action-list>button{width:100%;margin:0!important;text-align:left;display:flex;align-items:center;justify-content:space-between;padding:13px 16px}
.menu-action-list>button::after{content:'→';opacity:.5}
.menu-run-aside{border:1px solid #34505a;background:#0b202a;padding:18px}
.menu-run-score{font:700 26px var(--menu-font);color:var(--yellow);margin:3px 0 12px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.menu-run-meta{font:13px/1.8 var(--menu-font);color:#b0c8c9}
.menu-ui #pauseOverlay .run-boosts{margin:16px 0 0;padding-top:15px;line-height:1.8;border-color:#34505a}
.menu-ui #pauseOverlay .run-boosts h3{margin:0 0 8px;font-size:12px}
.menu-ui #pauseOverlay .run-boosts p{font-size:13px!important;line-height:1.65!important;margin:8px 0!important;color:#99b1b5}
.menu-pause-more{margin:12px 0 0}
.menu-pause-more button{width:100%;margin:6px 0!important}
.menu-pause-exit{display:flex;gap:8px;flex-wrap:wrap}
.menu-ui #menuSettingsOverlay .menu-dialog{width:650px}
.menu-ui #menuSettingsOverlay .menu-body{height:350px;min-height:0}
.menu-ui #menuSettingsOverlay .settings{display:flex;align-items:center;gap:18px;min-height:61px;padding:9px 0;border-bottom:1px solid #2d4852;margin:0!important;letter-spacing:.15px;font-size:13px!important}
.menu-ui #menuSettingsOverlay label{font:700 13px/1.5 var(--menu-font);color:#bdd0d0}
.menu-ui #menuSettingsOverlay input[type=range]{width:160px;min-width:80px;max-width:40%;accent-color:var(--cyan)}
.menu-ui #menuSettingsOverlay input[type=checkbox]{width:23px;height:23px;accent-color:var(--cyan)}
.menu-ui #menuSettingsOverlay output{min-width:39px;color:var(--yellow);font:13px var(--menu-font);text-align:right;font-variant-numeric:tabular-nums}
.menu-ui #menuSettingsOverlay .pause-tools{margin:17px 0 0;padding:0;border:0;justify-content:flex-start}
.menu-ui #menuSettingsOverlay .touch-setting{display:none}
.menu-ui.touch-mode #menuSettingsOverlay .touch-setting{display:flex}
.menu-settings-note{color:#9fb7bb;font:13px/1.7 var(--menu-font);margin:18px 0 0}
.menu-perk-help{display:grid;gap:12px;list-style:none;padding:0;margin:0}.menu-perk-help b{display:block;color:#dbebe1;font-size:13px}.menu-perk-help li{font:14px/1.6 var(--menu-font)}
.menu-key-table{display:grid;grid-template-columns:108px 1fr;gap:0;font:14px/1.7 var(--menu-font);margin:0}
.menu-key-table dt,.menu-key-table dd{padding:12px 0;border-bottom:1px solid #2d4852;margin:0}
.menu-key-table dt{color:#7fe0ce;font-weight:bold}
.menu-key-table dd{color:#c1d1d0}
.menu-key-table .key{min-width:24px;display:inline-block;margin:1px 0 3px}
.menu-ui #howOverlay .menu-dialog{width:820px}
.menu-ui #howOverlay .how-grid{grid-template-columns:145px 1fr;gap:0;margin:0;font:14px/1.75 var(--menu-font)!important}
.menu-ui #howOverlay .how-grid dt,.menu-ui #howOverlay .how-grid dd{padding:13px 0;border-bottom:1px solid #304b56}
.menu-ui #howOverlay .how-grid dt{font-size:13px;padding-right:16px;color:#80d7c8}
.menu-ui #howOverlay .how-grid dd{color:#c0d1cf}
.menu-ui #howOverlay .how-goal{font-size:14px!important;background:#15332f;border-color:#44665c;padding:14px;margin:0 0 18px}
/* Playtest circuit: one main path, with optional secret clues per level. */
.menu-ui #mapOverlay .menu-dialog{width:1080px}
.menu-ui #mapOverlay .map-head{margin:0;position:static}
.menu-ui .map-layout{grid-template-columns:minmax(0,1fr) 300px;gap:24px}
.menu-ui .map-name{font-size:17px}.menu-ui .compact-map .map-name{font:700 16px var(--menu-font);letter-spacing:0}.menu-ui .compact-map .map-status{font:600 11px var(--menu-font);letter-spacing:0}
.menu-ui .map-key{font-size:11px;gap:12px;margin:14px 0 0}
.menu-ui .map-detail p{font-size:14px;line-height:1.65}.menu-ui .map-secret span{font:13px/1.6 var(--menu-font)}.menu-ui .map-secret strong{font:700 12px/1.6 var(--menu-font)}.menu-ui .map-link:not(.used){stroke:#89a7ad;opacity:.7}.menu-ui .map-detail p.map-spawn{font-size:12px}
.menu-ui .map-instruction,.menu-ui .map-trail{font-size:12px;line-height:1.65}
.menu-map-picker{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 16px;align-items:center;margin:0;padding:18px 26px;flex:none;border-bottom:1px solid var(--menu-border)}
.menu-map-picker label{font:700 12px var(--menu-font);color:#a6c4c4;letter-spacing:.7px}
.menu-ui .menu-map-picker p{grid-column:2;margin:0;color:var(--menu-muted);font-size:12px}
.menu-map-exits{border-top:1px solid var(--menu-border);margin-top:20px;padding-top:18px;display:grid;gap:8px}
.menu-map-exits h3{margin:0 0 4px}.menu-ui .menu-map-exits button{display:flex;align-items:center;gap:10px;text-align:left;width:100%;font-size:12px!important;margin:0}
.menu-map-exits button span:first-child{font:700 10px var(--mono);color:#86d8c8;min-width:35px}.menu-map-exits button span:last-child{margin-left:auto}
/* Records: stats first, account setup in its own section. */
.menu-ui #recordsOverlay .menu-dialog{width:960px}
.menu-ui #recordsOverlay .records-head{margin:0}
.menu-ui #recordsOverlay .record-nav{flex:none;display:flex;margin:0;padding:10px 26px 0;gap:6px;flex-wrap:wrap;background:#132a34;border-bottom:1px solid var(--menu-border)}
.menu-ui #recordsOverlay .record-nav button{flex:1;min-height:44px;margin:0;padding:10px 12px;font:700 12px var(--menu-font);letter-spacing:.3px;border:0;border-bottom:3px solid transparent;background:transparent;color:#aec5c8}
.menu-ui #recordsOverlay .record-nav button[aria-pressed=true]{color:#ffe39a;border-bottom-color:var(--yellow);background:#20363c}
.menu-ui #recordsOverlay .record-nav button.menu-needs-attention{box-shadow:inset 0 2px #e7ac83}
.menu-ui #recordsOverlay .record-hero{margin:0 0 22px;gap:12px}.menu-ui #recordsOverlay .record-hero span{font:700 11px var(--menu-font);letter-spacing:.6px}
.menu-record-groups{display:grid;grid-template-columns:1fr 1fr;gap:20px 26px}
.menu-record-groups>section{padding:18px;border:1px solid var(--menu-border);background:#0c222c;min-width:0}
.menu-record-groups .menu-panel-title{margin-bottom:12px;color:#8bd9c8}
.menu-ui #recordsOverlay .record-stat-list{display:block;font:14px/1.6 var(--menu-font);margin:0}
.menu-ui #recordsOverlay .record-stat-list>div{display:flex;justify-content:space-between;gap:14px;padding:7px 0;border-bottom:1px solid #29434c}
.menu-ui #recordsOverlay .record-stat-list dt,.menu-ui #recordsOverlay .record-stat-list dd{font-size:inherit}.menu-ui #recordsOverlay .record-stat-list>div:last-child{border:0}.menu-ui #recordsOverlay .record-stat-list dd{margin:0;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.menu-ui #recordsOverlay .record-account{margin:0;padding:20px;background:#0b202a;border:1px solid var(--menu-border);align-items:center;flex-wrap:wrap}
.menu-ui #recordsOverlay .record-account p{font-size:14px!important;max-width:540px}.menu-ui #recordsOverlay .record-account>div{flex:1 1 100%}
.menu-ui #recordsOverlay .record-profile{margin-top:20px;gap:18px;padding:20px;background:#132c35;border-color:var(--menu-border)}
.menu-ui #recordsOverlay .record-profile label{font:14px/1.6 var(--menu-font)}.menu-ui #recordsOverlay .record-profile input[type=checkbox]{width:22px;height:22px;flex:none}
.menu-ui #recordsOverlay .policy-links{margin-top:12px;justify-content:flex-start}
.menu-ui .menu-record-status{padding-top:13px;padding-bottom:13px}.menu-ui .menu-record-status p{font-size:12px!important}
.menu-ui .record-board-tools{align-items:flex-end;gap:16px}.menu-ui .record-board-tools label{font:700 12px var(--menu-font);color:#a7c4c6}.menu-ui .record-board-tools select{margin-top:8px}
.menu-ui #recordBoardStatus{padding:15px 18px;border-left:3px solid #7ccdbb;background:#112d33;margin:20px 0;font-size:14px}.menu-ui #recordBoardStatus:empty{display:none}
.menu-ui .record-table{font:14px/1.5 var(--menu-font)}.menu-ui .record-table th{font-size:11px;letter-spacing:.6px}.menu-ui .record-table th,.menu-ui .record-table td{padding:13px 10px}
.menu-ui .record-prize h3,.menu-ui .record-achievement h3{font:700 14px/1.4 var(--menu-font)}.menu-ui .record-prize p,.menu-ui .record-achievement p{font-size:13px}.menu-ui .record-prize strong,.menu-ui .record-achievement strong,.menu-ui .prize-tag{font:700 11px/1.5 var(--menu-font)}
/* Co-op: shared identity, distinct host/join choices, then a connected party. */
.menu-ui #coopOverlay .menu-dialog{width:900px}.menu-ui #coopOverlay .coop-top{margin:0}
.menu-coop-name{display:grid;grid-template-columns:180px minmax(0,1fr);gap:8px 18px;align-items:center;margin-bottom:24px}
.menu-ui .menu-coop-name .coop-label{margin:0}.menu-ui .menu-coop-name p{grid-column:2;margin:0}
.menu-coop-options{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.menu-coop-option{display:flex;flex-direction:column;align-items:stretch;padding:22px;border:1px solid var(--menu-border);background:#0c222c;min-width:0}
.menu-coop-option h3{font:900 25px/1.1 var(--display);color:var(--yellow);margin:0 0 8px}
.menu-ui .menu-coop-option>p{margin:0 0 20px;font-size:14px;color:#afc5c7}
.menu-ui #coopOverlay .coop-label{font:700 12px/1.5 var(--menu-font);letter-spacing:.5px;color:#b6cdce}
.menu-ui #coopOverlay #coopRouteMode{min-height:46px;margin-bottom:0;font-size:13px}
.menu-ui #coopOverlay #coopRouteNote{font:13px/1.6 var(--menu-font);color:#a4c7c0;margin:8px 0 18px}
.menu-ui #coopOverlay #coopHost{margin:auto 0 0;width:100%}.menu-ui #coopOverlay .coop-join{display:flex;flex-wrap:wrap;gap:12px}.menu-ui #coopOverlay #coopCode{width:100%;flex:1 1 100%;text-align:center;letter-spacing:3px}.menu-ui #coopOverlay #coopJoin{width:100%;margin:0}
.menu-ui #coopOverlay #coopNetwork{margin-top:10px}.menu-ui #coopOverlay #coopNetwork summary{font:700 13px/1.5 var(--menu-font);min-height:44px;padding:12px 0}
.menu-ui #coopOverlay .coop-scale{max-width:440px;margin:0 0 16px}.menu-ui .menu-coop-rules p{font-size:14px!important}.menu-ui #coopOverlay #coopStatus{font:13px/1.6 var(--menu-font);margin:0;min-height:0}
.menu-coop-room-settings{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:22px 0 10px;padding-top:20px;border-top:1px solid var(--menu-border)}
.menu-coop-room-settings .coop-perk-choice{margin:0}.menu-ui #coopOverlay .coop-room-code{margin:0 0 20px}.menu-ui #coopOverlay .coop-seats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.menu-ui #coopOverlay .coop-seat{font-family:var(--menu-font);min-width:0}.menu-ui #coopOverlay .coop-seat-perk{font:12px/1.5 var(--menu-font)}
.menu-coop-room-actions{display:flex;gap:12px;align-items:center}.menu-ui #coopOverlay .menu-coop-room-actions>button{flex:1;margin:0;width:auto}
/* Pre-run choices share the same frame, readable cards and fixed timers. */
.menu-ui #perkOverlay .menu-dialog{width:920px;text-align:left}.menu-ui #perkOverlay .perk-grid{gap:14px;margin:0}
.menu-ui #perkOverlay .perk-choice{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;min-height:208px;border-radius:3px;padding:22px 18px;background:#0d232d}
.menu-ui #perkOverlay .perk-choice:hover{background:#1d383d;border-color:var(--yellow)}
.menu-choice-kicker{display:block;font:700 11px/1.5 var(--menu-font);letter-spacing:.7px;color:#8fbbb5;margin:0 0 20px}
.menu-ui #perkOverlay .perk-choice b{font:900 25px/1.15 var(--display);color:var(--yellow);margin-bottom:12px}
.menu-ui #perkOverlay .perk-choice span{font:14px/1.65 var(--menu-font);color:#c0d4cf}.menu-ui #perkOverlay .perk-choice strong{display:none}
.menu-ui #perkOverlay .perk-countdown{margin:0;border:0;background:none;padding:0;font:700 12px/1.5 var(--mono);letter-spacing:0}
.menu-ui #gClassOverlay .menu-dialog{width:820px;padding:0!important;text-align:left}.menu-ui #gClassOverlay .gclass-grid{gap:14px;margin:0;grid-template-columns:repeat(2,minmax(0,1fr))}
.menu-ui #gClassOverlay .gclass-grid button{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;min-height:170px;padding:20px;border-radius:3px;border-color:#3c5a63;border-top:2px solid var(--hero);background:#0d232d;text-align:left}
.menu-ui #gClassOverlay .gclass-grid button:hover{border-color:var(--hero);background:#1b343d}.menu-ui #gClassOverlay .gclass-grid b{font:900 29px/1.1 var(--display);color:var(--hero)}
.menu-ui #gClassOverlay .gclass-grid strong{font:700 13px/1.5 var(--menu-font);margin:7px 0;color:#e2eadf}.menu-ui #gClassOverlay .gclass-grid span{font:14px/1.55 var(--menu-font);color:#b7cdcc}
.menu-ui #gClassOverlay .menu-choice-kicker{margin-bottom:12px}.menu-ui #gClassOverlay #gClassStatus{font:13px/1.6 var(--menu-font)!important;margin:0!important;color:#b3ccca}.menu-ui #gClassTimer{font:700 12px/1.5 var(--mono);flex:none}
/* Results keep the next action separate from the run summary. */
.menu-ui #endOverlay .menu-dialog{width:680px}.menu-ui #endOverlay .menu-header h2{font-size:36px!important}
.menu-result-score{padding:4px 0 22px;text-align:center}.menu-result-score>span{font:700 12px var(--menu-font);letter-spacing:1.5px;color:#9abdb7}
.menu-ui #endOverlay .result-total{font:900 62px/1.2 var(--display);margin:8px 0 0;color:var(--yellow);overflow-wrap:anywhere}
.menu-ui #endOverlay .result-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 18px}.menu-ui #endOverlay .result-stats>div{padding:16px 8px;background:#0c222c;border:1px solid var(--menu-border)}
.menu-ui #endOverlay .result-stats b{font:700 22px/1.4 var(--mono);color:#d9eee0}.menu-ui #endOverlay .result-stats span{font:700 11px/1.6 var(--menu-font);letter-spacing:.6px}
.menu-ui #endOverlay .result-line{font:12px/1.6 var(--menu-font);margin:0 0 14px;gap:16px}.menu-ui #endOverlay .result-line b{font:700 13px/1.5 var(--menu-font);text-align:right}
.menu-ui #endOverlay #endNote{font:13px/1.6 var(--menu-font);text-align:center;margin:0;color:#b0c7c6}
.menu-ui .menu-result-footer{display:block}.menu-result-actions,.menu-end-links{display:flex;gap:12px}.menu-ui .menu-result-actions>button,.menu-ui .menu-end-links>button{flex:1;width:auto;min-width:0;margin:0!important}
.menu-end-links{margin-top:12px}.menu-ui .menu-end-links button{font-size:12px!important}.menu-result-more{margin-top:18px}.menu-result-more summary{min-height:36px;padding:8px 0}.menu-ui #endOverlay #devEnd{margin:4px 0 0;width:100%}
.menu-ui #endOverlay #coopEndLeave{margin-top:16px;width:100%}
.menu-ui #menuConfirmOverlay .menu-dialog{width:540px;--menu-accent:#e9b184}.menu-ui #menuConfirmOverlay .menu-header h2{font-size:29px!important}
.menu-ui #menuConfirmOverlay .menu-body p{font:14px/1.8 var(--menu-font)!important;color:#becfce;margin:0}.menu-ui #menuConfirmOverlay .menu-footer{justify-content:flex-end}
/* Developer tools: grouped launch presets and one section selector on small screens. */
.menu-ui #devOverlay .dev-shell{border-top:2px solid #dcba78;border-radius:4px;background:#102630;font-family:var(--menu-font)}
.menu-ui #devOverlay .dev-head{background:#132a34}.menu-ui #devOverlay .dev-head h2{font-size:32px;letter-spacing:0}.menu-ui #devOverlay .dev-head p{font-size:12px}
.menu-ui #devOverlay .dev-sidebar{width:220px}.menu-ui #devOverlay .dev-sidebar button{font:600 13px/1.4 var(--menu-font);padding:10px;min-height:42px}.menu-ui #devOverlay .dev-sidebar-note{font:12px/1.6 var(--menu-font);padding:16px 10px 0}
.menu-ui #devOverlay .dev-shell button{font-family:var(--menu-font);font-size:12px;letter-spacing:.2px;min-height:44px}.menu-ui #devOverlay .dev-shell label{font-size:14px}
.menu-ui #devOverlay .dev-shell h3,.menu-ui #devOverlay .dev-group>summary{font:700 14px/1.5 var(--menu-font)}
.menu-ui #devOverlay .dev-field label small{font-size:11px;color:#9bb9be}.menu-ui #devOverlay .dev-help{font:12px/1.6 var(--menu-font);color:#9bb9be}.menu-ui #devOverlay .dev-shell p{font-family:var(--menu-font);font-size:13px;color:#a6c0c3}
.menu-ui #devOverlay .dev-reset{font-size:11px;min-height:36px}.menu-ui #devOverlay .dev-status-row{font-size:12px}.menu-ui #devOverlay .dev-number-note{font-size:11px}
.menu-dev-presets{display:grid;gap:20px;margin-bottom:24px}.menu-ui #devOverlay .menu-dev-presets h3{font:700 11px var(--menu-font);letter-spacing:1px;color:#8bc9bc;margin:0 0 10px}
.menu-dev-preset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.menu-ui #devOverlay .menu-dev-preset-grid button{padding:12px 10px;text-align:left;border-left:2px solid #72b7a9;background:#142e37;font-size:12px}
.menu-dev-section{display:none;padding:12px 16px;border-bottom:1px solid var(--menu-border);gap:12px;align-items:center}.menu-dev-section label{white-space:nowrap;font:700 11px var(--menu-font)!important;color:#a4c6c4}
@media(min-width:901px) and (max-height:780px){
 .menu-ui #titleOverlay .title-card{padding:22px 28px 12px!important}.menu-mast{margin-bottom:17px}.menu-ui #titleOverlay h1{font-size:43px;margin-top:10px}.menu-ui #titleOverlay .menu-mode{min-height:140px;padding:16px 20px!important}.menu-featured{margin-top:19px;padding-top:16px}.menu-ui #titleOverlay .menu-theme{min-height:143px;padding:13px!important}.menu-utility-grid{margin-top:17px;padding-top:13px}.menu-title-foot{margin-top:5px;padding-top:2px}
}
@media(max-width:900px){.menu-theme-grid{gap:8px}.menu-ui #titleOverlay .title-card{padding:24px!important}.menu-ui #titleOverlay .menu-theme{padding:12px 10px!important}.menu-theme-name{font-size:14px}.menu-utility-grid{gap:5px}.menu-ui #titleOverlay .menu-utility{font-size:12px!important;padding:8px 5px;gap:7px}.menu-ui #titleOverlay h1{font-size:43px}.menu-ui .map-layout{grid-template-columns:minmax(0,1fr) 270px}}
@media(max-width:700px){
 .menu-ui .overlay{padding:calc(12px + var(--safe-top)) calc(12px + var(--safe-right)) calc(12px + var(--safe-bottom)) calc(12px + var(--safe-left))}.menu-ui #titleOverlay .title-card{padding:21px 18px 12px!important}.menu-mast{margin-bottom:22px;gap:12px}.menu-ui #titleOverlay h1{font-size:36px}.menu-brand-line{font-size:11px;letter-spacing:1px}.menu-tagline{font-size:13px}.menu-best{min-width:110px;padding:10px}.menu-best b{font-size:16px}.menu-best span{font-size:11px}.menu-mode-grid{gap:10px}.menu-ui #titleOverlay .menu-mode{min-height:152px;padding:16px!important}.menu-mode-title{font-size:23px}.menu-ui #titleOverlay .menu-mode small{font-size:13px;max-width:100%}.menu-mode-art{right:5px}.menu-mode-art svg{width:52px;height:52px}.menu-mode-kicker{font-size:11px;letter-spacing:1.1px}.menu-featured{margin-top:23px;padding-top:18px}.menu-theme-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.menu-ui #titleOverlay .menu-theme{min-height:139px;padding:13px!important}.menu-theme-name{font-size:14px}.menu-section-head{flex-wrap:wrap;gap:6px}.menu-utility-grid{grid-template-columns:1fr 1fr;gap:5px}.menu-ui #titleOverlay .menu-utility{font-size:13px!important;min-height:48px}.menu-title-foot{margin-top:8px}
 .menu-header{padding:18px 20px 16px;gap:12px}.menu-ui .menu-header h2{font-size:28px!important}.menu-body{padding:20px}.menu-footer{padding:16px 20px 18px;gap:12px}.menu-tabs{padding:8px 15px 0;overflow-x:auto}.menu-tabs button{padding:10px 13px;font-size:12px;white-space:nowrap}.menu-ui .map-layout{grid-template-columns:1fr}.menu-ui .map-detail{border-top:1px solid #35525b;padding-top:15px}.menu-ui .map-head{position:static}.menu-ui #coopOverlay .coop-grid{grid-template-columns:1fr;gap:23px}.menu-ui #coopOverlay .coop-info{padding:0;border:0}.menu-ui #coopOverlay .coop-info>p{display:none}.menu-ui #coopOverlay .coop-scale{margin-top:12px}.theme-rule-grid{gap:9px}.theme-rule{padding:12px}.menu-ui .theme-rule p{font-size:13px!important}.menu-ui #perkOverlay .perk-choice{min-height:110px}.menu-ui #perkOverlay .perk-choice b{font-size:23px;margin-bottom:8px}.menu-ui #perkOverlay .perk-grid{grid-template-columns:1fr}
}
@media(max-width:480px){
 .menu-mast{display:block;margin-bottom:19px}.menu-ui #titleOverlay h1{font-size:34px;margin:12px 0 9px}.menu-best{display:none}.menu-title-foot{flex-wrap:wrap}.menu-ui #titleOverlay .menu-mode{min-height:160px;padding:14px 12px!important}.menu-mode-title{font-size:21px}.menu-ui #titleOverlay .menu-mode small{font-size:13px}.menu-mode-kicker{font-size:11px;letter-spacing:.6px}.menu-mode-action{font-size:11px;gap:5px}.menu-mode-art{display:none}.menu-section-head h2{font-size:11px;letter-spacing:1.2px}.menu-section-note{font-size:11px}.menu-theme-grid{grid-template-columns:1fr 1fr}.menu-ui #titleOverlay .menu-theme{min-height:127px;padding:12px!important;gap:9px}.menu-theme-symbol svg{width:24px;height:24px}.menu-theme-grid .menu-theme:last-child{grid-column:1/-1;display:grid!important;grid-template-columns:30px 1fr auto;align-items:center;min-height:69px!important}.menu-theme-grid .menu-theme:last-child .menu-theme-index{display:none}.menu-theme-grid .menu-theme:last-child .menu-theme-kind{margin-top:3px}.menu-featured{margin-top:21px;padding-top:17px}.menu-utility-grid{margin-top:17px;padding-top:13px}.menu-ui #titleOverlay .menu-utility{font-size:12px!important}.menu-utility small{font-size:11px}.menu-title-foot .policy-links{gap:13px}.menu-ui .menu-header h2{font-size:25px!important}.menu-header{padding:17px 17px 15px}.menu-header>button{min-width:64px;padding:9px 11px!important}.menu-header .card-eyebrow{font-size:11px!important}.menu-body{padding:17px}.menu-footer{padding:14px 17px 17px;flex-wrap:wrap}.menu-footer .primary{flex:1;min-width:160px}.menu-footer p{flex-basis:100%}.theme-rule-grid{grid-template-columns:1fr}.theme-rule{padding:13px 15px}.theme-rule h3{display:inline;margin-left:10px}.menu-ui .theme-rule p{margin-top:7px!important}.theme-intro{padding:13px;gap:12px;margin-bottom:16px}.theme-intro>svg{width:34px;height:34px}.menu-ui .theme-intro p{font-size:13px!important}.menu-pause-layout{grid-template-columns:1fr;gap:18px}.menu-run-aside{padding:15px}.menu-run-score{font-size:24px}.menu-pause-exit{width:100%}.menu-pause-exit button{flex:1}.menu-ui #menuSettingsOverlay .menu-body{height:310px;min-height:0}.menu-ui #menuSettingsOverlay .settings{gap:10px}.menu-ui #menuSettingsOverlay label{font-size:12px}.menu-ui #menuSettingsOverlay input[type=range]{width:102px}.menu-ui .overlay select,.menu-ui .overlay input:not([type=checkbox]):not([type=range]){font-size:16px}.menu-ui #howOverlay .how-grid{grid-template-columns:105px 1fr;font-size:13px!important}.menu-ui #howOverlay .how-grid dt{font-size:12px}.menu-key-table{grid-template-columns:82px 1fr;font-size:13px}.menu-ui #recordsOverlay .record-account{padding:12px}.menu-ui #recordsOverlay .record-hero{grid-template-columns:1fr 1fr}.menu-ui #menuConfirmOverlay .menu-footer{flex-wrap:nowrap}.menu-ui #menuConfirmOverlay .primary{min-width:0}.menu-ui #menuConfirmOverlay .menu-header h2{font-size:25px!important}
}
@media(max-height:500px) and (min-width:701px){.menu-ui .overlay{padding:10px 16px}.menu-header{padding:13px 20px}.menu-ui .menu-header h2{font-size:25px!important}.menu-ui .menu-header .card-eyebrow{margin-bottom:5px!important}.menu-body{padding:18px 20px}.menu-footer{padding:12px 20px 15px}.menu-ui #perkOverlay .perk-grid{grid-template-columns:repeat(3,1fr)}.menu-ui #perkOverlay .perk-choice{min-height:137px;padding:14px}.menu-ui #perkOverlay .perk-choice span{font-size:13px}.menu-ui #menuSettingsOverlay .menu-body{min-height:0}.menu-ui #menuSettingsOverlay .settings{min-height:53px}.menu-ui #titleOverlay .title-card{padding:20px 24px 12px!important}}
@media(prefers-reduced-motion:reduce){.menu-ui #titleOverlay button{transition:none!important;transform:none!important}}
/* Keep navigation controls compact inside the old modal base styles. */
.menu-ui .menu-header>button{width:auto!important;flex:0 0 auto}
.menu-ui .menu-header>div{flex:1 1 auto}
.menu-ui .menu-footer .secondary{width:auto}
.menu-ui .menu-pause-exit{flex-wrap:nowrap}
.menu-ui .menu-pause-exit>.secondary{width:auto;flex:0 1 auto}
.menu-ui #titleOverlay .menu-mode-top{width:100%}
@media(min-width:701px){.menu-ui #titleOverlay .menu-mode small{max-width:calc(100% - 66px)}}
@media(max-width:480px){.menu-ui .menu-pause-exit>.secondary{flex:1}}
@media(max-width:760px){
 .menu-ui #devOverlay .dev-sidebar{display:none}.menu-ui #devOverlay .menu-dev-section{display:flex}.menu-ui #devOverlay .dev-layout{flex-direction:column}.menu-ui #devOverlay .dev-footer-actions button{white-space:normal;line-height:1.35}.menu-ui #devOverlay .dev-status-row{max-height:none;overflow:visible}
}
@media(max-width:700px){
 .menu-map-picker{grid-template-columns:1fr;gap:8px;padding:14px 20px}.menu-ui .map-detail{grid-row:1;border-top:0;padding-top:0}.menu-ui .menu-map-picker p{grid-column:1}.menu-coop-name{grid-template-columns:1fr;gap:8px}.menu-ui .menu-coop-name p{grid-column:1}.menu-coop-options{gap:14px}.menu-coop-option{padding:18px}.menu-ui #recordsOverlay .record-nav{padding:8px 16px 0;gap:4px}.menu-ui #recordsOverlay .record-nav button{padding:10px;font-size:11px}.menu-record-groups{gap:14px}.menu-record-groups>section{padding:14px}.menu-ui #coopOverlay .coop-seats{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:480px){
 .menu-ui #titleOverlay .menu-mode small{font-size:13px}.menu-ui #titleOverlay .menu-mode{min-height:185px}.menu-theme-kind{font-size:12px}.menu-theme-open{font-size:11px}
 .menu-ui .menu-header .card-eyebrow{font-size:10px!important;letter-spacing:.8px}.menu-ui .menu-header p{font-size:13px!important}.menu-ui .menu-footer p{font-size:12px!important}
 .menu-ui #recordsOverlay .record-nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}.menu-ui #recordsOverlay .record-nav button{grid-column:span 2;padding:9px 3px;font-size:11px}.menu-ui #recordsOverlay .record-nav button:nth-last-child(-n+2){grid-column:span 3}.menu-record-groups{grid-template-columns:1fr}.menu-ui #recordsOverlay .record-hero{gap:10px}.menu-ui .record-board-tools{align-items:stretch;flex-direction:column}.menu-ui .record-board-tools button{align-self:flex-end}
 .menu-coop-options,.menu-coop-room-settings{grid-template-columns:1fr}.menu-coop-option{padding:18px}.menu-coop-room-settings{gap:18px}.menu-coop-room-actions{flex-wrap:wrap}.menu-ui #coopOverlay #coopRouteMode{font-size:14px}
 .menu-ui #perkOverlay .perk-choice{min-height:140px;padding:17px}.menu-ui #perkOverlay .perk-choice span{font-size:14px}.menu-choice-kicker{margin-bottom:10px}
 .menu-ui #gClassOverlay .gclass-grid{gap:10px}.menu-ui #gClassOverlay .gclass-grid button{padding:14px 11px;min-height:200px}.menu-ui #gClassOverlay .gclass-grid b{font-size:25px}.menu-ui #gClassOverlay .gclass-grid span{font-size:13px}.menu-ui #gClassOverlay .menu-choice-kicker{font-size:10px;letter-spacing:0}
 .menu-ui #endOverlay .menu-header h2{font-size:30px!important}.menu-ui #endOverlay .result-total{font-size:53px}.menu-ui #endOverlay .result-stats{gap:8px}.menu-ui #endOverlay .result-stats b{font-size:20px}.menu-ui #endOverlay .result-stats span{font-size:10px;letter-spacing:0}.menu-result-actions{flex-direction:column}.menu-ui #endOverlay .result-line{flex-wrap:wrap;gap:6px}
 .menu-dev-preset-grid{grid-template-columns:1fr 1fr}.menu-ui #devOverlay .dev-group-body{padding:15px}.menu-ui #devOverlay .dev-body{padding:14px}.menu-ui #devOverlay .dev-shell button{font-size:12px}
}
@media(max-height:500px) and (min-width:600px){
 .menu-ui .overlay{padding:8px 12px}.menu-header{padding:12px 18px}.menu-ui .menu-header h2{font-size:25px!important}.menu-ui .menu-header .card-eyebrow{margin-bottom:5px!important}.menu-body{padding:16px 18px}.menu-footer{padding:12px 18px;gap:12px}.menu-ui .menu-header p{margin-top:5px!important}.menu-ui .menu-footer p{font-size:12px!important}
 .menu-ui #gClassOverlay .gclass-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.menu-ui #gClassOverlay .gclass-grid button{padding:12px;min-height:170px}.menu-ui #gClassOverlay .gclass-grid b{font-size:24px}.menu-ui #gClassOverlay .gclass-grid span{font-size:13px}
 .menu-ui .menu-map-picker{padding:10px 18px;grid-template-columns:auto minmax(0,1fr)}.menu-ui .menu-map-picker p{grid-column:2;font-size:11px}
 .menu-ui #endOverlay .menu-body{display:grid;grid-template-columns:1fr 1fr;column-gap:20px;align-items:start}.menu-ui #endOverlay .result-total{font-size:46px}.menu-ui #endOverlay .result-stats{gap:8px;margin:0}.menu-ui #endOverlay .result-stats>div{padding:10px 5px}.menu-ui #endOverlay .result-stats b{font-size:18px}.menu-ui #endOverlay .result-line,.menu-ui #endOverlay #endNote,.menu-ui #endOverlay .menu-result-more{grid-column:1/-1}
 .menu-ui #devOverlay .menu-dev-section{padding:6px 12px}.menu-ui #devOverlay .dev-head{padding:8px 14px}.menu-ui #devOverlay .dev-head h2{font-size:24px}.menu-ui #devOverlay .dev-head p{font-size:11px}.menu-ui #devOverlay .dev-number-note{display:none}
}

`;
// SHOW_ASSETS_BEGIN — embedded by scripts/embed-show-assets.mjs; solo remains one offline file.
const SHOW_ASSETS={"stage":"assets/images/show/stage.webp","paper":"assets/images/show/paper.webp","menuLogo":"assets/images/show/menuLogo.webp","splashLogo":"assets/images/show/splashLogo.webp","font":"assets/images/show/font.ttf"};
const SHOW_ASSET_LICENSES={"Luckiest Guy":"\n                                 Apache License\n                           Version 2.0, January 2004\n                        http://www.apache.org/licenses/\n\n   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION\n\n   1. Definitions.\n\n      \"License\" shall mean the terms and conditions for use, reproduction,\n      and distribution as defined by Sections 1 through 9 of this document.\n\n      \"Licensor\" shall mean the copyright owner or entity authorized by\n      the copyright owner that is granting the License.\n\n      \"Legal Entity\" shall mean the union of the acting entity and all\n      other entities that control, are controlled by, or are under common\n      control with that entity. For the purposes of this definition,\n      \"control\" means (i) the power, direct or indirect, to cause the\n      direction or management of such entity, whether by contract or\n      otherwise, or (ii) ownership of fifty percent (50%) or more of the\n      outstanding shares, or (iii) beneficial ownership of such entity.\n\n      \"You\" (or \"Your\") shall mean an individual or Legal Entity\n      exercising permissions granted by this License.\n\n      \"Source\" form shall mean the preferred form for making modifications,\n      including but not limited to software source code, documentation\n      source, and configuration files.\n\n      \"Object\" form shall mean any form resulting from mechanical\n      transformation or translation of a Source form, including but\n      not limited to compiled object code, generated documentation,\n      and conversions to other media types.\n\n      \"Work\" shall mean the work of authorship, whether in Source or\n      Object form, made available under the License, as indicated by a\n      copyright notice that is included in or attached to the work\n      (an example is provided in the Appendix below).\n\n      \"Derivative Works\" shall mean any work, whether in Source or Object\n      form, that is based on (or derived from) the Work and for which the\n      editorial revisions, annotations, elaborations, or other modifications\n      represent, as a whole, an original work of authorship. For the purposes\n      of this License, Derivative Works shall not include works that remain\n      separable from, or merely link (or bind by name) to the interfaces of,\n      the Work and Derivative Works thereof.\n\n      \"Contribution\" shall mean any work of authorship, including\n      the original version of the Work and any modifications or additions\n      to that Work or Derivative Works thereof, that is intentionally\n      submitted to Licensor for inclusion in the Work by the copyright owner\n      or by an individual or Legal Entity authorized to submit on behalf of\n      the copyright owner. For the purposes of this definition, \"submitted\"\n      means any form of electronic, verbal, or written communication sent\n      to the Licensor or its representatives, including but not limited to\n      communication on electronic mailing lists, source code control systems,\n      and issue tracking systems that are managed by, or on behalf of, the\n      Licensor for the purpose of discussing and improving the Work, but\n      excluding communication that is conspicuously marked or otherwise\n      designated in writing by the copyright owner as \"Not a Contribution.\"\n\n      \"Contributor\" shall mean Licensor and any individual or Legal Entity\n      on behalf of whom a Contribution has been received by Licensor and\n      subsequently incorporated within the Work.\n\n   2. Grant of Copyright License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide, non-exclusive, no-charge, royalty-free, irrevocable\n      copyright license to reproduce, prepare Derivative Works of,\n      publicly display, publicly perform, sublicense, and distribute the\n      Work and such Derivative Works in Source or Object form.\n\n   3. Grant of Patent License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide, non-exclusive, no-charge, royalty-free, irrevocable\n      (except as stated in this section) patent license to make, have made,\n      use, offer to sell, sell, import, and otherwise transfer the Work,\n      where such license applies only to those patent claims licensable\n      by such Contributor that are necessarily infringed by their\n      Contribution(s) alone or by combination of their Contribution(s)\n      with the Work to which such Contribution(s) was submitted. If You\n      institute patent litigation against any entity (including a\n      cross-claim or counterclaim in a lawsuit) alleging that the Work\n      or a Contribution incorporated within the Work constitutes direct\n      or contributory patent infringement, then any patent licenses\n      granted to You under this License for that Work shall terminate\n      as of the date such litigation is filed.\n\n   4. Redistribution. You may reproduce and distribute copies of the\n      Work or Derivative Works thereof in any medium, with or without\n      modifications, and in Source or Object form, provided that You\n      meet the following conditions:\n\n      (a) You must give any other recipients of the Work or\n          Derivative Works a copy of this License; and\n\n      (b) You must cause any modified files to carry prominent notices\n          stating that You changed the files; and\n\n      (c) You must retain, in the Source form of any Derivative Works\n          that You distribute, all copyright, patent, trademark, and\n          attribution notices from the Source form of the Work,\n          excluding those notices that do not pertain to any part of\n          the Derivative Works; and\n\n      (d) If the Work includes a \"NOTICE\" text file as part of its\n          distribution, then any Derivative Works that You distribute must\n          include a readable copy of the attribution notices contained\n          within such NOTICE file, excluding those notices that do not\n          pertain to any part of the Derivative Works, in at least one\n          of the following places: within a NOTICE text file distributed\n          as part of the Derivative Works; within the Source form or\n          documentation, if provided along with the Derivative Works; or,\n          within a display generated by the Derivative Works, if and\n          wherever such third-party notices normally appear. The contents\n          of the NOTICE file are for informational purposes only and\n          do not modify the License. You may add Your own attribution\n          notices within Derivative Works that You distribute, alongside\n          or as an addendum to the NOTICE text from the Work, provided\n          that such additional attribution notices cannot be construed\n          as modifying the License.\n\n      You may add Your own copyright statement to Your modifications and\n      may provide additional or different license terms and conditions\n      for use, reproduction, or distribution of Your modifications, or\n      for any such Derivative Works as a whole, provided Your use,\n      reproduction, and distribution of the Work otherwise complies with\n      the conditions stated in this License.\n\n   5. Submission of Contributions. Unless You explicitly state otherwise,\n      any Contribution intentionally submitted for inclusion in the Work\n      by You to the Licensor shall be under the terms and conditions of\n      this License, without any additional terms or conditions.\n      Notwithstanding the above, nothing herein shall supersede or modify\n      the terms of any separate license agreement you may have executed\n      with Licensor regarding such Contributions.\n\n   6. Trademarks. This License does not grant permission to use the trade\n      names, trademarks, service marks, or product names of the Licensor,\n      except as required for reasonable and customary use in describing the\n      origin of the Work and reproducing the content of the NOTICE file.\n\n   7. Disclaimer of Warranty. Unless required by applicable law or\n      agreed to in writing, Licensor provides the Work (and each\n      Contributor provides its Contributions) on an \"AS IS\" BASIS,\n      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or\n      implied, including, without limitation, any warranties or conditions\n      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A\n      PARTICULAR PURPOSE. You are solely responsible for determining the\n      appropriateness of using or redistributing the Work and assume any\n      risks associated with Your exercise of permissions under this License.\n\n   8. Limitation of Liability. In no event and under no legal theory,\n      whether in tort (including negligence), contract, or otherwise,\n      unless required by applicable law (such as deliberate and grossly\n      negligent acts) or agreed to in writing, shall any Contributor be\n      liable to You for damages, including any direct, indirect, special,\n      incidental, or consequential damages of any character arising as a\n      result of this License or out of the use or inability to use the\n      Work (including but not limited to damages for loss of goodwill,\n      work stoppage, computer failure or malfunction, or any and all\n      other commercial damages or losses), even if such Contributor\n      has been advised of the possibility of such damages.\n\n   9. Accepting Warranty or Additional Liability. While redistributing\n      the Work or Derivative Works thereof, You may choose to offer,\n      and charge a fee for, acceptance of support, warranty, indemnity,\n      or other liability obligations and/or rights consistent with this\n      License. However, in accepting such obligations, You may act only\n      on Your own behalf and on Your sole responsibility, not on behalf\n      of any other Contributor, and only if You agree to indemnify,\n      defend, and hold each Contributor harmless for any liability\n      incurred by, or claims asserted against, such Contributor by reason\n      of your accepting any such warranty or additional liability.\n\n   END OF TERMS AND CONDITIONS\n\n   APPENDIX: How to apply the Apache License to your work.\n\n      To apply the Apache License to your work, attach the following\n      boilerplate notice, with the fields enclosed by brackets \"[]\"\n      replaced with your own identifying information. (Don't include\n      the brackets!)  The text should be enclosed in the appropriate\n      comment syntax for the file format. We also recommend that a\n      file or class name and description of purpose be included on the\n      same \"printed page\" as the copyright notice for easier\n      identification within third-party archives.\n\n   Copyright [yyyy] [name of copyright owner]\n\n   Licensed under the Apache License, Version 2.0 (the \"License\");\n   you may not use this file except in compliance with the License.\n   You may obtain a copy of the License at\n\n       http://www.apache.org/licenses/LICENSE-2.0\n\n   Unless required by applicable law or agreed to in writing, software\n   distributed under the License is distributed on an \"AS IS\" BASIS,\n   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.\n   See the License for the specific language governing permissions and\n   limitations under the License.\n","Phosphor Icons":"MIT License\n\nCopyright (c) 2023 Phosphor Icons\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n"};
// SHOW_ASSETS_END
const SHOW_CSS=`
@font-face{font-family:Showtime;src:url("${SHOW_ASSETS.font}") format('truetype');font-style:normal;font-weight:400;font-display:swap}
body.host-show{--show-paper:url("${SHOW_ASSETS.paper}")}
body.host-show{--show-blue:#064af2;--show-pink:#ff169c;--show-gold:#ffec32;--show-black:#070713;--show-cream:#fff9df;--menu-border:#4566c2;--menu-muted:#bdcbf7;--menu-surface:#102968;--menu-ink:#fff9df;--menu-accent:#ffec32}
.host-show .overlay{background:#020b35e8;color:var(--show-cream)}
.host-show .overlay :is(button,a,input,select,summary):focus-visible{outline:3px solid var(--show-cream)!important;outline-offset:5px;box-shadow:0 0 0 8px var(--show-pink)!important}
.host-show #titleOverlay{--show-unit:min(.0598086124vw,.106269926dvh);padding:0;background:#063cc6;backdrop-filter:none;overflow:hidden}
.host-show #titleOverlay .title-card{position:relative;flex:none;width:calc(1672 * var(--show-unit))!important;height:calc(941 * var(--show-unit));max-width:none;max-height:none;padding:0!important;margin:0;border:0;border-radius:0;box-shadow:none;background:var(--show-blue);overflow:hidden;isolation:isolate}
.show-stage{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:-1;user-select:none}
.host-show #titleOverlay .title-card{background-image:var(--show-paper);background-size:640px}
.host-show #titleOverlay .show-sr,.show-sr{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%);white-space:nowrap;border:0!important}
.show-menu,.show-splash{position:absolute;inset:0}
.show-logo{position:absolute;left:calc(34 * var(--show-unit));top:calc(16 * var(--show-unit));width:calc(872 * var(--show-unit));height:calc(302 * var(--show-unit));object-fit:contain}
.show-actions{position:absolute;left:calc(94 * var(--show-unit));top:calc(334 * var(--show-unit));width:calc(718 * var(--show-unit));display:flex;flex-direction:column;gap:calc(12 * var(--show-unit))}
.host-show #titleOverlay .show-button{display:flex;align-items:center;justify-content:center;flex-direction:row;gap:calc(16 * var(--show-unit));width:100%;height:calc(72 * var(--show-unit));min-height:44px;margin:0;padding:calc(10 * var(--show-unit)) calc(18 * var(--show-unit)) calc(4 * var(--show-unit));border:calc(5 * var(--show-unit)) solid var(--show-black);border-radius:calc(27 * var(--show-unit));background:#0048ce99;color:var(--show-cream);box-shadow:inset 0 0 0 calc(5 * var(--show-unit)) var(--show-gold),0 calc(3 * var(--show-unit)) 0 var(--show-black);font:400 calc(48 * var(--show-unit))/1 Showtime,'Arial Black',sans-serif!important;letter-spacing:0!important;text-transform:uppercase;text-align:center;text-decoration:none;-webkit-text-stroke:calc(7 * var(--show-unit)) var(--show-black);paint-order:stroke fill;text-shadow:0 calc(3 * var(--show-unit)) 0 var(--show-black);transform:none!important;transition:background-color .12s,color .12s;cursor:pointer}
.host-show #titleOverlay .show-button:hover{background:#ff169c;color:var(--show-gold);transform:none!important}
.host-show #titleOverlay .show-button:active{background:#ec0089;transform:none!important}
.host-show #titleOverlay .show-start{height:calc(122 * var(--show-unit));border-radius:calc(33 * var(--show-unit));background:var(--show-gold);color:var(--show-black);font-size:calc(94 * var(--show-unit))!important;-webkit-text-stroke:0;text-shadow:none;box-shadow:inset 0 0 0 calc(4 * var(--show-unit)) #fff8b6,calc(5 * var(--show-unit)) calc(8 * var(--show-unit)) 0 var(--show-pink)}
.host-show #titleOverlay .show-start:hover{background:#fff687;color:var(--show-black)}
.show-route-note{margin:0!important;padding:calc(8 * var(--show-unit)) calc(10 * var(--show-unit));text-align:center;color:var(--show-gold)!important;font:700 clamp(10px,calc(21 * var(--show-unit)),18px)/1.5 var(--menu-font)!important;letter-spacing:.7px;background:#072daa;border:2px solid #efc834;border-radius:8px}




.show-links{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.2fr);gap:calc(10 * var(--show-unit))}
.show-utility{position:absolute;left:calc(34 * var(--show-unit));top:calc(830 * var(--show-unit));width:calc(778 * var(--show-unit));display:grid;grid-template-columns:.98fr 1fr 1.06fr;gap:calc(12 * var(--show-unit))}
.host-show #titleOverlay .show-utility .show-button{height:calc(63 * var(--show-unit));font-size:calc(31 * var(--show-unit))!important;white-space:nowrap;-webkit-text-stroke:calc(5 * var(--show-unit)) var(--show-black);padding-inline:calc(12 * var(--show-unit))}
.show-foot{position:absolute;left:calc(44 * var(--show-unit));top:calc(903 * var(--show-unit));width:calc(752 * var(--show-unit));display:flex;align-items:center;justify-content:space-between;gap:12px;color:#fff9df;font:600 max(10px,calc(11 * var(--show-unit)))/1.4 var(--menu-font);text-shadow:0 1px 2px #06184a}
.show-foot .show-best{white-space:nowrap}.show-best b{font:inherit}
.host-show #titleOverlay .show-foot .text-button,.host-show .show-foot .policy-links a{display:inline-flex;align-items:center;min-height:28px;width:auto;padding:0;margin:0;border:0;background:none;color:#fff9df;font:inherit!important;text-decoration:underline;letter-spacing:0;transform:none}
.host-show .show-foot .policy-links{font:inherit;gap:12px}
.show-splash-logo{position:absolute;left:calc(30 * var(--show-unit));top:calc(22 * var(--show-unit));width:calc(878 * var(--show-unit));height:calc(730 * var(--show-unit));object-fit:contain}
.host-show #titleOverlay .show-enter{position:absolute;left:calc(99 * var(--show-unit));top:calc(790 * var(--show-unit));width:calc(560 * var(--show-unit));height:calc(106 * var(--show-unit));background:var(--show-pink);color:var(--show-gold);font-size:calc(78 * var(--show-unit))!important;border-radius:calc(52 * var(--show-unit))}
.host-show #titleOverlay .show-start{font-size:calc(104 * var(--show-unit))!important}

.host-show #titleOverlay .show-links .show-button{height:calc(66 * var(--show-unit));padding-inline:calc(8 * var(--show-unit));font-size:calc(30 * var(--show-unit))!important;line-height:1.05;white-space:normal;-webkit-text-stroke:calc(5 * var(--show-unit)) var(--show-black)}
.host-show #titleOverlay .show-utility .show-button{font-size:calc(34 * var(--show-unit))!important}

.host-show #titleOverlay .show-links .show-button,.host-show #titleOverlay .show-utility .show-button{background-image:var(--show-paper);background-size:500px}
.host-show #titleOverlay .show-button:hover{background-image:none!important}
/* Supporting menus retain their fixed header/actions and readable body text. */
.host-show .overlay .menu-dialog{border:3px solid var(--show-black);border-top:5px solid var(--show-gold);border-radius:16px;background:#10265f;box-shadow:7px 8px 0 var(--show-pink),0 24px 70px #0008}
.host-show .menu-header{background:#123caa;border-bottom:3px solid var(--show-black)}
.host-show .menu-header h2{font-family:Showtime,'Arial Black',sans-serif!important;font-weight:400!important;line-height:1.15!important;letter-spacing:.3px!important;color:var(--show-gold);-webkit-text-stroke:2px var(--show-black);paint-order:stroke fill;text-shadow:2px 3px 0 var(--show-black)}
.host-show .menu-header .card-eyebrow{color:#f9b9e8}
.host-show .menu-header p,.host-show .menu-footer p{color:#d2ddff!important}
.host-show .menu-footer{background:#0b1e50;border-top:2px solid #4167be}
.host-show .menu-tabs{background:#123caa;border-color:#4566c2}
.host-show .menu-tabs button{color:#e4eaff}.host-show .menu-tabs button[aria-selected=true]{color:var(--show-gold);border-bottom-color:var(--show-gold);background:#c3006d}
.host-show .overlay .secondary{background:#133b98;color:var(--show-cream);border:2px solid #5270bf;border-radius:8px;box-shadow:0 2px 0 #070713;transform:none!important}
.host-show .overlay .secondary:hover{background:#234fae;border-color:var(--show-gold)}
.host-show .overlay .primary{background:var(--show-gold);color:var(--show-black);border:2px solid var(--show-black);border-radius:10px;box-shadow:3px 4px 0 var(--show-pink);font-family:Showtime,'Arial Black',sans-serif;font-weight:400;transform:none!important}
.host-show .overlay .primary:hover{background:#fff687}
.host-show .overlay .primary{font-size:20px!important;line-height:1.25;letter-spacing:.4px}
.host-show .overlay :is(select,input:not([type=range]):not([type=checkbox])){background:#0a1a45;border-color:#647bc5;color:#fff9df;border-radius:7px}
.host-show .overlay input{accent-color:var(--show-gold)}
.host-show #menuFeaturedOverlay .menu-dialog{width:1000px}
.host-show #menuFeaturedOverlay .menu-theme-grid{grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.host-show #menuFeaturedOverlay .menu-theme{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:14px;min-height:175px;padding:16px 13px;border:2px solid #070713;border-top:5px solid var(--theme);border-radius:9px;background:#113388;color:#fff9df;text-align:left;transform:none!important;box-shadow:2px 3px 0 #070713}
.host-show #menuFeaturedOverlay .menu-theme:hover{background:#234aad;border-color:var(--show-gold)}
.host-show #menuFeaturedOverlay .menu-theme-name{font:400 20px/1.15 Showtime,sans-serif;color:var(--show-gold)}
.host-show #menuFeaturedOverlay .menu-theme-kind{color:#d2ddff;font-size:12px;line-height:1.5}.host-show #menuFeaturedOverlay .menu-theme-index{opacity:1;color:#f7b5df;font-size:11px}
.host-show #menuFeaturedOverlay .menu-theme-open{color:#fff9df;font-size:11px}
.host-show .show-featured-note{color:#d2ddff;margin:0 0 20px}
@media(max-width:900px),(max-height:560px){
 .host-show #titleOverlay .title-card{width:100%!important;height:100%;max-width:100%;overflow:auto;overscroll-behavior:contain}
 .show-stage{height:260px;object-position:right top}
 .show-menu,.show-splash{position:relative;inset:auto;min-height:100%;max-width:560px;margin:0 auto;padding:264px 18px 16px}
 .show-logo{left:12px;top:128px;width:calc(100% - 24px);height:136px}
 .show-actions{position:relative;inset:auto;width:100%;gap:12px}
 .host-show #titleOverlay .show-button{height:48px;min-height:48px;gap:10px;padding:10px 12px 5px;border-width:3px;border-radius:17px;box-shadow:inset 0 0 0 3px var(--show-gold),0 2px 0 var(--show-black);font-size:28px!important;-webkit-text-stroke:4px var(--show-black);text-shadow:0 2px 0 #000}
 .host-show #titleOverlay .show-start{height:64px;font-size:43px!important;-webkit-text-stroke:0;border-radius:21px;box-shadow:3px 5px 0 var(--show-pink),inset 0 0 0 2px #fff8b6}

 .show-links{display:flex;flex-direction:column;gap:9px}
 .show-utility{position:relative;inset:auto;width:100%;gap:8px;margin-top:14px}
 .host-show #titleOverlay .show-utility .show-button{height:48px;padding:7px 7px 3px;font-size:18px!important;-webkit-text-stroke:3px #070713;white-space:normal}
 .show-foot{position:relative;inset:auto;width:100%;gap:9px;font-size:10px;flex-wrap:wrap;margin-top:10px}
 .host-show #titleOverlay .show-foot .text-button,.host-show .show-foot .policy-links a{min-height:36px}
 .show-splash{padding-top:310px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:40px;gap:24px}
 .show-splash-logo{position:relative;inset:auto;width:100%;height:auto;max-height:430px;object-fit:contain}
 .host-show #titleOverlay .show-enter{position:relative;inset:auto;width:90%;height:68px;font-size:43px!important;border-radius:32px;flex:none}
 .host-show #titleOverlay .show-links .show-button{height:48px;font-size:28px!important}
 .host-show #titleOverlay .show-button{background:#0646d3}
 .host-show #titleOverlay .show-start{background:var(--show-gold)}
 .host-show #titleOverlay .show-enter{background:var(--show-pink)}
 .show-splash{display:grid;grid-template-rows:minmax(0,1fr) 68px;height:100%;padding-top:min(34dvh,300px);padding-bottom:calc(24px + var(--safe-bottom));gap:16px}
 .show-splash-logo{width:100%;height:100%;min-height:0;max-height:none}
 .host-show #titleOverlay .show-enter{justify-self:center;font-size:clamp(28px,10vw,43px)!important;white-space:nowrap}
 .host-show #titleOverlay .title-card:has(#showSplash:not([hidden])) .show-stage{height:min(34dvh,300px)}
 .host-show #menuFeaturedOverlay .menu-theme-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(min-width:600px) and (max-width:900px) and (min-height:1000px){
 .show-stage{height:44dvh;max-height:560px}
 .show-menu{max-width:700px;padding-top:calc(44dvh - 10px)}
 .show-logo{top:calc(44dvh - 215px);height:210px}
 .host-show #titleOverlay .show-start{height:90px;font-size:60px!important}

 .host-show #titleOverlay .show-links .show-button{height:60px;font-size:40px!important}
 .host-show #titleOverlay .show-utility .show-button{height:60px;font-size:27px!important}
 .show-foot{font-size:12px}
}
@media(min-width:600px) and (max-height:560px){
 .show-stage{height:100%}
 .show-menu{width:57%;max-width:none;min-height:100%;margin:0;padding:12px 14px}
 .show-logo{position:relative;inset:auto;width:100%;height:94px;margin-bottom:6px}
 .show-actions{gap:8px}.host-show #titleOverlay .show-start{height:50px;min-height:44px;font-size:34px!important}

 .show-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
 .host-show #titleOverlay .show-links .show-button{height:48px;font-size:18px!important;padding-inline:8px;line-height:1.05}
 .show-utility{margin-top:9px;gap:7px}.host-show #titleOverlay .show-utility .show-button{font-size:17px!important;height:44px;min-height:44px}
 .show-foot{margin-top:3px;font-size:9px;gap:6px}.host-show .show-foot .policy-links{gap:8px}
 .show-splash{display:flex;width:54%;margin:0;padding:12px 18px 20px;gap:12px;justify-content:center}
 .show-splash-logo{width:100%;height:auto;max-height:calc(100dvh - 100px)}
 .host-show #titleOverlay .title-card:has(#showSplash:not([hidden])) .show-stage{height:100%}
 .host-show #titleOverlay .show-enter{height:56px;font-size:35px!important}
}
@media(max-width:359px){.host-show #titleOverlay .show-utility .show-button{font-size:16px!important}}
@media(max-width:599px) and (max-height:650px){.show-stage{height:156px}.show-menu{padding-top:148px}.show-logo{top:38px;height:110px}}
/* CONTESTANT PASS. The record and its sign-in sit on the main menu, so a contestant
   sees their progress, and what keeps it, before the first show starts. */
.show-pass{display:flex;flex-direction:column;gap:calc(6 * var(--show-unit));padding:calc(8 * var(--show-unit)) calc(11 * var(--show-unit)) calc(9 * var(--show-unit));border:calc(4 * var(--show-unit)) solid var(--show-black);border-radius:calc(14 * var(--show-unit));background:#072daa;box-shadow:inset 0 0 0 calc(3 * var(--show-unit)) var(--show-gold),calc(4 * var(--show-unit)) calc(5 * var(--show-unit)) 0 #03113f}
.show-pass-head{display:flex;align-items:baseline;gap:calc(9 * var(--show-unit));min-width:0}
.show-pass-head b{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--show-gold);font:400 clamp(13px,calc(29 * var(--show-unit)),24px)/1.1 Showtime,'Arial Black',sans-serif}
.show-pass-kicker,.show-pass-state{flex:none;color:#ffa8dd;font:700 clamp(8px,calc(15 * var(--show-unit)),12px)/1.3 var(--menu-font);letter-spacing:.7px;white-space:nowrap}
.show-pass-state{color:#ffd0e8}
.show-pass.pass-saved .show-pass-state{color:#9df0b4}
.show-pass-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:calc(6 * var(--show-unit))}
.show-pass-stats div{min-width:0;padding:calc(5 * var(--show-unit)) calc(4 * var(--show-unit)) calc(5 * var(--show-unit));border:2px solid #03113f;border-radius:calc(8 * var(--show-unit));background:#0b1f79;text-align:center}
.show-pass-stats b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff9df;font:400 clamp(12px,calc(27 * var(--show-unit)),23px)/1.15 Showtime,'Arial Black',sans-serif}
.show-pass-stats span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#a9c4ff;font:700 clamp(7px,calc(13 * var(--show-unit)),11px)/1.3 var(--menu-font);letter-spacing:.5px}
.show-pass-spot{display:flex;flex-direction:column;gap:calc(4 * var(--show-unit));padding:calc(5 * var(--show-unit)) calc(8 * var(--show-unit)) calc(6 * var(--show-unit));border:2px solid #ffec3277;border-radius:calc(9 * var(--show-unit));background:#ffec3218}
.show-pass-spot b{color:var(--show-gold);font:700 clamp(9px,calc(17 * var(--show-unit)),14px)/1.25 var(--menu-font);letter-spacing:.6px;text-transform:uppercase}
.show-pass-spot b::before{content:"★ ";color:var(--show-pink)}
.show-pass-spot span{color:var(--show-cream);font:600 clamp(9px,calc(16 * var(--show-unit)),13px)/1.4 var(--menu-font)}
.show-pass-meter{height:calc(9 * var(--show-unit));min-height:6px;border-radius:99px;background:#03113f;overflow:hidden}
.show-pass-meter i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--show-pink),var(--show-gold))}
.show-pass-meter[hidden],.show-pass-spot[hidden]{display:none}
.host-show #titleOverlay .show-signin{height:calc(62 * var(--show-unit));gap:calc(12 * var(--show-unit));padding:calc(6 * var(--show-unit)) calc(14 * var(--show-unit));border-radius:calc(14 * var(--show-unit));background:var(--show-cream);color:var(--show-black);font-size:calc(35 * var(--show-unit))!important;-webkit-text-stroke:0;text-shadow:none;box-shadow:inset 0 0 0 calc(3 * var(--show-unit)) var(--show-gold),calc(3 * var(--show-unit)) calc(4 * var(--show-unit)) 0 var(--show-pink)}
.host-show #titleOverlay .show-signin:hover{background:#fff;color:var(--show-black)}
.host-show #titleOverlay .show-signin:disabled{opacity:.62;cursor:default}
.host-show #titleOverlay .show-signin[hidden]{display:none}
.show-signin svg{width:calc(32 * var(--show-unit));min-width:17px;height:auto;stroke:none}
@media(max-width:900px),(max-height:560px){
 .show-actions{gap:8px}
 .show-pass{gap:6px;padding:8px 11px 9px;border-width:3px;border-radius:12px;box-shadow:inset 0 0 0 2px var(--show-gold),3px 4px 0 #03113f}
 .show-pass-head{gap:9px}
 .show-pass-kicker{display:none}
 .show-pass-head b{font-size:19px}
 .show-pass-spot{padding:4px 7px 5px;gap:2px}
 .show-pass-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 .show-pass-stats b{font-size:18px}
 .show-pass-meter{height:6px}
 .host-show #titleOverlay .show-signin{height:48px;min-height:48px;gap:10px;border-radius:12px;font-size:26px!important;box-shadow:inset 0 0 0 2px var(--show-gold),3px 4px 0 var(--show-pink)}
 .show-signin svg{width:22px}
}
@media(min-width:600px) and (max-height:560px){
 .show-pass{gap:6px;padding:8px 9px 9px;border-width:2px;border-radius:9px}
 .show-pass-head b{font-size:17px}
 .show-pass-stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
 .show-pass-stats div{padding:4px 3px 5px}
 .show-pass-stats b{font-size:16px}
 .show-pass-stats span{font-size:8px}
 .show-pass-spot{padding:5px 7px 6px;gap:4px}
 .show-pass-spot b{font-size:10px}
 .show-pass-spot span{font-size:10px}
 .host-show #titleOverlay .show-signin{height:44px;min-height:44px;font-size:21px!important}
 .show-signin svg{width:19px}
}

/* Keep the circuit diagram first and give it space on smaller screens. */
.menu-ui #mapOverlay .map-key{font:11px/1.6 var(--menu-font)}
@media(max-width:700px),(max-height:500px){
 .menu-ui #mapOverlay .menu-header{padding:10px 16px;gap:10px}
 .menu-ui #mapOverlay .map-head h2{font-size:22px!important}
 .menu-ui #mapOverlay .map-head .card-eyebrow,.menu-ui #mapOverlay .map-head p,.menu-ui #mapOverlay .menu-map-picker p{display:none}
 .menu-ui #mapOverlay .menu-map-picker{padding:10px 16px;gap:6px 12px}
 .menu-ui #mapOverlay .menu-map-picker label{font-size:10px}
 .menu-ui #mapOverlay .menu-body{padding:16px}
 .menu-ui #mapOverlay .map-detail{grid-row:auto}
}
`;
// MENU REFRESH. Keep the game simulation, save keys, audio and online protocol intact.
const menuUI={ready:false,activeOverlay:null,practice:null,settingsReturn:null,confirmReturn:null,confirmAction:null,themeReturns:{},pad:{},padAt:0,splash:true,featuredReturn:null,spot:0};
const MENU_THEMES=[...X_MENU_THEMES,
 {id:'halo',button:'haloTry',overlay:'haloGuide',heading:'haloHeading',close:'haloGuideClose',start:'haloGuideStart',name:'Halo / Ringfall',title:'RINGFALL',kind:'Shield + cover combat',color:'#b6cf8a',icon:'halo',
  intro:'Capture three relays. Break the enemy defenses. Bring the squad to the extraction pad.',
  rules:[['USE COVER','Carry two guns and fire the selected gun. Use plasma against shields. Empty guns reload automatically.'],['CAPTURE THE RELAYS','COMMS reveals camouflage. ARMORY supplies weapons and ammunition. SHIELD improves recharge and provides healing.'],['COMPLETE THE MISSION','Defeat the Hunters and Zealot, then hold extraction. Each Marine has 100 HP and loses 1 HP per hit. Your shots and blasts can hurt them.']],
  controls:'X swaps weapons. G changes grenade type. T throws a grenade. F uses melee. R reloads. Walk over a field weapon to take it. On touch screens, tap the weapon name to swap; hold it to change grenade type. Tap the room action to throw; hold it for melee. Starting perks are disabled in themed rooms; earned sponsor stats stay active.'},
 {id:'gauntlet',button:'gntTry',overlay:'gntGuide',heading:'gntGuideTitle',close:'gntGuideBack',start:'gntGuideStart',name:'The Gauntlet',title:'THE GAUNTLET',kind:'Dungeon + class choice',color:'#e9c583',icon:'gauntlet',
  intro:'Enter the Hollow Keep. Choose a class, break the seals, and defeat the Hollow King.',
  rules:[['CHOOSE A CLASS','Select one of four classes before combat. The class selection screen shows each weapon and ability.'],['OPEN THE KEEP','Destroy four generators. Collect the keys and open the gold gate. Food restores vitality, but shots can destroy it.'],['DEFEAT THE KING','Break all four seals to wake the King. Survive his three phases. Use a potion or a wipe against Death.']],
  controls:'T, gamepad Y, or the POTION button uses a potion. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Purple pads teleport you. Spike plates give a warning before they activate. Collect all four chests to unlock the Relic Vault.'},
 {id:'tilt',button:'tiltTry',overlay:'tiltGuide',heading:'tiltGuideTitle',close:'tiltGuideBack',start:'tiltGuideStart',name:'TILT / Pinball',title:'TILT',kind:'Steel balls + target banks',color:'#e2a78b',icon:'tilt',
  intro:'Turn the pinball room against the enemy. Use steel balls to break targets and damage the Tilt Engine.',
  rules:[['MOVE THE BALLS','Shoot a steel ball to move it. Use the magnet to catch a ball, aim, then launch it.'],['BREAK THE TARGETS','Clear three enemy assaults and destroy all nine targets. Keep moving between the target banks.'],['STOP THE ENGINE','Defeat all three Tilt Engine phases. Steel balls can damage its open core.']],
  controls:'T, gamepad Y, or MAGNET catches a ball. Aim, then use the same action to LAUNCH. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Your normal move and fire controls stay the same.'},
 {id:'robotron',button:'robTry',overlay:'robGuide',heading:'robHeading',close:'robGuideBack',start:'robGuideStart',name:'Robotron / Last Human',title:'LAST HUMAN',kind:'Human rescue + five waves',color:'#f49aab',icon:'robotron',
  intro:'Save the humans. Keep moving through five waves of robots.',
  rules:[['SAVE THE HUMANS','Touch a human to rescue them. Do not let the robots reach them first.'],['CHARGE THE EMP','Rescues charge the EMP. Use it to clear nearby threats when the room becomes crowded.'],['SURVIVE FIVE WAVES','Move and fire in different directions. Keep a route open as new enemies enter.']],
  controls:'T, gamepad Y, or the EMP button uses an EMP. Starting perks are disabled in themed rooms; earned sponsor stats stay active. Touch a human to rescue them. Use the normal move and fire controls.'},
 {id:'geometry',button:'geoPracticeBtn',overlay:'geoGuide',heading:'geoGuideHeading',close:'geoGuideBack',start:'geoGuideStart',name:'Wars of Geometry',title:'WARS OF GEOMETRY',kind:'Neon arena + chain blasts',color:'#83ccee',icon:'geometry',
  intro:'Survive the neon arena, then clear the last enemies and collect one gift.',
  rules:[['KEEP MOVING','Enemies arrive for 75 seconds. Clear the remaining enemies after the arrival timer ends.'],['HIT THE HEAD','Shoot snake heads, not their tails. Change direction to keep a clear route through the room.'],['USE BLACK HOLES','Shoot a black hole to start its pull. Destroy it to trigger a chain blast.']],
  controls:'Use the normal move and fire controls. Starting perks are disabled; earned sponsor stats stay active. Q opens the circuit map. Z changes the camera view. Neon glow can be changed in Settings.'}
];
function menuIcon(name){
 const paths={
  powder:'<circle cx="23" cy="29" r="14"/><path d="M23 15V9h8l3-6M32 7l7 1M33 7l2-6M23 22v14M16 29h14"/>',
  haunted:'<path d="M9 42V20a15 15 0 0 1 30 0v22l-8-5-7 5-7-5-8 5z"/><circle cx="18" cy="21" r="2"/><circle cx="30" cy="21" r="2"/><path d="M19 30h10"/>',
  paint:'<path d="M9 7h30v13H9zM39 13h5v16H24v14M14 7V3M21 7V3M28 7V3M35 7V3"/>',
  drift:'<path d="M8 36L34 5l9 20-31 16-4-5zM22 21l9 8M8 28L2 40M16 42l-7 4"/><circle cx="31" cy="19" r="4"/>',
  train:'<path d="M7 36h34V17H7zM12 17V5h22v12M12 10h22M5 40h38M16 36v7M32 36v7"/><circle cx="16" cy="27" r="3"/><circle cx="32" cy="27" r="3"/>',
  arrow:'<path d="M8 24h30M28 14l10 10-10 10"/>',
  halo:'<ellipse cx="24" cy="24" rx="18" ry="9" transform="rotate(-35 24 24)"/><ellipse cx="24" cy="24" rx="12" ry="4" transform="rotate(-35 24 24)"/><path d="M24 8v6M24 34v6M8 24h6M34 24h6"/>',
  gauntlet:'<path d="M8 41V11h8v7h5V7h6v11h5v-7h8v30H8zM19 41V29a5 5 0 0 1 10 0v12M14 25v4M34 25v4"/>',
  tilt:'<path d="M13 4h22l7 37H6L13 4zM13 33l8 4M35 33l-8 4"/><circle cx="26" cy="19" r="5"/><path d="M16 11l2 1M34 25l-3 1"/>',
  robotron:'<path d="M12 13h24v21H12zM17 6v7M31 6v7M6 19h6M36 19h6M18 34v8M30 34v8M19 29h10"/><path d="M18 20h3M27 20h3" stroke-width="4"/>',
  geometry:'<path d="M24 3l19 21-19 21L5 24 24 3zM24 14l9 10-9 10-9-10 9-10zM5 5h4M39 43h4"/>',
 };
 return '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">'+(paths[name]||paths.arrow)+'</svg>';
}
function menuEl(tag,className='',html=''){const el=document.createElement(tag);el.className=className;if(html)el.innerHTML=html;return el;}
function menuButton(id,label,handler,className='secondary'){
 const button=menuEl('button',className,label);button.type='button';button.id=id;if(handler)button.addEventListener('click',handler);return button;
}
function menuHeader(eyebrow,heading,id,back){
 const head=menuEl('header','menu-header','<div><div class="card-eyebrow">'+eyebrow+'</div><h2 id="'+id+'">'+heading+'</h2></div>');if(back)head.append(back);return head;
}
function menuNewOverlay(id,heading){
 const overlay=menuEl('div','overlay hidden');overlay.id=id;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby',heading);$('screenWrap').append(overlay);return overlay;
}
function menuSnapshot(){return{mode:state.mode,focus:document.activeElement};}
function menuOverlayFor(mode){return({title:'titleOverlay',pause:'pauseOverlay',help:'howOverlay',map:'mapOverlay',records:'recordsOverlay',end:'endOverlay',lobby:'coopOverlay',perk:'perkOverlay',dev:'devOverlay',classChoice:'gClassOverlay',gntGuide:'gntGuide',tiltGuide:'tiltGuide',robGuide:'robGuide',haloGuide:'haloGuide',geoGuide:'geoGuide',menuSettings:'menuSettingsOverlay',menuConfirm:'menuConfirmOverlay',featured:'menuFeaturedOverlay'})[mode]||null;}
function menuRestore(snapshot){
 if(!snapshot)return;
 state.mode=snapshot.mode;
 if(coop.running&&coop.role==='client')coop.localMenu=state.mode==='play'?null:state.mode;
 clearInputs();setOverlay(menuOverlayFor(state.mode));
 const focus=snapshot.focus;
 if(focus?.isConnected&&focus.getClientRects().length&&!focus.disabled)focus.focus({preventScroll:true});
 else (state.mode==='title'?$('startBtn'):state.mode==='pause'?$('resumeBtn'):canvas).focus({preventScroll:true});
 updateHUD(true);
}
function menuShowSettings(){
 if(!['title','pause'].includes(state.mode))return;
 menuUI.settingsReturn=menuSnapshot();state.mode='menuSettings';
 if(coop.running&&coop.role==='client')coop.localMenu='menuSettings';
 clearInputs();audio.stopVoice();setOverlay('menuSettingsOverlay');$('menuSettingsBack').focus({preventScroll:true});
}
function menuCloseSettings(){if(state.mode==='menuSettings')menuRestore(menuUI.settingsReturn);}
function menuConfirm(title,copy,label,action){
 menuUI.confirmReturn=menuSnapshot();menuUI.confirmAction=action;
 $('menuConfirmHeading').textContent=title;$('menuConfirmCopy').textContent=copy;$('menuConfirmAccept').textContent=label;
 state.mode='menuConfirm';if(coop.running&&coop.role==='client')coop.localMenu='menuConfirm';
 clearInputs();audio.stopVoice();setOverlay('menuConfirmOverlay');$('menuConfirmCancel').focus({preventScroll:true});
}
function menuCancelConfirm(){if(state.mode!=='menuConfirm')return;menuUI.confirmAction=null;menuRestore(menuUI.confirmReturn);}
function menuAcceptConfirm(){if(state.mode!=='menuConfirm')return;const action=menuUI.confirmAction;menuUI.confirmAction=null;menuRestore(menuUI.confirmReturn);action?.();}
function menuHome(){
 roomEditorEndSession();
 menuUI.practice=null;
 if(coop.running||coop.role!=='solo'||coop.starting){coopDisconnect(true);return;}
 clearInterval(perkTimer);perkTimer=0;geoPractice=false;audio.stopVoice();
 if(dev.active)devDisable();resetRun(true);setOverlay('titleOverlay');updateHUD(true);(menuUI.splash?$('showEnter'):$('startBtn')).focus({preventScroll:true});
}
function menuAskHome(){
 if(state.mode==='end'||state.mode==='perk'){menuHome();return;}
 const note=coop.running?(coop.role==='host'?'Leave the online game? This ends the session for all players.':'Leave the online game and return to the main menu?'):'End this run and return to the main menu? You cannot resume this run.';
 menuConfirm('RETURN TO MAIN MENU?',note,'Leave run',menuHome);
}
function menuStartPractice(id){
 if(!devSessionAllowed())return;
 menuUI.practice=id;
 if(id==='halo')hPractice('relays',$('haloPrimary').value,$('haloSecondary').value);
 else if(id==='gauntlet')gPractice();
 else if(id==='tilt')tPractice();
 else if(id==='robotron')rPractice();
 else if(X_IDS.includes(id))devStart(id);
 else beginGeometryPractice();
}
function menuRestart(){
 if(dev.active&&dev.tour&&devSessionAllowed())devStartAll();
 else if(menuUI.practice&&devSessionAllowed())menuStartPractice(menuUI.practice);
 else if(dev.active&&devSessionAllowed())devStart(circuit.current);
 else startGame();
}
function menuThemeGuide(id,open=true){
 const theme=MENU_THEMES.find(t=>t.id===id);if(!theme)return;
 if(!open){if(state.mode!==theme.overlay)return;menuRestore(menuUI.themeReturns[id]);return;}
 if(!['title','featured','pause','help'].includes(state.mode))return;
 menuUI.themeReturns[id]=menuSnapshot();const testing=state.mode==='title'||state.mode==='featured';
 const panel=$(theme.overlay);panel.querySelector('.menu-theme-status').textContent=testing?'Solo practice. Scores and records are not saved.':(state.mode==='pause'?'Room guide. Return to your current run when ready.':'Room guide. Open a practice run from the main menu.');
 $(theme.start).hidden=!testing;
 if(id==='halo')$('menuHaloLoadout').hidden=!testing;
 state.mode=theme.overlay;if(coop.running&&coop.role==='client')coop.localMenu=theme.overlay;
 clearInputs();audio.stopVoice();setOverlay(theme.overlay);$(theme.close).focus({preventScroll:true});
}
function menuTabs(root,items,label){
 const nav=menuEl('nav','menu-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label',label);
 const panels=[];
 const select=index=>{
  items.forEach((item,i)=>{const tab=nav.children[i];tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;item.panel.hidden=i!==index;});
  const body=root.querySelector('.menu-body');if(body)body.scrollTop=0;
 };
 items.forEach((item,i)=>{
  item.panel.id=item.id;item.panel.setAttribute('role','tabpanel');item.panel.setAttribute('aria-labelledby',item.id+'Tab');
  const tab=menuButton(item.id+'Tab',item.label,()=>select(i),'');tab.setAttribute('role','tab');tab.setAttribute('aria-controls',item.id);tab.setAttribute('aria-selected',String(i===0));tab.tabIndex=i===0?0:-1;
  tab.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();
   const next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowRight'?1:items.length-1))%items.length;select(next);nav.children[next].focus();
  });
  nav.append(tab);panels.push(item.panel);item.panel.hidden=i!==0;
 });
 root.append(nav);const body=menuEl('div','menu-body');body.append(...panels);root.append(body);
}
// CONTESTANT PASS. The main menu carries the live record and one spotlight line, so
// sign-in has an obvious home and a contestant sees their progress before a show starts.
const GOOGLE_MARK='<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">'+
 '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'+
 '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'+
 '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'+
 '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
// One line of host patter per achievement, used when that award is the closest one left.
const PASS_QUIPS={
 firstPrize:'One prize. Any prize. That shelf is embarrassingly empty.',
 toast:'The bread aisle has noticed you, and it is not comfortable.',
 car:'One car exists out there. One. Accounting still weeps about it.',
 home:'Furnish the place. Your guests are sitting on the floor.',
 collector:'Twelve prizes, one shelf. The warehouse wants its floor back.',
 kills:'The ratings adore this. Our insurer has stopped returning calls.',
 deaths:'Wardrobe has given up learning your measurements.',
 airtime:'Screen time sells sponsorships. Stay on the air.',
 survivor:'Three untouched minutes. The medics get bored, and that is the dream.',
 secret:'Some of these doors are only pretending to be walls.',
 driver:'Board them, do not just wreck them. Motor pool keeps receipts.',
 winner:'Beat the House once and the whole circuit was worth it.'
};
function passRemaining(award,value){
 const left=Math.max(0,award.goal-value);
 return (award.id==='airtime'||award.id==='survivor'?recordDuration(left):left.toLocaleString('en-US'))+' to go';
}
function passFacts(){
 recordRead();const data=recordTotals(),s=data.stats;
 const scored=recordAwards.map(award=>({award,value:Math.min(award.goal,award.value(data)||0)}));
 const open=scored.filter(a=>!data.achievements[a.award.id]&&a.value<a.award.goal).sort((a,b)=>b.value/b.award.goal-a.value/a.award.goal);
 return{
  data,s,
  best:Math.max(s.bestSolo,s.bestCoop),
  levels:CIRCUIT_ROUTE.filter(id=>data.rooms[id]).length,
  secrets:CIRCUIT_ROUTE.filter(id=>data.secrets[ROOMS[id].secret]).length,
  prizeTypes:Object.values(data.prizes).filter(n=>n>0).length,
  missing:Object.entries(PRIZES).filter(([key])=>!data.prizes[key]).map(([,prize])=>prize.name),
  awards:scored.filter(a=>data.achievements[a.award.id]||a.value>=a.award.goal).length,
  next:open[0]||null
 };
}
// Every line that currently applies, heaviest first. The title screen rotates the top few.
function passSpotlights(f){
 const n=v=>Math.floor(v||0).toLocaleString('en-US'),s=f.s,list=[];
 const add=(weight,kicker,line,now,goal)=>list.push({weight,kicker,line,now,goal});
 if(!s.runs)add(100,'No shows on record','Zero shows, zero scars, zero excuses. The audience is warmed up and slightly feral.');
 if(f.next&&f.next.value>0)add(f.next.value/f.next.award.goal>=.5?86:52,'Almost: '+f.next.award.name,passRemaining(f.next.award,f.next.value)+'. '+PASS_QUIPS[f.next.award.id],f.next.value,f.next.award.goal);
 if(f.prizeTypes===11)add(92,'One prize short','Everything but the '+f.missing[0]+'. It is in the warehouse. It is waiting. It knows.',11,12);
 if(f.prizeTypes===12)add(64,'Prize shelf complete','All twelve prizes on one shelf. Management has questions and no answers.',12,12);
 if(records.user&&records.profile&&!records.profile.listed&&f.best)add(74,'Your scores are private','The leaderboard does not know you exist. Add your name in Player records and take your place on it.');
 if(s.bestCoop)add(30,'Team best: '+money(s.bestCoop),'Your best team show. The board keeps one row per team and names everyone who was there.');
 if(s.wins)add(72,'You broke the bank'+(s.wins>1?' x'+n(s.wins):''),'The House paid out'+(s.wins>1?' '+n(s.wins)+' times':'')+'. Legal has asked you, politely, to stop.');
 else if(s.runs>=3)add(58,'The House is undefeated',n(s.runs)+' shows in and it has not paid out once. It sent a fruit basket.',f.levels,CIRCUIT_ROUTE.length);
 if(f.secrets&&f.secrets<CIRCUIT_ROUTE.length)add(40,'Backstage: '+f.secrets+' of '+CIRCUIT_ROUTE.length+' secrets','The rest of those doors are still pretending to be walls.',f.secrets,CIRCUIT_ROUTE.length);
 if(s.kills>=250)add(34,n(s.kills)+' takedowns','Our stunt budget wept. Our ratings did not.');
 if(s.longestLifeMs>=120000)add(32,'Longest life: '+recordDuration(s.longestLifeMs),'Not one scratch for '+recordDuration(s.longestLifeMs)+'. Beat that tonight.');
 if(s.deaths>=20)add(28,n(s.deaths)+' lives donated','Every single one of them made excellent television.');
 if(f.best)add(26,'Best show: '+money(f.best),'Your personal record. Somebody has to beat it, and it should be you.');
 add(1,'Rookie stripe','Nine levels, one route, and a House that is entirely unimpressed so far.');
 return list.sort((a,b)=>b.weight-a.weight);
}
function menuPassChoice(){
 const facts=passFacts(),list=passSpotlights(facts),top=list.slice(0,Math.min(3,list.length));
 return{facts,spot:top[(menuUI.spot||0)%top.length]};
}
function menuPassCard(){
 const card=menuEl('section','show-pass');card.id='showPass';card.setAttribute('aria-label','Contestant pass');
 const head=menuEl('div','show-pass-head','<span class="show-pass-kicker">CONTESTANT PASS</span><b id="showPassName">LOCAL CONTESTANT</b><span class="show-pass-state" id="showPassState"></span>');
 const stats=menuEl('div','show-pass-stats');stats.id='showPassStats';
 const spot=menuEl('div','show-pass-spot','<b></b><span></span><div class="show-pass-meter"><i></i></div>');spot.id='showPassSpot';
 const signIn=menuButton('showSignIn','',()=>{void recordLogin();},'show-button show-signin');
 signIn.innerHTML=GOOGLE_MARK+'<span>Continue with Google</span>';signIn.hidden=true;
 card.append(head,stats,spot,signIn);return card;
}
function menuPassSync(){
 const card=$('showPass');if(!card)return;
 const choice=menuPassChoice(),facts=choice.facts,spot=choice.spot,n=v=>Math.floor(v||0).toLocaleString('en-US');
 const signedIn=!!records.user,offer=!signedIn&&!!records.client;
 $('showPassName').textContent=signedIn?(records.profile?.arcade_name||'SIGNED-IN CONTESTANT'):'LOCAL CONTESTANT';
 $('showPassState').textContent=signedIn?'SAVED TO YOUR ACCOUNT':offer?'NOT SAVED / THIS DEVICE ONLY':'SAVED IN THIS BROWSER';
 card.classList.toggle('pass-saved',signedIn);
 $('showPassStats').innerHTML=[['BEST SHOW',money(facts.best)],['TAKEDOWNS',n(facts.s.kills)],['CIRCUIT',facts.levels+' / '+CIRCUIT_ROUTE.length],['AWARDS',facts.awards+' / '+recordAwards.length]]
  .map(pair=>'<div><b>'+escapeHTML(pair[1])+'</b><span>'+pair[0]+'</span></div>').join('');
 $('showSignIn').hidden=!offer;$('showSignIn').disabled=records.busy;
 $('showPassSpot').hidden=offer;
 if(!offer){
  $('showPassSpot').firstElementChild.textContent=spot.kicker;
  $('showPassSpot').children[1].textContent=spot.line;
  const meter=$('showPassSpot').lastElementChild;meter.hidden=!spot.goal;
  if(spot.goal)meter.firstElementChild.style.width=Math.max(3,Math.min(100,Math.round(spot.now/spot.goal*100)))+'%';
 }
}
function menuBuildTitle(){
 const card=document.querySelector('#titleOverlay .title-card');
 const keep={};for(const id of ['startBtn','titleMap','titleBest','coopOpen','titleRecords','howBtn','devTitle'])keep[id]=$(id);
 const policy=card.querySelector('.policy-links');const themeButtons=MENU_THEMES.map(t=>$(t.button)||menuButton(t.button,'',null));
 card.replaceChildren();$('titleOverlay').setAttribute('role','dialog');$('titleOverlay').setAttribute('aria-modal','true');$('titleOverlay').setAttribute('aria-labelledby','menuTitle');
 card.append(menuEl('h1','show-sr','Big Money Big Prizes TV — The Broadcast Circuit'));card.lastElementChild.id='menuTitle';
 const picture=(key,className)=>{const img=document.createElement('img');img.className=className;img.src=SHOW_ASSETS[key];img.alt='';img.draggable=false;return img;};
 card.append(picture('stage','show-stage'));
 const splash=menuEl('section','show-splash');splash.id='showSplash';splash.setAttribute('aria-label','Welcome to the show');
 splash.append(picture('splashLogo','show-splash-logo'),menuButton('showEnter','Press Start',menuEnterShow,'show-button show-enter'));
 const main=menuEl('section','show-menu');main.id='showMenu';main.hidden=true;main.inert=true;main.setAttribute('aria-label','Main menu');
 main.append(picture('menuLogo','show-logo'));
 const actions=menuEl('div','show-actions');
 keep.startBtn.className='show-button show-start';keep.startBtn.removeAttribute('style');keep.startBtn.textContent='Start Show';keep.startBtn.type='button';keep.startBtn.setAttribute('aria-describedby','showRouteDescription');actions.append(keep.startBtn);
 const description=menuEl('p','show-route-note','9 LEVELS · ONE ROUTE · SECRETS TO EARN');description.id='showRouteDescription';actions.append(description);

 const links=menuEl('nav','show-links');links.setAttribute('aria-label','Game menus');
 for(const [b,label]of [[keep.coopOpen,'Online co-op'],[keep.titleMap,'Circuit map'],[keep.titleRecords,'Player records']]){
  b.className='show-button';b.removeAttribute('style');b.textContent=label;b.setAttribute('aria-haspopup','dialog');links.append(b);
 }
 actions.append(menuPassCard(),links);main.append(actions);
 const utility=menuEl('nav','show-utility');utility.setAttribute('aria-label','More game menus');
 for(const [b,label]of [[keep.howBtn,'How to play'],[menuButton('menuSettingsTitle','',menuShowSettings),'Settings'],[menuButton('menuFeaturedTitle','',menuOpenFeatured),'Featured maps']]){
  b.className='show-button';b.removeAttribute('style');b.textContent=label;b.setAttribute('aria-haspopup','dialog');utility.append(b);
 }
 main.append(utility);
 const foot=menuEl('footer','show-foot');const score=menuEl('span','show-best','Best ');keep.titleBest.removeAttribute('style');score.append(keep.titleBest);foot.append(score);
 keep.devTitle.className='text-button';keep.devTitle.textContent='Developer tools';foot.append(keep.devTitle);if(policy)foot.append(policy);main.append(foot);
 card.append(splash,main);
 const featured=menuNewOverlay('menuFeaturedOverlay','menuFeaturedHeading'),dialog=menuEl('article','modal-card menu-dialog');
 dialog.append(menuHeader('THE BROADCAST CIRCUIT','FEATURED MAPS','menuFeaturedHeading',menuButton('menuFeaturedBack','← Back',menuCloseFeatured)));
 const body=menuEl('div','menu-body','<p class="show-featured-note">Pick a room, learn the rules, then take a practice run. Practice scores and records are not saved.</p>');
 const grid=menuEl('div','menu-theme-grid');
 MENU_THEMES.forEach((t,i)=>{
  const b=themeButtons[i];b.className='menu-theme';b.removeAttribute('style');b.style.setProperty('--theme',t.color);b.type='button';b.setAttribute('aria-label','View '+t.name+' guide');b.setAttribute('aria-haspopup','dialog');
  b.innerHTML='<span class="menu-theme-index">MAP '+String(i+1).padStart(2,'0')+'</span><span><strong class="menu-theme-name">'+t.name+'</strong><span class="menu-theme-kind">'+t.kind+'</span></span><span class="menu-theme-open">VIEW GUIDE →</span>';
  // Replace the direct shortcuts with guide entry. Geometry used a listener rather than onclick.
  if(t.id==='geometry')b.removeEventListener('click',beginGeometryPractice);
  b.onclick=()=>menuThemeGuide(t.id);grid.append(b);
 });
 body.append(grid);dialog.append(body);featured.append(dialog);
}
function menuCollapseSplash(){menuUI.splash=false;$('showSplash').hidden=true;$('showSplash').inert=true;$('showMenu').hidden=false;$('showMenu').inert=false;}
function menuEnterShow(){
 if(state.mode!=='title')return;
 menuCollapseSplash();$('startBtn').focus({preventScroll:true});
}

function menuOpenFeatured(){
 if(state.mode!=='title')return;
 menuUI.featuredReturn=menuSnapshot();state.mode='featured';clearInputs();setOverlay('menuFeaturedOverlay');$('menuFeaturedBack').focus({preventScroll:true});
}
function menuCloseFeatured(){if(state.mode==='featured')menuRestore(menuUI.featuredReturn);}
function menuBuildThemes(){
 for(const t of MENU_THEMES){
  const overlay=$(t.overlay)||menuNewOverlay(t.overlay,t.heading);overlay.setAttribute('aria-labelledby',t.heading);
  const card=menuEl('article','modal-card menu-dialog theme-dialog');card.style.setProperty('--theme',t.color);
  const back=menuButton(t.close,'← Back',()=>menuThemeGuide(t.id,false));
  card.append(menuHeader('FEATURED THEME MAP / '+t.name.toUpperCase(),t.title,t.heading,back));
  const body=menuEl('div','menu-body','<div class="theme-intro">'+menuIcon(t.icon)+'<p>'+t.intro+'</p></div>');
  const rules=menuEl('div','theme-rule-grid');t.rules.forEach(([title,text],i)=>rules.append(menuEl('section','theme-rule','<span class="theme-rule-number">0'+(i+1)+'</span><h3>'+title+'</h3><p>'+text+'</p>')));body.append(rules);
  const controls=menuEl('details','menu-details','<summary>Controls + room rules</summary><p>'+t.controls+'</p>');body.append(controls);
  if(t.id==='halo'){
   const options=Object.entries(H_GUNS).map(([key,v])=>'<option value="'+key+'">'+escapeHTML(v.name)+'</option>').join('');
   const loadout=menuEl('details','menu-details','<summary>Starting weapons</summary><div class="halo-loadouts"><label for="haloPrimary">WEAPON ONE<select id="haloPrimary">'+options+'</select></label><label for="haloSecondary">WEAPON TWO<select id="haloSecondary">'+options+'</select></label></div>');loadout.id='menuHaloLoadout';body.append(loadout);
  }
  card.append(body);const foot=menuEl('footer','menu-footer','<p class="menu-theme-status">Solo practice. Scores and records are not saved.</p>');
  foot.append(menuButton(t.start,'START PRACTICE →',()=>menuStartPractice(t.id),'primary'));card.append(foot);overlay.replaceChildren(card);
 }
 $('haloPrimary').value='assault';$('haloSecondary').value='plasmaPistol';
 // Existing pause-guide callbacks now use the same navigation and focus return.
}
function menuBuildSettings(){
 const overlay=menuNewOverlay('menuSettingsOverlay','menuSettingsHeading');
 const card=menuEl('div','modal-card menu-dialog');card.append(menuHeader('GAME OPTIONS','SETTINGS','menuSettingsHeading',menuButton('menuSettingsBack','← Back',menuCloseSettings)));
 const audioPanel=menuEl('section'),displayPanel=menuEl('section'),controlPanel=menuEl('section');
 const targets={volume:audioPanel,musicVolume:audioPanel,announcerVolume:audioPanel,effects:displayPanel,geoGlow:displayPanel,showHud:displayPanel,autoFullscreen:displayPanel,touchAuto:controlPanel};
 const labels={volume:'Master volume',musicVolume:'Music volume',announcerVolume:'Announcer volume',effects:'Screen shake + flash',geoGlow:'Neon room glow',showHud:'Show score + lives',autoFullscreen:'Full screen on start',touchAuto:'Touch auto-fire + aim assist'};
 Object.entries(targets).forEach(([id,panel])=>{
  const input=$(id),row=input.closest('.settings');row.querySelector('label').textContent=labels[id];
  if(input.type==='range'){
   const output=menuEl('output');output.htmlFor=id;output.id=id+'Readout';output.textContent=input.value+'%';row.append(output);
   input.addEventListener('input',()=>{output.textContent=input.value+'%';input.setAttribute('aria-valuetext',input.value+' percent');});
  }
  panel.append(row);
 });
 const sound=menuEl('div','pause-tools');sound.append($('soundBtn'));audioPanel.append(sound,menuEl('p','menu-settings-note','Press M at any time to mute or unmute. These levels are saved on this device.'));
 const visual=menuEl('div','pause-tools');const crt=$('crtBtn');crt.setAttribute('aria-label','Toggle screen scan lines');crt.innerHTML=crt.querySelector('svg').outerHTML+' Scan lines';visual.append(crt,menuButton('menuFullscreen','Toggle full screen',fullscreen,'tool'));displayPanel.append(visual);
 controlPanel.insertAdjacentHTML('beforeend','<dl class="menu-key-table"><dt>MOVE</dt><dd>W A S D · Left stick</dd><dt>AIM + FIRE</dt><dd>Arrow keys · I J K L · Right stick<br>Or hold the left mouse button.</dd><dt>PERK</dt><dd>Space · ordinary rooms only</dd><dt>CAMERA</dt><dd>Z changes between the full arena and close view.</dd></dl><p class="menu-settings-note">On touch screens, drag on the left to move. Drag on the right to aim and fire.</p>');
 menuTabs(card,[{id:'menuAudioPanel',label:'Audio',panel:audioPanel},{id:'menuDisplayPanel',label:'Display',panel:displayPanel},{id:'menuControlPanel',label:'Controls',panel:controlPanel}],'Settings sections');
 const foot=menuEl('footer','menu-footer','<p>Changes apply at once.</p>');foot.append(menuButton('menuSettingsDone','DONE',menuCloseSettings,'primary'));card.append(foot);overlay.append(card);
}
function menuBuildPause(){
 const card=document.querySelector('#pauseOverlay .modal-card');
 const keep={};for(const id of ['pauseHeading','pauseNote','resumeBtn','pauseMap','pauseHowBtn','pauseRecords','devPause','restartBtn','geoExitPractice','coopLeaveGame','runBoosts','pauseTools'])keep[id]=$(id);
 const head=menuEl('header','menu-header','<div><div class="card-eyebrow">CURRENT RUN</div></div>');head.firstElementChild.append(keep.pauseHeading,keep.pauseNote);
 card.classList.add('menu-dialog');card.replaceChildren(head);
 const body=menuEl('div','menu-body'),layout=menuEl('div','menu-pause-layout'),actions=menuEl('section','menu-action-list');actions.setAttribute('aria-label','Pause actions');
 keep.pauseMap.textContent='Circuit map';keep.pauseHowBtn.textContent='How to play';keep.pauseRecords.textContent='Player records';
 const settings=menuButton('menuPauseSettings','Settings',menuShowSettings);
 const roomGuide=menuButton('menuPauseRoomGuide','Room guide',()=>{const t=MENU_THEMES.find(x=>x.id===circuit.current);if(t)menuThemeGuide(t.id);});
 actions.append(keep.pauseMap,roomGuide,keep.pauseHowBtn,settings,keep.pauseRecords);
 const aside=menuEl('aside','menu-run-aside','<h3 class="menu-panel-title">THIS RUN</h3><div id="menuRunScore" class="menu-run-score">$0</div><div id="menuRunMeta" class="menu-run-meta"></div>');aside.append(keep.runBoosts);layout.append(actions,aside);body.append(layout);
 const more=menuEl('details','menu-details menu-pause-more','<summary>Developer tools</summary>');keep.devPause.textContent='Open playtest tools';more.append(keep.devPause);body.append(more);card.append(body);
 const foot=menuEl('footer','menu-footer');const exits=menuEl('div','menu-pause-exit');keep.restartBtn.textContent='Restart run';exits.append(keep.restartBtn,menuButton('menuPauseHome','Main menu',menuAskHome));keep.resumeBtn.textContent='RESUME GAME →';foot.append(exits,keep.resumeBtn);card.append(foot);
 // Keep external references valid. These actions are replaced by the common exit action.
 keep.geoExitPractice.hidden=true;keep.geoExitPractice.style.display='none';keep.coopLeaveGame.style.display='none';card.append(keep.geoExitPractice,keep.coopLeaveGame,keep.pauseTools);keep.pauseTools.hidden=true;
 keep.restartBtn.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();menuConfirm('RESTART THIS RUN?','Start again from the beginning? This resets the current run and sponsor boosts. Player records will not be deleted.','Restart run',menuRestart);},true);
}
function menuBuildHelp(){
 const overlay=$('howOverlay'),old=overlay.querySelector('.modal-card'),pairs=[...old.querySelectorAll('.how-grid dt')].map(dt=>({key:dt.textContent.trim(),dt,dd:dt.nextElementSibling}));
 const goal=old.querySelector('.how-goal'),allPs=[...old.querySelectorAll(':scope > p')];
 const credits=allPs.at(-1),life=allPs.find(p=>p.textContent.startsWith('One hit')),touch=old.querySelector('.touch-help');
 const back=$('howX');back.className='secondary';back.textContent='← Back';back.setAttribute('aria-label','Back');
 const done=$('closeHowBtn');done.textContent='DONE';
 const card=menuEl('div','modal-card menu-dialog');card.append(menuHeader('GAME GUIDE','HOW TO PLAY','howHeading',back));
 const controls=menuEl('section'),rules=menuEl('section'),rooms=menuEl('section');
 const controlList=menuEl('dl','how-grid'),ruleList=menuEl('dl','how-grid');
 const controlKeys=['MOVE','AIM + FIRE','SPACE / PERK','TOUCH','PAUSE','MAP'];
 for(const pair of pairs){
  if(pair.key==='NEON ROOM')continue;
  if(pair.key==='SPACE / PERK')pair.dd.innerHTML='<ul class="menu-perk-help"><li><b>A · Wipe Pocket</b>Use a stored screen wipe to clear threats.</li><li><b>B · Two-Gun Act</b>Throw your equipped special gun and swap to the stored gun.</li><li><b>C · Pull</b>Collect nearby items instantly. Recharges in 10 seconds.</li></ul>';
  if(pair.key==='MAP')pair.dd.innerHTML='Q · Gamepad Select · Pause menu<br>Inspect room rules, exits, and secret clues. Travel through doors during play.';
  (controlKeys.includes(pair.key)?controlList:ruleList).append(pair.dt,pair.dd);
 }
 controls.append(controlList);if(touch)controls.append(touch);controls.append(menuEl('p','small-print','Press Z to change between the full arena and close view. Change sound and display options in Settings.'));
 if(goal)rules.append(goal);rules.append(ruleList);if(life)rules.append(life);
 rooms.innerHTML='<p class="small-print">Open a room guide to read its objective and controls. These guides do not start a new run.</p>';
 const roomLinks=menuEl('div','menu-action-list');MENU_THEMES.forEach(t=>roomLinks.append(menuButton('menuHelp-'+t.id,t.name,()=>menuThemeGuide(t.id))));rooms.append(roomLinks);
 const about=menuEl('details','menu-details','<summary>Game credits</summary>');if(credits)about.append(credits);rooms.append(about);
 menuTabs(card,[{id:'menuHowControls',label:'Controls',panel:controls},{id:'menuHowRules',label:'Game rules',panel:rules},{id:'menuHowRooms',label:'Room guides',panel:rooms}],'How to play sections');
 const foot=menuEl('footer','menu-footer','<p>Keyboard, mouse, gamepad, and touch.</p>');foot.append(done);card.append(foot);overlay.replaceChildren(card);
}
function menuFrameExisting(overlayId,cardSelector,headSelector){
 const card=document.querySelector('#'+overlayId+' '+cardSelector),head=card.querySelector(headSelector);card.classList.add('menu-dialog');head.classList.add('menu-header');
 const body=menuEl('div','menu-body');for(const child of [...card.children])if(child!==head)body.append(child);card.replaceChildren(head,body);return{card,head,body};
}
function menuBuildMap(){
 const {card,body}=menuFrameExisting('mapOverlay','.map-card','.map-head');$('mapClose').textContent='← Back';
 const picker=menuEl('div','menu-map-picker','<label for="menuMapRoom">INSPECT A ROOM</label><select id="menuMapRoom" aria-describedby="menuMapHint"></select><p id="menuMapHint">Inspect a level and its secret requirement. Follow the arrows from 1 to 9.</p>');
 card.insertBefore(picker,body);$('menuMapRoom').onchange=e=>selectMapRoom(e.target.value);
 $('mapDetail').tabIndex=-1;
 $('mapDetail').addEventListener('click',e=>{const button=e.target.closest('[data-map-exit]');if(button){selectMapRoom(button.dataset.mapExit);$('mapDetail').focus({preventScroll:true});}});
}
function menuMapDetails(){
 const picker=$('menuMapRoom');if(!picker)return;
 if(picker.dataset.route!==CIRCUIT_MODE){picker.replaceChildren(...CIRCUIT_ROUTE.map((id,i)=>{const option=menuEl('option','',(i+1)+'. '+escapeHTML(ROOMS[id].name));option.value=id;return option;}));picker.dataset.route=CIRCUIT_MODE;}
 picker.value=mapSelection;
 const next=circuitNext(mapSelection),section=menuEl('section','menu-map-exits','<h3 class="menu-panel-title">NEXT LEVEL · NORTH DOOR</h3>');
 if(next!=='finish'){const button=menuEl('button','secondary','<span>NEXT</span>'+escapeHTML(ROOMS[next].name)+' <span aria-hidden="true">→</span>');button.type='button';button.dataset.mapExit=next;section.append(button);}
 else section.append(menuEl('p','small-print','Clear the House, then use the north door to cash out and finish the show.'));
 $('mapDetail').append(section);
}

function menuBuildRecords(){
 const {card,head,body}=menuFrameExisting('recordsOverlay','.records-card','.records-head');
 $('recordsHeading').textContent='PLAYER RECORDS';$('recordsClose').textContent='← Back';
 const nav=body.querySelector('.record-nav'),account=menuEl('section','record-panel menu-account-panel','<h3 class="menu-panel-title">SAVE ACROSS DEVICES</h3>');account.id='recordAccount';account.setAttribute('aria-label','Account and cloud saves');account.hidden=true;
 const accountCard=body.querySelector('.record-account'),sync=$('recordSync'),policies=body.querySelector('.policy-links');
 account.append(accountCard,$('recordProfile'),$('recordFootnote'),policies);body.append(account);
 const button=menuButton('recordAccountTab','ACCOUNT',()=>{records.tab='account';recordCheckpoint();recordRender();},'');button.dataset.recordTab='account';button.setAttribute('aria-pressed','false');nav.append(button);
 for(const tab of nav.querySelectorAll('button'))tab.addEventListener('click',()=>{body.scrollTop=0;});
 const footer=menuEl('footer','menu-footer menu-record-status');footer.append(sync);card.replaceChildren(head,nav,body,footer);
 $('recordBoardMode').previousSibling.textContent='SCOREBOARD';
}
function menuBuildCoop(){
 const {card,head,body}=menuFrameExisting('coopOverlay','.coop-card','.coop-top');
 $('coopHeading').textContent='ONLINE CO-OP';head.querySelector('.card-eyebrow').textContent='PLAY WITH FRIENDS / 2–4 PLAYERS';
 const name=menuEl('div','menu-coop-name');name.id='menuCoopName';name.append(document.querySelector('label[for="coopName"]'),$('coopName'),menuEl('p','small-print','This is the name your teammates will see.'));
 const connect=$('coopConnect'),host=menuEl('section','menu-coop-option','<h3>HOST A GAME</h3><p>Create a room and share its code with your friends.</p>'),join=menuEl('section','menu-coop-option','<h3>JOIN FRIENDS</h3><p>Enter the room code shared by your host.</p>');host.id='menuCoopHost';
 const route=$('menuCoopRoute');const hostButton=$('coopHost');hostButton.textContent='CREATE ROOM →';host.append(route,hostButton);
 join.append(document.querySelector('label[for="coopCode"]'),document.querySelector('.coop-join'));connect.replaceChildren(host,join);connect.className='menu-coop-options';
 $('coopCode').setAttribute('aria-describedby','coopStatus');$('coopJoin').textContent='JOIN ROOM';
 const room=$('coopRoom'),settings=menuEl('div','menu-coop-room-settings');settings.id='menuCoopRoomSettings';settings.append(room.querySelector('.coop-perk-choice'));room.querySelector('#coopSeats').after(settings);
 const roomActions=menuEl('div','menu-coop-room-actions');roomActions.append($('coopReady'),$('coopStart'),$('coopLeave'));room.append(roomActions);
 const rules=menuEl('details','menu-details menu-coop-rules','<summary>How co-op works</summary>'),info=body.querySelector('.coop-info');info.querySelector('.coop-live').remove();info.querySelector('p').remove();rules.append(...info.children);
 const network=$('coopNetwork');network.classList.add('menu-details');network.querySelector('summary').textContent='Advanced connection settings';
 const footer=menuEl('footer','menu-footer');footer.append($('coopStatus'));body.replaceChildren(name,connect,room,rules,network);card.append(footer);menuLobbySync();
}
function menuLobbySync(){
 const route=$('menuCoopRoute');if(!route)return;
 const connected=coop.players.some(q=>q.connected),target=$(connected?'menuCoopRoomSettings':'menuCoopHost');
 if(route.parentElement!==target)target.prepend(route);
 $('menuCoopName').hidden=connected;
}
function menuBuildPerks(){
 const perk=$('perkOverlay').querySelector('.perk-card'),grid=perk.querySelector('.perk-grid'),countdown=$('perkCountdown');
 countdown.setAttribute('aria-live','off');countdown.setAttribute('role','timer');countdown.setAttribute('aria-label','Time before Wipe Pocket is selected automatically');
 const back=menuButton('menuPerkBack','← Back',menuHome);perk.className='perk-card menu-dialog';
 const header=menuHeader('NEW RUN / STARTING PERK','CHOOSE A STARTING PERK','perkHeading',back);header.firstElementChild.querySelector('.card-eyebrow').id='menuPerkMode';
 const styles=['CLEAR THREATS','KEEP A RESERVE','GATHER SUPPLIES','KEEP YOUR SPECIAL','FIRE THREE TOGETHER','BUILD YOUR FAVORITE','GROW EVERY BONUS','DODGE THE DANGER'];
 [...grid.children].forEach((button,i)=>button.prepend(menuEl('small','menu-choice-kicker',styles[i])));
 const body=menuEl('div','menu-body');body.append(grid);const foot=menuEl('footer','menu-footer','<p>Choose with a click, tap, or A–H. Wipe Pocket is the default.<br>Themed rooms disable starting perks; earned sponsor stats stay.</p>');foot.append(countdown);perk.replaceChildren(header,body,foot);
}
function menuBuildClasses(){
 const card=document.querySelector('#gClassOverlay .modal-card'),grid=card.querySelector('.gclass-grid'),timer=$('gClassTimer'),status=$('gClassStatus');card.classList.add('menu-dialog');
 const head=menuHeader('THE GAUNTLET / CLASS SELECT','CHOOSE YOUR CLASS','gClassHeading');
 const body=menuEl('div','menu-body');body.append(grid);
 const foot=menuEl('footer','menu-footer');foot.append(status,timer);card.replaceChildren(head,body,foot);
 timer.setAttribute('aria-label','Time before Warrior is selected automatically');
 [...grid.children].forEach((button,i)=>button.prepend(menuEl('small','menu-choice-kicker','PRESS '+(i+1))));
}
function menuBuildResults(){
 const card=document.querySelector('#endOverlay .modal-card'),eyebrow=$('endEyebrow'),heading=$('endHeading'),stats=card.querySelector('.result-stats'),rating=card.querySelector('.result-line'),note=$('endNote');
 const head=menuEl('header','menu-header','<div></div>');head.firstElementChild.append(eyebrow,heading);card.classList.add('menu-dialog');
 const score=menuEl('div','menu-result-score','<span>TOTAL WINNINGS</span>');score.append($('endScore'));
 const body=menuEl('div','menu-body');body.append(score,stats,rating,note);
 const actions=menuEl('div','menu-result-actions');actions.append($('continueBtn'),$('againBtn'));
 const recordBtn=$('endRecords'),devBtn=$('devEnd');recordBtn.textContent='Player records';devBtn.textContent='Developer tools';
 const links=menuEl('div','menu-end-links');links.append(recordBtn,menuButton('menuEndHome','Main menu',menuHome));
 const more=menuEl('details','menu-details menu-result-more','<summary>Developer tools</summary>');more.append(devBtn);body.append(more);
 const footer=menuEl('footer','menu-footer menu-result-footer');footer.append(actions,links);card.replaceChildren(head,body,footer);
 $('againBtn').addEventListener('click',e=>{if(!menuUI.practice&&!dev.active)return;e.preventDefault();e.stopImmediatePropagation();menuRestart();},true);
}
function menuBuildDeveloper(){
 const shortcuts=document.querySelector('#dev-panel-quick .dev-shortcuts'),buttons=[...shortcuts.children];shortcuts.className='menu-dev-presets';
 const groups=[['ROOMS',button=>button.matches('[data-h-stage="relays"],[data-rob-wave="1"],[data-tilt-start="banks"],[data-gnt-start="dungeon"],[data-start="geometry"]')],['BOSSES + LATE WAVES',button=>!button.matches('[data-start="vault"]')],['BONUS ROOM',()=>true]];
 for(const [name,matches]of groups){const section=menuEl('section','','<h3 class="menu-panel-title">'+name+'</h3>'),grid=menuEl('div','menu-dev-preset-grid');for(const button of buttons.filter(button=>button.parentElement===shortcuts&&matches(button)))grid.append(button);section.append(grid);shortcuts.append(section);}
 const picker=menuEl('div','menu-dev-section','<label for="menuDevSection">TOOL SECTION</label><select id="menuDevSection"></select>');
 for(const [id,label]of Object.entries(DEV_TABS)){const option=menuEl('option','',escapeHTML(label));option.value=id;$('dev-tab-'+id).setAttribute('aria-label',label);picker.querySelector('select').append(option);}
 picker.querySelector('select').onchange=e=>{dev.query='';$('devSearch').value='';devSelectTab(e.target.value);};document.querySelector('.dev-main').prepend(picker);
 menuDevSync();
}
function menuDevSync(){
 if(!$('menuDevSection'))return;$('menuDevSection').value=dev.tab;
 $('devEnable').hidden=dev.active||['title','end'].includes(dev.returnMode);
 for(const id of ['devResume','devInspect'])$(id).hidden=!dev.active||dev.returnMode==='end';
 $('devExit').hidden=!dev.active;
}
function menuBuildOtherScreens(){
 menuBuildMap();menuBuildRecords();menuBuildCoop();menuBuildPerks();menuBuildClasses();menuBuildResults();menuBuildDeveloper();
 const confirm=menuNewOverlay('menuConfirmOverlay','menuConfirmHeading'),confirmCard=menuEl('div','modal-card menu-dialog');
 confirmCard.append(menuHeader('CURRENT RUN','LEAVE THIS RUN?','menuConfirmHeading'));
 confirmCard.append(menuEl('div','menu-body','<p id="menuConfirmCopy"></p>'));
 const confirmFoot=menuEl('footer','menu-footer');confirmFoot.append(menuButton('menuConfirmCancel','Cancel',menuCancelConfirm),menuButton('menuConfirmAccept','Leave run',menuAcceptConfirm,'primary'));confirmCard.append(confirmFoot);confirm.append(confirmCard);
}
function menuSync(name){
 if(!menuUI.ready)return;
 // Direct entries such as an account callback or F8 return to the main menu.
 if(menuUI.splash&&name!=='titleOverlay'){
  menuCollapseSplash();
 }
 menuUI.activeOverlay=name?$(name):null;
 for(const overlay of document.querySelectorAll('.overlay')){
  const visible=!overlay.classList.contains('hidden');overlay.inert=!visible;overlay.setAttribute('aria-hidden',String(!visible));
 }
 canvas.inert=!!name;
 if(name==='titleOverlay'){menuUI.spot=(menuUI.spot||0)+1;menuPassSync();}
 if(name==='pauseOverlay'){
  $('menuRunScore').textContent=money(state.score);
  const mode=roomEditor.test?'ROOM TEST':menuUI.practice?'SOLO PRACTICE':dev.active?'DEVELOPER TEST':'PLAYTEST CIRCUIT';
  $('menuRunMeta').textContent=mode+' · '+state.lives+' LIVES';
  const t=MENU_THEMES.find(x=>x.id===circuit.current);$('menuPauseRoomGuide').hidden=!t;if(t)$('menuPauseRoomGuide').textContent=t.title+' guide';
  $('menuPauseHome').textContent=coop.running?'Leave game':'Main menu';
 }
 if(name==='mapOverlay'){
  const note=document.querySelector('#mapOverlay .map-instruction');
  note.textContent=mapReturn==='title'?'Select a room to read its rules and secret clues. Start a run to travel through the circuit.':coop.running&&coop.role==='client'?'Select a room to read its rules. Your team is still playing while this map is open.':'Select a room to read its rules. Return to the game and use a door to travel. The game is paused.';
 }
 if(name==='perkOverlay'){
  $('menuPerkMode').textContent=(geoPractice?'WARS OF GEOMETRY / PRACTICE':'PLAYTEST CIRCUIT / 9 LEVELS')+' / STARTING PERK';
  $('menuPerkBack').hidden=coop.running;
 }
}
function menuActiveOverlay(){const overlay=menuUI.activeOverlay;return overlay&&!overlay.inert&&!overlay.classList.contains('hidden')?overlay:null;}
function menuFocusables(root){return [...root.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]')].filter(el=>el.tabIndex>=0&&!el.closest('[hidden],[inert]')&&el.getClientRects().length>0);}
function menuFocusStep(direction){
 const focused=document.activeElement,horizontal=direction==='left'||direction==='right',step=direction==='right'?1:-1;
 if(horizontal&&focused?.matches('[role=tab]')){
  const tabs=[...focused.closest('[role=tablist]').querySelectorAll('[role=tab]:not(:disabled)')],index=tabs.indexOf(focused);
  const next=tabs[(index+step+tabs.length)%tabs.length];next?.click();next?.focus({preventScroll:true});return;
 }
 if(horizontal&&focused?.matches('input[type=range],select')){
  const before=focused.value;
  if(focused.matches('select')){const options=[...focused.options].filter(option=>!option.disabled);const index=options.indexOf(focused.selectedOptions[0]);focused.value=options[clamp(index+step,0,options.length-1)]?.value??before;}
  else focused.stepUp(step);
  if(focused.value!==before){focused.dispatchEvent(new Event('input',{bubbles:true}));focused.dispatchEvent(new Event('change',{bubbles:true}));}return;
 }
 const root=menuActiveOverlay();if(!root)return;const list=menuFocusables(root);if(!list.length)return;
 const current=document.activeElement;if(!list.includes(current)){list[0].focus();return;}
 const r=current.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;let target=null,best=Infinity;
 for(const node of list){if(node===current)continue;const rect=node.getBoundingClientRect(),dx=rect.x+rect.width/2-cx,dy=rect.y+rect.height/2-cy;
  const primary=direction==='left'?-dx:direction==='right'?dx:direction==='up'?-dy:dy,secondary=['left','right'].includes(direction)?Math.abs(dy):Math.abs(dx);
  if(primary<=3)continue;const score=primary+secondary*3;if(score<best){best=score;target=node;}
 }
 if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest'});}
}
function menuBack(){
 if(state.mode==='featured'){menuCloseFeatured();return;}
 if(state.mode==='menuSettings'){menuCloseSettings();return;}
 if(state.mode==='menuConfirm'){menuCancelConfirm();return;}
 const t=MENU_THEMES.find(x=>x.overlay===state.mode);if(t){menuThemeGuide(t.id,false);return;}
 if(state.mode==='help')closeHow();else if(state.mode==='map')closeMap();else if(state.mode==='records')closeRecords();else if(state.mode==='pause')resumeGame();else if(state.mode==='lobby')coopBack();else if(state.mode==='dev')devClose();else if(state.mode==='perk'&&!coop.running)menuHome();else if(state.mode==='end')menuHome();
}
function menuDefaultAction(){
 const overlay=menuActiveOverlay();if(!overlay)return;
 if(state.mode==='title'){
  (menuUI.splash?$('showEnter'):$('startBtn')).click();return;
 }
 if(state.mode==='pause'){resumeGame();return;}
 if(state.mode==='end'){
  const continued=$('continueBtn');
  (continued.getClientRects().length&&!continued.disabled?continued:$('againBtn')).click();return;
 }
 const primary=[...overlay.querySelectorAll('.primary')].find(el=>el.getClientRects().length&&!el.disabled&&!el.closest('[hidden]'));
 if(primary)primary.click();else menuBack();
}
function menuKeydown(e){
 if(!menuUI.ready)return;const overlay=menuActiveOverlay();if(!overlay)return;
 const target=e.target instanceof Element?e.target:null;
 if(state.mode==='roomEditor'&&!e.altKey&&roomEditorKeydown(e,target))return;
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='Tab'){
  const list=menuFocusables(overlay),i=list.indexOf(document.activeElement);e.stopImmediatePropagation();
  if(!list.length){e.preventDefault();overlay.tabIndex=-1;overlay.focus();return;}
  if(e.shiftKey&&(i<=0)){e.preventDefault();list.at(-1).focus();}else if(!e.shiftKey&&(i<0||i===list.length-1)){e.preventDefault();list[0].focus();}return;
 }
 // Keep the existing developer and class-select shortcuts.
 if(state.mode==='dev'||state.mode==='classChoice'||e.code==='F8'||e.code==='F9')return;
 // A held activation key must not trigger a newly focused menu action.
 if(e.repeat&&['Enter','Space'].includes(e.code)&&!target?.closest('input,select,textarea,[contenteditable=true]')){
  e.preventDefault();e.stopImmediatePropagation();return;
 }
 if(state.mode==='title'&&menuUI.splash&&['Enter','Space'].includes(e.code)){
  e.preventDefault();e.stopImmediatePropagation();menuEnterShow();return;
 }
 if(target?.matches('[role=tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)menuBack();return;}
 if(state.mode==='perk'&&e.code.startsWith('Key')&&Object.hasOwn(STARTING_PERKS,e.code.slice(3))){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)finishPerkSelection(e.code.slice(-1));return;}
 if(target?.closest('input,select,textarea,[contenteditable=true]')){e.stopImmediatePropagation();return;}
 if(target?.closest('[data-room]'))return;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();menuFocusStep(e.code.slice(5).toLowerCase());return;}
 if(e.code==='KeyM'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggleSound();return;}
 if(e.code==='KeyP'&&state.mode==='pause'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)resumeGame();return;}
 if(e.code==='KeyQ'&&state.mode==='map'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)closeMap();return;}
 if(e.code==='Enter'&&!target?.closest('button,a,summary')){
  e.preventDefault();if(!e.repeat){if(state.mode==='title')menuDefaultAction();else if(state.mode==='pause')resumeGame();else if(state.mode==='end')menuDefaultAction();}
 }
 // Native button activation remains intact. Do not send menu keys to the arena.
 e.stopImmediatePropagation();
}
// Install before the individual menu key handlers so one dialog owns each key.
window.addEventListener('keydown',menuKeydown,true);
// WebKit does not focus buttons on pointer clicks. Capture the launcher before
// a dialog snapshots its return target, so Back restores keyboard navigation.
window.addEventListener('click',e=>{
 const target=e.target instanceof Element?e.target.closest('button,a[href],summary'):null;
 if(target&&!target.disabled&&menuActiveOverlay()?.contains(target))target.focus({preventScroll:true});
},true);
function menuSetup(){
 const hint=menuEl('p','boss-hint');hint.id='bossHint';hint.hidden=true;hint.setAttribute('role','status');$('screenWrap').append(hint);
 const style=document.createElement('style');style.id='menuRefreshStyles';style.textContent=MENU_REFRESH_CSS+SHOW_CSS;document.head.append(style);
 document.body.classList.add('menu-ui','host-show');
 menuBuildTitle();menuBuildThemes();menuBuildSettings();menuBuildHelp();menuBuildPause();menuBuildOtherScreens();
 const previousDevStart=devStart;devStart=function(...args){if(state.mode==='dev'||state.mode==='devStep')menuUI.practice=null;return previousDevStart(...args);};
 const previousOverlay=setOverlay;setOverlay=function(name){previousOverlay(name);for(const id of ['menuSettingsOverlay','menuConfirmOverlay','geoGuide','menuFeaturedOverlay'])$(id).classList.toggle('hidden',id!==name);menuSync(name);};
 // Navigate menus with the D-pad or left stick. The original combat controls are unchanged.
 const previousPad=pollPadMenu;
 pollPadMenu=function(){
  const overlay=menuActiveOverlay();
  let pad;try{pad=[...(navigator.getGamepads?.()||[])].find(p=>p?.connected);}catch{}
  const pressed=i=>!!pad?.buttons?.[i]?.pressed;
  if(state.mode==='play'&&state.roomBriefing){
   if(pressed(9)&&!menuUI.pad.start)pauseGame();else if(pressed(0)&&!menuUI.pad.confirm||pressed(3)&&!xLocal.pad)arcadeDismissRules();
   xLocal.pad=pressed(3);rLocal.pad=tLocal.pad=gRuntime.potionPad=pressed(3);padPrevious.wipe=pressed(6);padPrevious.confirm=pressed(0);padPrevious.start=pressed(9);menuUI.pad={direction:null,confirm:pressed(0),back:pressed(1),start:pressed(9)};return;
  }
  if(!overlay||['dev','devStep','classChoice'].includes(state.mode)){
   previousPad();
   // Keep held-button state across play/menu transitions. One Start press must
   // pause once, not resume again on the next animation frame.
   menuUI.pad={direction:null,confirm:pressed(0),back:pressed(1),start:pressed(9)};
   return;
  }
  if(!pad)return;
  const now=performance.now(),axes=pad.axes||[];
  const direction=pressed(12)||axes[1]<-.6?'up':pressed(13)||axes[1]>.6?'down':pressed(14)||axes[0]<-.6?'left':pressed(15)||axes[0]>.6?'right':null;
  if(direction&&(menuUI.pad.direction!==direction||now-menuUI.padAt>210)){menuFocusStep(direction);menuUI.padAt=now;}
  if(pressed(0)&&!menuUI.pad.confirm){const focus=document.activeElement;if(overlay.contains(focus)){if(focus.matches('button,summary,a,input[type=checkbox],input[type=radio]')&&!focus.disabled)focus.click();}else menuDefaultAction();}
  if(pressed(1)&&!menuUI.pad.back)menuBack();
  if(pressed(9)&&!menuUI.pad.start)menuDefaultAction();
  if(pressed(8)&&!menuUI.pad.map&&state.mode==='map')closeMap();
  menuUI.pad={direction,confirm:pressed(0),back:pressed(1),start:pressed(9),map:pressed(8)};
  padPrevious.confirm=pressed(0);padPrevious.back=pressed(1);padPrevious.start=pressed(9);padPrevious.map=pressed(8);
 };
 menuUI.ready=true;setOverlay('titleOverlay');$('showEnter').focus({preventScroll:true});
}

arcadeSetupPresentation();devSetup();gSetup();tSetup();rSetup();hSetup();xSetup();adaptiveSetupStyles();arcadeSetup();viewRouteSetup();refineSetup();

for(const id of Object.keys(STARTING_PERKS).map(code=>'perk'+code))$(id).addEventListener('click',()=>finishPerkSelection($(id).dataset.perk));$('startBtn').addEventListener('click',()=>{menuUI.practice=null;startRoute();});$('resumeBtn').addEventListener('click',resumeGame);$('restartBtn').addEventListener('click',startGame);$('againBtn').addEventListener('click',startGame);$('continueBtn').addEventListener('click',continueGame);$('howBtn').addEventListener('click',openHow);$('pauseHowBtn').addEventListener('click',openHow);$('closeHowBtn').addEventListener('click',closeHow);$('howX').addEventListener('click',closeHow);$('pauseBtn').addEventListener('click',togglePause);$('touchPause').addEventListener('click',togglePause);$('soundBtn').addEventListener('click',toggleSound);$('crtBtn').addEventListener('click',()=>{crt=!crt;syncSettings();});$('volume').addEventListener('input',e=>{volume=Number(e.target.value)/100;audio.setVolume();save();});$('musicVolume').addEventListener('input',e=>{musicVolume=clamp(Number(e.target.value)/100,0,1);audio.setMusicVolume();save();});$('announcerVolume').addEventListener('input',e=>{announcerVolume=clamp(Number(e.target.value)/100,0,1);audio.setAnnouncerVolume();save();});$('effects').addEventListener('change',e=>{fx=e.target.checked;save();});$('geoGlow').addEventListener('change',e=>{geoGlow=e.target.checked;save();});$('geoPracticeBtn').addEventListener('click',beginGeometryPractice);$('geoExitPractice').addEventListener('click',leaveGeometryPractice);$('touchPulse').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();usePerkAction();});
window.addEventListener('keydown',e=>{if(e.code==='Tab')return;if(e.target instanceof HTMLInputElement&&!['Escape'].includes(e.code))return;const playKeys=['KeyW','KeyA','KeyS','KeyD','KeyI','KeyJ','KeyK','KeyL','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','Space'];if(playKeys.includes(e.code)&&state.mode==='play')e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();togglePause();}else if(e.code==='KeyQ'){e.preventDefault();openMap();}else if(e.code==='KeyM'){e.preventDefault();toggleSound();}else if(e.code==='Space'&&state.mode==='play'){e.preventDefault();usePerkAction();}else if(e.code==='KeyE'&&state.mode==='play'){e.preventDefault();leaveVehicle(false);}else if(e.code==='KeyF'){e.preventDefault();fullscreen();}});
window.addEventListener('keyup',e=>keys.delete(e.code));
function pointerPoint(e){const r=canvas.getBoundingClientRect();return screenToWorld(e.clientX-r.left,e.clientY-r.top);}
function touchPoint(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
function stickRadius(){return clamp(Math.min(view.w,view.h)*.13,38,56);}
function updateStick(t,e){
 const pt=touchPoint(e),radius=stickRadius();let dx=pt.x-t.x,dy=pt.y-t.y,len=Math.hypot(dx,dy);
 // The base follows long drags. Reverse direction without crossing a large dead zone.
 if(len>radius){t.x+=dx/len*(len-radius);t.y+=dy/len*(len-radius);dx=pt.x-t.x;dy=pt.y-t.y;len=radius;}
 t.px=pt.x;t.py=pt.y;
 const strength=clamp((len-4)/(radius*.7-4),0,1);t.dx=len?dx/len*strength:0;t.dy=len?dy/len*strength:0;
 if(strength>.02){t.screenAngle=Math.atan2(t.dy,t.dx);t.angle=t.screenAngle-view.rotation;}
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
 if(state.mode!=='play')return;e.preventDefault();canvas.focus({preventScroll:true});
 try{canvas.setPointerCapture(e.pointerId);}catch{}
 if(e.pointerType==='touch'||e.pointerType==='pen'){
  setInputMode(true);mouse.active=false;const pt=touchPoint(e),which=pt.x<view.w/2?'move':'aim';
  if(!touch[which])touch[which]={id:e.pointerId,x:pt.x,y:pt.y,px:pt.x,py:pt.y,dx:0,dy:0,screenAngle:p.aim+view.rotation,angle:p.aim};
  touchHintUntil=Math.min(touchHintUntil,clock+1.4);
 }else if(e.button===0){setInputMode(false);const pt=pointerPoint(e);mouse.x=pt.x;mouse.y=pt.y;mouse.sx=e.clientX;mouse.sy=e.clientY;mouse.active=true;mouse.down=true;}
});
canvas.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||e.pointerType==='pen'){for(const which of['move','aim'])if(touch[which]?.id===e.pointerId)updateStick(touch[which],e);}
 else{const pt=pointerPoint(e);mouse.x=pt.x;mouse.y=pt.y;mouse.sx=e.clientX;mouse.sy=e.clientY;if(state.mode==='play'&&!touch.move&&!touch.aim){mouse.active=true;}}
});
function pointerUp(e){for(const which of['move','aim'])if(touch[which]?.id===e.pointerId)touch[which]=null;if(e.pointerType==='mouse')mouse.down=false;}
window.addEventListener('pointerup',pointerUp);
window.addEventListener('pointercancel',pointerUp);
canvas.addEventListener('lostpointercapture',pointerUp);
// A focus change is not a hidden page. Rotation can cause a focus change.
window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInputs();if(state?.mode==='play')pauseGame();}});
function selectTouchTarget(angle=null){
 let chosen=null,best=Infinity;
 for(const target of boss&&!boss.dead?[...enemies,boss]:enemies){
  if(target.dead||target.claimable||target.spawn>.34||(isHalo()&&(hIsCloaked(target)||hBlock(p,target,2)))||(isRobotron()&&target.type==='rHulk')||(isGauntlet()&&(!gVisible(p,target,1)||target.type==='gDeath'&&p.gPotions>0)))continue;
  const d=dist(p,target);if(d>760)continue;
  const a=aimFromPlayer(target.x,target.y),diff=angle===null?0:Math.atan2(Math.sin(a-angle),Math.cos(a-angle));
  if(angle!==null&&Math.abs(diff)>.23)continue;
  const score=d+(angle===null?0:Math.abs(diff)*800);
  if(score<best){best=score;chosen=target;}
 }
 return chosen;
}
function inputVector(allowPerk=true){
 if(coop.running&&coop.role==='host'&&p.pid!==0)return coopInputFor(p);
 if(mouse.active&&Number.isFinite(mouse.sx)&&Number.isFinite(mouse.sy)){const pos=pointerPoint({clientX:mouse.sx,clientY:mouse.sy});mouse.x=pos.x;mouse.y=pos.y;}
 let mx=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),my=(keys.has('KeyS')?1:0)-(keys.has('KeyW')?1:0);
 let ax=(keys.has('ArrowRight')||keys.has('KeyL')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyJ')?1:0),ay=(keys.has('ArrowDown')||keys.has('KeyK')?1:0)-(keys.has('ArrowUp')||keys.has('KeyI')?1:0);
 let firing=!!(ax||ay),angle=firing?Math.atan2(ay,ax)-view.rotation:p.aim;
 if(touch.move){mx=touch.move.dx;my=touch.move.dy;}
 if(touch.aim){touch.aim.screenAngle??=touch.aim.angle+view.rotation;angle=touch.aim.screenAngle-view.rotation;touch.aim.angle=angle;firing=true;if(touchAuto){const target=selectTouchTarget(angle);if(target){const wanted=aimFromPlayer(target.x,target.y);const gun=p.vehicle?VEHICLE_STATS[p.vehicle.type].gun:p.weapon;angle+=Math.atan2(Math.sin(wanted-angle),Math.cos(wanted-angle))*(gun==='minigun'?1:.65);}}}
 else if(touchAuto&&touch.move){const target=selectTouchTarget();if(target){angle=aimFromPlayer(target.x,target.y);firing=true;}}
 if(mouse.active&&!firing){angle=aimFromPlayer(mouse.x,mouse.y);firing=mouse.down;}
 let pads=[];try{pads=navigator.getGamepads?navigator.getGamepads():[];}catch{}
 for(const pad of pads){if(!pad||!pad.connected)continue;
  const lx=pad.axes[0]||0,ly=pad.axes[1]||0,rx=pad.axes[2]||0,ry=pad.axes[3]||0;
  if(Math.hypot(lx,ly)>.2){mx=lx;my=ly;}
  if(Math.hypot(rx,ry)>.26){angle=Math.atan2(ry,rx)-view.rotation;firing=true;}else if(pad.buttons[7]?.pressed&&!firing)firing=true;
  const wipe=(isHalo()?false:pad.buttons[4]?.pressed||pad.buttons[5]?.pressed)||pad.buttons[6]?.pressed;
  if(allowPerk&&wipe&&!padPrevious.wipe)usePerkAction();padPrevious.wipe=!!wipe;break;
 }
 const length=Math.hypot(mx,my);if(length>1){mx/=length;my/=length;}
 const movement=worldVector(mx,my);return{mx:movement.x,my:movement.y,angle,firing};
}
function drawTouch(){
 if(!touch.used||state.mode!=='play')return;
 for(const which of['move','aim']){
  const t=touch[which];if(!t)continue;const radius=stickRadius();ctx.globalAlpha=.34;ring(t.x,t.y,radius,'#b6d9d2',1.5);
  ctx.globalAlpha=.62;ring(t.x+t.dx*radius*.6,t.y+t.dy*radius*.6,13,which==='move'?C.cyan:C.gold,2);ctx.globalAlpha=1;
 }
}

window.addEventListener('pagehide',()=>{audio.stopVoice();audio.music(false);});
window.addEventListener('gamepadconnected',()=>{$('inputHint').textContent='GAMEPAD READY · LEFT STICK: MOVE · RIGHT STICK: FIRE';});
window.addEventListener('gamepaddisconnected',()=>{$('inputHint').textContent='KEYBOARD · MOUSE · GAMEPAD · TOUCH';padPrevious={};});
function pollPadMenu(){if(gChoicePad())return;hPollPad();xPollPad();
 if(isRobotron()&&state.mode==='play'){const gp=navigator.getGamepads?.()?.[0],pressed=!!gp?.buttons[3]?.pressed;if(pressed&&!rLocal.pad)rEMP();rLocal.pad=pressed;}else rLocal.pad=false;
 if(isTilt()&&state.mode==='play'){const gp=navigator.getGamepads?.()?.[0],pressed=!!gp?.buttons[3]?.pressed;if(pressed&&!tLocal.pad)tMagnet();tLocal.pad=pressed;}else tLocal.pad=false;
 if(isGauntlet()&&state.mode==='play'){const gp=navigator.getGamepads?.()?.[0],pressed=!!gp?.buttons[3]?.pressed;if(pressed&&!gRuntime.potionPad)gPotion();gRuntime.potionPad=pressed;}else gRuntime.potionPad=false;

 let pads=[];try{pads=navigator.getGamepads?navigator.getGamepads():[];}catch{}
 for(const pad of pads){
   if(!pad)continue;const map=!!pad.buttons[8]?.pressed,start=!!pad.buttons[9]?.pressed,confirm=!!pad.buttons[0]?.pressed,back=!!pad.buttons[1]?.pressed;
   // Out players skip movement updates; still poll their perk trigger to revive.
   if(coop.running&&state.mode==='play'&&state.lives<=0){const pressed=!!(pad.buttons[6]?.pressed||!isHalo()&&(pad.buttons[4]?.pressed||pad.buttons[5]?.pressed));if(pressed&&!padPrevious.wipe)coopClaimLife();padPrevious.wipe=pressed;}
  if(state.mode==='dev'||state.mode==='devStep'){if(back&&!padPrevious.back){if(state.mode==='dev')devClose();else devOpen();}padPrevious={map,start,confirm,back};break;}
  if(map&&!padPrevious.map)openMap();padPrevious.map=map;
  if(start&&!padPrevious.start)togglePause();
  if(back&&!padPrevious.back&&state.mode==='play'&&p.vehicle)leaveVehicle(false);
  padPrevious.start=start;padPrevious.confirm=confirm;padPrevious.back=back;break;
 }
}
// Every themed renderer and the near camera see the same presentation pose.
// Restore simulation coordinates immediately; drawing cannot affect host reconciliation.
const coopRenderWorld=render;
render=function(){
 if(coop.role!=='client'||!coop.running)return coopRenderWorld();
 const q=coopLocal(),shown=coopRenderPosition(q),saved={x:q.x,y:q.y,vehicle:q.vehicle};
 q.x=shown.x;q.y=shown.y;if(q.vehicle)q.vehicle={...q.vehicle,x:q.x,y:q.y};coop.rendering=true;
 try{return coopRenderWorld();}finally{q.x=saved.x;q.y=saved.y;q.vehicle=saved.vehicle;coop.rendering=false;}
};
function frame(timestamp){try{const elapsed=(timestamp-(lastFrame||timestamp))/1000,dt=Math.min(.085,elapsed);lastFrame=timestamp;clock+=dt;adaptiveLayout();coopFrame(dt,elapsed);pollPadMenu();const simSpeed=state.mode==='play'?dv('sim.speed',1):1;accumulator=Math.min(.3,accumulator+dt*simSpeed);while(accumulator>=STEP){
 // Publish this step's wall-clock boundary before update, which may send a snapshot.
 coop._poseAt=timestamp-(accumulator-STEP)*1000/simSpeed;
 update(STEP);accumulator-=STEP;
}render();audio.pumpVoice();audio.music(state.mode==='play');hudClock+=dt;if(hudClock>.08){updateHUD();hudClock=0;}}catch(error){console.error('Game loop error:',error);state.mode='pause';setOverlay('pauseOverlay');$('pauseHeading').textContent='BROADCAST INTERRUPTED';$('caption').textContent='Restart the show to try again.';}requestAnimationFrame(frame);}

$('hudBonuses').addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
$('pauseMap').addEventListener('click',openMap);$('openMap').addEventListener('click',openMap);$('titleMap').addEventListener('click',openMap);$('mapClose').addEventListener('click',closeMap);
$('circuitSvg').addEventListener('click',e=>{const node=e.target.closest('[data-room]');if(node)selectMapRoom(node.dataset.room);});
$('circuitSvg').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const node=e.target.closest('[data-room]');if(node){e.preventDefault();selectMapRoom(node.dataset.room);$('circuitSvg').querySelector('[data-room="'+node.dataset.room+'"]').focus({preventScroll:true});}}});

// ROOM EDITOR / local authoring, shared spawn definitions, isolated playtests.
function roomEditorClone(value){return structuredClone(value);}
function roomEditorResetHistory(){roomEditor.undo=[];roomEditor.redo=[];roomEditor.historyKey=null;roomEditor.placed=-1;roomEditor.drag=null;}
function roomEditorRemember(key=null){
 if(key&&roomEditor.historyKey===key)return;
 roomEditor.undo.push(roomEditorClone(roomEditor.draft));if(roomEditor.undo.length>100)roomEditor.undo.shift();
 roomEditor.redo=[];roomEditor.historyKey=key;
}
function roomEditorHistory(redo=false){
 const from=redo?roomEditor.redo:roomEditor.undo,to=redo?roomEditor.undo:roomEditor.redo;if(!from.length)return;
 const focus=document.activeElement?.id;
 to.push(roomEditorClone(roomEditor.draft));roomEditor.draft=from.pop();roomEditor.historyKey=null;roomEditor.drag=null;
 roomEditor.placed=Math.min(roomEditor.placed,roomEditor.draft.initialEnemies.length-1);roomEditorRender();roomEditorStatus(redo?'Edit restored.':'Edit undone.');
 if(focus&&$(focus)&&!$(focus).disabled)$(focus).focus({preventScroll:true});
}
function roomEditorHistoryUI(){if($('reUndo')){$('reUndo').disabled=!roomEditor.undo.length;$('reRedo').disabled=!roomEditor.redo.length;}}
function roomEditorPosition(type,x,y,snap=false){
 const r=ENEMY_SPECS[type][2],b=ROOM_EDITOR_BOUNDS,step=snap?20:1;
 return{x:clamp(Math.round(x/step)*step,b.l+r,b.r-r),y:clamp(Math.round(y/step)*step,b.t+r,b.b-r)};
}
function roomEditorAddFormation(x=480,y=280){
 const b=roomEditor.brush,p=roomEditor.draft,n=b.formation==='single'?1:b.count,gap=b.formation==='single'?60:b.spacing,cols=Math.ceil(Math.sqrt(n));
 if(!Number.isInteger(n)||n<1||n>40||!Number.isFinite(gap)||gap<32||gap>160){roomEditorStatus('Use 1–40 enemies and spacing between 32 and 160.');return;}
 if(p.initialEnemies.length+n>p.cap){roomEditorStatus('This formation exceeds the '+p.cap+' enemy cap. Raise Maximum active enemies in Spawning first.');return;}
 const points=Array.from({length:n},(_,i)=>{
  if(b.formation==='row')return{x:(i-(n-1)/2)*gap,y:0};
  if(b.formation==='column')return{x:0,y:(i-(n-1)/2)*gap};
  if(b.formation==='ring'){const a=i*TAU/n-Math.PI/2,r=Math.max(gap,n*gap/TAU);return{x:Math.cos(a)*r,y:Math.sin(a)*r};}
  if(b.formation==='grid')return{x:(i%cols-(cols-1)/2)*gap,y:(Math.floor(i/cols)-(Math.ceil(n/cols)-1)/2)*gap};
  return{x:0,y:0};
 });
 const r=ENEMY_SPECS[b.type][2],bounds=ROOM_EDITOR_BOUNDS,minX=Math.min(...points.map(q=>q.x)),maxX=Math.max(...points.map(q=>q.x)),minY=Math.min(...points.map(q=>q.y)),maxY=Math.max(...points.map(q=>q.y));
 if(maxX-minX>bounds.r-bounds.l-2*r||maxY-minY>bounds.b-bounds.t-2*r){roomEditorStatus('The formation does not fit. Reduce its count or spacing.');return;}
 const center=roomEditorPosition(b.type,x,y,b.snap);center.x=clamp(center.x,bounds.l+r-minX,bounds.r-r-maxX);center.y=clamp(center.y,bounds.t+r-minY,bounds.b-r-maxY);
 roomEditorRemember();p.initialEnemies.push(...points.map(q=>({type:b.type,...roomEditorPosition(b.type,center.x+q.x,center.y+q.y),facing:90})));
 roomEditor.placed=p.initialEnemies.length-1;roomEditorSelection();roomEditorPreview();roomEditorStatus(n+' starting enem'+(n===1?'y':'ies')+' placed.');
}
function roomEditorMovePlaced(x,y,key=null,snap=false){
 const row=roomEditor.draft.initialEnemies[roomEditor.placed];if(!row)return;
 const pos=roomEditorPosition(row.type,x,y,snap);if(pos.x===row.x&&pos.y===row.y)return;
 roomEditorRemember(key);Object.assign(row,pos);
 for(const axis of ['x','y']){const field=$('re-initialEnemies-'+roomEditor.placed+'-'+axis);if(field)field.value=row[axis];}
 roomEditorPreview();
}
function roomEditorPlacedAction(action){
 const rows=roomEditor.draft.initialEnemies,index=roomEditor.placed,row=rows[index];
 if(action==='clear'){if(!rows.length)return;roomEditorRemember();rows.length=0;roomEditor.placed=-1;}
 else if(!row)return;
 else if(action==='remove'){roomEditorRemember();rows.splice(index,1);roomEditor.placed=Math.min(index,rows.length-1);}
 else if(action==='duplicate'){
  if(rows.length>=roomEditor.draft.cap){roomEditorStatus('Raise Maximum active enemies in Spawning before duplicating.');return;}
  const b=ROOM_EDITOR_BOUNDS,r=ENEMY_SPECS[row.type][2];roomEditorRemember();rows.push({...row,...roomEditorPosition(row.type,row.x+(row.x+20>b.r-r?-20:20),row.y+(row.y+20>b.b-r?-20:20))});roomEditor.placed=rows.length-1;
 }
 roomEditorSelection();roomEditorPreview();roomEditorStatus(action==='clear'?'Starting layout cleared. Undo restores it.':action==='duplicate'?'Enemy duplicated.':'Enemy removed.');
}
function roomEditorSelection(){
 const i=roomEditor.placed,row=roomEditor.draft.initialEnemies[i],f=roomEditorField;
 if(!$('reSelectedFields'))return;
 $('reSelectedFields').innerHTML=row?'<h3 class="re-section-title">Selected enemy '+(i+1)+'</h3><div class="re-grid">'+f('initialEnemies.'+i+'.type','Selected enemy type','select',ROOM_EDITOR_ENEMIES)+f('initialEnemies.'+i+'.facing','Facing (degrees clockwise)','number',null,0,360)+f('initialEnemies.'+i+'.x','X position','number',null,12,948)+f('initialEnemies.'+i+'.y','Y position','number',null,22,538)+'</div><div class="re-layout-actions"><button type="button" id="reDuplicatePlaced" data-re-placed="duplicate">Duplicate enemy</button><button type="button" id="reRemovePlaced" data-re-placed="remove">Remove enemy</button></div>':'<p class="re-note">Click a marker or choose an enemy in the list to move it or edit its exact position and facing.</p>';
}
function roomEditorMapMarkup(interactive=false){
 const p=roomEditor.draft,colors={grunt:'#ffab97',runner:'#f3d57b',gunner:'#c3a0ff',mine:'#ff84b5',zombie:'#87cfac',zrunner:'#65e5c4',zbrute:'#b8ce71',jeep:'#8bbfea',tank:'#93aacc',helicopter:'#e2ce97'},abbr={grunt:'G',runner:'R',gunner:'GN',mine:'M',zombie:'Z',zrunner:'ZH',zbrute:'ZB',jeep:'J',tank:'T',helicopter:'H'};
 const active=new Set(p.mode==='layout'?[]:p.mode==='schedule'?p.waves.flatMap(w=>w.doors):p.doors),start=[{x:480,y:113},{x:851,y:280},{x:480,y:445},{x:109,y:280}][p.entry];
 let svg='<rect x="12" y="22" width="936" height="516" rx="6" fill="#102731" stroke="'+p.color+'" stroke-width="3"/>';
 for(let x=40;x<940;x+=40)svg+='<path d="M'+x+' 24V536" stroke="#29454e" stroke-width="1"/>';
 for(let y=40;y<530;y+=40)svg+='<path d="M14 '+y+'H946" stroke="#29454e" stroke-width="1"/>';
 svg+=[[480,30,0],[940,280,90],[480,530,180],[20,280,270]].map(([x,y,a],i)=>'<g transform="translate('+x+' '+y+') rotate('+a+')"><rect x="-44" y="-12" width="88" height="24" fill="'+(active.has(i)?p.color:'#47616b')+'"/><text y="7" fill="#071920" font-size="20" text-anchor="middle">'+'NESW'[i]+'</text></g>').join('');
 if(start)svg+='<circle cx="'+start.x+'" cy="'+start.y+'" r="26" fill="#f4da8322" stroke="#f4da83" stroke-dasharray="5 4"/><text x="'+start.x+'" y="'+(start.y+6)+'" font-size="18" text-anchor="middle" fill="#ffe8a7">P</text>';
 svg+='<g id="'+(interactive?'reLayoutMarkers':'rePreviewMarkers')+'">'+p.initialEnemies.map((row,i)=>{
  if(!Number.isFinite(row.x)||!Number.isFinite(row.y))return'';
  const selected=interactive&&roomEditor.placed===i,a=(row.facing||0)*Math.PI/180;
  return'<g '+(interactive?'data-re-enemy="'+i+'"':'')+' transform="translate('+row.x+' '+row.y+')"'+(interactive?' style="cursor:grab"':'')+'><title>'+escapeHTML(ROOM_EDITOR_ENEMIES[row.type])+' '+(i+1)+' at '+row.x+', '+row.y+'</title><circle r="27" fill="transparent"/><path d="M0 0L'+(Math.cos(a)*33)+' '+(Math.sin(a)*33)+'" stroke="'+(colors[row.type]||'#eee')+'" stroke-width="3"/><circle r="'+Math.max(15,ENEMY_SPECS[row.type]?.[2]||15)+'" fill="'+(colors[row.type]||'#eee')+'" stroke="'+(selected?'#fff':'#071920')+'" stroke-width="'+(selected?5:2)+'"/><text y="5" text-anchor="middle" fill="#071920" font-size="14" font-weight="bold">'+(abbr[row.type]||'?')+'</text></g>';
 }).join('')+'</g>';return svg;
}
function roomEditorLayoutRender(){
 const b=roomEditor.brush;
 $('reLayoutPanel').innerHTML='<div class="re-layout-heading"><h3 class="re-section-title">Starting enemies</h3><span id="rePlacedCount" class="re-badge"></span></div><p class="re-note">Place enemies that are already in the arena when you enter. Drag a marker to move it. They count toward the active cap. Use “Starting enemies only” in Spawning for a room with no later arrivals.</p><div class="re-brush-grid"><label class="re-field"><span>Canvas tool</span><select id="reLayoutTool" data-re-brush="tool">'+devOptions({place:'Place enemies',select:'Select / move',erase:'Erase enemies'},b.tool)+'</select></label><label class="re-field"><span>Enemy to place</span><select id="reBrushEnemy" data-re-brush="type">'+devOptions(ROOM_EDITOR_ENEMIES,b.type)+'</select></label><label class="re-field"><span>Formation</span><select id="reFormation" data-re-brush="formation">'+devOptions({single:'Single enemy',row:'Horizontal line',column:'Vertical line',grid:'Grid',ring:'Ring'},b.formation)+'</select></label><label class="re-field"><span>Formation count</span><input id="reFormationCount" type="number" min="1" max="40" step="1" data-re-brush="count" value="'+b.count+'"></label><label class="re-field"><span>Spacing</span><input id="reFormationSpacing" type="number" min="32" max="160" step="1" data-re-brush="spacing" value="'+b.spacing+'"></label><label class="re-check"><input id="reSnap" type="checkbox" data-re-brush="snap" '+(b.snap?'checked':'')+'>Snap to 20-unit grid</label></div><div class="re-layout-actions"><button type="button" id="rePlaceCenter">Place at center</button><button type="button" id="reClearLayout" data-re-placed="clear">Clear layout</button><button type="button" id="reInspectStart">Inspect start</button></div><svg id="reLayout" viewBox="0 0 960 560" tabindex="0" role="img" aria-label="Starting enemy layout" aria-describedby="reLayoutHelp"></svg><p id="reLayoutHelp" class="re-note">P marks the player entry. Select an enemy, then use arrow keys on the canvas to move it (Shift: 1 unit). Delete removes it; Ctrl/Cmd+D duplicates it. Facing: 0° right, 90° down.</p><p id="reLayoutWarning" class="re-layout-warning" role="status"></p><label class="re-field"><span>Select a placed enemy</span><select id="rePlacedList"></select></label><div id="reSelectedFields"></div>';
 const panel=$('reLayoutPanel'),columns=menuEl('div','re-layout-columns'),map=menuEl('div','re-layout-map'),controls=menuEl('div','re-layout-controls');
 map.append($('reLayout'),$('reLayoutHelp'),$('reLayoutWarning'));controls.append(panel.querySelector('.re-brush-grid'),panel.querySelector('.re-layout-actions'),$('rePlacedList').parentElement,$('reSelectedFields'));columns.append(map,controls);panel.append(columns);roomEditorSelection();
}
function roomEditorLayoutPreview(){
 const p=roomEditor.draft,rows=p.initialEnemies;if(!$('reLayout'))return;
 $('reLayout').innerHTML=roomEditorMapMarkup(true);$('rePlacedCount').textContent=rows.length+' / '+p.cap+' placed';
 $('rePlacedList').innerHTML='<option value="-1">Select an enemy…</option>'+rows.map((row,i)=>'<option value="'+i+'">'+(i+1)+'. '+escapeHTML(ROOM_EDITOR_ENEMIES[row.type])+' · '+row.x+', '+row.y+'</option>').join('');$('rePlacedList').value=String(roomEditor.placed);
 $('reClearLayout').disabled=!rows.length;$('reFormationCount').disabled=roomEditor.brush.formation==='single';$('reFormationSpacing').disabled=roomEditor.brush.formation==='single';
 $('reInspectStart').disabled=$('rePlay').disabled;
 const start=[{x:480,y:113},{x:851,y:280},{x:480,y:445},{x:109,y:280}][p.entry],near=start&&rows.some(row=>Math.hypot(row.x-start.x,row.y-start.y)<60),overlap=rows.some((row,i)=>rows.slice(i+1).some(other=>Math.hypot(row.x-other.x,row.y-other.y)<ENEMY_SPECS[row.type][2]+ENEMY_SPECS[other.type][2]));
 $('reLayoutWarning').textContent=[near?'Enemies are close to the player entry.':null,overlap?'Some starting enemies overlap; they may separate as play begins.':null].filter(Boolean).join(' ');
}
function roomEditorLayoutPoint(e){const svg=$('reLayout'),point=svg.createSVGPoint();point.x=e.clientX;point.y=e.clientY;return point.matrixTransform(svg.getScreenCTM().inverse());}
function roomEditorLayoutPointer(e){
 const svg=e.target.closest?.('#reLayout');if(!svg||e.button!==0)return;e.preventDefault();svg.focus({preventScroll:true});
 const node=e.target.closest('[data-re-enemy]'),q=roomEditorLayoutPoint(e);
 if(node){roomEditor.placed=Number(node.dataset.reEnemy);if(roomEditor.brush.tool==='erase'){roomEditorPlacedAction('remove');return;}
  const row=roomEditor.draft.initialEnemies[roomEditor.placed];roomEditor.drag={id:e.pointerId,start:q,x:row.x,y:row.y};svg.setPointerCapture(e.pointerId);roomEditorSelection();roomEditorPreview();
 }else if(roomEditor.brush.tool==='place')roomEditorAddFormation(q.x,q.y);
 else{roomEditor.placed=-1;roomEditorSelection();roomEditorPreview();}
}
function roomEditorKeydown(e,target){
 const typing=target?.closest('input,select,textarea,[contenteditable=true]'),modifier=e.ctrlKey||e.metaKey;
 const handled=()=>{e.preventDefault();e.stopImmediatePropagation();return true;};
 if(modifier&&e.code==='KeyS'){if(!e.repeat)roomEditorSave();return handled();}
 if(!typing&&modifier&&(e.code==='KeyZ'||e.code==='KeyY')){if(!e.repeat)roomEditorHistory(e.code==='KeyY'||e.shiftKey);return handled();}
 if(target?.closest('#reLayout')){
  const row=roomEditor.draft.initialEnemies[roomEditor.placed];
  if(modifier&&e.code==='KeyD'){if(!e.repeat)roomEditorPlacedAction('duplicate');return handled();}
  if(['Delete','Backspace'].includes(e.code)){if(!e.repeat)roomEditorPlacedAction('remove');return handled();}
  if(row&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){const step=e.shiftKey?1:roomEditor.brush.snap?20:5;roomEditorMovePlaced(row.x+(e.code==='ArrowRight'?step:e.code==='ArrowLeft'?-step:0),row.y+(e.code==='ArrowDown'?step:e.code==='ArrowUp'?-step:0),'nudge');return handled();}
 }
 return false;
}
function roomEditorClean(value){
 const fail=message=>{throw new Error(message);};
 if(!value||typeof value!=='object'||Array.isArray(value))fail('Choose a room definition.');
 const text=(key,max)=>typeof value[key]==='string'&&value[key].trim().length&&value[key].length<=max?value[key].trim():fail('Enter '+key+' (up to '+max+' characters).');
 const number=(object,key,min,max,integer=false)=>typeof object[key]==='number'&&Number.isFinite(object[key])&&object[key]>=min&&object[key]<=max&&(!integer||Number.isInteger(object[key]))?object[key]:fail(key+' must be '+(integer?'a whole number ':'')+'between '+min+' and '+max+'.');
 const choice=(key,options)=>options.includes(value[key])?value[key]:fail('Choose a valid '+key+'.');
 const bool=key=>typeof value[key]==='boolean'?value[key]:fail('Choose a value for '+key+'.');
 const enemy=type=>Object.hasOwn(ROOM_EDITOR_ENEMIES,type)?type:fail('Only ordinary room enemies are supported.');
 const sides=list=>Array.isArray(list)&&list.length>0&&list.length<=16&&list.every(n=>Number.isInteger(n)&&n>=0&&n<=3)?[...list]:fail('Use at least one door: N, E, S or W.');
 const list=(key,max)=>Array.isArray(value[key])&&value[key].length<=max?value[key]:fail('Use at most '+max+' '+key+' rows.');
 const id=text('id',64);if(!/^[a-z0-9][a-z0-9-]*$/.test(id))fail('Room ID must use letters, numbers and hyphens.');
 if(value.source!==null&&!Object.hasOwn(ROOM_BLUEPRINTS,value.source))fail('Unknown source room.');
 if(typeof value.color!=='string'||!/^#[0-9a-f]{6}$/i.test(value.color))fail('Choose a room accent color.');
 const out={id,source:value.source,name:text('name',48),arena:choice('arena',Object.keys(ROOM_EDITOR_ARENAS)),color:value.color,weapon:choice('weapon',['none',...Object.keys(WEAPONS)]),
  entry:number(value,'entry',0,3,true),hazard:choice('hazard',['none','air','heat']),hazardInterval:number(value,'hazardInterval',.5,60),supplies:bool('supplies'),supplyInterval:number(value,'supplyInterval',.5,120),
  mode:choice('mode',['adaptive','schedule','layout']),duration:number(value,'duration',1,600),cap:number(value,'cap',1,200,true),burst:number(value,'burst',1,50,true),interval:number(value,'interval',.1,30),startDelay:number(value,'startDelay',0,30),warning:number(value,'warning',0,5),surge:bool('surge'),adaptivePace:bool('adaptivePace'),
  doors:sides(value.doors),doorMode:choice('doorMode',['cycle','random']),doorBatch:number(value,'doorBatch',1,50,true),avoidPlayer:bool('avoidPlayer'),cycle:number(value,'cycle',1,1000,true)};
 if(!Array.isArray(value.target)||value.target.length!==2)fail('Set the early and late target counts.');
 out.target=[number(value.target,0,1,out.mode==='adaptive'?out.cap:200,true),number(value.target,1,1,out.mode==='adaptive'?out.cap:200,true)];
 out.mix=list('mix',30).map(row=>({type:enemy(row?.type),weight:number(row,'weight',0,1000),from:number(row,'from',0,out.cycle-1,true)}));
 if(!out.mix.some(row=>row.weight>0&&row.from===0))fail('At least one enemy mix row needs positive weight starting at slot 1.');
 out.overrides=list('overrides',64).map(row=>({type:enemy(row?.type),at:number(row,'at',0,out.cycle-1,true),every:number(row,'every',0,out.cycle,true)}));
 out.waves=list('waves',40).map(row=>{enemy(row?.type);const limit=out.mode==='schedule'?out.duration:600,at=number(row,'at',0,limit),every=number(row,'every',0,600),until=number(row,'until',at,limit);if(every>0&&every<.1)fail('Repeated waves must be at least 0.1 seconds apart.');return{type:row.type,at,every,until,count:number(row,'count',1,200,true),doors:sides(row.doors)};});
 const total=out.waves.reduce((sum,w)=>sum+w.count*(w.every?Math.floor((w.until-w.at)/w.every+1e-7)+1:1),0);
 if(total>10000)fail('A timed room can contain at most 10,000 scheduled enemies.');
 const placed=value.initialEnemies??[];
 if(!Array.isArray(placed)||placed.length>200)fail('Use at most 200 starting enemies.');
 if(placed.length>out.cap)fail('Starting enemies exceed the maximum active enemies. Raise the cap or remove a placement.');
 out.initialEnemies=placed.map(row=>{const type=enemy(row?.type),r=ENEMY_SPECS[type][2],b=ROOM_EDITOR_BOUNDS;return{type,x:number(row,'x',b.l+r,b.r-r),y:number(row,'y',b.t+r,b.b-r),facing:row.facing===undefined?0:number(row,'facing',0,360)};});
 return out;
}
function roomEditorParse(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>250000)throw new Error('Room files must be smaller than 250 KB.');
 let data;try{data=JSON.parse(raw);}catch{throw new Error('This is not valid room JSON.');}
 if(data?.format!=='bmbp-room'||![1,2].includes(data.version))throw new Error('Choose a BMBP room export (version 1 or 2).');
 return roomEditorClean(data.room);
}
function roomEditorRead(){
 try{
  const saved=JSON.parse(localStorage.getItem(ROOM_EDITOR_KEY)||'null');if(!saved)return;
  if(![1,2].includes(saved.version)||!Array.isArray(saved.rooms)||saved.rooms.length>50)throw new Error();
  const seen=new Set(),rooms=[];for(const value of saved.rooms){const room=roomEditorClean(value);if(Object.hasOwn(ROOM_BLUEPRINTS,room.id)||seen.has(room.id))throw new Error();seen.add(room.id);rooms.push(room);}roomEditor.rooms=rooms;
 }catch{roomEditor.status='Some saved rooms could not be loaded. You can import a room backup.';roomEditor.storageOK=false;}
}
function roomEditorPersist(rooms){
 try{localStorage.setItem(ROOM_EDITOR_KEY,JSON.stringify({version:2,rooms}));roomEditor.storageOK=true;roomEditor.rooms=rooms;return true;}
 catch{roomEditor.storageOK=false;roomEditorStatus('Browser storage is unavailable or full. Export your room to keep a copy.');return false;}
}
function roomEditorStatus(text){roomEditor.status=text;if($('reStatus'))$('reStatus').textContent=text;}
function roomEditorDirty(){return JSON.stringify(roomEditor.draft)!==roomEditor.baseline;}
function roomEditorChange(action){
 if(roomEditorDirty())menuConfirm('DISCARD ROOM CHANGES?','Your unsaved edits will be replaced. Saved rooms stay in your library.','Discard edits',action);else action();
}
function roomEditorLoad(id){
 const data=ROOM_BLUEPRINTS[id]||roomEditor.rooms.find(r=>r.id===id);if(!data)return;
 roomEditor.selected=id;roomEditor.draft=roomEditorClean(data);roomEditor.baseline=JSON.stringify(roomEditor.draft);roomEditorResetHistory();roomEditorStatus('');roomEditorRender();
}
function roomEditorNew(copy=false){
 const data=roomEditorClone(copy?roomEditor.draft:ROOM_BLUEPRINTS.money);
 data.id='room-'+recordUUID();data.name=copy?data.name.slice(0,41)+' COPY':'MY NEW ROOM';
 if(!copy){data.source=null;data.initialEnemies=[];data.mode='schedule';data.duration=30;data.cap=30;data.target=[10,20];data.waves=[{at:1,every:5,until:26,type:'grunt',count:4,doors:[0,2]}];data.hazard='none';}
 roomEditor.selected=data.id;roomEditor.draft=data;roomEditor.baseline='';roomEditorResetHistory();roomEditorStatus('New room. Save it to keep it on this device.');roomEditorRender();$('reName').focus();
}
function roomEditorSave(){
 let plan;try{plan=roomEditorClean(roomEditor.draft);}catch(error){roomEditorStatus(error.message);return false;}
 if(Object.hasOwn(ROOM_BLUEPRINTS,plan.id))plan.id='room-'+recordUUID();
 const next=roomEditor.rooms.filter(r=>r.id!==plan.id);if(next.length>=50){roomEditorStatus('Your library holds 50 rooms. Export or delete a room to make space.');return false;}next.push(plan);
 if(!roomEditorPersist(next))return false;
 for(const snapshot of [...roomEditor.undo,...roomEditor.redo])snapshot.id=plan.id;roomEditor.historyKey=null;
 roomEditor.draft=roomEditorClone(plan);roomEditor.selected=plan.id;roomEditor.baseline=JSON.stringify(plan);roomEditorStatus('Saved on this device.');roomEditorRender();return true;
}
function roomEditorExport(){
 try{const plan=roomEditorClean(roomEditor.draft),data={format:'bmbp-room',version:2,room:plan};$('reJSON').value=JSON.stringify(data,null,2);devDownload(plan.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,48)+'.room.json',data);roomEditorStatus('Room exported. The file contains the complete setup.');}
 catch(error){roomEditorStatus(error.message);}
}
function roomEditorImport(raw){
 let plan;try{plan=roomEditorParse(raw);}catch(error){roomEditorStatus(error.message);return false;}
 roomEditorChange(()=>{plan.id='room-'+recordUUID();roomEditor.draft=plan;roomEditor.selected=plan.id;roomEditor.baseline='';roomEditorResetHistory();roomEditorStatus('Imported as a new draft. Save to keep this room.');roomEditorRender();});return true;
}
function roomEditorOpen(){
 if(!['title','pause','dev','end','play'].includes(state.mode))return;
 if(!devSessionAllowed()){devStatus('Room editing is available outside online co-op.');return;}
 roomEditor.returnTo=menuSnapshot();state.mode='roomEditor';clearInputs();audio.stopVoice();
 if(roomEditor.test)roomEditor.lastTest={name:roomEditor.test.plan.name,total:roomEditor.test.total,log:[...roomEditor.test.log]};
 if(!roomEditor.draft)roomEditorLoad(Object.hasOwn(ROOM_BLUEPRINTS,circuit?.current)?circuit.current:'money');else roomEditorRender();
 setOverlay('roomEditorOverlay');$('reClose').focus({preventScroll:true});
}
function roomEditorClose(){if(state.mode==='roomEditor')menuRestore(roomEditor.returnTo||{mode:'title',focus:$('roomEditorTitle')});}
function roomEditorEndSession(){roomEditor.test=null;$('reTestBar')?.setAttribute('hidden','');}
function roomEditorPlay(watch=false,paused=false){
 let plan;try{plan=roomEditorClean(roomEditor.draft);}catch(error){roomEditorStatus(error.message);return;}
 if(!devSessionAllowed()){roomEditorStatus('Leave online co-op before starting a local room test.');return;}
 const begin=()=>roomEditorRun(plan,watch,paused);
 if(!roomEditor.test&&['play','pause','dev'].includes(roomEditor.returnTo?.mode)&&state.lives>0)menuConfirm('START ROOM TEST?','This ends your current run and starts a local room test. Test scores and records are not saved.','Start room test',begin);else begin();
}
function roomEditorRun(plan,watch=false,paused=false){
 if(!devSessionAllowed())return;
 plan=roomEditorClean(plan);recordCheckpoint();if(dev.active)devDisable();menuUI.practice=null;clearInterval(perkTimer);perkTimer=0;audio.init();audio.resetVoice();
 roomEditor.test={plan:roomEditorClone(plan),watch,paused,log:[],total:0};geoPractice=true;resetRun(false);state.devTest=true;state.mode='play';state.perk='A';state.nukes=1;
 enterCircuitRoom('money',plan.entry);circuit.path=['money'];circuit.edges=[];state.arcadeInputLock=0;if(watch)p.invuln=1000000;
 roomEditor.returnTo={mode:'title',focus:$('roomEditorTitle')};setOverlay(null);clearInputs();canvas.focus({preventScroll:true});if(paused)pauseGame();updateHUD(true);render();
}
function roomEditorTrace(enemy,side){
 const test=roomEditor.test;if(!test||state?.mode!=='play'||circuit?.current!=='money')return;
 test.total++;test.log.push({time:state.t,type:enemy.type,side,x:enemy.x,y:enemy.y});if(test.log.length>80)test.log.shift();
}
function roomEditorReturn(){
 if(!roomEditor.test)return;
 roomEditor.lastTest={name:roomEditor.test.plan.name,total:roomEditor.test.total,log:[...roomEditor.test.log]};
 roomEditorEndSession();geoPractice=false;audio.stopVoice();resetRun(true);state.mode='title';roomEditor.returnTo={mode:'title',focus:$('roomEditorTitle')};
 roomEditorOpen();roomEditorStatus('Returned to your draft. Change the setup and play it again.');
}
function roomEditorStep(frames=60){
 if(!roomEditor.test||state.mode!=='pause')return;
 state.mode='play';try{for(let i=0;i<frames&&state.mode==='play';i++)update(STEP);}finally{if(state.mode==='play')state.mode='pause';setOverlay(menuOverlayFor(state.mode));updateHUD(true);render();}
}
function roomEditorHUD(){
 const bar=$('reTestBar');if(!bar)return;const test=roomEditor.test;bar.hidden=!test||state.mode!=='play';
 $('rePauseTools').hidden=!test;$('reEndEdit').hidden=!test;$('roomEditorPause').disabled=!devSessionAllowed();
 if(!test)return;
 const wave=state.encounter,queued=wave?.queue?.reduce((n,b)=>n+b.left,0)||0;
 hudText('reTestStats',(test.watch?'WATCHING':'ROOM TEST')+' · '+state.t.toFixed(1)+'s · '+hostileCount()+' active · '+test.total+' spawned'+(queued?' · '+queued+' queued':''));
 if(state.mode==='end'){$('endEyebrow').textContent=state.win?'ROOM TEST COMPLETE':'ROOM TEST ENDED';$('endHeading').textContent=state.win?'ROOM CLEARED.':'TRY ANOTHER RUN.';$('endRankLabel').textContent='LOCAL PLAYTEST';$('endRank').textContent='NO RECORD SAVED';$('againBtn').textContent='RESTART ROOM TEST';$('endNote').textContent='Return to the editor to adjust this room. Test scores and records are not saved.';}
}
const ROOM_EDITOR_CSS=`
.host-show #titleOverlay .show-utility{grid-template-columns:repeat(4,minmax(0,1fr))}.host-show #titleOverlay .show-utility .show-button{font-size:calc(26 * var(--show-unit))!important}
@media(max-width:900px),(max-height:560px){.host-show #titleOverlay .show-utility{grid-template-columns:repeat(2,minmax(0,1fr))}.host-show #titleOverlay .show-utility .show-button{font-size:20px!important}}
#roomEditorOverlay{padding:14px;background:#06121ce8;align-items:center;z-index:50}
#roomEditorOverlay button{width:auto;margin:0;min-width:0}#roomEditorOverlay .re-actions button{font:700 12px/1.4 var(--mono)!important}#roomEditorOverlay .re-tabs button{font-size:13px!important}
.re-history-controls,.re-layout-actions{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:10px 0 16px}.re-history-controls button,.re-layout-actions button{min-height:38px;padding:7px 10px;font:12px var(--mono)!important}.re-history-controls small{font:10px var(--mono);color:#acc8c1}.re-layout-heading{display:flex;align-items:center;flex-wrap:wrap;gap:12px}.re-layout-heading h3{margin:0}.re-brush-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}.re-layout-warning{font:11px/1.5 var(--mono);color:#f1cf9e;min-height:0}#reLayout{display:block;width:100%;height:auto;background:#071920;border:1px solid #73938b;border-radius:5px;touch-action:none;cursor:crosshair;user-select:none}#reLayout:focus-visible{outline:3px solid #82f4d4;outline-offset:3px}.re-wave .re-row-actions{flex-wrap:wrap;gap:6px}.re-wave .re-row-actions button{min-height:36px;padding:6px 8px}.re-wave-tools{display:flex;flex-wrap:wrap;gap:5px}.re-tabs button{overflow-wrap:normal}
.re-layout-open .re-workspace{grid-template-columns:minmax(0,1fr)}.re-layout-open .re-preview{display:none}.re-layout-columns{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:20px;align-items:start}.re-layout-map{position:sticky;top:0;min-width:0}.re-layout-controls{min-width:0}.re-layout-controls .re-brush-grid{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:0}.re-layout-controls .re-grid{gap:10px}.re-layout-open .menu-header{padding:10px 20px}.re-layout-open .menu-header .card-eyebrow,.re-layout-open .re-subtitle{display:none}.menu-ui .re-layout-open .menu-header h2{font-size:26px!important}.re-layout-open .re-tabs{margin-bottom:8px}.re-layout-open .re-history-controls{margin:6px 0 12px}
@media(max-width:900px){.re-layout-columns{grid-template-columns:minmax(0,1fr) 245px;gap:14px}}
@media(max-width:700px){.re-layout-columns{grid-template-columns:minmax(0,1fr)}.re-layout-map{position:static}.re-layout-controls .re-layout-actions button{flex:1}.re-layout-open .re-history-controls small{display:none}}
@media(max-width:700px){.re-brush-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#roomEditorOverlay .re-tabs button{font-size:11px!important}.re-history-controls small{flex-basis:100%}.re-layout-actions button{flex:1}.re-wave-tools button{flex:1}}
#roomEditorOverlay .re-shell{width:min(1240px,100%);height:min(940px,calc(100dvh - 28px));max-height:100%;padding:0;display:flex;flex-direction:column;overflow:hidden;background:#10252e;border:1px solid #557178;color:#e5eee2}
.re-shell .menu-header{padding:18px 24px 14px;flex-shrink:0}.re-shell h2{font-size:clamp(25px,4vw,38px);margin:2px 0}.re-subtitle{font:12px/1.5 var(--mono);color:#b2c9c5;margin:4px 0 0}
.re-toolbar{display:flex;align-items:end;flex-wrap:wrap;gap:8px;padding:12px 24px;background:#0c1c25;border-block:1px solid #365059;flex-shrink:0}.re-library{flex:1;min-width:160px}.re-toolbar label{display:block;font:11px var(--mono);color:#b5cbc5}.re-toolbar select{margin-top:6px}.re-toolbar button{min-height:40px;padding:8px 12px;font:12px var(--mono)}
.re-scroll{flex:1;min-height:0;overflow:auto;padding:20px 24px}.re-workspace{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px;align-items:start}.re-form{min-width:0}.re-preview{position:sticky;top:0;min-width:0;display:grid;gap:14px}
.re-tabs{display:flex;gap:4px;border-bottom:1px solid #496269;margin:0 0 20px}.re-tabs button{flex:1;background:none;border:0;border-bottom:3px solid transparent;border-radius:0;color:#b4cac5;padding:10px 6px;min-height:44px;font:13px var(--mono)}.re-tabs button[aria-selected=true]{border-color:#70e2cc;color:#95f5df;background:#19373e}
.re-panel[hidden],#reAdaptive[hidden],#reSchedule[hidden],#rePauseTools[hidden],#reTestBar[hidden]{display:none!important}
.re-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:12px 0 18px}.re-field{display:block;min-width:0;font:12px/1.45 var(--mono);color:#bed0ca}.re-field>span{display:block;margin-bottom:5px}.re-field small{display:block;font:10px/1.4 var(--mono);color:#96b5b1;margin-top:4px}
.re-shell input:not([type=checkbox]),.re-shell select,.re-shell textarea{box-sizing:border-box;width:100%;max-width:100%;min-width:0;min-height:42px;border:1px solid #526c71;border-radius:4px;padding:9px 10px;background:#071920;color:#eff4df;font:13px/1.35 var(--mono)}.re-shell input[type=color]{padding:4px;cursor:pointer}.re-shell input:focus-visible,.re-shell select:focus-visible,.re-shell textarea:focus-visible{outline:2px solid #7fefd3;outline-offset:2px}
.re-check{display:flex;gap:9px;align-items:center;font:12px/1.5 var(--mono);margin:10px 0;color:#d4e4dc}.re-check input{width:19px;height:19px;accent-color:#65d5bc}.re-section-title{font:22px var(--display);color:#e7d8a4;margin:18px 0 8px}.re-note{font:11px/1.65 var(--mono);color:#abc4bf;margin:7px 0 14px}.re-shell .re-wide{grid-column:1/-1}
.re-rows{display:grid;gap:10px}.re-row{display:grid;grid-template-columns:minmax(110px,1.4fr) repeat(2,minmax(64px,1fr)) 40px;gap:8px;padding:12px;border:1px solid #3c5760;border-radius:4px;background:#142d37}.re-wave{grid-template-columns:repeat(3,minmax(0,1fr));position:relative;padding:14px}.re-wave .re-row-actions{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;font:11px var(--mono);color:#bdd1c8}.re-row .re-field{font-size:10px}.re-row button{align-self:end;min-height:42px;padding:7px;font:12px var(--mono)}.re-add{margin:10px 0;min-height:40px!important;font:12px var(--mono)!important}.re-details{border-top:1px solid #3e5b62;margin-top:15px;padding-top:12px}.re-details summary{cursor:pointer;padding:8px 0;color:#e0d09b;font:13px var(--mono)}
.re-preview-card{border:1px solid #49636b;border-radius:5px;background:#0b1e27;padding:14px}.re-preview-card h3{font:11px var(--mono);letter-spacing:1.2px;color:#a3c0bb;margin:0 0 12px}.re-preview-card svg{display:block;width:100%;height:auto}.re-preview-name{font:23px var(--display);color:#f2de9d;overflow-wrap:anywhere;margin:0 0 8px}.re-summary{font:11px/1.8 var(--mono);margin-top:10px;color:#bcd4cb}.re-badge{display:inline-block;font:10px/1.5 var(--mono);padding:3px 7px;border:1px solid #4d746e;border-radius:3px;color:#88e2c9}.re-log{max-height:200px;overflow:auto;margin-top:8px;font:10px/1.7 var(--mono)}.re-log table{width:100%;border-collapse:collapse;text-align:left}.re-log td,.re-log th{padding:3px;border-bottom:1px solid #29414a}
.re-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:#0a1b23;border-top:1px solid #48626a;padding:12px 24px;flex-shrink:0}.re-messages{min-width:0;flex:1;min-height:28px;font:11px/1.5 var(--mono)}#reStatus{color:#acd8c8;overflow-wrap:anywhere}#reValidation{color:#ffb2a2}#reDirty{color:#e6cc88;font:10px var(--mono)}.re-actions{display:flex;flex-wrap:wrap;gap:7px}.re-actions button{min-height:42px;padding:9px 14px;font:12px var(--mono)}.re-actions .primary{background:#71ddc0;border-color:#71ddc0;color:#082129}
.re-shell textarea{min-height:250px;resize:vertical;tab-size:2}.re-share-actions{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.re-share-actions button{font:12px var(--mono)}.re-file{position:absolute;width:1px!important;height:1px!important;overflow:hidden;clip-path:inset(50%)}
#reTestBar{position:absolute;z-index:12;top:12px;left:50%;transform:translateX(-50%);width:min(640px,calc(100% - 200px));display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:5px;padding:6px 9px;border:1px solid #607c78;border-radius:5px;background:#091d28ed}#reTestStats{font:10px/1.4 var(--mono);color:#b7e6d4;margin-right:8px}#reTestBar button{padding:6px 9px;min-height:34px;font:11px var(--mono);border:1px solid #65847c;border-radius:3px;background:#14323a;color:#d8ebdf}.re-pause-tools{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
@media(max-width:900px){.re-workspace{grid-template-columns:minmax(0,1fr) 230px;gap:16px}.re-preview-card{padding:10px}.re-scroll{padding:16px}.re-toolbar,.re-foot{padding:12px 16px}}
@media(max-width:700px){#roomEditorOverlay{padding:0}#roomEditorOverlay .re-shell{height:100dvh;border-radius:0;border:0;max-height:none}.re-shell .menu-header{padding:12px 16px}.re-subtitle{font-size:10px}.re-workspace{grid-template-columns:minmax(0,1fr)}.re-preview{position:static;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.re-preview .re-test-history{grid-column:1/-1}.re-library{flex-basis:100%}.re-toolbar{gap:6px;padding-block:9px}.re-toolbar button{flex:1;min-height:34px;padding:5px 8px}.re-foot{padding:9px 12px;gap:6px}.re-messages{flex-basis:100%;min-height:16px}.re-actions{width:100%}.re-actions button{flex:1;padding:8px;min-width:0;font-size:11px}.re-grid{gap:12px}.re-row{grid-template-columns:minmax(90px,1.4fr) minmax(50px,1fr) minmax(50px,1fr) 32px;padding:9px;gap:5px}.re-wave{grid-template-columns:repeat(2,minmax(0,1fr))}.re-preview-name{font-size:19px}#reTestBar{top:91px;width:calc(100% - 24px)}#reTestBar button{min-height:40px}}
@media(max-height:500px){.re-shell .menu-header{padding:8px 16px}.re-shell h2{font-size:24px}.re-subtitle{display:none}.re-toolbar{padding:6px 16px}.re-toolbar label{font-size:10px}.re-toolbar select{margin-top:2px}.re-library{flex:1}.re-toolbar button{flex:0 0 auto}.re-foot{padding:6px 16px}.re-preview{position:static}}
.re-layout-open .re-shell .menu-header{padding:10px 20px}#reLayout{max-height:max(130px,calc(100dvh - 340px))}
.re-history-controls button,.re-layout-actions button,.re-wave-tools button{background:#133b98;color:#f9f5dc;border:2px solid #5270bf;border-radius:6px;cursor:pointer}.re-history-controls button:disabled,.re-layout-actions button:disabled,.re-wave-tools button:disabled{opacity:.4;cursor:default}.re-history-controls button:not(:disabled):hover,.re-layout-actions button:not(:disabled):hover,.re-wave-tools button:not(:disabled):hover{background:#234fae;border-color:#fff02e}
@media(max-height:500px){.re-layout-map{position:static}.re-layout-open .re-shell .menu-header{padding:6px 16px}#reLayout{max-height:150px}}
`;
function roomEditorField(path,label,kind='number',options=null,min=0,max=600,offset=0){
 const v=path.split('.').reduce((o,k)=>o?.[k],roomEditor.draft),id='re-'+path.replaceAll('.','-'),attrs=' id="'+(path==='name'?'reName':id)+'" data-re-path="'+path+'"';
 let input;
 if(kind==='select')input='<select'+attrs+'>'+devOptions(options,v)+'</select>';
 else if(kind==='check')return '<label class="re-check"><input'+attrs+' type="checkbox" '+(v?'checked':'')+'>'+escapeHTML(label)+'</label>';
 else input='<input'+attrs+' type="'+(kind==='doors'?'text':kind)+'" '+(kind==='number'?'min="'+min+'" max="'+max+'" step="any" inputmode="decimal" data-offset="'+offset+'"':'')+(kind==='doors'?' data-kind="doors"':'')+(path==='name'?' maxlength="48"':'')+' value="'+escapeHTML(kind==='doors'?v.map(n=>'NESW'[n]||'?').join(', '):typeof v==='number'?v+offset:v)+'">';
 return '<label class="re-field" for="'+(path==='name'?'reName':id)+'"><span>'+escapeHTML(label)+'</span>'+input+'</label>';
}
function roomEditorRows(){
 const f=roomEditorField,p=roomEditor.draft;
 $('reMix').innerHTML=p.mix.map((row,i)=>'<div class="re-row">'+f('mix.'+i+'.type','Enemy','select',ROOM_EDITOR_ENEMIES)+f('mix.'+i+'.weight','Weight','number',null,0,1000)+f('mix.'+i+'.from','From slot','number',null,1,p.cycle,1)+'<button type="button" data-re-remove="mix" data-index="'+i+'" aria-label="Remove enemy mix row '+(i+1)+'">×</button></div>').join('');
 $('reOverrides').innerHTML=p.overrides.map((row,i)=>'<div class="re-row">'+f('overrides.'+i+'.type','Enemy','select',ROOM_EDITOR_ENEMIES)+f('overrides.'+i+'.at','At slot','number',null,1,p.cycle,1)+f('overrides.'+i+'.every','Every N slots','number',null,0,p.cycle)+'<button type="button" data-re-remove="overrides" data-index="'+i+'" aria-label="Remove override '+(i+1)+'">×</button></div>').join('')||'<p class="re-note">No fixed enemies. Every spawn uses the weighted mix.</p>';
 $('reWaves').innerHTML=p.waves.map((row,i)=>'<div class="re-row re-wave">'+f('waves.'+i+'.type','Enemy','select',ROOM_EDITOR_ENEMIES)+f('waves.'+i+'.count','Enemies per wave','number',null,1,200)+f('waves.'+i+'.doors','Door order (N, E, S, W)','doors')+f('waves.'+i+'.at','Spawn at (s)','number',null,0,p.duration)+f('waves.'+i+'.every','Repeat every (s) · 0 = once','number',null,0,600)+f('waves.'+i+'.until','Last repeat by (s)','number',null,0,p.duration)+'<div class="re-row-actions"><span>WAVE '+(i+1)+'</span><div class="re-wave-tools"><button type="button" data-re-wave-action="duplicate" data-index="'+i+'" aria-label="Duplicate wave '+(i+1)+'">Duplicate</button><button type="button" data-re-wave-action="up" data-index="'+i+'" aria-label="Move wave '+(i+1)+' earlier" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-re-wave-action="down" data-index="'+i+'" aria-label="Move wave '+(i+1)+' later" '+(i===p.waves.length-1?'disabled':'')+'>↓</button><button type="button" data-re-remove="waves" data-index="'+i+'">Remove wave '+(i+1)+'</button></div></div></div>').join('')||'<p class="re-note">Add a wave to bring enemies into this room.</p>';
}
function roomEditorSetTab(tab,focus=false){
 const changed=roomEditor.tab!==tab;roomEditor.tab=tab;$('roomEditorOverlay').classList.toggle('re-layout-open',tab==='layout');if(changed)document.querySelector('#roomEditorOverlay .re-scroll').scrollTop=0;for(const el of document.querySelectorAll('[data-re-tab]')){const on=el.dataset.reTab===tab;el.setAttribute('aria-selected',String(on));el.tabIndex=on?0:-1;if(on&&focus)el.focus();}
 for(const el of document.querySelectorAll('[data-re-panel]'))el.hidden=el.dataset.rePanel!==tab;
}
function roomEditorRender(){
 if(!$('reForm')||!roomEditor.draft)return;
 const p=roomEditor.draft,f=roomEditorField;
 $('reLibrary').innerHTML='<optgroup label="Game rooms">'+Object.entries(ROOM_BLUEPRINTS).map(([id,r])=>'<option value="'+id+'">'+escapeHTML(r.name)+(SECRETS[id]?' · Secret':'')+'</option>').join('')+'</optgroup><optgroup label="My saved rooms">'+roomEditor.rooms.map(r=>'<option value="'+r.id+'">'+escapeHTML(r.name)+'</option>').join('')+'</optgroup>'+(!Object.hasOwn(ROOM_BLUEPRINTS,roomEditor.selected)&&!roomEditor.rooms.some(r=>r.id===roomEditor.selected)?'<option value="'+roomEditor.selected+'">'+escapeHTML(p.name)+' · Draft</option>':'');
 $('reLibrary').value=roomEditor.selected;$('reDelete').disabled=!roomEditor.rooms.some(r=>r.id===roomEditor.selected);$('reSave').textContent=Object.hasOwn(ROOM_BLUEPRINTS,p.id)?'Save a copy':'Save room';
 $('reRoomPanel').innerHTML='<div class="re-grid">'+f('name','Room name','text')+f('arena','Arena appearance','select',ROOM_EDITOR_ARENAS)+f('color','Accent color','color')+f('entry','Player entry','select',Object.fromEntries(ROOM_EDITOR_DOORS.map((n,i)=>[i,n])))+f('weapon','First weapon pickup','select',{none:'No weapon pickup',...devGunChoices})+f('hazard','Floor attacks','select',{none:'None',air:'Air strikes',heat:'Heat marks'})+f('supplyInterval','Weapon supply interval (s)','number',null,.5,120)+f('hazardInterval','Floor attack interval (s)','number',null,.5,60)+'</div>'+f('supplies','Drop weapon supplies during combat','check')+'<p class="re-note">All arenas use the same four-door layout. Room tests start with three lives and Wipe Pocket.</p>';
 $('reSpawningPanel').innerHTML='<div class="re-grid">'+f('mode','Spawning mode','select',{adaptive:'Adaptive pressure',schedule:'Timed waves',layout:'Starting enemies only'})+f('duration','Arrival duration (s)','number',null,1,600)+f('cap','Maximum active enemies','number',null,1,200)+f('warning','Door warning (s)','number',null,0,5)+'</div><section id="reAdaptive"><h3 class="re-section-title">Pace + entry doors</h3><div class="re-grid">'+f('target.0','Early target count','number',null,1,200)+f('target.1','Late target count','number',null,1,200)+f('burst','Base group size','number',null,1,50)+f('interval','Base group interval (s)','number',null,.1,30)+f('startDelay','First group delay (s)','number',null,0,30)+f('doors','Door order (N, E, S, W)','doors')+f('doorMode','Choose doors','select',{cycle:'Follow the door order',random:'Random from the door list'})+f('doorBatch','Spawns before switching door','number',null,1,50)+'</div>'+f('avoidPlayer','Use another allowed door when the player is camping an entrance','check')+f('adaptivePace','Refill faster when the arena is quiet; slow down when crowded','check')+f('surge','Add periodic surges and a final rush','check')+'<details class="re-details"><summary>How adaptive pacing works</summary><p class="re-note">The target ramps from early to late. Below 55% of target, groups gain two enemies and the refill timer shortens to 0.14 seconds. Group intervals run at 60% below target and 130% above 130% of target. Surges run at seconds 8–12 of each 12-second cycle and during the final 10 seconds, adding six to the target and two to each group. Door warnings add to the time between groups. The active cap is always respected; pending arrivals stop at the room deadline.</p></details><h3 class="re-section-title">Enemy mix</h3><p class="re-note">Weights set relative odds. A row becomes available at its “From slot” within each repeating cycle. Fixed overrides take priority.</p><div id="reMix" class="re-rows"></div><button type="button" class="secondary re-add" data-re-add="mix">+ Add enemy</button><details class="re-details" id="reOverrideDetails"><summary>Repeating spawn cycle + fixed enemies</summary><div class="re-grid">'+f('cycle','Spawn cycle length','number',null,1,1000)+'</div><p class="re-note">Slots start at 1 and repeat when the cycle ends. “Every N slots” of 0 replaces just that slot. The first matching override wins.</p><div id="reOverrides" class="re-rows"></div><button type="button" class="secondary re-add" data-re-add="overrides">+ Add fixed enemy</button></details></section><section id="reSchedule"><h3 class="re-section-title">Timed waves</h3><p class="re-note">Times are seconds after room entry. Counts are shared across each wave’s listed doors in order. Warnings appear before arrival when time allows. If the active cap is full, enemies queue until space opens; queued enemies still arrive after the clock ends. Clear them all to finish.</p><div id="reWaves" class="re-rows"></div><button type="button" class="secondary re-add" data-re-add="waves">+ Add wave</button></section>';
 roomEditorRows();roomEditorLayoutRender();roomEditorSetTab(roomEditor.tab);$('reStatus').textContent=roomEditor.status;
 try{$('reJSON').value=JSON.stringify({format:'bmbp-room',version:2,room:roomEditorClean(p)},null,2);}catch{}
 roomEditorPreview();
}
function roomEditorPreview(){
 const p=roomEditor.draft;if(!p)return;
 $('reAdaptive').hidden=p.mode!=='adaptive';$('reSchedule').hidden=p.mode!=='schedule';
 let valid;try{valid=roomEditorClean(p);$('reValidation').textContent='';}catch(error){$('reValidation').textContent=error.message;}
 for(const id of ['reSave','rePlay','reWatch','reExport'])$(id).disabled=!valid;
 roomEditorHistoryUI();$('reInspectStart').disabled=!valid;
 $('reDirty').textContent=roomEditorDirty()?'UNSAVED CHANGES':Object.hasOwn(ROOM_BLUEPRINTS,p.id)?'GAME DEFAULT':'SAVED LOCALLY';
 if(!valid)return;
 $('rePreviewName').textContent=p.name;$('reSource').textContent=p.source?'Based on '+ROOM_BLUEPRINTS[p.source].name:'New room';
 let timeline='<path d="M28 130H570M28 20V130" stroke="#638179" fill="none"/><text x="28" y="151" fill="#adc9bf" font-size="14">0s</text><text x="570" y="151" fill="#adc9bf" text-anchor="end" font-size="14">'+p.duration+'s</text>',summary;
 if(p.mode==='layout'){
  timeline='<text x="300" y="70" text-anchor="middle" fill="'+p.color+'" font-size="25">'+p.initialEnemies.length+' enemies ready at entry</text><text x="300" y="108" text-anchor="middle" fill="#bcd4cb" font-size="16">No later arrivals</text>';
  summary='Defeat the starting enemies to finish. No arrival timer.';
 }else if(p.mode==='adaptive'){
  const y=n=>128-n/p.cap*100;
  timeline+='<path d="M28 128L28 '+y(p.target[0])+'L570 '+y(p.target[1])+'V128Z" fill="'+p.color+'" opacity=".22"/><path d="M28 '+y(p.target[0])+'L570 '+y(p.target[1])+'" stroke="'+p.color+'" stroke-width="4" fill="none"/><text x="36" y="18" fill="#e2e9d6" font-size="15">'+p.target[0]+' → '+p.target[1]+' target / '+p.cap+' cap</text>';
  const total=p.mix.reduce((n,r)=>n+r.weight,0);summary='Target enemies on screen, before surges.<br>'+p.mix.map(r=>escapeHTML(ROOM_EDITOR_ENEMIES[r.type])+': '+Math.round(r.weight/total*100)+'%'+(r.from?' from slot '+(r.from+1):'')).join('<br>')+(p.overrides.length?'<br>'+p.overrides.length+' fixed spawn rules.':'');
 }else{
  let events=0,total=0;for(const [i,w]of p.waves.entries())for(let t=w.at;t<=w.until+1e-7;){total+=w.count;if(events<300)timeline+='<circle cx="'+(28+t/p.duration*542)+'" cy="'+(32+(i%6)*16)+'" r="5" fill="'+p.color+'"/>';events++;if(!w.every)break;t+=w.every;}
  summary=total+' enemies in '+events+' waves.<br>'+p.cap+' active at once; excess enemies queue.<br>Each dot marks a scheduled wave.';
 }
 $('reTimeline').innerHTML=timeline;$('reSummary').innerHTML=p.initialEnemies.length+' starting enemies.<br>'+summary;
 $('reArena').innerHTML=roomEditorMapMarkup();roomEditorLayoutPreview();
 const last=roomEditor.lastTest;$('reHistory').hidden=!last;
 if(last){$('reHistoryName').textContent=last.name+' · '+last.total+' spawned';$('reLog').innerHTML='<table><thead><tr><th>Time</th><th>Enemy</th><th>Arrival</th></tr></thead><tbody>'+last.log.slice().reverse().map(r=>'<tr><td>'+r.time.toFixed(2)+'s</td><td>'+escapeHTML(ROOM_EDITOR_ENEMIES[r.type]||r.type)+'</td><td>'+(r.side===null?'Placed · '+Math.round(r.x)+', '+Math.round(r.y):ROOM_EDITOR_DOORS[r.side])+'</td></tr>').join('')+'</tbody></table>';}
}
function roomEditorSetup(){
 roomEditorRead();const style=document.createElement('style');style.textContent=ROOM_EDITOR_CSS;document.head.append(style);
 const overlay=menuNewOverlay('roomEditorOverlay','reHeading'),card=menuEl('div','modal-card menu-dialog re-shell');
 const head=menuHeader('BMBP / BUILD + PLAY','ROOM EDITOR','reHeading',menuButton('reClose','← Back',roomEditorClose));head.firstElementChild.append(menuEl('p','re-subtitle','Create rooms. Tune enemy arrivals. Play, watch, and refine.'));card.append(head);
 const toolbar=menuEl('div','re-toolbar','<label class="re-library" for="reLibrary">ROOM LIBRARY<select id="reLibrary"></select></label>');toolbar.append(menuButton('reNew','New room',()=>roomEditorChange(()=>roomEditorNew())),menuButton('reDuplicate','Duplicate',()=>roomEditorNew(true)),menuButton('reDelete','Delete',()=>menuConfirm('DELETE SAVED ROOM?','Delete this room from your device? Export it first if you want a backup.','Delete room',()=>{const id=roomEditor.selected;if(roomEditorPersist(roomEditor.rooms.filter(r=>r.id!==id)))roomEditorLoad('money');})));card.append(toolbar);
 const scroll=menuEl('div','re-scroll'),workspace=menuEl('div','re-workspace'),form=menuEl('div','re-form');form.id='reForm';
 form.innerHTML='<div class="re-tabs" role="tablist" aria-label="Room editor sections">'+[['room','Room'],['layout','Layout'],['spawning','Spawning'],['share','Import / export']].map(([id,label])=>'<button type="button" id="reTab-'+id+'" role="tab" data-re-tab="'+id+'" aria-controls="rePanel-'+id+'">'+label+'</button>').join('')+'</div><div class="re-history-controls"><button type="button" id="reUndo" disabled>↶ Undo</button><button type="button" id="reRedo" disabled>↷ Redo</button><small>Ctrl/Cmd+Z · Shift+Z to redo · Ctrl/Cmd+S to save</small></div><section id="rePanel-room" class="re-panel" role="tabpanel" aria-labelledby="reTab-room" data-re-panel="room"><div id="reRoomPanel"></div></section><section id="rePanel-layout" class="re-panel" role="tabpanel" aria-labelledby="reTab-layout" data-re-panel="layout" hidden><div id="reLayoutPanel"></div></section><section id="rePanel-spawning" class="re-panel" role="tabpanel" aria-labelledby="reTab-spawning" data-re-panel="spawning" hidden><div id="reSpawningPanel"></div></section><section id="rePanel-share" class="re-panel" role="tabpanel" aria-labelledby="reTab-share" data-re-panel="share" hidden><h3 class="re-section-title">Take your room with you</h3><p class="re-note">Export a room file to back it up, share it, or hand it off for a game update. Import a file or paste an exported room below. Imports open as new drafts.</p><div class="re-share-actions"><button type="button" id="reImportFileButton">Import room file</button><button type="button" id="reCopyJSON">Copy current room JSON</button></div><input id="reImportFile" class="re-file" type="file" accept=".json,application/json" tabindex="-1"><label class="re-field" for="reJSON"><span>Room JSON</span><textarea id="reJSON" spellcheck="false"></textarea></label><div class="re-share-actions"><button type="button" id="reImportJSON">Import pasted JSON</button></div><p class="re-note">Rooms save only on this device. Room files contain ordinary enemies and their spawn settings. Maximum file size: 250 KB.</p></section>';
 const preview=menuEl('aside','re-preview','<section class="re-preview-card"><h3>ROOM PREVIEW</h3><p id="rePreviewName" class="re-preview-name"></p><span id="reSource" class="re-badge"></span><svg id="reArena" viewBox="0 0 960 560" role="img" aria-label="Room entry doors and player start"></svg><p class="re-note">Lit doors spawn enemies. Gold marks the player entry.</p></section><section class="re-preview-card"><h3>ARRIVAL TIMELINE</h3><svg id="reTimeline" viewBox="0 0 600 165" role="img" aria-label="Enemy arrival timeline"></svg><div id="reSummary" class="re-summary"></div></section><section id="reHistory" class="re-preview-card re-test-history" hidden><h3>LAST TEST · RECENT SPAWNS</h3><div id="reHistoryName" class="re-summary"></div><div id="reLog" class="re-log" tabindex="0" aria-label="Recent enemy spawns"></div></section>');workspace.append(form,preview);scroll.append(workspace);card.append(scroll);
 const foot=menuEl('footer','re-foot','<div class="re-messages"><span id="reDirty"></span><div id="reStatus" role="status"></div><div id="reValidation" role="status"></div></div>'),actions=menuEl('div','re-actions');actions.append(menuButton('reExport','Export',roomEditorExport),menuButton('reSave','Save room',roomEditorSave),menuButton('reWatch','Watch spawns',()=>roomEditorPlay(true)),menuButton('rePlay','Play room',()=>roomEditorPlay(false),'primary'));foot.append(actions);card.append(foot);overlay.append(card);
 $('reLibrary').onchange=e=>{const id=e.target.value;e.target.value=roomEditor.selected;roomEditorChange(()=>roomEditorLoad(id));};
 const updateDraft=e=>{
  const el=e.target,path=el.dataset.rePath;if(!path)return;
  const keys=path.split('.'),key=keys.pop(),object=keys.reduce((o,k)=>o[k],roomEditor.draft);
  const next=el.type==='checkbox'?el.checked:el.dataset.kind==='doors'?el.value.toUpperCase().split(/[\s,]+/).filter(Boolean).map(s=>'NESW'.indexOf(s)):el.type==='number'?el.value===''?NaN:Number(el.value)-Number(el.dataset.offset||0):path==='entry'?Number(el.value):el.value;
  if(JSON.stringify(object[key])===JSON.stringify(next))return;
  roomEditorRemember(path);object[key]=next;
  if(path.startsWith('initialEnemies.')&&key==='type'){Object.assign(object,roomEditorPosition(next,object.x,object.y));roomEditorSelection();}
  roomEditorPreview();
 };
 overlay.addEventListener('input',updateDraft);overlay.addEventListener('change',updateDraft);
 overlay.addEventListener('focusout',()=>{roomEditor.historyKey=null;});
 overlay.addEventListener('change',e=>{
  const key=e.target.dataset.reBrush;if(key){roomEditor.brush[key]=key==='snap'?e.target.checked:['count','spacing'].includes(key)?Number(e.target.value):e.target.value;roomEditorLayoutPreview();}
  if(e.target.id==='rePlacedList'){roomEditor.placed=Number(e.target.value);roomEditorSelection();roomEditorPreview();}
 });
 overlay.addEventListener('pointerdown',roomEditorLayoutPointer);
 overlay.addEventListener('pointermove',e=>{const drag=roomEditor.drag;if(!drag||drag.id!==e.pointerId)return;e.preventDefault();const q=roomEditorLayoutPoint(e);roomEditorMovePlaced(drag.x+q.x-drag.start.x,drag.y+q.y-drag.start.y,'drag',roomEditor.brush.snap);});
 const endDrag=e=>{if(roomEditor.drag?.id===e.pointerId){roomEditor.drag=null;roomEditor.historyKey=null;}};overlay.addEventListener('pointerup',endDrag);overlay.addEventListener('pointercancel',endDrag);
 overlay.addEventListener('keyup',()=>{roomEditor.historyKey=null;});
 overlay.addEventListener('click',e=>{
  const tab=e.target.closest('[data-re-tab]');if(tab){roomEditorSetTab(tab.dataset.reTab);return;}
  const placed=e.target.closest('[data-re-placed]');if(placed){roomEditorPlacedAction(placed.dataset.rePlaced);return;}
  if(e.target.id==='rePlaceCenter'){roomEditorAddFormation();return;}if(e.target.id==='reInspectStart'){roomEditorPlay(true,true);return;}
  if(e.target.id==='reUndo'||e.target.id==='reRedo'){roomEditorHistory(e.target.id==='reRedo');return;}
  const rowAction=e.target.closest('[data-re-wave-action]');if(rowAction){
   const rows=roomEditor.draft.waves,i=Number(rowAction.dataset.index),action=rowAction.dataset.reWaveAction,to=action==='up'?i-1:i+1;
   if(action==='duplicate'&&rows.length>=40){roomEditorStatus('Maximum 40 waves.');return;}if(action!=='duplicate'&&(to<0||to>=rows.length))return;
   roomEditorRemember();if(action==='duplicate')rows.splice(i+1,0,roomEditorClone(rows[i]));else[rows[i],rows[to]]=[rows[to],rows[i]];
   roomEditorRows();roomEditorPreview();roomEditorStatus(action==='duplicate'?'Wave duplicated. Edit its time or enemy to vary it.':'Wave order updated. Earlier rows win ties at the same time.');return;
  }
  const add=e.target.closest('[data-re-add]'),remove=e.target.closest('[data-re-remove]');
  if(add){const key=add.dataset.reAdd,rows=roomEditor.draft[key],max={mix:30,overrides:64,waves:40}[key];if(rows.length>=max){roomEditorStatus('Maximum '+max+' rows.');return;}roomEditorRemember();rows.push(key==='mix'?{type:'grunt',weight:10,from:0}:key==='overrides'?{type:'jeep',at:0,every:0}:{type:'grunt',at:0,every:0,until:0,count:4,doors:[0]});roomEditorRows();roomEditorPreview();}
  if(remove){const key=remove.dataset.reRemove,index=Number(remove.dataset.index);roomEditorRemember();roomEditor.draft[key].splice(index,1);roomEditorRows();roomEditorPreview();}
 });
 overlay.addEventListener('keydown',e=>{if(e.target.matches('[data-re-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const tabs=ROOM_EDITOR_TABS,i=tabs.indexOf(roomEditor.tab);roomEditorSetTab(e.key==='Home'?'room':e.key==='End'?'share':tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length],true);}});
 $('reImportFileButton').onclick=()=>$('reImportFile').click();$('reImportFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>250000)throw new Error('Room files must be smaller than 250 KB.');roomEditorImport(await file.text());}catch(error){roomEditorStatus(error.message);}finally{e.target.value='';}};
 $('reImportJSON').onclick=()=>roomEditorImport($('reJSON').value);$('reCopyJSON').onclick=async()=>{try{const raw=JSON.stringify({format:'bmbp-room',version:2,room:roomEditorClean(roomEditor.draft)},null,2);$('reJSON').value=raw;await navigator.clipboard.writeText(raw);roomEditorStatus('Room JSON copied.');}catch{roomEditorStatus('Use Export to download this room, or select and copy the JSON.');}};
 const title=menuButton('roomEditorTitle','Room editor',roomEditorOpen,'show-button');document.querySelector('.show-utility').append(title);
 const pause=menuButton('roomEditorPause','Room editor',roomEditorOpen);document.querySelector('#pauseOverlay .menu-action-list').append(pause);
 const devButton=menuButton('roomEditorDev','Open room editor',roomEditorOpen);document.querySelector('#dev-panel-rooms').prepend(devButton);
 const bar=menuEl('div','','<span id="reTestStats"></span>');bar.id='reTestBar';bar.hidden=true;bar.append(menuButton('reTestEdit','Edit room',roomEditorOpen),menuButton('reTestRestart','Restart',()=>roomEditorRun(roomEditor.test.plan,roomEditor.test.watch,roomEditor.test.paused)));$('screenWrap').append(bar);
 const pauseTools=menuEl('div','re-pause-tools');pauseTools.id='rePauseTools';pauseTools.hidden=true;pauseTools.append(menuButton('reTestFrame','Advance 1 frame',()=>roomEditorStep(1)),menuButton('reTestStep','Advance 1 second',()=>roomEditorStep()),menuButton('rePauseReturn','End test + edit',roomEditorReturn));document.querySelector('#pauseOverlay .menu-body').append(pauseTools);
 const end=menuButton('reEndEdit','Back to room editor',roomEditorReturn);end.hidden=true;document.querySelector('#endOverlay .menu-result-actions').append(end);
 const oldOverlay=setOverlay;setOverlay=function(name){oldOverlay(name);overlay.classList.toggle('hidden',name!=='roomEditorOverlay');menuSync(name);roomEditorHUD();};
 const oldOverlayFor=menuOverlayFor;menuOverlayFor=function(mode){return mode==='roomEditor'?'roomEditorOverlay':oldOverlayFor(mode);};
 const oldBack=menuBack;menuBack=function(){if(state.mode==='roomEditor'){roomEditorClose();return;}oldBack();};
 const oldHUD=updateHUD;updateHUD=function(...args){oldHUD(...args);roomEditorHUD();};
 const oldEnd=endRun;endRun=function(...args){oldEnd(...args);roomEditorHUD();};
 const oldRestart=menuRestart;menuRestart=function(){if(roomEditor.test){roomEditorRun(roomEditor.test.plan,roomEditor.test.watch,roomEditor.test.paused);return;}oldRestart();};
 $('againBtn').addEventListener('click',e=>{if(roomEditor.test){e.preventDefault();e.stopImmediatePropagation();menuRestart();}},true);
 roomEditorHUD();
}
// Shared pointer handlers for the existing action slot are installed in arcadeSetup().
$('touchAuto').addEventListener('change',e=>{touchAuto=e.target.checked;setInputMode(touch.used);save();});
$('showHud').addEventListener('change',e=>{showHud=e.target.checked;syncSettings();});
$('autoFullscreen').addEventListener('change',e=>{autoFullscreen=e.target.checked;save();if(autoFullscreen)enterImmersive(true);});
setInputMode(coarseQuery.matches);
recordSetup();coopSetupUI();resetRun(true);syncViewport();syncSettings();updateHUD(true);requestAnimationFrame(frame);
menuSetup();
roomEditorSetup();
/*TEST_HOOK*/
})();

