import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const hex = n => randomBytes(n).toString('hex');
const digest = s => createHash('sha256').update(s).digest('hex');
const validId = id => typeof id === 'string' && /^[A-F0-9]{20}$/.test(id);
const clean = value => typeof value === 'string' ? value.replace(/[^一-鿿a-zA-Z0-9 _·-]/g, '').trim().slice(0, 16) : '';
const tokenOK = t => typeof t === 'string' && /^[a-f0-9]{48}$/.test(t);
const passwordHash = async (password, salt) => (await derive(password, salt, 32)).toString('hex');
// A bounded social snapshot follows the original position frame. Accept old clients
// during rolling deployments. Never use player text to construct HTML.
function validSocial(v) {
  if (!Array.isArray(v) || v.length !== 16) return false;
  const int = (i,lo,hi) => Number.isSafeInteger(v[i]) && v[i]>=lo && v[i]<=hi;
  const rows = (arr,limit,n) => Array.isArray(arr) && arr.length<=limit && arr.every(p=>
    Array.isArray(p) && p.length===n && p.every(k=>Number.isFinite(k) && Math.abs(k)<1000));
  return int(0,0,13) && int(1,-1,12) && int(2,0,24) && Number.isFinite(v[3])
    && int(4,-1,6) && int(5,-1,2) && rows(v[6],7,4) && int(7,0,1e9)
    && typeof v[8]==='string' && v[8].length<=100 && int(9,0,1e9)
    && int(10,0,1e9) && int(11,0,3) && int(12,0,3) && Number.isFinite(v[13])
    && rows(v[14],26,5) && int(15,-1,1000);
}
export const isFrame = a => Array.isArray(a) && (a.length === 13 || (a.length === 14 || (a.length === 15 && typeof a[14] === 'string' && a[14].length <= 12288 && /^[A-Za-z0-9+/]+={0,2}$/.test(a[14]))) && validSocial(a[13])) && a.slice(0,12).every(Number.isFinite)
  && typeof a[12] === 'string' && a[12].length <= 10 && Number.isSafeInteger(a[0]) && a[0] > 0;
const dead = { error: 'gone' };
const occupied = { error: 'full' };
const stale = (v,now) => !v || now-v.at > 36000;
const locks = new Map();
async function serial(id,fn) {
  const next = (locks.get(id) || Promise.resolve()).catch(()=>{}).then(fn);
  locks.set(id,next);
  try { return await next; } finally { if (locks.get(id) === next) locks.delete(id); }
}

// The directory contains only display data. Host and guest leases renew independently.
// A new guest gets a new channel, so snapshots from a previous visit cannot cross over.
export function rooms(cache, clock = Date.now) {
  const get = key => cache.get(key);
  const put = (key,value,ttl=48) => cache.set(key,value,{ttl,name:'Muxiang lobby'});
  const directory = async () => (await get('list') || []).filter(row=>!stale(row,clock()));
  const publish = (h,g,remove=false) => serial('list',async()=>{
    const list = (await directory()).filter(row=>row.id !== h.id);
    if (!remove) list.unshift({id:h.id,title:h.title,locked:!!h.password,at:h.at,fullUntil:g?g.at+36000:0});
    await put('list',list.slice(0,64),65);
  });
  async function members(id) {
    const [h,g] = await Promise.all([get('h:'+id),get('g:'+id)]);
    if(stale(h,clock()))return {};
    return {h,g:stale(g,clock())?null:g};
  }
  async function verify(m) {
    if(!validId(m.id)||!tokenOK(m.token))return dead;
    const {h,g}=await members(m.id);
    if(!h)return dead;
    const key=digest(m.token);
    if(key===h.key)return {h,g,side:'h'};
    if(g && key===g.key)return {h,g,side:'g'};
    return {error:g?'full':'expired'};
  }
  async function handle(m) {
    if(!m || typeof m!=='object')return {error:'invalid'};
    const {op,id,password=''}=m;
    if(op==='list'){
      const rows=await directory();
      return {rooms:rows.map(r=>({id:r.id,title:r.title,locked:r.locked,full:r.fullUntil>clock()}))};
    }
    if(typeof password!=='string'||password.length>48)return {error:'invalid'};
    if(op==='create'){
      if((await directory()).length>=64)return {error:'busy'};
      const id=hex(10).toUpperCase(),token=hex(24),salt=hex(16);
      const h={id,title:clean(m.title)||'栖溪小筑',at:clock(),key:digest(token),salt,
        password:password?await passwordHash(password,salt):''};
      await put('h:'+id,h);
      await publish(h,null);
      return {id,token,title:h.title,locked:!!h.password};
    }
    if(!validId(id))return {error:'invalid'};
    if(op==='join')return serial(id,async()=>{
      const {h,g}=await members(id);
      if(!h)return dead;
      if(g)return occupied;
      if(h.password){
        if(!password)return {error:'password'};
        const candidate=await passwordHash(password,h.salt);
        if(!timingSafeEqual(Buffer.from(candidate),Buffer.from(h.password)))return {error:'wrong'};
      }
      const token=hex(24),guest={key:digest(token),pair:hex(16),at:clock()};
      await put('g:'+id,guest);
      await publish(h,guest);
      if((await get('g:'+id))?.key!==guest.key)return occupied;
      return {id,token,title:h.title,locked:!!h.password,pair:guest.pair};
    });
    if(op!=='sync'&&op!=='leave')return {error:'invalid'};
    const {h,g,side,error}=await verify(m);
    if(error)return {error};
    if(op==='leave'){
      await cache.delete(side+':'+id);
      await publish(h,null,side==='h');
      return {left:true};
    }
    const own=side==='h'?h:g;
    if(clock()-own.at>=8500){
      own.at=clock();
      await put(side+':'+id,own);
      if(side==='h')await publish(h,g);
    }
    if(!g)return {pair:null};
    const result={pair:g.pair};
    if(m.pair===g.pair&&isFrame(m.frame)){
      const prefix='snap:'+id+':'+g.pair+':';
      const [,remote]=await Promise.all([put(prefix+side,m.frame,9),get(prefix+(side==='h'?'g':'h'))]);
      if(isFrame(remote))result.frame=remote;
    }
    return result;
  }
  return {handle,verify};
}
