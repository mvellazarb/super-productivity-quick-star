const {execFileSync}=require('node:child_process'), assert=require('node:assert/strict');
const code=execFileSync('unzip',['-p','Quick-Star.zip','plugin.js'],{encoding:'utf8'});
const manifest=JSON.parse(execFileSync('unzip',['-p','Quick-Star.zip','manifest.json'],{encoding:'utf8'}));
const taskList=new Map, strips=[], writes=[], warnings=[];
const task=(id,priority,extra={})=>taskList.set(id,{id,priority,isDone:false,title:'Practice',tagIds:['t'],repeatCfgId:'weekly',...extra});
task('a',null);task('b',3);task('first','high');task('c',1);task('d',2);task('later',null);task('sub',null,{parentId:'a'});task('done',null,{isDone:true});
const all=()=>structuredClone([...taskList.values()]);
const rowSelector='task[data-task-id]',stripSelector='.first-line > .all-controls-wrapper';
const buttonSelector='button[data-quick-star]';
let observer,unload,shortcut,focus,broken=false,stopped=false;
class FakeButton extends EventTarget {
  constructor(){super();this.dataset={};this.attr={};this.nodeType=1;}
  setAttribute(k,v){this.attr[k]=v}
  appendChild(node){}
  closest(s){if(s===rowSelector)return this.strip.row;if(s==='.cdk-drag-preview')return null;throw Error(s);}
  remove(){this.strip.button=null;}
}
function strip(id) {
 const row={isConnected:true,dataset:{taskId:id},matches:s=>false,closest:s=>null};
 const el={row,isConnected:true,nodeType:1,level:null,button:null,
  closest(s){return s===rowSelector?row:null},
  matches(s){return s===stripSelector},
  appendChild(button){assert(!this.button);this.button=button;button.strip=this},
  querySelector(s){
   if(s===':scope > '+buttonSelector)return this.button;
   if(s===':scope > task-priority-indicator')return this.level;
   throw Error(s);
  }
 };
 strips.push(el);redraw(id);return el;
}
function redraw(id){
 const p=taskList.get(id)?.priority;
 for(const s of strips.filter(t=>t.row.dataset.taskId===id)){
   s.level=p?{getAttribute:k=>k==='data-priority'?String(p==='high'?3:p):null}:null;
   observer?.([{target:s,addedNodes:[]}]);
 }
}
const document={
 head:{appendChild:s=>{document.style=s}},body:{},
 createElement(n){return n==='button'?new FakeButton():{dataset:{},remove(){document.style=null}}},
 createElementNS(){return new FakeButton()},
 querySelectorAll(s){
   if(s===stripSelector)return strips;
   if(s===buttonSelector)return strips.map(t=>t.button).filter(Boolean);
   throw Error(s);
 }
};
class MutationObserver{
 constructor(cb){observer=cb;}
 observe(target,opts){assert(opts.childList&&opts.subtree&&opts.attributeFilter.includes('data-priority'))}
 disconnect(){stopped=true;observer=null}
}
const api={
 onUnload(fn){unload=fn},
 registerShortcut(c){shortcut=c},
 showSnack(c){warnings.push(c.msg)},
 async getTasks(){return all()},
 async getFocusedTask(){return taskList.get(focus)},
 async updateTask(id,patch){
  if(broken)throw Error('mock failure');
  assert.deepEqual(Object.keys(patch),['priority']);
  assert(patch.priority===null||patch.priority===3);
  writes.push([id,patch.priority]);Object.assign(taskList.get(id),patch);redraw(id)
 }
};
function tick(){return new Promise(resolve=>setImmediate(resolve))}
function press(s,type='click'){
 const ev=new Event(type,{bubbles:true,cancelable:true});
 s.button.dispatchEvent(ev);
 assert(ev.cancelBubble);
 if(type==='click')assert(ev.defaultPrevented);
}
const starred=s=>s.button.attr['aria-pressed']==='true';
(async()=>{
  const a=strip('a'),a2=strip('a'),b=strip('b'),old=strip('first'),c=strip('c'),d=strip('d'),sub=strip('sub'),done=strip('done');
  const init=all();
  new Function('PluginAPI','document','MutationObserver',"'use strict';"+code)(api,document,MutationObserver);
  assert.deepEqual(writes,[]);assert(starred(b));assert(starred(old));assert(!starred(a));
  for(const t of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup'])press(a,t);
  assert.deepEqual(writes,[]);
  press(a);await tick();assert(starred(a)&&starred(a2));assert.deepEqual(writes,[['a',3]]);
  const later=strip('later');assert(!starred(later));assert.equal(taskList.get('later').priority,null);
  press(a);await tick();assert(!starred(a2));assert.deepEqual(all(),init);
  press(old);await tick();assert(!starred(old));
  for(const s of [c,d]){press(s);await tick();assert(starred(s));press(s);await tick();assert(!starred(s));}
  focus='sub';await shortcut.onExec();assert(starred(sub));assert(!starred(a));
  const n=writes.length;
  focus=null;await shortcut.onExec();press(done);await tick();assert.equal(writes.length,n);
  broken=true;press(b);await tick();assert(starred(b));assert.equal(writes.length,n);
  broken=false;press(b);press(b);await tick();assert.equal(writes.length,n+1);assert(!starred(b));
  taskList.get('a').priority=3;redraw('a');assert(starred(a)&&starred(a2));
  press(a);a.row.dataset.taskId='later';await tick();assert.equal(writes.length,n+1);
  assert(!starred(later));assert.equal(warnings.length,3);
  task('reopen',null,{isDone:true,wontDoOn:123});
  const reopened=strip('reopen');
  const before=writes.length;
  focus='reopen';await shortcut.onExec();assert.equal(writes.length,before);
  taskList.get('reopen').isDone=false;redraw('reopen');
  press(reopened);await tick();assert.deepEqual(writes.slice(before),[['reopen',3]]);
  await shortcut.onExec();assert.deepEqual(writes.slice(before),[['reopen',3],['reopen',null]]);
  assert.equal(taskList.get('reopen').wontDoOn,123);
  unload();assert(stopped&&!document.style);assert(!strips.find(s=>s.button));
  console.log('PASS. Packaged star toggle, shortcut, synthetic press and touch event isolation, duplicate rows, same-title recurrence, subtasks, external changes, legacy priorities, completed tasks, error recovery, row reuse and cleanup.');
  console.log('Simulated writes:',JSON.stringify(writes));
})().catch(e=>{console.error(e);process.exitCode=1});
