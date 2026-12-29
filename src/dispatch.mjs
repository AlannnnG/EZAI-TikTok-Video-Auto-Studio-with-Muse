import {basename} from 'node:path';
import {digest, requireThat as ok, words} from './store.mjs';
import {failed, reviewed, recordLibrary} from './production.mjs';
import {prompt} from './prompts.mjs';
import {requireBody} from './intake.mjs';

export function channel(j) {
  if (j.stage==='guide') return 'guide';
  if (['video','music'].includes(j.stage)) return 'video';
  return 'person-'+j.character;
}
export const busy = j=>['submitted','uncertain'].includes(j.status);
export const all = s=>[...s.jobs,...s.requests];

function files(j) {
  if (j.stage==='guide') return [j.source];
  if (j.stage==='music') return [j.video,j.audio??j.source];
  if (j.stage==='video') return [j.guide,...j.references,...(j.look?[j.look]:[])];
  return j.references;
}
export function pack(s,j,store,labels) {
  ok(j.status==='ready','No new submission allowed in '+j.status);
  if (j.stage==='daily'||j.stage==='beauty') requireBody(s.characters.find(c=>c.id===j.character),store);
  const list=files(j);
  const numbers={image:0,video:0,audio:0};
  if (labels) ok(Array.isArray(labels)&&labels.length===list.length,'Check labels');
  const assets=list.map((a,i)=>{
    store.verify(a);
    const k=a.meta.kind;
    const label=labels?.[i]??('@'+k[0].toUpperCase()+k.slice(1)+(++numbers[k]));
    ok(/^@?[\p{L}\d_. -]{1,48}$/u.test(label),'Unexpected label');
    return {role:a.role,part:a.part,label,path:a.path,name:basename(a.path),hash:a.hash};
  });
  ok(new Set(assets.map(a=>a.hash)).size===assets.length,'Duplicate attachments');
  const attempt=j.attempt+1;
  const body=prompt({...j,attempt,assets,count:j.target?j.target-j.outputs.length:undefined});
  const lane=channel(j);
  const thread=s.threads[lane];
  const tag=[j.id,j.character,j.stage,'v'+attempt].join(' · ');
  return {id:j.id,tag,lane,thread,browser:s.browser,assets,body,seal:digest(JSON.stringify([tag,assets,body,thread,s.browser]))};
}

// Reserve before clicking. A crashed browser must never turn into a second click on restart.
export function arm(s,j,store,d) {
  const p=pack(s,j,store,d.labels);
  ok(p.thread && p.thread===d.thread && p.seal===d.seal,'Verify side chat and latest packet');
  ok(d.authorized===true && d.clean===true,'Verify credit consent, new generation and empty prior attachments');
  ok(Array.isArray(d.names)&&d.names.length===p.assets.length&&d.names.every((x,i)=>x===p.assets[i].name),'Attachment order or name mismatch');
  ok(typeof d.body==='string'&&d.body.replaceAll('\r\n','\n')===p.body,'Read the actual draft back before sending');
  ok(!all(s).some(r=>busy(r)&&channel(r)===p.lane),'Side chat busy. Wait for the original result.');
  ok(all(s).filter(busy).length<3,'All three submission slots are busy');
  ok(j.attempt<(j.retry?3:1),'No submissions left');
  j.attempt++;
  j.status='uncertain';
  j.history.push({...p,stage:j.stage,attempt:j.attempt,time:new Date().toISOString()});
  return {id:j.id,tag:p.tag,clickOnce:true};
}
export function receipt(s,j,d) {
  ok(j.status==='uncertain','Not awaiting a receipt');
  const h=j.history.at(-1);
  ok(h.thread===d.thread,'Check original thread');
  if(d.blocked===true){
    ok(!d.notSent&&!d.receipt,'Blocked submissions count as attempts');
    h.evidence=words(d.evidence,'confirmed block in this chat');
    h.blocked=true;
    h.reason=words(d.reason,'reason');
    failed(j,h.reason);
    if(d.stop===true || j.stage==='music') j.status='paused';
    return;
  }
  if(d.notSent===true) {
    h.notSent=words(d.evidence,'proof the click did not submit');
    j.attempt--;
    j.status='ready';
    return;
  }
  const ref=words(d.receipt,'receipt');
  ok(!all(s).some(r=>r.history.some(x=>x.receipt===ref&&x.thread===d.thread)),'Receipt already recorded');
  h.receipt=ref;
  j.status='submitted';
}
function assessment(j,d) {
  if (j.stage==='video') {
    if (d.face==='unknown') return 'unknown';
    ok(['pass','fail'].includes(d.face)&&['pass','fail'].includes(d.limbs),'Check identity then limbs');
    return d.face==='pass'&&d.limbs==='pass'?'pass':'fail';
  }
  ok(['pass','fail'].includes(d.verdict),'Specify the review verdict');
  return d.verdict;
}

export function result(s,j,store,d) {
  const supplied=j.status==='check'&&j.stage==='guide'&&j.guide?.supplied;
  const h=supplied?{stage:'guide',supplied:true}:j.history.at(-1);
  if (supplied) j.history.push(h);
  else {
    ok(['submitted','identity'].includes(j.status)&&d.thread===h.thread&&d.receipt===h.receipt,'Wrong receipt, chat or task');
    if(j.status==='identity') ok(!d.blocked&&!d.failed,'Recheck the existing result');
    if (d.blocked || d.failed) {
      h.blocked=d.blocked===true;
      h.reason=words(d.reason,'reason');
      failed(j,h.reason);
      if (d.stop===true || j.stage==='music') j.status='paused';
      return;
    }
  }
  const verdict=assessment(j,d);
  if (verdict==='unknown') {
    h.unclear=words(d.reason,'why identity could not be verified');
    j.reason=h.unclear;
    j.status='identity';
    return;
  }
  h.verdict=verdict;
  h.note=words(d.note,'review observations');
  if(j.stage==='video') Object.assign(h,{face:d.face,limbs:d.limbs});
  const library=!!j.target;
  if (verdict==='fail') {
    h.reason=words(d.reason,'corrected requirement');
    if (supplied || library || j.retry || d.usable!==true || j.stage==='music') {
      failed(j,h.reason);
      if (supplied||j.stage==='music') j.status='paused';
      return;
    }
    j.warning=h.reason;
  }
  if(library) {
    ok(Array.isArray(d.files)&&d.files.length>0&&d.files.length<=j.target-j.outputs.length,'Incorrect number of results');
    const role={portrait:'face',still:'pose'}[j.stage]??j.stage;
    const items=d.files.map(f=>store.asset(f,role,j.base,{accepted:true,part:j.part}));
    const c=s.characters.find(c=>c.id===j.character);
    ok(!items.some(a=>c.body.some(r=>r.hash===a.hash)),'Duplicate body reference');
    const hashes=[...j.outputs,...j.references,...items].map(a=>a.hash);
    ok(new Set(hashes).size===hashes.length,'Duplicate result or input');
    ok(!items.some(a=>s.requests.some(r=>r.history.some(h=>h.rejected&&h.output?.hash===a.hash))),'Rejected portrait');
    ok(!items.some(a=>s.requests.some(r=>r.outputs.some(x=>x.hash===a.hash))),'Photo already used by a library request');
    h.received=[...(h.received??[]),...items.map(a=>a.path)];
    recordLibrary(s,j,items);
    if(j.status==='waiting'&&d.moreComing===true) j.status='submitted';
    return;
  }
  const r=supplied?j.guide:store.asset(d.file,j.stage==='music'?'video':j.stage,j.base);
  if(!supplied) {
    ok(!h.assets.some(a=>a.hash===r.hash),'Result matches an input file');
    ok(!j.history.some(x=>x.rejected && x.output?.hash===r.hash),'Rejected result');
    ok(!s.jobs.some(other=>other!==j && other.history.some(x=>x.output?.hash===r.hash)),'Result belongs to another job');
  }
  const seconds=j.stage==='guide'?j.seconds:j.stage==='video'?j.guide.meta.duration:j.stage==='music'?j.video.meta.duration:0;
  const wrongDuration=seconds && Math.abs(seconds-r.meta.duration)>Math.max(0.12,2/(r.meta.fps||24));
  if (wrongDuration || j.stage==='music'&&!r.meta.hasAudio) {
    h.reason=wrongDuration?'Duration mismatch. Verify the returned file.':'No soundtrack. Ask for original music or a silent delivery.';
    h.verdict='fail';
    h.output=r;
    failed(j,h.reason);
    if(j.stage==='music'||j.stage==='video'||supplied) j.status='paused';
    return;
  }
  r.accepted=verdict==='pass';
  h.output=r;
  j[j.stage]=r;
  reviewed(j);
}

export function decision(j,d) {
  ok(j.status==='review','Not waiting for review');
  if(d.accept===true) {
    j[j.stage].approved=true;
    j.status='accepted';
    return;
  }
  ok(d.accept===false,'Choose accept or reject');
  const file=j[j.stage];
  const h=j.history.at(-1);
  if(h?.output?.path===file.path) {
    h.rejected=true;
    h.reason=words(d.reason);
    h.discard=d.discard===true;
  }
  delete j[j.stage];
  failed(j,d.reason);
  if(!j.source&&j.stage==='guide') j.status='paused';
}
