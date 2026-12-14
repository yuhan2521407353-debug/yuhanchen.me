import { getCache, upgradeWebSocket } from '@vercel/functions';
import { isFrame, rooms } from './rooms.mjs';

export const runtime = 'nodejs';
export const maxDuration = 300;
const lobby = () => rooms(getCache({namespace:'yuhanchen-muxiang-rooms-v2'}));
const channels = new Map();
const limits = new Map();
function permit(key,n,ms) {
  const now=Date.now();
  if(limits.size>4096)for(const [id,row] of limits)if(row.until<now)limits.delete(id);
  let r=limits.get(key);
  if(!r||r.until<now){
    if(limits.size>8192)return false;
    limits.set(key,r={count:0,until:now+ms});
  }
  return ++r.count<=n;
}
const ip = req => (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].slice(0,64);
function allowed(req){
  const origin=req.headers.get('origin');
  return !origin || origin==='null' || origin==='https://yuhanchen.me' || origin==='https://www.yuhanchen.me'
    || origin===new URL(req.url).origin;
}
function headers(req){
  const h={'cache-control':'private, no-store','vary':'Origin'};
  if(req.headers.get('origin')==='null')h['access-control-allow-origin']='null';
  return h;
}
export function OPTIONS(req){
  return new Response(null,{status:204,headers:{...headers(req),'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'}});
}
export async function POST(req){
  const reply=(body,status=200)=>Response.json(body,{headers:headers(req),status});
  if(!allowed(req))return reply({error:'origin'},403);
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>16384)return reply({error:'invalid'},400);
  let m;
  try{
    const text=await req.text();
    if(text.length>16384)throw Error();
    m=JSON.parse(text);
  }catch{return reply({error:'invalid'},400)}
  const client=ip(req);
  if(!permit(client,240,10000)||
     (m?.op==='join'&&!permit('join:'+client,18,60000))||
     (m?.op==='create'&&!permit('new:'+client,10,60000)))return reply({error:'slow'},429);
  try{return reply(await lobby().handle(m))}
  catch{return reply({error:'busy'},503)}
}

// Fast path for co-located sockets. The HTTPS snapshot path keeps working across
// different instances, blocked upgrades, deployments and connection rotation.
export async function GET(req){
  if(!allowed(req)||!permit('ws:'+ip(req),40,60000))return new Response(null,{status:403});
  if(req.headers.get('upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
  const service=lobby();
  return upgradeWebSocket(ws=>{
    let slot,opposite,busy=false,received=0,windowStart=Date.now();
    const timeout=setTimeout(()=>ws.close(),6500);
    function cleanup(){
      clearTimeout(timeout);
      if(slot&&channels.get(slot)===ws)channels.delete(slot);
    }
    ws.on('error',cleanup);
    ws.on('close',cleanup);
    ws.on('message',async raw=>{
      if(busy)return;
      try{
        if(Date.now()-windowStart>=1000){windowStart=Date.now();received=0}
        if(++received>40)return ws.close();
        const msg=JSON.parse(raw.toString());
        if(!slot){
          busy=true;
          const {g,side}=await service.verify(msg);
          if(!g||g.pair!==msg.pair||ws.readyState!==1)return ws.close();
          clearTimeout(timeout);
          slot=g.pair+side;opposite=g.pair+(side==='h'?'g':'h');
          channels.get(slot)?.close();
          channels.set(slot,ws);busy=false;ws.send('true');return;
        }
        const other=channels.get(opposite);
        if(other?.readyState===1&&other.bufferedAmount<32768&&isFrame(msg))other.send(JSON.stringify(msg));
      }catch{ws.close()}
    });
  },{maxPayload:16384});
}
