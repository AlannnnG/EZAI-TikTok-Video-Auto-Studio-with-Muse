import {basename} from 'node:path';
import {digest, requireThat as ok, words} from './store.mjs';
import {failed, reviewed, recordLibrary, revise, preflight, checkClipInputs, checkPerformance, rememberRequirement} from './production.mjs';
import {prompt} from './prompts.mjs';
import {requireBody} from './intake.mjs';

export function channel(j) {
  if (j.stage==='guide') return 'guide';
  if (['video','music'].includes(j.stage)) return 'video';
  return 'person-'+j.character;
}
export const busy = j=>['submitted','uncertain'].includes(j.status);
export const all = s=>[...s.jobs,...s.requests];
const rechecking=j=>['identity','requirements'].includes(j.status);
const needsRequirements=j=>j.stage==='video' && !!(j.videoRequirement || j.brief?.notes?.trim() ||
  j.status==='requirements' || (rechecking(j)||j.status==='submitted') && j.history.at(-1)?.checkRequirements);

function files(j) {
  if (j.stage==='guide') return [j.source];
  if (j.stage==='music') return [j.video,j.audio??j.source];
  if (j.stage==='video') return [j.guide,...j.references,...(j.look?[j.look]:[])];
  return j.references;
}
export function pack(s,j,store,labels) {
  ok(j.status==='ready','No new submission allowed in '+j.status);
  if (j.stage==='daily'||j.stage==='beauty') requireBody(s.characters.find(c=>c.id===j.character),store);
  if(!j.target) checkClipInputs(s,j);
  if(j.stage==='music') checkPerformance(j);
  const list=files(j);
  if(j.stage==='video') {
    const guide=j.history.findLast(h=>h.stage==='guide' && h.output && !h.rejected);
    ok(guide?.output.hash===j.guide?.hash && j.guide?.role==='guide' &&
      list.slice(1).every(a=>a.meta.kind==='image'),'Only the verified motion guide may supply video');
  }
  const numbers={image:0,video:0,audio:0};
  if (labels!==undefined) ok(Array.isArray(labels)&&labels.length===list.length,'Check labels');
  const assets=list.map((a,i)=>{
    store.verify(a);
    const k=a.meta.kind;
    const label=labels===undefined?'@'+k[0].toUpperCase()+k.slice(1)+(++numbers[k]):labels[i];
    ok(typeof label==='string' && /^@?[\p{L}\d_. -]{1,48}$/u.test(label),'Unexpected label');
    return {role:a.role,part:a.part,screenSide:a.screenSide,label,path:a.path,name:basename(a.path),hash:a.hash};
  });
  ok(new Set(assets.map(a=>a.hash)).size===assets.length,'Duplicate attachments');
  const attempt=j.attempt+1;
  const body=prompt({...j,attempt,assets,count:j.target?j.target-j.outputs.length:undefined});
  const lane=channel(j);
  const thread=s.threads[lane];
  const tag=[j.id,j.character,j.stage,'v'+attempt].join(' · ');
  return {id:j.id,tag,lane,thread,browser:s.browser,assets,body,
    requireNewGeneration:true,checkRequirements:needsRequirements(j),
    seal:digest(JSON.stringify([tag,assets,body,thread,s.browser,j.history.length]))};
}

// Reserve before clicking. A crashed browser must never turn into a second click on restart.
export function arm(s,j,store,d) {
  const p=pack(s,j,store,d.labels);
  ok(p.thread && p.thread===d.thread && p.seal===d.seal,'Verify side chat and latest packet');
  ok(d.authorized===true && d.clean===true,'Verify credit consent, new generation and empty prior attachments');
  ok(d.mode==='new' && d.selectedResult===null,'Verify new generation mode with no previous result selected');
  ok(Array.isArray(d.labels),'Read back the actual attachment labels');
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
  for(const key of ['notSent','blocked','stop']) {
    ok(d[key]===undefined||typeof d[key]==='boolean','Invalid receipt flag');
  }
  ok(Number(d.receipt!==undefined)+Number(d.notSent===true)+Number(d.blocked===true)===1 &&
    !d.failed && (!d.stop||d.blocked) && !(d.notSent && d.actualThread!==undefined), 'Conflicting or missing receipt evidence');
  if(d.blocked===true){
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
    if (d.face==='unknown') return 'identity';
    ok(['pass','fail'].includes(d.face)&&['pass','fail'].includes(d.limbs),'Check identity then limbs');
    if(d.verdict!==undefined) ok(['pass','fail'].includes(d.verdict),'Invalid verdict');
    if(d.verdict==='fail'||d.requirements==='fail'||d.face==='fail'||d.limbs==='fail') return 'fail';
    if(needsRequirements(j)||d.requirements!==undefined) {
      ok(['pass','unknown'].includes(d.requirements),'Check explicit requirements before accepting the performance');
      if(d.requirements==='unknown') return 'requirements';
    }
    return 'pass';
  }
  ok(['pass','fail'].includes(d.verdict),'Specify the review verdict');
  return d.verdict;
}

// A returned file belongs to a particular submission, even while identity is
// unresolved or after the rejected media itself has been discarded.
function claim(s,j,h,hashes) {
  const incoming=new Set(hashes);
  ok(incoming.size===hashes.length,'Duplicate result');
  const matches=a=>incoming.has(a?.hash);
  if(rechecking(j) && h.resultHashes?.length) {
    ok(hashes.length===1 && hashes[0]===h.resultHashes[0],'Recheck the same file');
    return;
  }
  ok(!h.assets.some(matches),'Result matches an input file');
  for(const other of all(s)) {
    for(const prior of other.history) {
      ok(!prior.assets?.some(matches),'Result matches a previous input file');
      if(!matches(prior.output) && !prior.resultHashes?.some(hash=>incoming.has(hash))) continue;
      if(prior.rejected || prior.verdict==='fail' || prior.reason && !prior.output) throw Error('Rejected result');
      throw Error(other.target?'Photo already used by a library request':
        other===j?'Duplicate result':'Result belongs to another job');
    }
    ok(!other.outputs.some(matches),'Photo already used by a library request');
    ok(![other.source,other.guide,other.audio,other.video,other.music,other.final,other.look,...other.references].some(matches),
      'Result matches an input or an existing output');
  }
  for(const current of s.characters) for(const c of [current,...current.versions]) {
    ok(![c.face,...c.body,...c.daily,...c.beauty,...(c.wardrobe??[]),...c.scenes].some(matches),
      'Duplicate reference already used in a character library');
  }
  h.resultHashes=[...(h.resultHashes??[]),...hashes];
}

export function result(s,j,store,d) {
  const supplied=j.status==='check'&&j.stage==='guide'&&j.guide?.supplied;
  const h=supplied?{stage:'guide',supplied:true}:j.history.at(-1);
  for(const key of ['blocked','failed','stop']) {
    ok(d[key]===undefined||typeof d[key]==='boolean','Invalid result flag');
  }
  ok(!(d.blocked&&d.failed) && !d.notSent,'Conflicting result flags');
  if(d.blocked||d.failed) ok(!supplied && d.verdict===undefined && d.face===undefined && d.limbs===undefined,
    'Conflicting review and service failure');
  if (supplied) {
    ok([d.thread,d.receipt,d.file,d.files].every(v=>v===undefined),'Check the supplied guide without a remote receipt or replacement file');
    h.resultHashes=[j.guide.hash];
    j.history.push(h);
  }
  else {
    ok((j.status==='submitted'||rechecking(j))&&d.thread===h.thread&&d.receipt===h.receipt,'Wrong receipt, chat or task');
    if(rechecking(j)) ok(!d.blocked&&!d.failed,'Recheck the existing result');
    // Record even a rejected local file, without importing it as a usable asset.
    if(j.target) {
      ok(d.file===undefined,'Library results use files');
      if(d.files!==undefined) {
        ok(Array.isArray(d.files)&&d.files.length>0&&d.files.length<=j.target-j.outputs.length,'Incorrect number of results');
        claim(s,j,h,d.files.map(store.fingerprint));
      }
    } else {
      ok(d.files===undefined,'Job results use file');
      ok(d.blocked || d.failed || d.file!==undefined || h.resultHashes?.length,
        'Provide the returned file for review, including unclear or rejected results');
      if(d.file!==undefined) claim(s,j,h,[store.fingerprint(d.file)]);
    }
    if (d.blocked || d.failed) {
      h.blocked=d.blocked===true;
      h.reason=words(d.reason,'reason');
      failed(j,h.reason);
      if (d.stop===true || j.stage==='music') j.status='paused';
      return;
    }
  }
  if(j.stage==='video' && (needsRequirements(j) || d.requirements!==undefined)) {
    h.checkRequirements=true;
  }
  const verdict=assessment(j,d);
  if (verdict==='identity'||verdict==='requirements') {
    h.unclear=words(d.reason,'why the result could not be verified');
    j.reason=h.unclear;
    j.status=verdict;
    return;
  }
  h.verdict=verdict;
  h.note=words(d.note,'review observations');
  if(j.stage==='video') Object.assign(h,{face:d.face,limbs:d.limbs,requirements:d.requirements});
  const library=!!j.target;
  if (verdict==='fail') {
    h.reason=words(d.reason,'corrected requirement');
    if(j.stage==='video' && (d.requirements==='fail' || d.verdict==='fail' && d.face==='pass' && d.limbs==='pass')) {
      rememberRequirement(j,h.reason);
    }
    const explicitFailure=j.stage==='video' && (d.verdict==='fail'||d.requirements==='fail'||needsRequirements(j)&&d.requirements!=='pass');
    if (supplied || library || j.retry || d.usable!==true || j.stage==='music' || explicitFailure) {
      failed(j,h.reason);
      if (supplied||j.stage==='music') j.status='paused';
      return;
    }
    j.warning=h.reason;
  }
  if(library) {
    ok(d.files,'Incorrect number of results');
    const role={portrait:'face',still:'pose'}[j.stage]??j.stage;
    const items=d.files.map(f=>store.asset(f,role,j.base,{accepted:true,part:j.part}));
    const expected=h.resultHashes.slice(-items.length);
    ok(items.every((a,i)=>a.hash===expected[i]),'File changed during review');
    h.received=[...(h.received??[]),...items.map(a=>a.path)];
    recordLibrary(s,j,items);
    if(j.status==='waiting'&&d.moreComing===true) j.status='submitted';
    return;
  }
  const r=supplied?j.guide:store.asset(d.file,j.stage==='music'?'video':j.stage,j.base);
  if(!supplied) ok(r.hash===h.resultHashes[0],'File changed during review');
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

export function decision(s,j,store,d) {
  ok(j.status==='review','Not waiting for review');
  ok(d.changes===undefined || (j.stage==='look' && d.accept===false && !d.keepStyle),
    'Only apply styling changes to a rejected look');
  if(d.accept===true) {
    j[j.stage].approved=true;
    j.status='accepted';
    return;
  }
  ok(d.accept===false,'Choose accept or reject');
  if(j.stage==='look') {
    if(d.changes!==undefined) revise(s,j,store,d.changes);
    else if(d.keepStyle!==true) {
      // Legacy callers supply only a replacement description. Do not guess
      // which of the previous styling references still applies.
      revise(s,j,store,{outfit:'auto',wardrobe:[],setting:'auto'});
      j.brief.lookRevision=words(d.reason);
    }
  }
  const file=j[j.stage];
  const h=j.history.at(-1);
  if(h?.output?.path===file.path) {
    h.rejected=true;
    h.reason=words(d.reason);
    h.discard=d.discard===true;
  }
  delete j[j.stage];
  failed(j,d.reason);
  preflight(j);
  if(!j.source&&j.stage==='guide') j.status='paused';
}
