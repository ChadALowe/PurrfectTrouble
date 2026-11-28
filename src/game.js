import * as THREE from 'three';
import {root,cat} from './catmodel.js';
import {root as tuxRoot,cat as tuxCat} from './tuxmodel.js';
import {clips} from './anim.js';
import * as W from './world.js';
import {sfx,audio,unlock} from './sound.js';
import * as H from './house.js';
import * as N from './nextdoor.js';
import * as X from './extras.js';
const {scene,solids,mesh,box,cyl,ball,rnd}=W;
const {sin,cos,atan2,hypot,min,max,abs,PI}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),$=id=>document.getElementById(id);
const wrap=a=>atan2(sin(a),cos(a));
// ---------- renderer ----------
const ren=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'});
ren.setPixelRatio(min(devicePixelRatio,1.5));ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
const cam=new THREE.PerspectiveCamera(55,1,.1,120);
function size(){ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?68:52;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();
window.visualViewport?.addEventListener('resize',size);
// ---------- full screen and landscape ----------
const touchDevice=matchMedia('(pointer: coarse)'),portrait=matchMedia('(orientation: portrait)');
const needsRotate=()=>touchDevice.matches&&portrait.matches;
const docEl=document.documentElement,fullEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
const canFull=!!(docEl.requestFullscreen||docEl.webkitRequestFullscreen);
// browsers only allow these straight after a tap; any that refuse are ignored
async function goFull(){
 try{if(!fullEl())await (docEl.requestFullscreen?docEl.requestFullscreen({navigationUI:'hide'}):docEl.webkitRequestFullscreen())}catch{}
 if(touchDevice.matches)try{await screen.orientation.lock('landscape')}catch{}
}
function fullLabel(){$('fullBtn').textContent=fullEl()?'Exit full':'Full screen';size()}
if(!canFull)$('fullBtn').style.display='none';
for(const ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,fullLabel);
$('fullBtn').onclick=()=>{if(fullEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else goFull()};
// ---------- cat ----------
function makeAvatar(name,root,body,scale){
 const g=new THREE.Group(),tilt=new THREE.Group();root.scale.setScalar(scale);tilt.add(root);g.add(tilt);scene.add(g);body.castShadow=true;
 const mixer=new THREE.AnimationMixer(root),acts={};for(const c of clips)acts[c.name]=mixer.clipAction(c);
 const a={name,g,tilt,root,mixer,acts,cur:null};play(a,'Idle');return a}
function play(av,n,speed=1,fade=.18){const a=av.acts[n];a.timeScale=speed;if(a===av.cur)return;a.reset().play();if(av.cur)a.crossFadeFrom(av.cur,fade,false);av.cur=a}
const cats=[makeAvatar('Calico',root,cat,.55),makeAvatar('Tux',tuxRoot,tuxCat,.62)];
let me=0;
const you=()=>cats[me],pal=()=>cats[1-me];
const anim=(n,speed,fade)=>play(you(),n,speed,fade);
const C={area:'garden',p:new THREE.Vector3(0,0,-5),v:new THREE.Vector3(),yaw:0,ground:true,state:'move',t:0,sneak:false,on:null,leap:null,use:null,swipeT:0,wet:0,airT:0};
const R=.2,STEP=.2,TALL=.55,GRAV=14;
const YARD={x0:-W.BX-.05,x1:N.EAST+.05,z0:-11.1+R,z1:W.BZ+.05};
const limits=()=>C.area==='house'?H.IN:YARD;
const indoors=()=>C.area==='house';
const fwd=()=>({x:sin(C.yaw),z:cos(C.yaw)});
// ---------- collision ----------
function support(x,z,y,pad=.07){let h=0,s=null;for(const b of solids){if(b.noland)continue;if(x>b.x0-pad&&x<b.x1+pad&&z>b.z0-pad&&z<b.z1+pad&&b.top<=y+STEP&&b.top>h){h=b.top;s=b}}return {h,s}}
function pushOut(){
 for(const b of solids){
  if(C.p.y>=b.top-STEP||C.p.y+TALL<=b.bot)continue;
  const cx=clamp(C.p.x,b.x0,b.x1),cz=clamp(C.p.z,b.z0,b.z1),dx=C.p.x-cx,dz=C.p.z-cz,d=hypot(dx,dz);
  if(d>=R)continue;
  if(d>1e-5){C.p.x=cx+dx/d*R;C.p.z=cz+dz/d*R}
  else{const o=[[C.p.x-b.x0,-1,0],[b.x1-C.p.x,1,0],[C.p.z-b.z0,0,-1],[b.z1-C.p.z,0,1]].sort((a,c)=>a[0]-c[0])[0];C.p.x+=o[1]*(o[0]+R);C.p.z+=o[2]*(o[0]+R)}
 }
 const L=limits();C.p.x=clamp(C.p.x,L.x0,L.x1);C.p.z=clamp(C.p.z,L.z0,L.z1);
}
const throughWall=(ax,az,bx,bz)=>solids.some(w=>{if(w.name!=='wall')return false;for(let i=1;i<10;i++){const x=ax+(bx-ax)*i/10,z=az+(bz-az)*i/10;if(x>w.x0&&x<w.x1&&z>w.z0&&z<w.z1)return true}return false});
// ---------- smart leap: pick a ledge ahead ----------
function findLedge(){
 const f=fwd();let best=null,bs=1e9;
 for(const b of solids){
  if(b.noland||b===C.on&&!b.narrow)continue;
  const dh=b.top-C.p.y;if(dh>1.75||dh<-.35||b===C.on)continue;
  const ix=min(.28,(b.x1-b.x0)/2),iz=min(.28,(b.z1-b.z0)/2);
  for(const reach of [.8,1.4,2]){
   const tx=clamp(C.p.x+f.x*reach,b.x0+ix,b.x1-ix),tz=clamp(C.p.z+f.z*reach,b.z0+iz,b.z1-iz);
   const dx=tx-C.p.x,dz=tz-C.p.z,d=hypot(dx,dz);if(d<.3||d>2.35)continue;
   const a=abs(wrap(atan2(dx,dz)-C.yaw));if(a>.85)continue;
   if(abs(dh)<.2&&(support(C.p.x+dx*.5,C.p.z+dz*.5,C.p.y).h>b.top-.2))continue; // already walkable
   if(indoors()&&throughWall(C.p.x,C.p.z,tx,tz))continue;
   if(!indoors()&&b.name!=='fence'&&(C.p.x-15)*(tx-15)<0&&max(C.p.y,b.top)<1.65)continue;
   // something else covering the landing spot?
   if(solids.some(o=>o!==b&&tx>o.x0&&tx<o.x1&&tz>o.z0&&tz<o.z1&&o.top>b.top+.05&&o.bot<b.top+.4))continue;
   const sc=a*1.5+abs(d-1.2)*.5-(dh>.2?.6:0);
   if(sc<bs){bs=sc;best={x:tx,y:b.top,z:tz,b}}
  }
 }
 return best;
}
const ring=new THREE.Mesh(new THREE.TorusGeometry(.24,.028,8,32),new THREE.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:.9,depthTest:false}));
ring.rotation.x=PI/2;ring.renderOrder=5;ring.visible=false;scene.add(ring);
function startLeap(to,dur){const L=limits();to.x=clamp(to.x,L.x0,L.x1);to.z=clamp(to.z,L.z0,L.z1);const from=C.p.clone(),d=hypot(to.x-from.x,to.z-from.z);
 C.leap={from,to:new THREE.Vector3(to.x,to.y,to.z),t:0,dur:dur??.32+d*.09+abs(to.y-from.y)*.07,arc:.3+max(0,to.y-from.y)*.18+d*.08};
 C.yaw=atan2(to.x-from.x,to.z-from.z);C.state='leap';C.ground=false;sfx.jump()}
const nearCurtain=()=>indoors()&&C.p.y<.3&&hypot(C.p.x-H.CURTAIN.x,C.p.z-H.CURTAIN.z)<1;
const nearTree=()=>!indoors()&&hypot(C.p.x-W.TREE.x,C.p.z-W.TREE.z)<1.15&&C.p.y<3.9;
function jump(){
 if(C.state==='curtain'){C.state='move';C.ground=false;C.v.set(0,1,-2);C.yaw=PI;return}
 if(C.state==='climb'){C.state='move';C.v.set(sin(C.yaw+PI)*3,2.5,cos(C.yaw+PI)*3);C.yaw+=PI;C.ground=false;return}
 wake();if(C.state!=='move'||!C.ground)return;
 const toTree=atan2(W.TREE.x-C.p.x,W.TREE.z-C.p.z);
 if(nearTree()&&abs(wrap(toTree-C.yaw))<.9&&(C.p.y<.3)){startClimb();return}
 const l=findLedge();if(l){C.sneak=false;startLeap(l);C.leap.on=l.b}
 else{const f=fwd(),sp=hypot(C.v.x,C.v.z);C.v.set(f.x*max(sp,1.6),5,f.z*max(sp,1.6));C.ground=false;C.sneak=false;sfx.jump()}
}
function startCurtain(){C.state='curtain';C.v.set(0,0,0);C.sneak=false;C.p.set(H.CURTAIN.x,max(C.p.y,.1),H.CURTAIN.z-.24);C.yaw=H.CURTAIN.yaw;goal('curtain');trouble(14,'Not the curtains!');sfx.scratch();toast('Push up to reach the curtain pole')}
function startClimb(){const a=atan2(C.p.x-W.TREE.x,C.p.z-W.TREE.z);C.climbA=a;C.state='climb';C.v.set(0,0,0);C.p.y=max(C.p.y,.1);C.sneak=false;goal('tree0');toast('Push up to climb, down to come down')}
function pounce(){
 wake();if(C.state!=='move'||!C.ground)return;
 const f=fwd();let tgt=null,bd=3.4;
 for(const c of critters){if(indoors()||c.gone>0||!c.catchable)continue;const dx=c.o.position.x-C.p.x,dz=c.o.position.z-C.p.z,d=hypot(dx,dz),dy=c.o.position.y-C.p.y;
  if(d<bd&&dy<1.7&&dy>-.8&&abs(wrap(atan2(dx,dz)-C.yaw))<.9){bd=d;tgt=c}}
 let to;if(tgt){const q=tgt.o.position;to={x:q.x,z:q.z,y:support(q.x,q.z,max(C.p.y,q.y)).h}}
 else{let reach=.2;for(;reach<1.7;reach+=.15){const x=C.p.x+f.x*(reach+.25),z=C.p.z+f.z*(reach+.25);if(solids.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&b.top>C.p.y+.45&&b.bot<C.p.y+TALL))break}const x=C.p.x+f.x*reach,z=C.p.z+f.z*reach;to={x,z,y:support(x,z,C.p.y).h}}
 C.sneak=false;startLeap(to,.42);if(tgt)C.leap.arc=max(.25,tgt.o.position.y-C.p.y);C.leap.pounce=true;C.leap.tgt=tgt;
}
function swipe(){wake();if(C.state!=='move'||!C.ground||C.swipeT>0)return;C.swipeT=.45;C.swiped=false;sfx.swipe()}
function meow(){sfx.meow();bubble('Meow!');goal('meow');if(indoors())trouble(4);noisy(.7,C.p,7);callPal();for(const c of critters)if(c.kind==='bird'&&dist(c)<5)scare(c)}
function toggleSneak(){wake();if(C.state==='move')C.sneak=!C.sneak}
function sit(){if(C.state==='sit'){C.state='groom';C.t=0;return}if(C.state==='groom'||C.state==='sleep'){wake();return}if(C.state==='move'&&C.ground){C.state='sit';C.t=0;C.sneak=false;C.v.set(0,0,0)}}
function wake(){if(['sit','groom','sleep','scratch','drink'].includes(C.state)){C.state='move';C.pair=C.helping=false;C.use=null;sfx.purr(false)}}
// ---------- contextual action ----------
const near=(o,r)=>hypot(C.p.x-o.x,C.p.z-o.z)<r&&C.p.y<.35;
function context(){
 if(C.state==='climb'||C.state==='curtain')return ['Let go',jump];
 if(['sit','groom','sleep','scratch','drink'].includes(C.state))return ['Get up',wake];
 if(!C.ground)return null;
 const inside=houseContext();if(inside)return inside;
 if(!indoors()&&!D.carrying&&toyBack<=0&&C.p.y<.35&&hypot(C.p.x-N.toy.position.x,C.p.z-N.toy.position.z)<.9)return ['Grab toy',grabToy];
 if(indoors())return null;
 if(nearTree()&&C.p.y<.3)return ['Climb tree',()=>{C.yaw=atan2(W.TREE.x-C.p.x,W.TREE.z-C.p.z);startClimb()}];
 if(near(W.POST,1))return ['Scratch',()=>{C.yaw=atan2(W.POST.x-C.p.x,W.POST.z-C.p.z);C.p.x=W.POST.x-sin(C.yaw)*.6;C.p.z=W.POST.z-cos(C.yaw)*.6;C.state='scratch';C.t=0}];
 if(near(W.BOWL,.95))return ['Drink',()=>{C.yaw=atan2(W.BOWL.x-C.p.x,W.BOWL.z-C.p.z);C.p.x=W.BOWL.x-sin(C.yaw)*.56;C.p.z=W.BOWL.z-cos(C.yaw)*.56;C.state='drink';C.t=0}];
 if(near(W.BED,1))return ['Nap',()=>{C.p.set(W.BED.x,.12,W.BED.z);C.state='sleep';C.t=0;sfx.purr(true)}];
 if(near(W.CARTON,1.15))return ['Sit in box',()=>{C.p.set(W.CARTON.x,.02,W.CARTON.z-.02);C.yaw=0;C.state='sit';C.t=0;C.boxed=true;goal('box');bubble('If I fits, I sits');sfx.purr(true)}];
 return null;
}
// ---------- goals ----------
const goals=[
 ['mouse','Catch 3 mice',3],['fly','Catch 3 butterflies',3],['bird','Sneak up on a bird',1],['leaf','Catch 3 falling leaves',3],['fish','Scoop a fish from the pond',1],
 ['fence','Walk 12 m along the fences',12],['shed','Get onto the shed roof',1],['tree','Reach the top branch',1],['tree0','Climb the tree trunk',1],
 ['pot','Knock 4 pots off ledges',4],['sock','Pull down 3 socks',3],['yarn','Bat the yarn 5 times',5],['scratch','Use the scratching post',1],['drink','Have a drink',1],['nap','Nap in the sunny bed',1],['box','Sit in the cardboard box',1],['meow','Say meow',1],['boop','Boop noses with your friend',1],['groompal','Groom your friend',1],['chase','Win a game of chase',1],['naptogether','Nap together',1],['switch','Switch cats',1],
 ['flap','Go through the cat flap',1],['curtain','Climb the curtains',1],['fridge','Get on top of the fridge',1],['indoorknock','Knock 5 things over indoors',5],['roll','Unroll the toilet paper',1],['keyboard','Walk on the keyboard',1],['treats','Raid the treat cupboard',1],['mud','Leave muddy paw prints indoors',6],['warm','Nap somewhere warm indoors',1],['hide','Hide under the bed',1],['getaway','Fool the human',1],
 ['nextdoor','Visit next door',1],['toy','Borrow the dog\'s toy and get home',1],['gnome','Topple 3 garden gnomes',3],['vac','Ride the robot vacuum',1]];
const saved=X.load();
const prog={};for(const [k,,n] of goals){const v=saved.prog?.[k];if(Number.isFinite(v)&&v>0)prog[k]=min(n,v)}
let doneCount=goals.filter(g=>(prog[g[0]]||0)>=g[2]).length,dirty=false,silent=false;
let daily=X.newDaily(saved.daily),dailyList=X.pickDaily(daily.date);
function persist(){dirty=false;X.save({prog,daily,cat:me,sound:audio.on})}
function countDaily(k,n){
 const d=dailyList.find(d=>d[0]===k);if(!d)return;const old=daily.count[k]||0;if(old>=d[2])return;daily.count[k]=min(d[2],old+n);dirty=true;
 if(daily.count[k]>=d[2]){sfx.goal();toast('Daily mischief: '+d[1]+' ✓');
  if(dailyList.every(([k,,n])=>(daily.count[k]||0)>=n)&&daily.lastDone!==daily.date){daily.streak++;daily.lastDone=daily.date;toast(`All of today's mischief done! Streak: ${daily.streak}`)}persist()}
 drawGoals()}
function refreshDay(){if(X.dayString()===daily.date)return;daily=X.newDaily(daily);dailyList=X.pickDaily(daily.date);drawGoals();dirty=true}
function goal(k,n=1){if(silent)return;countDaily(k,n);const g=goals.find(g=>g[0]===k);if(!g)return;const old=prog[k]||0;if(old>=g[2])return;prog[k]=min(g[2],old+n);dirty=true;
 if(prog[k]>=g[2]){doneCount++;sfx.goal();toast('✓ '+g[1]);if(doneCount===goals.length)toast('Top cat! Every goal done')}drawGoals()}
function drawGoals(){$('goalBtn').textContent=`To-do ${doneCount}/${goals.length}`;
 $('dailyList').innerHTML=dailyList.map(([k,t,n])=>{const p=daily.count[k]||0;return `<li class="${p>=n?'done':''}">${t}${n>1?` <b>${Math.floor(p)}/${n}</b>`:''}</li>`}).join('');
 $('streak').textContent=daily.streak?`Streak: ${daily.streak} day${daily.streak>1?'s':''}`:'Finish all three to start a streak';
 $('goalList').innerHTML=goals.map(([k,t,n])=>{const p=prog[k]||0;return `<li class="${p>=n?'done':''}">${t}${n>1?` <b>${Math.floor(p)}/${n}</b>`:''}</li>`}).join('')}
let toastT=0,bubT=0;
function toast(s){$('toast').textContent=s;$('toast').style.opacity=1;toastT=2.8}
function bubble(s){$('bubble').textContent=s;$('bubble').style.opacity=1;bubT=1.6}
// ---------- sparkle effect ----------
const bits=[];
function puff(p,color,n=12,up=2){for(let i=0;i<n;i++){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.045),new THREE.MeshBasicMaterial({color}));m.position.copy(p);scene.add(m);
 bits.push({m,v:new THREE.Vector3(Math.random()*2-1,Math.random()*up,Math.random()*2-1),life:.6+Math.random()*.3})}}
// ---------- critters ----------
const critters=[];
const G=()=>{const g=new THREE.Group();scene.add(g);return g};
function add(kind,o,extra){const c={kind,o,gone:0,t:Math.random()*10,catchable:true,alert:0,...extra};critters.push(c);return c}
const mouseHomes=[[-3,6.5],[12,8.2],[-12.5,-3.8],[13,-9],[-12.8,8.6]];
for(let i=0;i<4;i++){const g=G();ball(.12,'#8f877f',0,.11,0,g).scale.set(.85,.8,1.35);ball(.075,'#9a918a',0,.12,.17,g);for(const s of [-1,1]){ball(.04,'#d7a29c',s*.055,.19,.15,g);ball(.014,'#111',s*.035,.14,.235,g)}ball(.018,'#d7a29c',0,.11,.245,g);
 const t=cyl(.006,.016,.28,'#d7a29c',0,.07,-.28,g,5);t.rotation.x=PI/2;
 const c=add('mouse',g,{home:mouseHomes[i],yaw:0,wait:1,tx:0,tz:0});spawn(c)}
const wing=(c,w,h)=>{const s=new THREE.Shape();s.moveTo(0,0);s.bezierCurveTo(w*.6,h,w*1.3,h*.5,w,0);s.bezierCurveTo(w*1.1,-h*.7,w*.4,-h*.6,0,0);const g=new THREE.ShapeGeometry(s);g.rotateX(PI/2);return new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,side:THREE.DoubleSide,emissive:c,emissiveIntensity:.2}))};
for(let i=0;i<6;i++){const g=G(),col=['#f59e2c','#4ea8f0','#f4e04d','#e8639b','#ffffff','#a977e0'][i],w=[];for(const s of [1,-1]){const p=new THREE.Group(),m=wing(col,.19,.15);m.scale.x=s;p.add(m);g.add(p);w.push(p)}
 cyl(.018,.018,.17,'#222',0,0,0,g,6).rotation.x=PI/2;const c=add('fly',g,{w,f:null,base:new THREE.Vector3()});spawn(c)}
const birdSpots=[[3,5.6,1.66],[-3,-7,1.05],[1,1.5,0],[-5,-1,0],[6,-1,0],[-8,7,0],[10,-5.8,2.6],[5,11,1.7],[-15,5,1.7],[-9.5,10.1,.62],[0,7.5,0]];
for(let i=0;i<4;i++){const g=G(),col=['#8a5a3c','#46525e','#3f6fa8','#2d2d30'][i];ball(.13,col,0,.17,0,g).scale.set(.85,.9,1.25);ball(.085,col,0,.29,.12,g);ball(.09,i===0?'#d96f3d':'#e8dcc4',0,.14,.055,g).scale.set(.8,.8,1.1);
 const bk=mesh(new THREE.ConeGeometry(.028,.09,6),'#e6a92f',0,.28,.23,g);bk.rotation.x=PI/2;for(const s of [-1,1]){ball(.015,'#000',s*.065,.31,.17,g);cyl(.008,.008,.09,'#a8742f',s*.045,.04,0,g,4)}
 box(.07,.02,.2,col,0,.2,-.21,g).rotation.x=-.35;const w=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.09,.21,0);box(.18,.025,.15,col,s*.08,0,-.02,p);p.rotation.z=-s*1.25;g.add(p);return p});
 const c=add('bird',g,{w,fly:null});spawn(c)}
for(let i=0;i<7;i++){const g=G(),l=wing(['#d98a2b','#c85a2a','#d9b52b'][i%3],.24,.15);g.add(l);const c=add('leaf',g,{});spawn(c);g.position.y=rnd(.4,4)}
const fishes=[];for(let i=0;i<4;i++){const g=G();ball(.13,i%2?'#f07a28':'#f4b13e',0,0,0,g).scale.set(.45,.5,1.4);const t=mesh(new THREE.ConeGeometry(.09,.15,4),'#f08a30',0,0,-.23,g);t.rotation.x=PI/2;t.scale.x=.25;fishes.push(add('fish',g,{catchable:false,a:i*1.6,r:.8+i*.38,sp:(i%2?1:-1)*(.35+i*.07)}))}
function spawn(c){
 c.gone=0;c.o.visible=true;c.alert=0;
 if(c.kind==='mouse'){let h;for(let k=0;k<9;k++){h=mouseHomes[Math.random()*mouseHomes.length|0];if(hypot(h[0]-C.p.x,h[1]-C.p.z)>5)break}c.home=h;c.o.position.set(h[0],0,h[1]);c.tx=h[0];c.tz=h[1]}
 if(c.kind==='fly'){const f=W.flowers[Math.random()*W.flowers.length|0];c.base.set(f.x,f.y,f.z);c.o.position.set(f.x,1,f.z)}
 if(c.kind==='bird'){const s=freeSpot();c.spot=s;c.fly=null;c.o.position.set(s[0],s[2],s[1]);c.o.rotation.y=Math.random()*6}
 if(c.kind==='leaf'){c.o.position.set(W.TREE.x+(Math.random()*6-2),4.5+Math.random()*1.5,W.TREE.z+(Math.random()*5-2.5))}
}
function freeSpot(){const ok=birdSpots.filter(s=>hypot(s[0]-C.p.x,s[1]-C.p.z)>5&&!critters.some(c=>c.kind==='bird'&&c.spot===s));return ok[Math.random()*ok.length|0]||birdSpots[0]}
const dist=c=>c.o.position.distanceTo(C.p);
function scare(c){if(c.kind!=='bird'||c.fly||c.gone>0)return;const to=freeSpot();c.fly={t:0,from:c.o.position.clone(),to,dur:2.4};c.spot=to;sfx.chirp()}
function caught(c){
 const names={mouse:'Got a mouse! (and let it go)',fly:'Caught a butterfly!',bird:'Sneaky! The bird flaps free',leaf:'Leaf: defeated',fish:'Splash! Scooped a fish'};
 puff(c.o.position,'#ffd23f',16);c.gone=c.kind==='leaf'?2:9;c.o.visible=false;sfx.catch();bubble(names[c.kind]);goal(c.kind);
}
function hidden(){return W.tallGrass.some(g=>hypot(C.p.x-g.x,C.p.z-g.z)<g.r)||W.bushes.some(g=>hypot(C.p.x-g.x,C.p.z-g.z)<g.r+.2)}
function updateCritters(dt){
 const speed=hypot(C.v.x,C.v.z),leaping=C.state==='leap';
 // how noticeable the cat is: running is loud, sneaking and cover are quiet
 let loud=C.state==='leap'?0:speed>3?1.7:speed>.2?(C.sneak?.38:1):(C.sneak?.2:.55);if(hidden()&&C.sneak)loud*=.5;
 for(const c of critters){
  c.t+=dt;
  if(c.gone>0){c.gone-=dt;if(c.gone<=0)spawn(c);continue}
  const q=c.o.position;
  if(c.kind==='mouse'){
   const d=hypot(q.x-C.p.x,q.z-C.p.z);
   if(d<2.6*loud&&C.p.y<1){c.alert=1.1}
   let sp=0;
   if(c.alert>0){c.alert-=dt;c.yaw=atan2(q.x-C.p.x,q.z-C.p.z)+sin(c.t*5)*.8;sp=2.7;if(hypot(q.x-c.home[0],q.z-c.home[1])>3.5)c.yaw=atan2(c.home[0]-q.x,c.home[1]-q.z)+1.2;if(Math.random()<dt*2)sfx.squeak()}
   else{c.wait-=dt;if(c.wait<0){c.wait=1+Math.random()*2.5;c.tx=c.home[0]+(Math.random()*2.4-1.2);c.tz=c.home[1]+(Math.random()*2.4-1.2)}if(hypot(c.tx-q.x,c.tz-q.z)>.1){c.yaw=atan2(c.tx-q.x,c.tz-q.z);sp=.7}}
   q.x=clamp(q.x+sin(c.yaw)*sp*dt,-14.5,14.5);q.z=clamp(q.z+cos(c.yaw)*sp*dt,-10.5,10.5);c.o.rotation.y=c.yaw;
  }else if(c.kind==='fly'){
   const flap=sin(c.t*22)*1.0;c.w[0].rotation.z=flap;c.w[1].rotation.z=-flap;
   const x=c.base.x+sin(c.t*.55)*1.5+sin(c.t*1.7)*.35,z=c.base.z+cos(c.t*.41)*1.5,y=.95+sin(c.t*.8)*.5+sin(c.t*3.1)*.09;
   c.o.rotation.y=atan2(x-q.x,z-q.z);q.x+=(x-q.x)*min(1,dt*2);q.y+=(y-q.y)*min(1,dt*2);q.z+=(z-q.z)*min(1,dt*2);
  }else if(c.kind==='bird'){
   if(c.fly){const f=c.fly;f.t+=dt/f.dur;const k=min(1,f.t),e=k*k*(3-2*k);c.o.rotation.y=atan2(f.to[0]-f.from.x,f.to[1]-f.from.z);
    q.set(f.from.x+(f.to[0]-f.from.x)*e,f.from.y+(f.to[2]-f.from.y)*e+sin(PI*k)*3,f.from.z+(f.to[1]-f.from.z)*e);
    const a=sin(c.t*30)*.9;c.w[0].rotation.z=a;c.w[1].rotation.z=-a;c.catchable=false;if(k>=1){c.fly=null;c.catchable=true;c.w[0].rotation.z=1.25;c.w[1].rotation.z=-1.25}}
   else{q.y=c.spot[2]+max(0,sin(c.t*7))*(sin(c.t*.9)>.7?.1:0);c.o.rotation.x=sin(c.t*.6)>.5?max(0,sin(c.t*9))*.35:0;
    if(dist(c)<3.4*loud)scare(c);else if(Math.random()<dt*.12){sfx.chirp()}
    if(Math.random()<dt*.015)scare(c)}
  }else if(c.kind==='leaf'){
   q.y-=dt*.5;q.x+=sin(c.t*1.9)*dt*.7;q.z+=cos(c.t*1.4)*dt*.5;c.o.rotation.set(sin(c.t*2.3)*.8,c.t,cos(c.t*1.9)*.8);c.catchable=q.y>.15;if(q.y<.03){q.y=.03;c.land=(c.land||0)+dt;if(c.land>3){c.land=0;spawn(c)}}
  }else if(c.kind==='fish'){
   c.a+=dt*c.sp;q.set(W.POND.x+cos(c.a)*c.r,.065+sin(c.t*1.3)*.03,W.POND.z+sin(c.a)*c.r);c.o.rotation.y=atan2(-sin(c.a)*c.sp,cos(c.a)*c.sp);
  }
  // catching: during a leap or pounce, or by walking into a still leaf / flying one in a jump
  if(c.catchable&&(leaping||!C.ground&&C.state==='move')){
   const hx=C.p.x+sin(C.yaw)*.38,hz=C.p.z+cos(C.yaw)*.38,hy=C.p.y+.4;
   const reach=C.leap?.pounce?.7:.5;
   if(hypot(q.x-hx,q.z-hz)<reach&&abs(q.y-hy)<.75)caught(c);
  }
 }
}
// ---------- knockable pots, socks, yarn ----------
const pots=[];
for(const [x,y,z] of [[-9.6,1.38,-10.72],[-3.4,1.38,-10.72],[4.5,1.38,-10.72],[10.5,1.38,-10.72],[-2.5,1.05,-7.25],[3.2,.55,-3.8],[4.8,.55,-3.8],[9.8,2.59,-4.5],[-9.1,.62,10.1],[-14.6,1.25,-1.6],[1.35,2.9,-10.3],[11,1.7,11]]){
 const g=G();cyl(.14,.1,.23,'#c4673f',0,.115,0,g);cyl(.155,.155,.045,'#b45a35',0,.22,0,g);ball(.11,'#4f8a35',0,.3,0,g,8);ball(.05,['#e85d75','#f2c14e','#9b6bd3'][pots.length%3],.04,.4,.02,g,8);g.position.set(x,y,z);
 pots.push({g,home:new THREE.Vector3(x,y,z),v:null,broken:0})}
for(const [x,y,z] of N.gnomeSpots){const g=N.gnome();g.position.set(x,y,z);pots.push({g,home:new THREE.Vector3(x,y,z),v:null,broken:0,kind:'gnome'})}
const socks=[];
for(let i=0;i<5;i++){const g=G(),col=['#d94f4f','#3f78c4','#f0efe8','#e0a82e','#59a36a'][i];box(.2,.55,.05,col,0,-.3,0,g);box(.28,.18,.055,col,.07,-.62,0,g);box(.06,.09,.09,'#c9a06c',0,0,0,g);g.position.set(5.7+i*.9,1.74,6.6);socks.push({g,down:0,vy:0})}
const yarn=G();ball(.22,'#d8486b',0,0,0,yarn,16);for(let i=0;i<5;i++){const t=mesh(new THREE.TorusGeometry(.222,.014,6,28),'#ef7390',0,0,0,yarn);t.rotation.set(i*1.1,i*.7,i)}yarn.position.set(-1.5,.22,-4.8);
const yv=new THREE.Vector3();let yarnCd=0;
function hitProps(){
 const f=fwd(),hx=C.p.x+f.x*.5,hz=C.p.z+f.z*.5;
 if(indoors()){hitHouse(f,hx,hz);return}
 const hit=(p,r=.55)=>hypot(p.x-hx,p.z-hz)<r&&p.y>C.p.y-.4&&p.y<C.p.y+1.1;
 for(const p of pots)if(!p.v&&!p.broken&&hit(p.g.position)){p.v=new THREE.Vector3(f.x*2.4,1.8,f.z*2.4);goal(p.kind||'pot');bubble('Oops.')}
 for(const s of socks)if(!s.down&&hypot(s.g.position.x-hx,s.g.position.z-hz)<.7&&C.p.y<1.7){s.down=14;s.vy=0;goal('sock');puff(s.g.position,'#fff',6)}
 if(F.area===C.area&&hit(F.p,.75)&&F.state!=='trail')startle();
 if(hit(yarn.position,.65)){yv.set(f.x*6,2,f.z*6);goal('yarn')}
 for(const c of critters){if(c.gone>0)continue;const q=c.o.position;
  if(c.kind==='fish'){if(hypot(q.x-hx,q.z-hz)<.9&&C.p.y<.4){puff(q,'#bfe9f5',20,3);sfx.splash();caught(c)}}
  else if(c.catchable&&hit(q,.6))caught(c)}
}
function updateProps(dt){
 for(const p of pots){
  if(p.v){p.v.y-=GRAV*dt;const q=p.g.position;q.addScaledVector(p.v,dt);p.g.rotation.x+=dt*7;p.g.rotation.z+=dt*4;
   const h=support(q.x,q.z,q.y+.05,0).h;if(q.y<=h&&p.v.y<0){q.y=h;p.v=null;p.broken=20;p.g.visible=false;sfx.crash();noisy(.7,q,7);puff(q,'#c4673f',18);puff(q,'#5a3d29',8)}}
  else if(p.broken){p.broken-=dt;if(p.broken<=0&&C.p.distanceTo(p.home)>4){p.broken=0;p.g.visible=true;p.g.position.copy(p.home);p.g.rotation.set(0,0,0)}else p.broken=max(p.broken,.01)}
 }
 for(const s of socks)if(s.down){const q=s.g.position;if(q.y>.1){s.vy-=5*dt;q.y=max(.1,q.y+s.vy*dt);s.g.rotation.x=min(1.5,s.g.rotation.x+dt*3)}s.down-=dt;if(s.down<=0){s.down=0;q.y=1.74;s.g.rotation.x=0}}
  else s.g.rotation.x=sin(time*1.6+s.g.position.x*2)*.16;
 // yarn ball physics
 const q=yarn.position;yarnCd-=dt;yv.y-=GRAV*dt;const ox=q.x,oz=q.z;q.addScaledVector(yv,dt);
 const h=support(q.x,q.z,q.y-.1,0).h+.22;if(q.y<h){q.y=h;yv.y=yv.y<-1.5?-yv.y*.4:0;yv.x*=1-dt*1.3;yv.z*=1-dt*1.3}
 for(const b of solids){if(q.y-.1>=b.top||q.y+.2<=b.bot)continue;if(q.x>b.x0-.2&&q.x<b.x1+.2&&q.z>b.z0-.2&&q.z<b.z1+.2){if(ox<=b.x0-.2||ox>=b.x1+.2)yv.x*=-.6;else yv.z*=-.6;q.x=ox;q.z=oz;break}}
 if(abs(q.x)>14.6){yv.x*=-.6;q.x=clamp(q.x,-14.6,14.6)}if(q.z>10.6||q.z<-10.7){yv.z*=-.6;q.z=clamp(q.z,-10.7,10.6)}
 yarn.rotation.x+=yv.z*dt*4;yarn.rotation.z-=yv.x*dt*4;
 const d=hypot(q.x-C.p.x,q.z-C.p.z);if(d<.45&&abs(q.y-C.p.y-.25)<.5&&yarnCd<0){const sp=hypot(C.v.x,C.v.z);if(sp>.5){yv.set((q.x-C.p.x)/d*(1+sp),1,(q.z-C.p.z)/d*(1+sp));yarnCd=.5}}
}
// ---------- sprinkler ----------
const drops=[];for(let i=0;i<70;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.025,5,4),new THREE.MeshBasicMaterial({color:'#cfefff'}));m.visible=false;scene.add(m);drops.push(m)}
function updateSprinkler(dt){
 const cycle=time%16,on=cycle>10,S=W.SPRINKLER,a=time*1.7;
 drops.forEach((m,i)=>{m.visible=on;const k=(time*1.2+i/70)%1,aa=a-k*.5+(i%2)*PI,r=k*2.6;m.position.set(S.x+cos(aa)*r,.25+sin(PI*k)*1.1,S.z+sin(aa)*r)});
 C.wet-=dt;
 if(on&&C.wet<0&&C.ground&&C.state==='move'&&C.p.y<.4){const hitW=drops.some((m,i)=>i%3===0&&hypot(m.position.x-C.p.x,m.position.z-C.p.z)<.35&&m.position.y<1.45);
  if(hitW){C.wet=2;const dx=C.p.x-S.x,dz=C.p.z-S.z,d=hypot(dx,dz)||1;C.v.set(dx/d*4,4.5,dz/d*4);C.yaw=atan2(dx,dz);C.ground=false;C.flee=.7;sfx.splash();sfx.meow();bubble('WET! Not the sprinkler!')}}
}
// ---------- the other cat ----------
const F={area:'garden',p:new THREE.Vector3(1.1,0,-5.2),yaw:-1.2,state:'sit',t:0,follow:false,tx:0,tz:0,hop:null,pitch:0,mode:'walk',stuck:0,score:0};
let crumbs=[];
const heartShape=(()=>{const s=new THREE.Shape();s.moveTo(0,-.07);s.bezierCurveTo(-.13,.02,-.07,.11,0,.045);s.bezierCurveTo(.07,.11,.13,.02,0,-.07);return new THREE.ShapeGeometry(s)})();
const hearts=[];
function love(n=5){for(let i=0;i<n;i++){const m=new THREE.Mesh(heartShape,new THREE.MeshBasicMaterial({color:'#ff5c8a',side:THREE.DoubleSide,transparent:true}));
 m.position.lerpVectors(C.p,F.p,.5);m.position.y+=.75+Math.random()*.2;m.position.x+=Math.random()*.4-.2;m.visible=false;scene.add(m);hearts.push({m,life:1.8,wait:i*.2})}}
function setF(s,t=0){F.state=s;F.t=t;F.stuck=0}
const palDist=()=>hypot(C.p.x-F.p.x,C.p.z-F.p.z);
const palNear=()=>F.area===C.area&&palDist()<1.5&&abs(C.p.y-F.p.y)<.6;
const face=()=>{C.yaw=atan2(F.p.x-C.p.x,F.p.z-C.p.z);F.yaw=C.yaw+PI};
function together(){if(!C.ground||C.state==='climb'||C.state==='leap'||F.mode!=='walk'||!palNear())return false;wake();if(C.state!=='move')return false;C.v.set(0,0,0);C.sneak=false;F.follow=false;return true}
function boop(){if(!together())return;face();setF('boop');love(3);sfx.chirp();sfx.purr(true);setTimeout(()=>{if(C.state==='move')sfx.purr(false)},1400);bubble('Boop!');goal('boop')}
function groomPal(){if(!together())return;face();C.state='groom';C.t=0;setF('groomed');C.helping=true;love(4);sfx.purr(true);bubble(pal().name+' is purring')}
function napTogether(){if(!together())return;
 // lie down side by side
 const sx=F.p.x+cos(F.yaw)*.42,sz=F.p.z-sin(F.yaw)*.42,s=support(sx,sz,F.p.y+.05);
 if(abs(s.h-F.p.y)<.2){C.p.set(sx,s.h,sz);C.on=s.s;pushOut()}
 C.yaw=F.yaw;C.state='sleep';C.t=0;C.pair=true;setF('nap');love(5);sfx.purr(true)}
function followToggle(){if(F.follow){F.follow=false;setF('sit');bubble(pal().name+' will stay here');return}
 if(!palNear()){bubble('Get closer first');return}wake();F.follow=true;crumbs=[];setF('trail');bubble(pal().name+' is following you')}
function chase(){if(F.state==='chase'){setF('sit');toast('Chase over');return}if(F.p.y>.3||C.p.y>.3){bubble('Play chase on the ground');return}
 if(!together())return;F.score=0;setF('chase',25);toast('Catch '+pal().name+'! Run into him or pounce')}
function startle(){if(F.state==='chase'){tagged();return}F.follow=false;sfx.meow();bubble(pal().name+': Hey!');
 const a=atan2(F.p.x-C.p.x,F.p.z-C.p.z);if(F.p.y<.3){const x=F.p.x+sin(a),z=F.p.z+cos(a);F.tx=x;F.tz=z;setF('come',2)}}
function tagged(){setF('sit');love(7);sfx.goal();bubble('Got you!');goal('chase')}
function callPal(){if(F.state==='chase'||F.state==='trail'||F.mode!=='walk')return;
 if(F.area!==C.area){const area=C.area;bubble(pal().name+' is on the way');setTimeout(()=>{if(C.area!==area||F.area===area)return;const inH=area==='house';F.area=area;F.p.set(inH?H.DOOR.x:.6,0,inH?-51:-10.4);F.tx=C.p.x;F.tz=C.p.z;setF('come',6);swing=1;sfx.meow()},1400);return}
 if(palDist()<9&&F.p.y<.3&&C.p.y<.3){F.tx=C.p.x;F.tz=C.p.z;setF('come',6);setTimeout(()=>sfx.meow(),700)}else setTimeout(()=>sfx.meow(),900)}
function switchCat(){
 if(!(C.ground&&['move','sit','groom','sleep','drink','scratch'].includes(C.state))||F.mode!=='walk'){bubble('Wait until both cats land');return}
 wake();sfx.purr(false);if(D.carrying)dropToy();
 if(visit){bubble('Wait until the human has gone');return}
 const p=C.p.clone(),yaw=C.yaw,on=C.on,oldArea=C.area;
 setArea(F.area);F.area=oldArea;
 C.p.copy(F.p);C.yaw=F.yaw;const s=support(C.p.x,C.p.z,C.p.y+.05);C.p.y=s.h;C.on=s.s;C.v.set(0,0,0);C.state='move';C.leap=null;C.sneak=false;C.swipeT=0;C.pair=C.helping=C.boxed=false;
 F.p.copy(p);F.yaw=yaw;F.follow=false;F.pitch=0;F.mode='walk';crumbs=[];setF('sit');
 me=1-me;for(const a of cats){a.tilt.rotation.x=0;a.root.position.set(0,0,0)}
 you().g.position.copy(C.p);you().g.rotation.y=C.yaw;pal().g.position.copy(F.p);pal().g.rotation.y=F.yaw;
 view.yaw=C.yaw;view.hold=0;lastBar='';goal('switch');toast('You are now '+you().name)}
function recordCrumb(){
 if(!F.follow)return;
 const mode=C.state==='leap'?'leap':C.state==='climb'?'climb':C.ground?'walk':'air',l=crumbs[crumbs.length-1];
 if(!l||l.p.distanceTo(C.p)>.09||l.mode!==mode&&l.p.distanceTo(C.p)>.01)crumbs.push({p:C.p.clone(),yaw:C.yaw,mode,pitch:you().tilt.rotation.x});
}
// walk straight towards a point on the ground, sliding round obstacles
function stroll(tx,tz,speed,dt){
 const dx=tx-F.p.x,dz=tz-F.p.z,d=hypot(dx,dz);if(d<.08)return 0;
 F.yaw+=clamp(wrap(atan2(dx,dz)-F.yaw),-dt*8,dt*8);
 const keep=C.p.clone(),m=min(d,speed*dt),ox=F.p.x,oz=F.p.z;
 C.p.set(F.p.x+sin(F.yaw)*m,F.p.y,F.p.z+cos(F.yaw)*m);pushOut();F.p.x=C.p.x;F.p.z=C.p.z;C.p.copy(keep);
 const moved=hypot(F.p.x-ox,F.p.z-oz)/dt;F.stuck=moved<speed*.3?F.stuck+dt:0;return moved}
function updatePal(dt){
 const a=pal();a.g.visible=F.area===C.area;if(!a.g.visible){F.t-=dt;F.follow=false;updateHearts(dt);return}let name='Idle',rate=1,pitch=0,climbing=false;
 F.t-=dt;F.mode='walk';
 if(F.follow&&F.state!=='trail')setF('trail');
 if(F.state==='trail'){
  recordCrumb();
  // retrace the player's own path, so he can follow up fences, roofs and the tree
  let len=0,prev=F.p;for(const c of crumbs){len+=prev.distanceTo(c.p);prev=c.p}
  const unsafe=F.lastMode&&F.lastMode!=='walk';
  let moved=0;
  if(len>1.05||unsafe&&crumbs.length){
   let budget=max(unsafe?2.8:1.4,min(6,(len-.8)*3))*dt;
   while(budget>0&&crumbs.length){const c=crumbs[0],d=F.p.distanceTo(c.p);
    if(d>.001)F.yaw=c.yaw;
    if(d<=budget){F.p.copy(c.p);budget-=d;moved+=d;F.lastMode=c.mode;F.pitch=c.pitch;crumbs.shift()}else{F.p.lerp(c.p,budget/d);moved+=budget;F.lastMode=c.mode;F.pitch=c.pitch;budget=0}}
  }
  F.mode=F.lastMode||'walk';const sp=moved/dt;
  if(F.mode==='climb'){name='Climb';rate=sp>.1?1.2:0;pitch=-PI/2;climbing=true}
  else if(F.mode!=='walk'){name='Jump';pitch=F.pitch}
  else if(sp>2.8){name='Run';rate=.75+sp*.07}else if(sp>.15){name='Walk';rate=max(.6,sp)}else name=C.sneak?'Crouch':C.state==='sleep'?'Sleep':'Idle';
  if(!F.follow)setF('sit');
 }else{
  F.lastMode='walk';
  const s=support(F.p.x,F.p.z,F.p.y+.05);if(F.p.y>s.h+.02){F.p.y=max(s.h,F.p.y-4*dt);F.mode='air'}
  if(F.state==='chase'){
   const d=palDist();let sp=d<5?3.5:1.2;
   // run away, turning aside near the edges and obstacles
   if(F.stuck>.15||!F.dir||F.t%1.2<dt){F.dir=atan2(F.p.x-C.p.x,F.p.z-C.p.z)+(Math.random()*1.6-.8)+(F.stuck>.15?(Math.random()<.5?2:-2):0);F.stuck=0}
   let tx=F.p.x+sin(F.dir)*2,tz=F.p.z+cos(F.dir)*2;const L=limits();if(tx<L.x0+1||tx>L.x1-1||tz<L.z0+1||tz>L.z1-1){F.dir=atan2((L.x0+L.x1)/2-F.p.x,(L.z0+L.z1)/2-F.p.z)+(Math.random()-.5);tx=F.p.x+sin(F.dir)*2;tz=F.p.z+cos(F.dir)*2}
   const m=stroll(tx,tz,F.t>18?sp:sp*.8,dt);name=m>2.2?'Run':'Walk';rate=m>2.2?.75+m*.07:max(.6,m);
   if(d<.62&&abs(C.p.y-F.p.y)<.7&&F.t<24)tagged();else if(F.t<=0){setF('sit');toast(a.name+' wins this time. Try again!')}
  }else if(F.state==='come'){
   const d=hypot(F.tx-F.p.x,F.tz-F.p.z);
   if(d<.9||F.t<=0||F.stuck>1.2)setF('sit',4);else{const m=stroll(F.tx,F.tz,2.6,dt);name='Walk';rate=max(.6,m)}
  }else if(F.state==='wander'){
   const m=stroll(F.tx,F.tz,1,dt);name='Walk';rate=max(.6,m);if(!m||F.t<=0||F.stuck>.8)setF('idle',3)
  }else if(F.state==='boop'){name='Idle';if(F.t<-2)setF('sit',5)}
  else if(F.state==='groomed'){name='Sit';if(!(C.state==='groom'&&C.helping))setF('sit',5)}
  else if(F.state==='nap'){name='Sleep';if(!(C.state==='sleep'&&C.pair))setF('sleep',4)}
  else{
   name={idle:'Idle',sit:'Sit',groom:'Groom',sleep:'Sleep'}[F.state]||'Idle';
   if(F.t<=0){ // decide what to do next
    if(palDist()<2.2)setF(Math.random()<.5?'sit':'groom',5+Math.random()*4);
    else if(F.p.y>.3)setF(['sit','groom','sleep'][Math.random()*3|0],8);
    else{const k=Math.random();if(k<.5){const L=limits();F.tx=clamp(F.p.x+Math.random()*8-4,L.x0+.6,L.x1-.6);F.tz=clamp(F.p.z+Math.random()*8-4,L.z0+.6,L.z1-.6);setF('wander',7)}else setF(['sit','groom','sleep','idle'][Math.random()*4|0],5+Math.random()*7)}}
   if(palNear()&&(F.state==='sit'||F.state==='idle'))F.yaw+=clamp(wrap(atan2(C.p.x-F.p.x,C.p.z-F.p.z)-F.yaw),-dt*2,dt*2);
  }
  // the two cats don't walk through each other
  if(['move'].includes(C.state)&&C.ground&&F.state!=='boop'){const d=palDist();if(d<.5&&d>.001&&abs(C.p.y-F.p.y)<.4&&!C.on?.narrow){C.p.x+=(C.p.x-F.p.x)/d*(.5-d)*min(1,dt*10);C.p.z+=(C.p.z-F.p.z)/d*(.5-d)*min(1,dt*10);pushOut()}}
 }
 play(a,name,rate,.25);
 a.g.position.copy(F.p);a.g.rotation.y+=wrap(F.yaw-a.g.rotation.y)*min(1,dt*14);
 a.tilt.rotation.x+=(pitch-a.tilt.rotation.x)*min(1,dt*12);a.root.position.y+=((climbing?-.38:0)-a.root.position.y)*min(1,dt*10);
 a.mixer.update(dt);
 updateHearts(dt);
 if(C.state==='groom'&&C.helping&&C.t>3){goal('groompal')}
 if(C.state==='sleep'&&C.pair&&C.t>4)goal('naptogether');
}
function updateHearts(dt){for(let i=hearts.length-1;i>=0;i--){const h=hearts[i];if((h.wait-=dt)>0)continue;h.m.visible=true;h.life-=dt;h.m.position.y+=dt*.45;h.m.quaternion.copy(cam.quaternion);h.m.material.opacity=min(1,h.life);if(h.life<0){scene.remove(h.m);h.m.material.dispose();hearts.splice(i,1)}}}
const friend={boop,groom:groomPal,chase,follow:followToggle,nap:napTogether};
let lastBar='';
function updateBar(){
 const close=palNear()&&C.ground&&C.state==='move'&&F.mode==='walk';
 const show=close||F.follow||F.state==='chase';
 const key=[show,close,F.follow,F.state==='chase',me].join();if(key===lastBar)return;lastBar=key;
 $('friend').style.display=show?'flex':'none';$('friendName').textContent=pal().name;
 for(const b of document.querySelectorAll('[data-friend]')){const k=b.dataset.friend;b.style.display=(k==='follow'&&F.follow)||(k==='chase'&&F.state==='chase')||close&&F.state!=='chase'?'':'none'}
 $('followBtn').textContent=F.follow?'Stay':'Follow me';$('chaseBtn').textContent=F.state==='chase'?'Stop chase':'Chase';
 $('switchBtn').textContent='Switch to '+pal().name;
}
// ---------- indoors: cat flap, mischief, trouble and the human ----------
// gather the garden scenery so it can be hidden while indoors
const yard=new THREE.Group();
{const keep=new Set([H.house,yard,ring,W.sun,W.sun.target,...cats.map(a=>a.g)]);for(const o of [...scene.children])if(!keep.has(o)&&!o.isLight)yard.add(o);scene.add(yard)}
function setArea(area){C.area=area;yard.visible=area==='garden';H.house.visible=area==='house';scene.background.set(area==='house'?'#2b2420':'#a9d4ef');scene.fog.color.copy(scene.background);lastBar=''}
let swing=0,muddy=0,printGap=0,meter=0,visit=null;
const prints=[];
function travel(to){
 if(C.area===to)return;wake();if(D.carrying)dropToy();
 const bring=F.area===C.area&&(F.follow||palDist()<3.5&&F.p.y<.4);
 setArea(to);const inHouse=to==='house';
 C.p.set(inHouse?H.DOOR.x:.6,0,inHouse?-51.2:-10);C.yaw=inHouse?PI:0;C.v.set(0,0,0);C.ground=true;C.on=null;C.leap=null;C.state='move';C.sneak=false;
 view.yaw=C.yaw;view.hold=0;look.set(C.p.x,.5,C.p.z);cam.position.set(C.p.x-sin(C.yaw)*3.5,2.4,C.p.z-cos(C.yaw)*3.5);
 crumbs=[];if(bring){F.area=to;F.p.set(C.p.x+.8,0,C.p.z);F.yaw=C.yaw;F.mode=F.lastMode='walk';setF('sit',3);if(F.follow)setF('trail')}else F.follow=false;
 for(const a of [you(),pal()]){a.tilt.rotation.x=0;a.root.position.set(0,0,0)}you().g.position.copy(C.p);you().g.rotation.y=C.yaw;pal().g.position.copy(F.p);
 swing=1;sfx.jump();bubble('Clack!');endVisit();meter=0;if(inHouse){goal('flap');toast(muddy>0?'Uh oh, muddy paws!':'Inside! Mischief fills the Trouble meter')}
}
function houseContext(){
 const floor=C.p.y<.35;
 if(!indoors())return floor&&abs(C.p.x-.6)<.9&&C.p.z<-9.9?['Go inside',()=>travel('house')]:null;
 const at=(o,r)=>floor&&hypot(C.p.x-o.x,C.p.z-o.z)<r;
 if(at(H.DOOR,1))return ['Go outside',()=>travel('garden')];
 if(nearCurtain())return ['Climb curtain',startCurtain];
 if(at(H.TREATS,1.2))return ['Raid treats',()=>{if(treatT>0){bubble('Empty for now');return}C.yaw=PI;treatT=25;puff(new THREE.Vector3(H.TREATS.x,.5,-59.6),'#c98b4b',22,2.5);sfx.crash();setTimeout(()=>sfx.lap(),350);bubble('Treats everywhere!');goal('treats');trouble(35)}];
 const nap=(x,y,z,yaw,msg)=>()=>{C.p.set(x,y,z);C.yaw=yaw;C.on=support(x,z,y+.05).s;C.state='sleep';C.t=0;C.warm=true;sfx.purr(true);bubble(msg)};
 if(at(H.FIRESIDE,1))return ['Nap by fire',nap(H.FIRESIDE.x,.06,H.FIRESIDE.z,0,'So toasty')];
 if(hypot(C.p.x-H.RADIATOR.x,C.p.z-H.RADIATOR.z)<1.15&&C.p.y<.7)return ['Radiator nap',nap(H.RADIATOR.x,.61,H.RADIATOR.z,PI/2,'Warm bum')];
 if(C.on?.name==='bed')return ['Nap on bed',nap(C.p.x,C.p.y,C.p.z,C.yaw,'Comfy')];
 if(at(H.BASKET,1.1))return ['Hide in basket',()=>{C.p.set(H.BASKET.x,.03,H.BASKET.z);C.yaw=0;C.state='sit';C.t=0;C.basket=true;bubble('Nobody can see me')}];
 return null;
}
function trouble(n,msg){if(msg)bubble(msg);if(!indoors()||visit)return;meter=min(100,meter+n);
 if(meter>=100){visit={phase:'warn',t:9};toast('Footsteps! Hide, or sit and look innocent');sfx.squeak()}}
const items=H.knockSpots.map(([x,y,z,kind])=>{const g=H.knockable(kind);g.position.set(x,y,z);return {g,home:new THREE.Vector3(x,y,z),v:null,broken:0}});
let rollT=0,treatT=0,keyT=0;
function hitHouse(f,hx,hz){
 const hit=(p,r=.6)=>hypot(p.x-hx,p.z-hz)<r&&p.y>C.p.y-.45&&p.y<C.p.y+1.1;
 for(const p of items)if(!p.v&&!p.broken&&hit(p.g.position)){p.v=new THREE.Vector3(f.x*2.2,1.6,f.z*2.2);goal('indoorknock');trouble(18,'Oops.')}
 if(rollT<=0&&hit(H.ROLL,.85)){rollT=30;goal('roll');trouble(30,'Wheee! Paper everywhere');sfx.scratch()}
 if(F.area===C.area&&hit(F.p,.75)&&F.state!=='trail')startle();
}
function endVisit(){visit=null;H.human.visible=false}
function hiddenInside(){
 if(C.state==='sit'&&C.basket)return true;
 return C.p.y<.3&&H.covers.some(s=>C.p.x>s.x0&&C.p.x<s.x1&&C.p.z>s.z0&&C.p.z<s.z1)}
// looking innocent only works if you aren't somewhere you shouldn't be
const NAUGHTY=['counter','kitchen table','fridge','mantel','bookshelf','bookcase','curtain pole','tv stand','bathroom cabinet','dresser','wardrobe'];
const innocent=()=>['sit','groom','sleep'].includes(C.state)&&!(C.p.y>.4&&NAUGHTY.includes(C.on?.name));
function updateHuman(dt){
 const v=visit;v.t-=dt;
 if(v.phase==='warn'){
  if(Math.floor(v.t*2)!==v.step){v.step=Math.floor(v.t*2);sfx.land()}
  if(v.t<=0){v.phase='enter';
   const cx=C.p.x<0?-6:6,cz=C.p.z<-61?-66.5:-55.5;
   v.from=new THREE.Vector3(cx<0?-1:1,0,cz+.8);v.to=new THREE.Vector3(cx*.65,0,cz+.8);v.t=2.6;H.human.visible=true;H.human.position.copy(v.from);toast('The human is here!')}
 }else if(v.phase==='enter'||v.phase==='leave'){
  const k=clamp(1-v.t/2.6,0,1),a=v.phase==='enter'?v.from:v.to,b=v.phase==='enter'?v.to:v.from;H.human.position.lerpVectors(a,b,k);H.human.rotation.y=atan2(b.x-a.x,b.z-a.z);
  H.humanLegs.forEach((l,i)=>l.rotation.x=sin(time*9+i*PI)*.35);if(Math.floor(v.t*3)!==v.step){v.step=Math.floor(v.t*3);sfx.land()}
  if(v.t<=0){if(v.phase==='enter'){v.phase='look';v.t=3;H.humanLegs.forEach(l=>l.rotation.x=0)}else{endVisit();meter=0}}
 }else{
  H.human.rotation.y=atan2(C.p.x-H.human.position.x,C.p.z-H.human.position.z)+sin(time*3)*.5;
  if(v.t<=0){
   if(hiddenInside()||innocent()){bubble(hiddenInside()?'"Hmm, nobody here…"':'"Aww, what a good cat."');goal('getaway');sfx.catch();v.phase='leave';v.t=2.6}
   else{travel('garden');toast('Caught! Out you go');sfx.meow();bubble('"OUT, you little rascal!"')}
  }
 }
}
const BEDS=[[4,8.8,3,1.6],[-13.4,-7,1.6,3],[3,-1.6,3,1.2],[12.8,-1.8,2.2,1.4]];
function updateHouse(dt){
 swing=max(0,swing-dt*.8);const a=sin(swing*14)*swing*.9;W.flapOut.rotation.x=a;H.flapIn.rotation.x=a;
 if(!indoors()){ // muddy paws from the flower beds or the pond edge
  if(C.ground&&C.p.y<.15&&(abs(hypot(C.p.x-W.POND.x,C.p.z-W.POND.z)-W.POND.r)<.5||BEDS.some(([x,z,w,d])=>abs(C.p.x-x)<w/2&&abs(C.p.z-z)<d/2))){if(muddy<=0)bubble('Muddy paws!');muddy=45}else muddy-=dt*.3
 }else{
  if(muddy>0&&C.ground&&hypot(C.v.x,C.v.z)>.4){muddy-=dt*2.5;printGap-=dt*hypot(C.v.x,C.v.z);if(printGap<=0){printGap=.45;
    const m=new THREE.Mesh(new THREE.CircleGeometry(.075,9),new THREE.MeshBasicMaterial({color:'#4a2f1c',transparent:true,opacity:.75}));const s=prints.length%2?1:-1;m.rotation.x=-PI/2;m.position.set(C.p.x+cos(C.yaw)*.1*s,C.p.y+.035,C.p.z-sin(C.yaw)*.1*s);H.house.add(m);prints.push(m);
    if(prints.length>70){const o=prints.shift();H.house.remove(o);o.geometry.dispose();o.material.dispose()}goal('mud');trouble(2)}}
  keyT-=dt;if(C.ground&&C.on?.name==='kitchen table'&&abs(C.p.x-H.LAPTOP.x)<.55&&abs(C.p.z-H.LAPTOP.z)<.45&&keyT<=0){keyT=3;goal('keyboard');trouble(16,'asdfghjkl;;;;;;');sfx.lap();sfx.chirp()}
  const T=H.TUB; // splash
  if(C.p.x>T.x0+.4&&C.p.x<T.x1-.35&&C.p.z>T.z0+.35&&C.p.z<T.z1-.4&&C.p.y<.5&&C.state==='move'){sfx.splash();sfx.meow();puff(C.p,'#bfe9f5',26,3.5);startLeap({x:6.4,y:0,z:-68.4},.7);C.leap.arc=1.2;trouble(20,'BATH! NO!')}
  if(hiddenInside()&&H.covers.some(s=>s.name==='bed'&&C.p.x>s.x0&&C.p.x<s.x1&&C.p.z>s.z0&&C.p.z<s.z1))goal('hide');
  if(C.state==='sleep'&&C.warm&&C.t>4)goal('warm');
  H.fire.forEach((m,i)=>m.scale.set(1,.85+sin(time*9+i*2)*.2,1));
  if(visit)updateHuman(dt);else meter=max(0,meter-dt*1.2);
 }
 if(C.state!=='sleep')C.warm=false;if(C.state!=='sit')C.basket=false;
 for(const p of items){ // knocked things fall, break and are tidied away later
  if(p.v){p.v.y-=GRAV*dt;const q=p.g.position,ox=q.x,oz=q.z;q.addScaledVector(p.v,dt);if(solids.some(w=>w.name==='wall'&&q.x>w.x0&&q.x<w.x1&&q.z>w.z0&&q.z<w.z1)){q.x=ox;q.z=oz;p.v.x*=-.4;p.v.z*=-.4}p.g.rotation.x+=dt*7;p.g.rotation.z+=dt*4;
   const h=support(q.x,q.z,q.y+.05,0).h;if(q.y<=h&&p.v.y<0){q.y=h;p.v=null;p.broken=40;p.g.visible=false;sfx.crash();puff(q,'#e9e3d9',16)}}
  else if(p.broken&&(p.broken-=dt)<=0){if(C.p.distanceTo(p.home)>4){p.broken=0;p.g.visible=true;p.g.position.copy(p.home);p.g.rotation.set(0,0,0)}else p.broken=.01}
 }
 treatT-=dt;rollT-=dt;const open=rollT>0;H.paperPile.visible=open&&rollT<29.3;H.paper.visible=open;if(open){const k=min(1,(30-rollT)/.7);H.paper.scale.y=max(.01,k);H.paper.position.y=H.ROLL.y-k*.5;H.roll.scale.set(.65,1,.65)}else H.roll.scale.set(1,1,1);
 $('meter').style.display=indoors()?'block':'none';$('meterFill').style.width=meter+'%';$('meter').classList.toggle('alarm',!!visit);
 $('meterText').textContent=visit?(visit.phase==='warn'?`HIDE! ${Math.ceil(visit.t)}`:visit.phase==='leave'?'Phew!':'Look innocent!'):'Trouble';
}
// ---------- next door: the sleepy dog ----------
const D={p:new THREE.Vector3(N.KENNEL.x,0,N.KENNEL.z+1.65),yaw:-.5,state:'sleep',noise:0,t:0,snore:2,safe:0,carrying:false};
function wakeDog(){if(D.state!=='sleep')return;D.state='stir';D.t=.9;D.noise=1;sfx.woof();toast('The dog woke up! Get up high or run home')}
function noisy(n,at,range){if(!indoors()&&D.state==='sleep'&&hypot(at.x-D.p.x,at.z-D.p.z)<range){D.noise+=n;if(D.noise>=1)wakeDog()}}
function dropToy(){D.carrying=false;N.toy.position.set(N.TOY.x,.09,N.TOY.z);N.toy.rotation.y=0}
function grabToy(){D.carrying=true;sfx.squeak();noisy(.35,C.p,5);bubble('Mine now. Take it home!')}
function moveDog(tx,tz,speed,dt){
 const dx=tx-D.p.x,dz=tz-D.p.z,d=hypot(dx,dz);if(d<.12)return 0;
 D.yaw+=clamp(wrap(atan2(dx,dz)-D.yaw),-dt*5,dt*5);const m=min(d,speed*dt);
 let x=clamp(D.p.x+sin(D.yaw)*m,16,28.3),z=clamp(D.p.z+cos(D.yaw)*m,-10.2,10.2);
 for(const b of solids){if(b.indoor||b.bot>.5||b.top<.2)continue;const cx=clamp(x,b.x0,b.x1),cz=clamp(z,b.z0,b.z1),q=hypot(x-cx,z-cz);if(q<.45&&q>1e-4){x=cx+(x-cx)/q*.45;z=cz+(z-cz)/q*.45}}
 D.p.x=x;D.p.z=z;return m/dt}
function updateDog(dt){
 const d=hypot(C.p.x-D.p.x,C.p.z-D.p.z),nextDoor=C.p.x>15.15,low=C.p.y<.75;
 if(nextDoor){goal('nextdoor')}
 let sp=0;
 if(D.state==='sleep'){
  // quiet paws don't disturb him; running close by does
  const v=hypot(C.v.x,C.v.z),radius=v>3?5.2:v>.25?(C.sneak?1:3):(C.sneak?.7:1.7);
  if(nextDoor&&low&&C.state!=='leap'&&d<radius)D.noise+=dt*(v>3?1.6:v>.25&&!C.sneak?.75:.3)*(1.2-d/radius*.5);else D.noise=max(0,D.noise-dt*.3);
  if(D.noise>=1)wakeDog();
  D.snore-=dt;if(D.snore<0){D.snore=3;if(d<9)sfx.snore()}
 }else if(D.state==='stir'){D.t-=dt;if(D.t<=0){D.state='chase';D.t=14;D.safe=0}}
 else if(D.state==='chase'){
  D.t-=dt;const reachable=nextDoor&&low;
  D.safe=reachable?0:D.safe+dt;
  if(reachable)sp=moveDog(C.p.x,C.p.z,3.3,dt);else if(nextDoor)sp=moveDog(C.p.x,C.p.z,d>1.5?2.5:0,dt);
  if(Math.random()<dt*1.3)sfx.woof();
  if(reachable&&d<.85&&['move','sit','groom','sleep'].includes(C.state)){
   // no harm done: one big lick and the cat scrambles onto the fence
   sfx.splash();sfx.meow();puff(C.p,'#bfe9f5',18,3);dropToy();wake();C.state='move';C.sneak=false;startLeap({x:15,y:1.7,z:clamp(C.p.z,-9,9)},.8);C.leap.arc=2;toast('SLURP! A big soggy lick');D.state='return';D.noise=0}
  else if(D.safe>3.5||D.t<=0)D.state='return';
 }else{
  sp=moveDog(N.KENNEL.x,N.KENNEL.z+1.65,1.6,dt);
  if(hypot(D.p.x-N.KENNEL.x,D.p.z-N.KENNEL.z-1.65)<.2){D.state='sleep';D.noise=0;D.yaw=-.5}
 }
 const asleep=D.state==='sleep';
 N.dog.position.copy(D.p);N.dog.rotation.y+=wrap(D.yaw-N.dog.rotation.y)*min(1,dt*10);
 N.dogBody.position.y+=((asleep?-.42:0)-N.dogBody.position.y)*min(1,dt*6);
 N.dogBody.scale.y=asleep?1+sin(time*2.2)*.025:1;
 N.dogHead.position.y=asleep?.78:1.08;N.dogHead.rotation.x=asleep?.25:D.state==='stir'?-.25:0;
 N.dogEyes.forEach(e=>e.scale.y=asleep?.15:1);
 N.dogLegs.forEach((l,i)=>l.rotation.x=asleep?(i<2?-1.45:1.45):sp>.2?sin(time*(sp>2?15:9)+(i===1||i===2?PI:0))*.6:0);
 N.dogTail.rotation.y=asleep?0:sin(time*12)*.6;
 // he is solid, so cats go around him
 if(C.p.y<1.1&&d<.7&&d>.01&&C.state==='move'){C.p.x+=(C.p.x-D.p.x)/d*(.7-d);C.p.z+=(C.p.z-D.p.z)/d*(.7-d)}
 if(D.carrying){
  const f=fwd();N.toy.position.set(C.p.x+f.x*.5,C.p.y+(C.sneak?.38:.55),C.p.z+f.z*.5);N.toy.rotation.y=C.yaw;
  if(C.p.x<14.7&&C.ground){D.carrying=false;N.toy.position.set(14,.09,C.p.z);goal('toy');sfx.catch();bubble('Toy borrowed. It will find its way home.');toyBack=12}
 }else if(toyBack>0&&(toyBack-=dt)<=0)dropToy();
 $('dogMeter').style.display=nextDoor?'block':'none';
 $('dogFill').style.width=(asleep?min(1,D.noise):1)*100+'%';$('dogText').textContent=asleep?(D.noise>.5?'Dog is stirring…':'Dog asleep'):D.state==='return'?'Dog going to bed':'Dog awake!';
}
let toyBack=0;
// ---------- the robot vacuum ----------
const VAC={x:-3.4,z:-57.8,yaw:2.2,ride:0,beep:3,turn:0};
const vacMesh=new THREE.Group();H.house.add(vacMesh);
{const part=(g,c,y,o={})=>{const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,roughness:.5,...o}));m.position.y=y;m.castShadow=m.receiveShadow=true;vacMesh.add(m);return m};
 part(new THREE.CylinderGeometry(.55,.58,.2,28),'#35383f',.14);part(new THREE.CylinderGeometry(.46,.46,.04,28),'#c9ced6',.26);part(new THREE.SphereGeometry(.07,10,8),'#4cff88',.29,{emissive:'#2cd566'}).position.z=.34}
const vacSolid=W.solid(VAC.x,VAC.z,.86,.86,.29,0,'vacuum',{indoor:true});
const placeVac=()=>{Object.assign(vacSolid,{x0:VAC.x-.43,x1:VAC.x+.43,z0:VAC.z-.43,z1:VAC.z+.43});vacMesh.position.set(VAC.x,0,VAC.z);vacMesh.rotation.y=VAC.yaw};
const vacBlocked=(x,z)=>x<H.IN.x0+.55||x>H.IN.x1-.55||z<H.IN.z0+.55||z>H.IN.z1-.55||solids.some(b=>b.indoor&&b!==vacSolid&&b.bot<.28&&b.top>.03&&x>b.x0-.5&&x<b.x1+.5&&z>b.z0-.5&&z<b.z1+.5);
function updateVac(dt){
 const riding=C.ground&&C.on===vacSolid&&C.state!=='leap';
 const nx=VAC.x+sin(VAC.yaw)*.75*dt,nz=VAC.z+cos(VAC.yaw)*.75*dt;
 const catAhead=!riding&&C.p.y<.28&&hypot(C.p.x-nx,C.p.z-nz)<.72,friendAhead=F.area==='house'&&F.p.y<.28&&hypot(F.p.x-nx,F.p.z-nz)<.72;
 if(vacBlocked(nx,nz)||catAhead||friendAhead){VAC.yaw+=(VAC.turn||(VAC.turn=Math.random()<.5?-1:1))*dt*2.6;if(catAhead&&VAC.beep<0){sfx.beep();VAC.beep=2}}
 else{VAC.turn=0;const dx=nx-VAC.x,dz=nz-VAC.z;VAC.x=nx;VAC.z=nz;if(riding){C.p.x+=dx;C.p.z+=dz;you().g.position.copy(C.p)}}
 placeVac();VAC.beep-=dt;
 if(riding){VAC.ride+=dt;if(VAC.ride>4){goal('vac');goal('vacride');VAC.ride=-1e9;bubble('Royal transport')}}else VAC.ride=0;
}
placeVac();
// ---------- input ----------
const keys={},stick={x:0,y:0,run:false};
const actions={jump,pounce,swipe,sneak:toggleSneak,sit,meow,use:()=>context()?.[1](),swap:switchCat};
const keymap={Space:'jump',KeyF:'pounce',KeyE:'swipe',KeyC:'sneak',KeyZ:'sit',KeyQ:'meow',KeyR:'use',KeyT:'swap'};
addEventListener('keydown',e=>{if(!started)return;if(keymap[e.code]){e.preventDefault();if(!e.repeat)actions[keymap[e.code]]()}keys[e.code]=true;if(e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
for(const b of document.querySelectorAll('[data-act]'))b.addEventListener('pointerdown',e=>{e.preventDefault();unlock();actions[b.dataset.act]()});
for(const b of document.querySelectorAll('[data-friend]'))b.addEventListener('pointerdown',e=>{e.preventDefault();unlock();friend[b.dataset.friend]()});
['Digit1','Digit2','Digit3','Digit4','Digit5'].forEach((k,i)=>addEventListener('keydown',e=>{if(e.code===k&&started&&!e.repeat)[boop,groomPal,chase,followToggle,napTogether][i]()}));
const pad=$('pad'),knob=$('knob');let padId=null;
function padMove(e){const r=pad.getBoundingClientRect(),R2=r.width/2;let x=(e.clientX-r.left-R2)/(R2*.7),y=(e.clientY-r.top-R2)/(R2*.7);const d=hypot(x,y);stick.run=d>1.15;if(d>1){x/=d;y/=d}stick.x=x;stick.y=y;knob.style.transform=`translate(${x*R2*.6}px,${y*R2*.6}px)`;pad.classList.toggle('run',stick.run)}
pad.addEventListener('pointerdown',e=>{padId=e.pointerId;pad.setPointerCapture(padId);unlock();padMove(e)});
pad.addEventListener('pointermove',e=>{if(e.pointerId===padId)padMove(e)});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(ev,e=>{if(e.pointerId===padId){padId=null;stick.x=stick.y=0;stick.run=false;knob.style.transform='';pad.classList.remove('run')}});
// camera drag and pinch
const view={yaw:0,pitch:.38,dist:4.6,hold:0},pts=new Map();
const cv=$('c');
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY])});
cv.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];
 if(pts.size===1){view.yaw-=(n[0]-o[0])*.007;view.pitch=clamp(view.pitch+(n[1]-o[1])*.005,-.05,1.25)}
 else{const other=[...pts].find(([id])=>id!==e.pointerId)[1];view.dist=clamp(view.dist*hypot(o[0]-other[0],o[1]-other[1])/(hypot(n[0]-other[0],n[1]-other[1])||1),2.4,9)}
 pts.set(e.pointerId,n);view.hold=2});
for(const ev of ['pointerup','pointercancel'])cv.addEventListener(ev,e=>pts.delete(e.pointerId));
cv.addEventListener('wheel',e=>{view.dist=clamp(view.dist+e.deltaY*.005,2.4,9)},{passive:true});
audio.on=saved.sound!==false;$('soundBtn').textContent=audio.on?'Sound on':'Sound off';
addEventListener('pagehide',()=>persist());document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();else refreshDay()});
// two taps to reset, so progress isn't lost by accident
let armed=0;$('resetBtn').onclick=()=>{if(Date.now()-armed>4000){armed=Date.now();$('resetBtn').textContent='Tap again to erase progress';setTimeout(()=>$('resetBtn').textContent='Reset progress',4000);return}
 for(const k in prog)delete prog[k];doneCount=0;daily=X.newDaily(null);X.wipe();drawGoals();$('resetBtn').textContent='Progress erased'};
$('goalBtn').onclick=()=>$('goals').classList.toggle('open');
$('soundBtn').onclick=()=>{audio.on=!audio.on;dirty=true;if(!audio.on)sfx.purr(false);$('soundBtn').textContent=audio.on?'Sound on':'Sound off'};
$('helpBtn').onclick=()=>{$('start').style.display='flex';$('pick').style.display='none';$('play').style.display='block';$('play').textContent='Keep playing'};
$('play').onclick=()=>{if(touchDevice.matches)goFull();unlock();started=true;$('start').style.display='none'};
for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>{if(touchDevice.matches)goFull();const want=+b.dataset.pick;if(want!==me){silent=true;switchCat();silent=false;$('toast').style.opacity=0}persist();lastBar='';unlock();started=true;$('start').style.display='none'};
let started=false;
// ---------- cat update ----------
function input(){
 let x=stick.x,y=stick.y,run=stick.run;
 if(keys.KeyA||keys.ArrowLeft)x-=1;if(keys.KeyD||keys.ArrowRight)x+=1;if(keys.KeyW||keys.ArrowUp)y-=1;if(keys.KeyS||keys.ArrowDown)y+=1;
 if(keys.ShiftLeft||keys.ShiftRight)run=true;
 const m=min(1,hypot(x,y));return {x,y,m:m<.12?0:m,run};
}
let sfxT=0,stepOff=0;
function updateCat(dt){
 const inp=input();C.t+=dt;
 // camera-relative heading
 const want=atan2(-inp.x,-inp.y)+view.yaw+PI-PI; 
 const heading=view.yaw+atan2(-inp.x,-inp.y);
 if(C.state!=='sit')C.boxed=false;
 if(['sit','groom','sleep','scratch','drink'].includes(C.state)){
  if(inp.m>.4&&C.t>.3){wake();return}
  anim({sit:'Sit',groom:'Groom',sleep:'Sleep',scratch:'Scratch',drink:'Drink'}[C.state],1,.35);
  sfxT-=dt;if(sfxT<0){if(C.state==='scratch'){sfx.scratch();sfxT=.35}if(C.state==='drink'){sfx.lap();sfxT=.28}if(C.state==='sleep'){bubble('Zzz…');sfxT=2.5}}
  if(C.state==='scratch'&&C.t>2.5)goal('scratch');if(C.state==='drink'&&C.t>2)goal('drink');if(C.state==='sleep'&&C.t>4)goal('nap');
 }else if(C.state==='leap'){
  const l=C.leap;l.t+=dt/l.dur;const k=min(1,l.t);
  if(l.on===vacSolid){l.to.x=VAC.x;l.to.z=VAC.z}
  if(l.tgt&&l.tgt.gone<=0&&k<.8){const q=l.tgt.o.position,dx=q.x-l.to.x,dz=q.z-l.to.z,d=hypot(dx,dz),m=min(1,3.2*dt/(d||1));l.to.x+=dx*m;l.to.z+=dz*m;C.yaw=atan2(l.to.x-l.from.x,l.to.z-l.from.z)}
  C.p.lerpVectors(l.from,l.to,k);{const L=limits();C.p.x=clamp(C.p.x,L.x0,L.x1);C.p.z=clamp(C.p.z,L.z0,L.z1)}C.p.y+=4*l.arc*k*(1-k);
  anim(k<.6?'Jump':'Fall',1,.12);C.v.set(0,0,0);
  if(k>=1){C.state='move';C.leap=null;const s=support(C.p.x,C.p.z,C.p.y+.05);if(C.p.y-s.h>.15){C.ground=false}else{C.ground=true;C.p.y=s.h;C.on=s.s}pushOut();sfx.land()}
 }else if(C.state==='curtain'){
  const up=-inp.y*(inp.m?1:0);C.p.y=clamp(C.p.y+up*1.4*dt,0,H.CURTAIN.top);anim('Climb',abs(up)>.1?1.2:0);
  if(C.p.y>=H.CURTAIN.top){C.state='move';startLeap({x:H.CURTAIN.x+.2,y:H.rail.top,z:(H.rail.z0+H.rail.z1)/2},.35);toast('On the curtain pole. The bookcase is next to you')}
  else if(C.p.y<=0&&up<0){C.state='move';C.ground=true;C.p.z-=.2}
 }else if(C.state==='climb'){
  const up=-inp.y*(inp.m?1:0);C.p.y+=up*1.5*dt;C.climbA+=inp.x*dt*1.6*(inp.m?1:0);
  const rr=.58;C.p.x=W.TREE.x+sin(C.climbA)*rr;C.p.z=W.TREE.z+cos(C.climbA)*rr;C.yaw=C.climbA+PI;
  anim('Climb',abs(up)>.1||abs(inp.x)>.3?1.2:0);
  // step off onto a branch at its height
  stepOff-=dt;
  for(const b of W.branches){const bx=(b.x0+b.x1)/2,bz=(b.z0+b.z1)/2,ba=atan2(bx-W.TREE.x,bz-W.TREE.z);
   if(abs(C.p.y-b.top)<.28&&abs(wrap(ba-C.climbA))<.9&&stepOff<0){const tx=W.TREE.x+sin(ba)*.95,tz=W.TREE.z+cos(ba)*.95;C.state='move';startLeap({x:tx,y:b.top,z:tz},.3);toast('On a branch');break}}
  if(C.state==='climb'){
   // steer round the trunk towards the next branch when climbing straight up
   if(up>.1&&abs(inp.x)<.3){const nb=W.branches.filter(b=>b.top>C.p.y-.2).sort((a,b)=>a.top-b.top)[0];if(nb){const ba=atan2((nb.x0+nb.x1)/2-W.TREE.x,(nb.z0+nb.z1)/2-W.TREE.z);C.climbA+=clamp(wrap(ba-C.climbA),-dt*2.4,dt*2.4)}}
   if(C.p.y>W.TREE.top)C.p.y=W.TREE.top;
   if(C.p.y<=.02&&up<0){C.p.y=0;C.state='move';C.ground=true;C.yaw=C.climbA;C.p.x+=sin(C.climbA)*.3;C.p.z+=cos(C.climbA)*.3}
  }
 }else{
  let sp=0;
  if(C.flee>0)C.flee-=dt;
  else{
   const maxS=C.sneak?1.05:inp.run?4.6:2.1;
   if(inp.m){const turn=wrap(heading-C.yaw);C.yaw+=clamp(turn,-dt*9,dt*9);sp=maxS*inp.m*(abs(turn)>2?.25:1)}
   if(C.swipeT>0)sp=0;
   const k=min(1,dt*(C.ground?12:2.5));C.v.x+=(sin(C.yaw)*sp-C.v.x)*(C.ground||inp.m?k:0);C.v.z+=(cos(C.yaw)*sp-C.v.z)*(C.ground||inp.m?k:0);
  }
  const ox=C.p.x,oz=C.p.z;C.p.x+=C.v.x*dt;C.p.z+=C.v.z*dt;
  // balance help: stay centred on narrow tops unless steering well off the line
  const n=C.ground&&C.on?.narrow;
  if(n){const along=n==='x'?abs(sin(C.yaw)):abs(cos(C.yaw));
   if(along>.5){const mid=n==='x'?(C.on.z0+C.on.z1)/2:(C.on.x0+C.on.x1)/2,key=n==='x'?'z':'x';C.p[key]+=(mid-C.p[key])*min(1,dt*10);
    const target=n==='x'?(sin(C.yaw)>0?PI/2:-PI/2):(cos(C.yaw)>0?0:PI);if(along>.82)C.yaw+=wrap(target-C.yaw)*min(1,dt*5);
    if(n==='x')C.v.z=0;else C.v.x=0}}
  pushOut();
  const s=support(C.p.x,C.p.z,C.p.y);
  if(C.ground){
   if(C.p.y-s.h>.22){ // walked off an edge
    if(C.sneak){C.p.x=ox;C.p.z=oz;C.v.set(0,0,0)}else{C.ground=false;C.v.y=0}}
   else{C.p.y=s.h;C.on=s.s}
  }else{C.v.y-=GRAV*dt;C.p.y+=C.v.y*dt;const g=support(C.p.x,C.p.z,C.p.y-C.v.y*dt-STEP+.02);
   if(C.v.y<=0&&C.p.y<=g.h){C.p.y=g.h;C.v.y=0;C.ground=true;C.on=g.s;sfx.land()}}
  const hs=hypot(C.p.x-ox,C.p.z-oz)/max(dt,.001);
  if(C.on?.name==='fence'&&C.ground&&hs>.3)goal('fence',min(.2,hs*dt*.5));
  if(C.swipeT>0){C.swipeT-=dt;anim('Swipe',1,.07);if(!C.swiped&&C.swipeT<.25){C.swiped=true;hitProps()}}
  else if(!C.ground)anim(C.v.y>0?'Jump':'Fall');
  else if(hs>2.9)anim('Run',.75+hs*.07);
  else if(hs>.18)anim(C.sneak?'Sneak':'Walk',C.sneak?hs/.85:hs/.95);
  else anim(C.sneak?'Crouch':'Idle',1,.25);
 }
 if(C.ground&&C.on){if(C.on.name==='fridge')goal('fridge');if(!indoors()&&(C.on.name==='shed'||C.p.y>2.5&&hypot(C.p.x-11,C.p.z+5.8)<2.3))goal('shed');if(C.on===W.branches[2])goal('tree')}
 const {g:catG,tilt,root,mixer}=you();
 catG.position.copy(C.p);
 catG.rotation.y+=wrap(C.yaw-catG.rotation.y)*min(1,dt*18);
 let pitch=0;if(C.state==='climb'||C.state==='curtain')pitch=-PI/2;else if(C.state==='leap'){const l=C.leap,k=l.t;pitch=-atan2(l.to.y-l.from.y+4*l.arc*(1-2*k),hypot(l.to.x-l.from.x,l.to.z-l.from.z)+.3)*.65}else if(!C.ground)pitch=clamp(-C.v.y*.07,-.5,.5);
 tilt.rotation.x+=(pitch-tilt.rotation.x)*min(1,dt*12);
 // on the trunk, rotate about the body so the paws touch the bark
 const cl=C.state==='climb'||C.state==='curtain';root.position.z+=((cl?0:0)-root.position.z)*min(1,dt*10);root.position.y+=((cl?-.38:0)-root.position.y)*min(1,dt*10);
 mixer.update(dt);
}
const look=new THREE.Vector3(0,.5,-5),camPos=new THREE.Vector3();
function updateCam(dt){
 const inp=input();view.hold-=dt;
 if(view.hold<0&&inp.m&&C.state==='move'&&inp.y<.5){const d=wrap(C.yaw+PI-PI-view.yaw);view.yaw+=d*min(1,dt*.9)*(abs(d)<2.4?1:0)}
 if(keys.KeyJ)view.yaw+=dt*2;if(keys.KeyL)view.yaw-=dt*2;
 const tgt=new THREE.Vector3(C.p.x,C.p.y+.55,C.p.z);look.lerp(tgt,min(1,dt*10));
 const pit=indoors()?max(view.pitch,.55):view.pitch;
 const cp=cos(pit),dir=new THREE.Vector3(-sin(view.yaw)*cp,sin(pit),-cos(view.yaw)*cp);
 // pull the camera in if a big object is in the way
 const far=indoors()?min(view.dist,4.6):view.dist;let d=far;
 for(let s=.3;!indoors()&&s<=far;s+=.15){const x=look.x+dir.x*s,y=look.y+dir.y*s,z=look.z+dir.z*s;
  if(y<.12||solids.some(b=>(b.name==='house'||b.name==='shed'||b.name==='fence'||b.name==='trunk')&&x>b.x0-.12&&x<b.x1+.12&&z>b.z0-.12&&z<b.z1+.12&&y<b.top+.12&&y>b.bot-.12)){d=max(1.1,s-.2);break}}
 camPos.copy(look).addScaledVector(dir,d);camPos.y=max(camPos.y,.18);
 cam.position.lerp(camPos,min(1,dt*12));cam.lookAt(look);
 if(indoors()){H.updateFaders(cam.position,look,null,dt);H.fadeCovers(C.p)}
 // fade leaves that would hide the cat
 for(const m of W.canopy){const hide=m.position.distanceTo(cam.position)<3.6||C.p.y>3&&m.position.distanceTo(C.p)<3.2;m.visible=!hide}
 W.sun.position.set(C.p.x+(indoors()?2:5),C.p.y+11,C.p.z+(indoors()?2:6));W.sun.target.position.copy(C.p);
}
let time=0,lastUse='',saveT=3;
function step(dt){
 time+=dt;updateCat(dt);updatePal(dt);updateBar();if(!indoors()){updateCritters(dt);updateProps(dt);updateSprinkler(dt);updateDog(dt)}else{updateVac(dt);$('dogMeter').style.display='none'}
 if((saveT-=dt)<=0){saveT=3;refreshDay();if(dirty)persist()}updateHouse(dt);updateCam(dt);
 for(let i=bits.length-1;i>=0;i--){const b=bits[i];b.life-=dt;b.v.y-=6*dt;b.m.position.addScaledVector(b.v,dt);b.m.rotation.x+=dt*8;if(b.life<0){scene.remove(b.m);b.m.geometry.dispose();b.m.material.dispose();bits.splice(i,1)}}
 const l=C.state==='move'&&C.ground?findLedge():null;ring.visible=!!l&&(l.y>C.p.y+.2||C.p.y>.4);if(ring.visible){ring.position.set(l.x,l.y+.04,l.z);ring.scale.setScalar(1+sin(time*5)*.08)}
 const ctx=context(),label=ctx?ctx[0]:'';if(label!==lastUse){lastUse=label;$('use').textContent=label;$('use').style.display=label?'block':'none'}
 $('sneakBtn').setAttribute('aria-pressed',C.sneak);
 $('status').textContent=indoors()?(hiddenInside()?'Hidden':C.sneak?'Sneaking':''):hidden()&&C.sneak?'Hidden':C.sneak?'Sneaking':'';
 if(toastT>0&&(toastT-=dt)<=0)$('toast').style.opacity=0;if(bubT>0&&(bubT-=dt)<=0)$('bubble').style.opacity=0;
}
drawGoals();for(const [a,o] of [[you(),C],[pal(),F]]){a.g.position.copy(o.p);a.g.rotation.y=o.yaw}cam.position.set(0,2.4,-9.6);
const clock=new THREE.Clock();
let auto=true;
ren.setAnimationLoop(()=>{const dt=min(clock.getDelta(),.05);if(auto){if(needsRotate()){}else if(started&&$('start').style.display==='none')step(dt);else{for(const a of cats)a.mixer.update(dt);updateCam(dt)}}ren.render(scene,cam)});
$('play').style.display='none';$('pick').style.display='flex';
if(Object.keys(prog).length){const b=document.querySelector(`[data-pick="${saved.cat===1?1:0}"]`);b.textContent+=' (last time)'}$('loading').style.display='none';
window.game={H,N,D,VAC,vacSolid,persist,get daily(){return daily},get dailyList(){return dailyList},goal,house:{items,prints,get trouble(){return meter},set trouble(v){meter=v},get visit(){return visit},get muddy(){return muddy},set muddy(v){muddy=v},travel},F,friend,cats,who:()=>me,C,view,keys,stick,actions,step,critters,pots,socks,yarn,prog,solids,findLedge,spawn,start(){document.querySelector('[data-pick="0"]').click()},manual(){auto=false},render(){ren.render(scene,cam)},info:()=>ren.info.render};
