// Saving progress and the daily mischief list.
const KEY='purrfect-trouble-save-v1';
export function load(){try{const s=JSON.parse(localStorage.getItem(KEY));return s&&typeof s==='object'?s:{}}catch{return {}}}
export function save(data){try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch{return false}}
export function wipe(){try{localStorage.removeItem(KEY)}catch{}}
// [goal key, wording, how many]
const POOL=[['pot','Knock pots off ledges',3],['mouse','Catch mice',2],['fly','Catch butterflies',3],['leaf','Catch falling leaves',3],['bird','Sneak up on a bird',1],['fish','Scoop a fish',1],['sock','Pull down socks',3],['yarn','Bat the yarn ball',4],['meow','Meow',5],['boop','Boop your friend',2],['chase','Win a game of chase',1],['indoorknock','Knock things over indoors',3],['roll','Unroll the toilet paper',1],['treats','Raid the treat cupboard',1],['getaway','Fool the human',1],['gnome','Topple garden gnomes',2],['toy','Borrow the dog\'s toy and get home',1],['vacride','Ride the robot vacuum',1]];
export const dayString=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dayNumber=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
// the same three for everyone on a given date
export function pickDaily(date){
 let h=2166136261;for(const ch of date)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
 const left=[...POOL],out=[];for(let i=0;i<3;i++){h=(Math.imul(h,1664525)+1013904223)>>>0;out.push(left.splice((h>>>8)%left.length,1)[0])}return out}
export function newDaily(old,date=dayString()){
 const o=old||{},same=o.date===date;
 // the streak survives only if yesterday (or today) was completed
 const alive=o.lastDone&&dayNumber(date)-dayNumber(o.lastDone)<=1;
 return {date,count:same?{...o.count}:{},streak:alive?o.streak||0:0,lastDone:o.lastDone||null}}
