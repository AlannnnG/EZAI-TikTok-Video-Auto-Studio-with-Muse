import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {openStore, words, requireThat as ok, member} from './store.mjs';
import {doctor,inspect} from './media.mjs';
import {freeSlots, character, addReferences, library, order, deliver, advance, next, revise, preflight, checkClipInputs, rememberRequirement} from './production.mjs';
import {all, channel, busy, pack, arm, receipt, result, decision} from './dispatch.mjs';
import {route,bodyPlan,progress,questionnaire} from './intake.mjs';

const laneID=value=> {
  ok(typeof value==='string' && /^[A-Za-z0-9][A-Za-z0-9_-]{3,95}$/.test(value) &&
    !/^(main|home|default|primary|root)$/i.test(value),'Use the identifier of a verified Muse side chat');
  return value;
};
const temporary=()=> 'draft-'+randomUUID();
const pending=id=>id.startsWith('draft-');
function permanent(s,id) {
  laneID(id);
  ok(!pending(id)&&id!==s.probe?.thread&&!Object.values(s.threads).includes(id),'Verify a distinct permanent side chat');
  return id;
}
const short=j=>({id:j.id,stage:j.stage,status:j.status,character:j.character,attempt:j.attempt,
  remaining:j.target?j.target-j.outputs.length:undefined,reason:j.reason,warning:j.warning,
  checkFirst:busy(j)?j.history.at(-1).tag:undefined,awaitDelivery:j.awaitDelivery});
const status=(s,store)=>({
  ...store.snapshot(s),current:s.current,openForms:s.openForms??[],slots:freeSlots(s),draftVerified:!!s.probe,
  attachmentVerified:s.verified===true,requests:s.requests.map(short),
  next:all(s).filter(j=>!['done','cancelled'].includes(j.status)).map(j=>({
    ...short(j),lane:channel(j),busy:all(s).some(other=>other!==j&&busy(other)&&channel(j)===channel(other))
  })),pendingArchive:s.jobs.filter(j=>j.archive==='pending').map(j=>j.id)
});
function offer(s,j,d,store) {
  ok(j.status==='done' && j.final && d.authorized===true,'Ask before archiving a delivered job');
  store.verify(j.final);
  const receipts=j.history.filter(h=>h.receipt&&!h.archived).map(h=>({thread:h.thread,receipt:h.receipt}));
  if (!d.readback) return {id:j.id,receipts,scope:'Only individual tasks. Never archive a shared side chat.'};
  ok(d.individual===true && JSON.stringify(d.readback)===JSON.stringify(receipts),'Verify each individual archived task');
  j.archive='verified';
  return {id:j.id,archive:j.archive};
}
function cleanup(s,j,store,d) {
  ok(j.status==='done' && j.final && d.confirm===true,'Delivery and explicit discard required');
  store.verify(j.final,true);
  const removed=[];
  for(const h of j.history) {
    if(!h.discard||!h.rejected||!h.output||h.removed||h.supplied)continue;
    const a=h.output;
    ok(j.base==='workspace/09_作品档案/'+j.id && a.path.startsWith(j.base+'/') && /^workspace\/09_作品档案\/T\d+\/(定妆|动态白模|真人视频|最终成片)\/(look|guide|video|final)-[a-f0-9]{16}\.[a-z0-9]+$/.test(a.path),'Not a generated output');
    const copy=structuredClone(s);
    for(const record of member(copy.jobs,j.id).history) {
      if(!record.discard || !record.rejected) continue;
      if(record.output?.path===a.path) delete record.output;
      // A superseded soundtrack audit describes its discarded video. It has no live input.
      for(const input of record.assets??[]) if(input.path===a.path) delete input.path;
    }
    if(JSON.stringify(copy).includes(a.path)) continue;
    store.verify(a);
    fs.unlinkSync(store.inside(a.path));
    h.removed=true;
    removed.push(a.path);
  }
  return {removed};
}

// Explicit user rejection after a preview or delivery. Retain originals until a replacement is verified.
function redo(s,j,d,store) {
  const beforeDelivery=j.stage==='music' && ['ready','waiting','paused'].includes(j.status);
  ok(d.authorized===true && (j.status==='done'||beforeDelivery),'Check the original pending submission before reopening a completed result');
  const why=words(d.reason,'requested change');
  if(j.stage==='portrait') {
    const c=member(s.characters,j.character);
    ok(!c.approved && c.version===j.version && c.face?.path===j.outputs[0]?.path,'This is not the current unapproved preview');
    c.face=j.references.find(x=>x.role==='face');
    j.history.at(-1).rejected=true;
    j.history.at(-1).output=j.outputs[0];
    j.outputs=[];
  } else {
    ok(j.video && (beforeDelivery || j.final && freeSlots(s)>0),'A finished video and an available slot are required');
    checkClipInputs(s,j);
    store.verify(j.guide);
    if(d.hands!==undefined) {
      ok(Array.isArray(d.hands)&&d.hands.length===2,'Supply authorized hand references in screen-left, screen-right order');
      const hands=d.hands.map((file,i)=>store.asset(file,'body',j.base,
        {part:'hands',screenSide:i?'right':'left',supplied:true}));
      const keep=j.references.filter(a=>a.part!=='hands');
      j.references=[...keep.filter(a=>['face','body'].includes(a.role)),...hands,
        ...keep.filter(a=>!['face','body'].includes(a.role))];
    }
    if(d.omitLook===true) delete j.look;
    rememberRequirement(j,why,d.replaceRequirements);
    for(const key of ['video','music','final']) {
      const output=j[key];
      if(!output) continue;
      const h=j.history.findLast(x=>x.output?.path===output.path);
      const rejected={rejected:true,reason:why,discard:d.discard===true};
      if(h) Object.assign(h,rejected);
      else j.history.push({...rejected,stage:key,output});
      delete j[key];
    }
    if(j.archive==='verified') for(const h of j.history) h.archived=true;
    delete j.archive;
    delete j.warning;
    delete j.awaitDelivery;
  }
  next(j,j.target?'portrait':'video');
  if(j.target) j.fix=why;
  j.retry=d.retry===true;
  preflight(j);
  return short(j);
}

export function execute(root,op,d={},adapter={}) {
  const store=openStore(root,adapter.inspect??inspect);
  const state=store.read();
  const get=(s)=>member(all(s),d.id);
  if(op==='doctor') return doctor(root);
  if(op==='hello'||op==='你好') {
    const env=doctor(root);
    const browserOptions=d.available?route(d.available,d.browser,state.browser):{action:'discover',browser:state.browser};
    return {welcome:op==='hello'?'Welcome to EZAI.':'欢迎使用 EZAI。',env,
      setup:!env.ok?'dependencies':!state.probe||browserOptions.action==='reconnect'?'browsers':!state.verified?'verify':'resume',
      browserOptions,
      ...status(state,store)};
  }
  if(op==='status') return status(state,store);
  if(op==='browsers') return route(d.available,d.browser,state.browser);
  if(op==='body') return bodyPlan(member(state.characters,d.character??state.current),d.language??state.language);
  if(op==='info') return d.character?member(state.characters,d.character):get(state);
  if(op==='lessons') return state.lessons.filter(x=>JSON.stringify(x).toLowerCase().includes((d.query??'').toLowerCase()));
  if(op==='poses') {
    const dir='03_资源库/静态构图/';
    return JSON.parse(fs.readFileSync(store.inside(dir+'索引.json'),'utf8'))
      .filter(x=>[x.id,x.title,x.composition,x.class].join(' ').includes(d.query??''))
      .map(({id,title,composition,file})=>({id,title,composition,path:dir+file}));
  }
  if(op==='pack') return pack(state,get(state),store,d.labels);
  if(op==='show') return state.jobs.map(j=> {
    if(j.status!=='done') return {id:j.id,title:j.title,status:j.status,reason:j.reason};
    return {id:j.id,title:j.title,final:store.verify(j.final).path,source:j.source?store.verify(j.source).path:null,
      guide:store.verify(j.guide).path,warning:j.warning};
  });
  return store.change(s=>{
    if(op==='brief') return questionnaire(s,d.language??s.language);
    if(op==='refresh') return status(s,store);
    if(op==='connect') {
      const choice=route(d.available,d.browser,s.browser);
      ok(choice.action==='use','Browser selection required. Next step: '+choice.action);
      s.browser=choice.browser;
      ok(d.draftRead===true && d.cleared===true && d.empty===true,'Verify an empty side chat with a draft-only check');
      const thread=d.thread==='new' ? temporary():laneID(d.thread);
      ok(!Object.values(s.threads).includes(thread),'Use a separate test chat');
      if (!s.probe||s.probe.thread!==thread) {
        const code='EZAI-'+randomUUID().slice(0,8);
        s.probe={thread,code};
        s.verified=false;
      }
      s.language=d.language==='en'?'en':'zh';
      store.atomic('workspace/check.txt',s.probe.code+'\n');
      return {browser:s.browser,draft:true,attachment:s.verified,probe:'workspace/check.txt',thread};
    }
    const remote=['verify','bind','arm','receipt','archive'].includes(op) ||
      (op==='result' && get(s).status!=='check');
    if(remote) ok(s.browser && s.browser===d.browser,'Verify the bound browser before using Muse');
    if(op==='verify') {
      ok(s.probe && d.thread===s.probe.thread && d.authorized===true && d.echo===s.probe.code,'Check the authorized test reply');
      if (pending(d.thread)) s.probe.thread=permanent(s,d.actualThread);
      s.verified=true;
      for(const dir of ['02_人物库','09_作品档案']) fs.mkdirSync(store.inside('workspace/'+dir),{recursive:true});
      return status(s,store);
    }
    ok(s.verified,'Connect Chrome or Edge and verify a Muse side chat before starting');
    if(op==='character') return character(s,d,store);
    if(op==='add') return addReferences(s,d,store);
    if(op==='select') {
      s.current=member(s.characters,d.character).id;
      return {current:s.current};
    }
    if(op==='approve') {
      const c=member(s.characters,d.character??s.current);
      ok(c.face && c.face.hash===d.hash && d.confirm===true,'Show one preview and confirm the exact portrait');
      ok(!s.requests.some(x=>x.stage==='portrait'&&x.character===c.id&&!['done','cancelled'].includes(x.status)),'Resolve the portrait request first');
      store.verify(c.face);
      if(!c.approved || d.front!==undefined) c.front=d.front===true;
      c.approved=true;
      c.ready=progress(c).ready;
      return {id:c.id,...bodyPlan(c,s.language)};
    }
    if(op==='request') return short(library(s,d,store));
    if(op==='order') {
      const form=s.openForms?.indexOf(d.formId)??-1;
      ok(form>=0,'Run brief first. Show all seven fields and collect the three explicit choices.');
      const items=d.jobs??[d];
      ok(Array.isArray(items)&&items.length,'No jobs');
      const accepted=[],unaccepted=[];
      for(const item of items) {
        if(!freeSlots(s)) unaccepted.push(item.title);
        else accepted.push(short(order(s,item,store)));
      }
      s.openForms.splice(form,1);
      return {accepted,unaccepted,slots:freeSlots(s)};
    }
    const j=get(s);
    if(op==='redo') return redo(s,j,d,store);
    if(op==='amend') {
      ok(d.confirm===true && ['ready','paused'].includes(j.status),'Confirm changes to an unsent draft');
      ok(j.stage!=='music','Use redo for a visual revision. Audio cannot edit a performance');
      ok(d.changes!==undefined || d.fix!==undefined,'Specify changes');
      if(d.changes!==undefined) {
        ok(['look','guide','video'].includes(j.stage),'The styling stage is complete');
        revise(s,j,store,d.changes);
      }
      if(d.fix!==undefined) j.fix=d.fix===''?'':words(d.fix,'correction');
      preflight(j);
      return short(j);
    }
    if(op==='bind') {
      const lane=channel(j), thread=d.thread==='new'?temporary():laneID(d.thread);
      ok(j.status==='ready'&&d.side===true&&thread!==s.probe.thread,'Use a confirmed production side chat');
      ok(s.threads[lane]===thread || !s.threads[lane] && !Object.values(s.threads).includes(thread),'Different lane or chat already bound');
      s.threads[lane]=thread;
      return {lane,thread};
    }
    if(op==='arm') return arm(s,j,store,d);
    if(op==='receipt') {
      if(d.notSent!==true && !(d.blocked===true && !d.actualThread) && typeof d.thread==='string' && pending(d.thread)) {
        const lane=channel(j), h=j.history.at(-1);
        ok(j.status==='uncertain'&&h.thread===d.thread&&s.threads[lane]===d.thread,'Wrong draft binding');
        const actual=permanent(s,d.actualThread);
        s.threads[lane]=actual;
        h.startedAs=d.thread;
        h.thread=actual;
        receipt(s,j,{...d,thread:actual});
      } else receipt(s,j,d);
    }
    else if(op==='result') result(s,j,store,d);
    else if(op==='decide') {
      decision(s,j,store,d);
      if(j.status==='accepted') advance(j);
    } else if(op==='resume') {
      ok(d.authorized===true && (j.status==='paused'||j.status==='waiting'&&j.target),'Check the original submission before resuming');
      ok(j.stage!=='music'||d.audioOnly===true,'Confirm audio only or use redo for visual corrections');
      ok(j.stage!=='guide'||j.source,'A source clip is needed for guide regeneration');
      if (j.stage==='guide'&&j.guide?.supplied) delete j.guide;
      if(j.attempt>=(j.retry?3:1)) {
        ok(d.newRound===true,'Limit reached. Ask for a new round.');
        j.attempt=0;
      }
      if(d.changes!==undefined) {
        ok(j.stage==='look','Only update styling when resuming a look');
        revise(s,j,store,d.changes);
      }
      j.fix=words(d.fix,'complete revised requirement');
      if(j.stage==='look' && j.brief.lookRevision && !d.changes) j.brief.lookRevision=j.fix;
      preflight(j);
      j.status='ready';
    } else if(op==='sound') {
      ok(j.stage==='music' && !j.awaitDelivery && ['waiting','paused','ready'].includes(j.status) && d.confirm===true,'Confirm the audio choice');
      if(d.silent===true) { j.awaitDelivery=true; j.status='waiting'; }
      else {
        j.audio=store.asset(d.file,'audio',j.base);
        j.status='ready';
        j.attempt=0;
      }
    } else if(op==='deliver') return deliver(s,j,store,d);
    else if(op==='archive') return offer(s,j,d,store);
    else if(op==='cleanup') return cleanup(s,j,store,d);
    else if(op==='cancel') {
      ok(!busy(j)&&j.status!=='done'&&d.confirm===true,'Resolve any outstanding order first');
      j.status='cancelled';
    } else throw Error('Unknown command');
    return short(j);
  });
}
