import {test} from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig, DEFAULT_CONFIG } from '../src/config.js';
import { connectEvents } from '../src/index.js';
import { windowsActions } from '../src/windows.js';

function harness(config = {}, hooks = {}) {
  let now=0, serial=0, cleanup;
  const timers=new Map(), listeners=new Map(), actions=[];
  const ctx={on:(key,fn)=>listeners.set(key,fn),effect:fn=>{cleanup=fn();}};
  const c=connectEvents(ctx,{
    config:validateConfig({startDelayMs:100,approvalDelayMs:20,...config}),
    schedule:(fn,ms)=>{ timers.set(++serial,{fn,time:now+ms}); return serial; },
    unschedule:id=>timers.delete(id),
    openUrl:(url,signal)=>{actions.push(['open',url]);return hooks.open?.(signal);},
    focus:reason=>{actions.push(['focus',reason]);return hooks.focus?.();},
    log:(action)=>actions.push(['error',action]),
  });
  async function tick(ms) {
    const end=now+ms;
    for (;;) {
      const next=[...timers].sort((a,b)=>a[1].time-b[1].time)[0];
      if(!next || next[1].time>end) break;
      timers.delete(next[0]);now=next[1].time;next[1].fn();
      for(let i=0;i<6;i++) await Promise.resolve();
    }
    now=end;
    for(let i=0;i<6;i++) await Promise.resolve();
  }
  const emit=(key,...args)=>listeners.get(key)?.(...args);
  return {c,tick,actions,timers,close:()=>cleanup(),set:(id,status)=>emit('agent/status',{agent:{id},status}),
    dispose:id=>emit('agent/disposed',{agent:{id}}),
    approval:(id,type,req)=>emit('session/event',{id},{type:'approval/'+type,data:{id:req}}),
    actionsOnly:()=>actions.map(a=>a[0]+(a[0]==='focus'?':'+a[1]:'')),
  };
}
test('opens default Douyin once and returns DSH on final idle',async()=>{
  const t=harness();t.set('s','running');t.set('s','running');await t.tick(99);assert.deepEqual(t.actions,[]);
  await t.tick(1);assert.deepEqual(t.actions,[['open',DEFAULT_CONFIG.url]]);
  t.set('s','idle');t.set('s','idle');await t.tick(0);
  assert.deepEqual(t.actionsOnly(),['open','focus:complete']);
});
test('quick task does not open a browser; pending timer is cleared',async()=>{
  const t=harness();t.set('s','running');await t.tick(30);t.set('s','idle');
  await t.tick(500);assert.deepEqual(t.actionsOnly(),['focus:complete']);assert.equal(t.timers.size,0);
});
test('parallel agents share one open and wait for last idle',async()=>{
  const t=harness();t.set('a','running');t.set('b','running');await t.tick(100);t.set('a','idle');
  await t.tick(100);assert.deepEqual(t.actionsOnly(),['open']);t.dispose('b');await t.tick(0);
  assert.deepEqual(t.actionsOnly(),['open','focus:complete']);
});
test('approval preempts open and never opens again in the same work cycle',async()=>{
  const t=harness();t.set('a','running');t.approval('a','asked','x');await t.tick(50);
  t.approval('a','decided','x');await t.tick(200);assert.deepEqual(t.actionsOnly(),['focus:approval']);
  t.set('a','idle');await t.tick(0);t.set('a','running');await t.tick(100);
  assert.deepEqual(t.actionsOnly(),['focus:approval','focus:complete','open']);
});
test('very fast noninteractive decision avoids focus and re-arms page',async()=>{
  const t=harness();t.set('a','running');t.approval('a','asked','x');await t.tick(5);
  t.approval('a','decided','x');await t.tick(120);assert.deepEqual(t.actionsOnly(),['open']);
});
test('duplicate and concurrent approvals do not bypass priority',async()=>{
  const t=harness();t.set('a','running');t.set('b','running');t.approval('a','asked','same');t.approval('a','asked','same');
  t.approval('b','asked','same');t.approval('a','decided','same');await t.tick(60);
  t.approval('b','decided','same');await t.tick(200);assert.deepEqual(t.actionsOnly(),['focus:approval']);
});
test('approval aborts an in-flight browser launch',async()=>{
  let captured;const t=harness({}, {open:s=>{captured=s;return new Promise(resolve=>s.addEventListener('abort',resolve,{once:true}));}});
  t.set('a','running');await t.tick(100);assert.equal(captured.aborted,false);
  t.approval('a','asked','approval');await t.tick(20);assert.equal(captured.aborted,true);
  assert.deepEqual(t.actionsOnly(),['open','focus:approval']);
});
test('plugin disposal cancels timers and suppresses new side effects',async()=>{
  const t=harness();t.set('a','running');t.close();t.approval('a','asked','x');await t.tick(500);
  assert.deepEqual(t.actions,[]);assert.equal(t.timers.size,0);
});
test('custom URL and optional completion focus',async()=>{
  const t=harness({url:'https://example.com/recess?a=1&b=2',focusOnCompletion:false});
  t.set('a','running');await t.tick(100);t.set('a','idle');await t.tick(0);
  assert.deepEqual(t.actions,[['open','https://example.com/recess?a=1&b=2']]);
});
test('read-only bridge ignores other session payloads and reports host failures',async()=>{
  const t=harness({}, {focus:()=>{throw Error('expected test failure');}});
  t.approval('a','policy','x');t.approval('a','decided','y');await t.tick(120);assert.deepEqual(t.actions,[]);
  t.set('a','running');t.set('a','idle');await t.tick(1);
  assert.deepEqual(t.actions,[['focus','complete'],['error','focus after completion']]);
});
test('only safe configured URLs and bounded process names are admitted',()=>{
  for(const url of ['file:///a','javascript:alert(1)','https://u:p@host.tld/','https://ho st/','https://host/\ncmd']) {
    assert.throws(()=>validateConfig({url}));
  }
  for(const processNames of [[],['bad|name'],['']]) assert.throws(()=>validateConfig({processNames}));
  assert.equal(validateConfig({processNames:['DSH.exe']}).processNames[0],'DSH');
});
test('Windows adapter uses executable and one literal URL argument, never a shell string',async()=>{
  const calls=[];
  const config=validateConfig({url:'https://example.com/?a=1&b=2',processNames:['DSH Desktop']});
  const actions=windowsActions(config,{root:'C:\\Windows',run(...args){
    const [exe,argv,options,callback]=args;calls.push([exe,argv,options]);
    callback(null,argv.includes('Focus')?'focused\r\n':'opened\r\n');
  }});
  const ctrl=new AbortController();await actions.openUrl(config.url,ctrl.signal);await actions.focus();
  assert.match(calls[0][0],/\\powershell\.exe$/);assert.equal(calls[0][1].at(-1),config.url);
  assert.equal(calls[0][2].signal,ctrl.signal);assert.equal(calls[0][2].shell,undefined);
  assert.equal(calls[1][1].at(-1),'DSH Desktop');
});
