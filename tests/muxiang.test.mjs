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
