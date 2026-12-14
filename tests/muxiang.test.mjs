import test from 'node:test';
import assert from 'node:assert/strict';
import {rooms} from '../app/api/muxiang/rooms.mjs';

function setup(){
  let now=1000;
  const map=new Map(),cache={get:async k=>structuredClone(map.get(k)),set:async(k,v)=>map.set(k,structuredClone(v)),delete:async k=>map.delete(k)};
  return {call:rooms(cache,()=>now).handle,advance:ms=>now+=ms};
}
test('Only room metadata is public, passwords and leases are checked server side',async()=>{
  const {call}=setup();
  const room=await call({op:'create',title:'春风',password:'密 码23'});
  const id=room.id;
  assert.deepEqual(await call({op:'list'}),{rooms:[{id,title:'春风',locked:true,full:false}]});
  assert.equal((await call({op:'join',id})).error,'password');
  assert.equal((await call({op:'join',id,password:'123'})).error,'wrong');
  const guests=await Promise.all([1,2].map(()=>call({op:'join',id,password:'密 码23'})));
  assert.equal(guests.filter(g=>g.error==='full').length,1);
  assert((await call({op:'leave',id,token:'x'})).error);
  assert.equal((await call({op:'list'})).rooms[0].full,true);
  await call({...room,op:'leave'});
  assert.deepEqual((await call({op:'list'})).rooms,[]);
});
test('Public room relay, guest leave, fresh session and expiry',async()=>{
  const {call,advance}=setup();
  const host=await call({op:'create',title:'西街'}),id=host.id;
  const friend=await call({op:'join',id});
  const pair=friend.pair;
  const frame=[1,0,0,0,0,0,0,600,0,0,0,0,'同行'];
  await call({...friend,op:'sync',frame});
  assert.deepEqual((await call({...host,op:'sync',pair,frame})).frame,frame);
  await call({...friend,op:'leave'});
  const next=await call({op:'join',id});
  assert.notEqual(next.pair,pair);
  assert.equal((await call({...next,op:'sync',frame})).frame,undefined);
  assert((await call({...friend,op:'sync',frame})).error);
  advance(37000);
  assert.equal((await call({op:'join',id})).error,'gone');
  assert.equal((await call({op:'list'})).rooms.length,0);
});

test('Pair-only snapshots accept chat, actions and outfit IDs with bounded input',async()=>{
  const {call}=setup();
  const host=await call({op:'create',title:'青禾'}),id=host.id;
  const guest=await call({op:'join',id}), pair=guest.pair;
  const social=[1,8,5,0,0,-1,[[1,2,0,0]],1,'你好',0,0,0,0,90,[],1];
  const frame=[1,0,0,0,0,0,0,600,0,0,1,0,'同行',social];
  const reader={...host,op:'sync',pair,frame:structuredClone(frame)};
  await call({...guest,op:'sync',frame});
  assert.deepEqual((await call(reader)).frame,frame);
  social[8]='x'.repeat(101);
  await call({...guest,op:'sync',frame});
  assert.equal((await call(reader)).frame[13][8],'你好');
  assert.equal(JSON.stringify(await call({op:'list'})).includes('你好'),false);
});

test('World snapshots remain optional, bounded and private to a matched pair',async()=>{
  const {call}=setup();
  const host=await call({op:'create',title:'江南'}),guest=await call({op:'join',id:host.id});
  const social=[13,0,0,0,-1,-1,[],0,'',0,0,0,0,55,[],-1];
  const frame=[1,0,0,0,0,0,0,660,0,0,1,0,'甲',social];
  const data='ABCD'.repeat(1860);
  await call({...host,pair:guest.pair,op:'sync',frame:[...frame,data]});
  const read={...guest,op:'sync',frame};
  assert.equal((await call(read)).frame[14],data);
  await call({...host,pair:guest.pair,op:'sync',frame:[...frame,data+data]});
  assert.equal((await call(read)).frame[14],data);
  assert(!JSON.stringify(await call({op:'list'})).includes(data));
});
