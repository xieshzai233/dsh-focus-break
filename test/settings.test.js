import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import React from 'react';
import renderer from 'react-test-renderer';
import {Config} from '../src/schema.js';

test('native DSH volatile URL validates a real HTTP(S) URL in the host schema',()=>{
  assert.equal(Config({}).breakPageUrl.get(),undefined);
  assert.equal(Config({breakPageUrl:'https://example.com'}).breakPageUrl.get(),'https://example.com/');
  for(const value of ['https://name:pass@example.com/','https://','https://exam ple.com/','file:///tmp/a','javascript:1'])
    assert.throws(()=>Config({breakPageUrl:value}));
});
test('client bundle renders the zh DSH form and saves and clears via its settings service',async()=>{
  let bundle, slot, render;
  const listeners=new Set(), ops=[];
  let snapshot={status:'ready',writable:true,revision:0,value:{}};
  const configForm={
    subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},
    getSnapshot:()=>snapshot,
    mutate:async (edits,rev)=>{
      ops.push([edits,rev]);
      if(rev!==snapshot.revision)return false;
      const value=edits[0].op==='unset'?{}:{breakPageUrl:edits[0].value};
      snapshot={...snapshot,value,revision:rev+1};
      for(const fn of listeners)fn();
      return true;
    },
  };
  const ctx={
    configForms:{get:id=>{assert.equal(id,'dsh-focus-break');return configForm;}},
    slots:{inject:(id,fn)=>{assert.equal(id,'plugins.row.config');return fn();},
      register:(entry,fn)=>{slot=entry;render=fn;}},
  };
  vm.runInNewContext(readFileSync(new URL('../src/client.js',import.meta.url),'utf8'),{
    window:{__ModuleLoader__:{load:x=>{bundle=x;}}},navigator:{language:'zh-CN'},URL,
  });
  assert.equal(bundle.id,'dsh-focus-break');
  bundle.factory(id=>{assert.equal(id,'react');return React;}).apply(ctx);
  assert.equal(slot.key,'dsh-focus-break#dsh-focus-break');
  const {act,create}=renderer;
  let root;
  await act(()=>{root=create(render({view:'page'}));});
  const {findByType}=root.root;
  const change=text=>act(()=>root.root.findByType('input').props.onChange({target:{value:text}}));
  const submit=()=>act(async()=>{root.root.findByType('form').props.onSubmit({preventDefault(){}});});
  assert.equal(root.root.findByType('input').props.placeholder,'https://www.douyin.com/');
  await change('file:///invalid');await submit();
  assert.equal(ops.length,0);
  assert.match(root.root.findByProps({role:'alert'}).children.join(''),/HTTP/);
  await change('https://example.com/custom');await submit();
  assert.equal(ops[0][0][0].value,'https://example.com/custom');
  assert.equal(ops[0][1],0);
  assert.equal(root.root.findByProps({role:'status'}).children.join(''),'已保存');
  await act(async()=>{root.root.findByProps({type:'button'}).props.onClick();});
  assert.equal(ops[1][0][0].op,'unset');
  assert.equal(root.root.findByType('input').props.value,'');
  await act(()=>root.unmount());
});
