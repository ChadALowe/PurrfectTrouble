import {THREE,B,I,P} from './catmodel.js';
const TAU=Math.PI*2,{sin,cos,atan2,acos,hypot,max,min}=Math;
const rest=B[0].position.clone();
// angle in the side plane, measured from straight down towards the nose
const ang=(a,b)=>atan2(b.z-a.z,-(b.y-a.y));
const V=(y,z)=>({y,z});
const rot=(v,t)=>V(v.y*cos(t)-v.z*sin(t),v.y*sin(t)+v.z*cos(t));
const add=(a,b)=>V(a.y+b.y,a.z+b.z), sub=(a,b)=>V(a.y-b.y,a.z-b.z);
// pose a chain of leg bones so each joint heads towards the given points (model space)
function chain(r,names,parentT,start,targets){
 let t=parentT,pos=start;
 for(let i=0;i<targets.length;i++){
  const a=P[names[i]],b=P[names[i+1]];
  const world=ang(a,b)-ang(pos,targets[i]);
  r(names[i],world-t);
  pos=add(pos,rot(sub(b,a),world));t=world;
 }
 return t;
}
// body frame: where shoulders and hip joints end up for a given hip height and pitches
function frames(hy,hp,sp=0,cp=0){
 const hips=V(rest.y+hy,rest.z);let pos=hips,t=0,out={};
 const chainB=['hips','spine','chest'],pit=[hp,sp,cp];
 for(let i=0;i<3;i++){if(i)pos=add(pos,rot(sub(P[chainB[i]],P[chainB[i-1]]),t));t+=pit[i];out[chainB[i]]={pos,t}}
 return s=>{const f=out[s.startsWith('front')?'chest':'hips'];return {t:f.t,p:add(f.pos,rot(sub(P[s],P[s.startsWith('front')?'chest':'hips']),f.t))}};
}
// two-bone solve for a front leg reaching a paw position (elbow bends backwards)
function frontIK(r,s,F,paw){
 const j=F('frontUpper'+s),a=hypot(.34,.03),b=hypot(.32,.04);
 const d=max(.08,min(a+b-.002,hypot(paw.y-j.p.y,paw.z-j.p.z))),base=ang(j.p,paw);
 const k=acos(max(-1,min(1,(a*a+d*d-b*b)/(2*a*d))));
 const e=V(j.p.y-cos(base-k)*a,j.p.z+sin(base-k)*a);
 const t=chain(r,['frontUpper'+s,'frontLower'+s,'frontPaw'+s],j.t,j.p,[e,paw]);
 r('frontPaw'+s,-t);
}
function hindPose(r,s,F,knee,hock,paw){
 const j=F('hindUpper'+s);
 const t=chain(r,['hindUpper'+s,'hindLower'+s,'hindHock'+s,'hindPaw'+s],j.t,j.p,[knee,hock,paw]);
 r('hindPaw'+s,-t);
}
export function bake(name,dur,fn,N=40){
 const times=[],data={},hy=[];
 for(let f=0;f<=N;f++){const t=f/N;times.push(t*dur);const r={},o={y:0};fn(t,(n,x=0,y=0,z=0)=>r[n]=[x,y,z],o);
  for(const b of B){const e=r[b.name]||[0,0,0];(data[b.name]??=[]).push(...new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)).toArray())}
  hy.push(rest.x,rest.y+o.y,rest.z)}
 const tr=B.map(b=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,data[b.name]));
 tr.push(new THREE.VectorKeyframeTrack('hips.position',times,hy));
 return new THREE.AnimationClip(name,dur,tr);
}
const tail=(r,t,amp,sp=1,lift=0,curl=0)=>{for(let i=0;i<6;i++)r('tail'+i,lift*(i?.2:1)+(i>1?curl:0),sin(TAU*t*sp-i*.55)*amp)};
function legsCycle(r,hy,t,phases,stride,lift,duty=.5){
 const F=frames(hy,0);
 for(const [leg,ph] of Object.entries(phases)){
  const u=(t+ph)%1,s=leg.slice(-1),front=leg.startsWith('front');
  const z=u<duty? stride*(1-2*u/duty) : -stride*cos((u-duty)/(1-duty)*Math.PI);
  const up=u<duty?0:sin((u-duty)/(1-duty)*Math.PI)*lift;
  if(front)frontIK(r,s,F,V(.09+up,P['frontPaw'+s].z+z));
  else{const x=P['hindPaw'+s].z+z,k=max(0,-hy);
   hindPose(r,s,F,V(.46+hy*.7+up*.4,-.30+z*.35+k*.25),V(.25+up+hy*.15,x-.12-k*.1),V(.08+up,x))}
 }
}
const walkPh={hindL:0,frontL:.75,hindR:.5,frontR:.25};
function sitPose(r,o){o.y=-.45;const F=frames(-.45,-.66,.02,.04);r('hips',-.66);r('spine',.02);r('chest',.04);
 for(const s of ['L','R']){frontIK(r,s,F,V(.09,.31));hindPose(r,s,F,V(.34,-.16),V(.09,-.50),V(.07,-.30))}
 r('neck',.38);r('head',.22);}
function liePose(r,o){o.y=-.47;const F=frames(-.47,0);
 for(const s of ['L','R']){frontIK(r,s,F,V(.09,.78));hindPose(r,s,F,V(.25,-.14),V(.09,-.48),V(.07,-.24))}}
export const clips=[
 bake('Idle',4,(t,r,o)=>{o.y=.006*sin(TAU*t*2);r('chest',.018*sin(TAU*t*2));r('neck',.02*sin(TAU*t));
  r('head',.03*sin(TAU*t*2),.3*sin(TAU*t),.05*sin(TAU*t));r('earL',0,0,-.22*max(0,sin(TAU*t*3))**12);tail(r,t,.2)}),
 bake('Walk',.9,(t,r,o)=>{o.y=.012*sin(TAU*t*2);legsCycle(r,o.y,t,walkPh,.24,.15,.6);r('spine',0,sin(TAU*t)*.04);r('chest',0,-sin(TAU*t)*.04);
  r('neck',.04*sin(TAU*t*2));tail(r,t,.12,1,.25)}),
 bake('Run',.46,(t,r,o)=>{const a=TAU*t;o.y=.07*sin(a);const fx=sin(a),bx=sin(a+2.4);
  for(const [s,d] of [['L',0],['R',.35]]){const u=sin(a+d),w=sin(a+2.4+d);
   r('frontUpper'+s,-.85*u);r('frontLower'+s,-.2*max(0,-cos(a+d)));r('frontPaw'+s,1.2*max(0,cos(a+d)));
   r('hindUpper'+s,-.7*w);r('hindLower'+s,.5*max(0,cos(a+2.4+d)));r('hindHock'+s,-.55*max(0,cos(a+2.4+d)));r('hindPaw'+s,.3*w)}
  r('hips',.09*cos(a));r('spine',-.14*cos(a));r('chest',.08*cos(a));r('neck',.18);r('head',-.18);tail(r,t,.08,1,-.25,.03)}),
 bake('Crouch',3,(t,r,o)=>{o.y=-.28;legsCycle(r,-.28,0,{hindL:.25,frontL:.25,hindR:.25,frontR:.25},0,0,.5);r('neck',.35);r('head',-.35);
  r('hips',0,.04*sin(TAU*t*6)*(t>.6?1:0));for(let i=0;i<6;i++)r('tail'+i,i?-.04:-.45,sin(TAU*t*3-i*.7)*(i>2?.35:.05))}),
 bake('Sneak',1.25,(t,r,o)=>{o.y=-.24+.008*sin(TAU*t*2);legsCycle(r,o.y,t,walkPh,.2,.12,.65);r('neck',.38);r('head',-.38);
  for(let i=0;i<6;i++)r('tail'+i,i?-.03:-.5,sin(TAU*t-i*.5)*.1)}),
 bake('Jump',1,(t,r)=>{for(const s of ['L','R']){r('frontUpper'+s,-.95);r('frontLower'+s,.15);r('frontPaw'+s,.5);r('hindUpper'+s,.75);r('hindLower'+s,.1);r('hindHock'+s,-.2);r('hindPaw'+s,.7)}
  r('hips',-.05);r('neck',.1);tail(r,0,0,1,-.1)},4),
 bake('Fall',1,(t,r)=>{for(const s of ['L','R']){r('frontUpper'+s,-.45);r('frontPaw'+s,.2);r('hindUpper'+s,-.35);r('hindLower'+s,.5);r('hindHock'+s,-.4)}
  r('neck',-.15);tail(r,0,0,1,.55)},4),
 bake('Climb',.6,(t,r)=>{for(const [s,d] of [['L',0],['R',.5]]){const a=sin(TAU*(t+d));r('frontUpper'+s,-1.9-.5*a);r('frontLower'+s,.5+.3*a);r('frontPaw'+s,.6);
   r('hindUpper'+s,-.7+.4*a);r('hindLower'+s,.9);r('hindHock'+s,-.8);r('hindPaw'+s,.4)}r('neck',-.2);r('head',-.3);tail(r,t,.15,1,-.5)}),
 bake('Swipe',.45,(t,r,o)=>{const k=sin(Math.PI*t);o.y=-.05*k;const F=frames(o.y,0);frontIK(r,'R',F,V(.09,.36));for(const s of ['L','R'])hindPose(r,s,F,V(.46,-.30),V(.27,-.58),V(.08,-.48));
  r('frontUpperL',-1.9*k,0,.5*sin(TAU*t));r('frontLowerL',-.3*k);r('frontPawL',1.1*sin(TAU*t)*k);r('head',.15*k,.2*sin(TAU*t));tail(r,t,.3)},24),
 bake('Sit',4,(t,r,o)=>{sitPose(r,o);r('head',.22,.35*sin(TAU*t),.05*sin(TAU*t));for(let i=0;i<6;i++)r('tail'+i,i?-.02:.1,(i?.34:.5)+.1*sin(TAU*t*2-i))}),
 bake('Groom',1.2,(t,r,o)=>{sitPose(r,o);const l=sin(TAU*t*2);r('neck',.85);r('head',.45+.18*l,-.25,.2);
  r('frontUpperL',-.65,0,-.15);r('frontLowerL',-1.7+.15*l);r('frontPawL',.5);for(let i=0;i<6;i++)r('tail'+i,i?-.02:.1,.35)}),
 bake('Sleep',4,(t,r,o)=>{liePose(r,o);r('chest',.025*sin(TAU*t));r('neck',.75,.35);r('head',.1,.4,.35);r('earL',.15);r('earR',.15);
  for(let i=0;i<6;i++)r('tail'+i,i?-.06:-.55,i?.55:.7)}),
 bake('Scratch',.7,(t,r,o)=>{o.y=-.16;r('hips',-.75);const F=frames(-.16,-.75);for(const s of ['L','R'])hindPose(r,s,F,V(.4,-.22),V(.2,-.55),V(.08,-.44));
  const a=sin(TAU*t);r('frontUpperL',-1.35-.45*a);r('frontUpperR',-1.35+.45*a);r('frontLowerL',-.2);r('frontLowerR',-.2);r('neck',.3);r('head',.2);tail(r,t,.25,1,.5)}),
 bake('Drink',.55,(t,r,o)=>{o.y=-.2;legsCycle(r,-.2,0,{hindL:.25,frontL:.25,hindR:.25,frontR:.25},0,0,.5);r('neck',.95+.07*sin(TAU*t));r('head',.15+.1*sin(TAU*t));tail(r,t,.1,.5)},16),
];
