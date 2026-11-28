let ac=null,purrG=null;export const audio={on:true};
export function unlock(){try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}}
function tone(f0,f1,dur,type='sine',vol=.15,delay=0,filt){if(!ac||!audio.on)return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+dur*.15);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 let n=o;if(filt){const f=ac.createBiquadFilter();f.type='bandpass';f.Q.value=3;f.frequency.setValueAtTime(filt,t);f.frequency.linearRampToValueAtTime(filt*.6,t+dur);o.connect(f);n=f}
 n.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur+.05)}
function noise(dur,freq,vol){if(!ac||!audio.on)return;const n=ac.sampleRate*dur|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**2;
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=freq;g.gain.value=vol;s.connect(f).connect(g).connect(ac.destination);s.start()}
export const sfx={
 meow(){const p=.9+Math.random()*.25;tone(520*p,760*p,.18,'sawtooth',.22,0,1300);tone(760*p,430*p,.42,'sawtooth',.2,.17,1100)},
 jump(){noise(.16,600,.18)},land(){noise(.1,180,.5)},swipe(){noise(.12,2200,.2)},splash(){noise(.4,900,.45)},crash(){noise(.35,3200,.6);noise(.25,700,.5)},
 scratch(){noise(.12,3500,.15)},lap(){noise(.05,1500,.2)},chirp(){tone(2600,3600,.09,'sine',.05);tone(3200,2400,.1,'sine',.05,.12)},squeak(){tone(1900,2600,.1,'triangle',.08)},
 woof(){tone(300,150,.16,'sawtooth',.28,0,600);tone(260,130,.18,'sawtooth',.25,.2,550)},snore(){tone(90,60,.7,'sawtooth',.07,0,220)},beep(){tone(880,880,.09,'square',.05);tone(660,660,.1,'square',.05,.12)},
 catch(){[660,880,1320].forEach((f,i)=>tone(f,f,.14,'triangle',.12,i*.08))},goal(){[523,659,784,1047].forEach((f,i)=>tone(f,f,.22,'triangle',.12,i*.1))},
 purr(on){if(!ac)return;if(on&&!purrG&&audio.on){const o=ac.createOscillator(),l=ac.createOscillator(),lg=ac.createGain(),g=ac.createGain();o.type='triangle';o.frequency.value=48;l.frequency.value=24;lg.gain.value=.12;g.gain.value=.14;l.connect(lg).connect(g.gain);o.connect(g).connect(ac.destination);o.start();l.start();purrG={o,l,g}}
  else if(!on&&purrG){purrG.o.stop();purrG.l.stop();purrG.g.disconnect();purrG=null}}
};
