import {requireThat as ok, words, serial, member} from './store.mjs';
import {parts,progress,requireBody,referenceIndices,switches,dailyIndices} from './intake.mjs';
import {compileTimeline,shotReferences} from './shots.mjs';
import {prompt,checkPromptText} from './prompts.mjs';

const modes=['custom','auto','source','random'];
export const freeSlots = s => 3-s.jobs.filter(j=>!['done','cancelled'].includes(j.status)).length;
export const people = 'workspace/02_人物库/';
const jobs = 'workspace/09_作品档案/';
const make = (id,c,base,retry=false) => ({
  id,character:c.id,version:c.version,profile:{name:c.name,description:c.description},base,
  stage:null,attempt:0,retry,status:'ready',history:[],references:[],outputs:[],fix:''
});

export function character(s,d,store) {
  const id=words(d.id,'character id').toUpperCase();
  ok(/^[A-Z]{1,6}\d{2,6}$/.test(id),'Use a letter prefix and 2–6 digits');
  const old=s.characters.find(x=>x.id===id);
  ok(!old || d.revise===true,'Character ID already in use');
  ok(!old || !s.requests.some(r=>r.character===id && !['done','cancelled'].includes(r.status)),'Finish or cancel the open library request');
  const c={id,name:words(d.name,'name'),description:checkPromptText(words(d.description,'description')),
    version:(old?.version??0)+1,ready:false,approved:false,body:[],daily:[],beauty:[],wardrobe:[],scenes:old?.scenes??[],
    sceneOffered:old?.sceneOffered,versions:old?[...old.versions,{...old,versions:[]}]:[]};
  c.base=people+id+'/v'+c.version;
  if (d.face) c.face=store.asset(d.face,'face',c.base,{supplied:true});
  for (const ref of d.body??[]) {
    ok(parts.includes(ref.part),'Specify a body part or view');
    const a=store.asset(ref.file,'body',c.base,{part:ref.part,supplied:true});
    ok(a.hash!==c.face?.hash && !c.body.some(b=>b.hash===a.hash),'Duplicate body reference. Use views or headViews for a combined sheet.');
    c.body.push(a);
  }
  if (old) s.characters[s.characters.indexOf(old)]=c;
  else s.characters.push(c);
  s.current=id;
  return c;
}

export function addReferences(s,d,store) {
  const c=member(s.characters,d.character??s.current);
  const role=d.role;
  if(role==='face'){
    ok(!c.approved && !c.face && d.confirm===true && Array.isArray(d.files) && d.files.length===1,
      'Choose one portrait for a draft without a face');
    ok(!s.requests.some(r=>r.character===c.id && r.stage==='portrait' && !['done','cancelled'].includes(r.status)),
      'Resolve the pending portrait request first');
    const face=store.asset(d.files[0],'face',c.base,{supplied:true});
    ok(!c.body.some(a=>a.hash===face.hash),'Duplicate body reference');
    c.face=face;
    return {id:c.id,face,...progress(c)};
  }
  ok(c.approved && d.confirm===true,'Verify the identity and the selected references first');
  ok(['daily','beauty','body','outfit'].includes(role),'Unsupported reference type');
  if (role==='daily'||role==='beauty') requireBody(c,store);
  ok(!s.requests.some(r=>r.character===c.id && r.stage===role && !['done','cancelled'].includes(r.status)),'Resolve pending request first');
  ok(Array.isArray(d.files)&&d.files.length,'Choose at least one reference');
  if(role==='body') ok(parts.includes(d.part),'Choose a body part');
  const list=role==='outfit'?c.wardrobe:c[role];
  const prior=new Set([c.face,...c.daily,...c.beauty,...c.wardrobe,...c.body,...c.scenes].map(x=>x.hash));
  const indices=[];
  for (const path of d.files) {
    const a=store.asset(path,role,c.base,{part:d.part,supplied:true});
    ok(!prior.has(a.hash),'Duplicate reference');
    prior.add(a.hash);
    indices.push(list.push(a)-1);
  }
  if(role==='outfit'&&d.makeDefault===true) c.defaultOutfit=indices;
  const summary=progress(c);
  c.ready=summary.ready;
  return {id:c.id,indices,...summary,dailyNeeded:Math.max(0,10-summary.dailyCount)};
}

export function library(s,d,store) {
  const c=member(s.characters,d.character??s.current);
  const stage=d.stage;
  ok(['portrait','body','daily','beauty','scene','still'].includes(stage),'Unknown library request');
  ok(stage==='scene'||stage==='still'||stage==='portrait'||c.approved,'Approve one portrait first');
  ok(stage!=='portrait'||!c.approved,'Start a profile revision to change the identity');
  ok(!s.requests.some(r=>r.character===c.id && r.stage===stage && !['done','cancelled'].includes(r.status)),'Resume existing request');
  if(stage==='daily'||stage==='beauty') requireBody(c,store);
  if (stage==='daily') ok(!c.ready && d.ten===true,'Confirm the missing photos for the ten-image library');
  if (stage==='beauty') ok(d.ten===true,'Confirm a batch of ten makeup photos');
  if (stage==='scene') ok(!c.scenes.some(a=>a.name===words(d.name,'scene name')),'Scene name exists');
  const id=serial('C',s.requests.length+1);
  const j=make(id,c,c.base+'/'+id,d.retry===true);
  j.stage=stage;
  j.details=d.details?words(d.details):'';
  if (stage==='scene') { j.name=words(d.name); words(j.details,'layout and light'); }
  if (stage==='body') { j.part=d.part; ok(parts.includes(j.part),'Specify the missing view or body detail'); }
  if (['scene','still'].includes(stage)) {
    j.references=(d.files??[]).map(f=>store.asset(f,stage==='scene'?'scene':'pose',j.base));
    ok(j.references.length||j.details,'Describe the scene or pose');
  } else {
    if (c.face) j.references.push(c.face);
    if (['daily','body'].includes(stage)) j.references.push(...select(c.body,d.body??referenceIndices(c,stage,j.part)));
    for (const f of d.poses??[]) j.references.push(store.asset(f,'pose',j.base));
  }
  j.target=['daily','beauty'].includes(stage)?10:1;
  if(stage==='daily') j.outputs=select(c.daily,dailyIndices(c));
  if(stage==='scene') checkPromptText(j.name);
  preflight(j);
  s.requests.push(j);
  return j;
}
function select(list,indices) {
  return indices.map(i=>ok(Number.isInteger(i)&&list[i],'Unknown character reference'));
}
function prepareBrief(d) {
  const b={...d.brief};
  checkPromptText(b.notes);
  for (const k of ['outfit','setting']) {
    ok(modes.includes(b[k]),'Choose '+k);
    if (b[k]==='source') {
      ok(d.source,'Original reference needed for '+k);
      words(b[k+'Text'],'observed '+k);
    }
    if (b[k]==='custom' && !(k==='outfit'?d.outfits?.length||d.wardrobe?.length:(b.scene||d.rooms?.length))) words(b[k+'Text'],k+' details');
  }
  for (const k of switches) ok(typeof b[k]==='boolean','Show both choices and ask the user to choose '+k);
  ok(!b.scene||b.setting==='custom','Name a saved room only in custom mode');
  ok(b.setting==='custom'||!d.rooms?.length,'Room attachments require a custom setting');
  ok(b.outfit==='custom'||!(d.outfits?.length||d.wardrobe?.length),'Outfit attachments require a custom outfit');
  for(const k of ['outfit','setting']) {
    ok(!['auto','random'].includes(b[k])||!b[k+'Text']?.trim(),'Resolve conflicting '+k+' instructions');
  }
  return b;
}

// Compile the actual prospective prompts locally. Labels here are placeholders,
// never reused by pack/arm. A future shot or styling error must precede any spend.
export function preflight(j) {
  checkPromptText(j.fix);
  const check=(stage,refs)=>{
    const assets=refs.map(({role,part,screenSide},i)=>({role,part,screenSide,label:'ref-'+(i+1)}));
    const known=refs.filter(r=>r.hash).map(r=>r.hash);
    ok(new Set(known).size===known.length,'Duplicate attachments');
    prompt({...j,stage,assets,fix:stage===j.stage?j.fix:undefined,
      count:j.target?j.target-j.outputs.length:undefined});
  };
  if(j.target) return check(j.stage,j.references);
  if(j.stage==='look') check('look',j.references);
  if(j.source && !j.guide) check('guide',[j.source]);
  const preview=j.look || (j.stage==='look'?{role:'look'}:null);
  check('video',[j.guide??{role:'guide'},...j.references,...(preview?[preview]:[])]);
  if(j.audio||j.source?.meta.hasAudio) check('music',[j.video??{role:'video'},j.audio??j.source]);
}

function styleAssets(c,b,d,store,base) {
  const clothes=d.wardrobe??(b.outfit==='auto'&&!d.reuseLook ? c.defaultOutfit??[] : []);
  const refs=[...select(c.wardrobe,clothes),
    ...(d.outfits??[]).map(f=>store.asset(f,'outfit',base)),
    ...(d.rooms??[]).map(f=>store.asset(f,'scene',base))];
  if (b.scene) {
    const room=ok(c.scenes.find(r=>r.name===b.scene),'Scene missing for this character');
    refs.push(room);
    b.settingText=[room.description,b.settingText].filter(Boolean).join(' ');
  }
  return refs;
}
const styleKeys={outfit:['outfit','outfitText','outfits','wardrobe'],setting:['setting','settingText','rooms','scene']};
// A changed category replaces its text and attachments together. Unchanged
// categories stay frozen, even if the character has since been edited.
export function revise(s,j,store,changes) {
  const valid=[...styleKeys.outfit,...styleKeys.setting,'notes'];
  ok(j.brief && changes && typeof changes==='object' && Object.keys(changes).length &&
    Object.keys(changes).every(key=>valid.includes(key)),'Specify only editable brief fields');
  const has=key=>Object.hasOwn(changes,key);
  const outfit=styleKeys.outfit.some(has), setting=styleKeys.setting.some(has);
  if(has('notes')) j.brief.notes=checkPromptText(changes.notes);
  if(!outfit&&!setting) return;
  ok(j.stage==='look'||!j.look,'A confirmed look requires a new look review');
  const current=member(s.characters,j.character);
  const c=ok([current,...current.versions].find(v=>v.version===j.version),'Original character version missing');
  const b=prepareBrief({...changes,source:j.source,brief:{
    ...j.brief,outfit:outfit?changes.outfit??'custom':'auto',setting:setting?changes.setting??'custom':'auto',
    outfitText:changes.outfitText,settingText:changes.settingText,scene:changes.scene
  }});
  const copy=styleAssets(c,b,{...changes,wardrobe:outfit?changes.wardrobe:[]},store,j.base)
    .map(r=>store.asset(store.verify(r).path,r.role,j.base));
  if(outfit) Object.assign(j.brief,{outfit:b.outfit,outfitText:b.outfitText});
  if(setting) Object.assign(j.brief,{setting:b.setting,settingText:b.settingText,scene:b.scene});
  const keep=(...roles)=>j.references.filter(a=>roles.includes(a.role));
  j.references=[...keep('face','body'),...(outfit?copy.filter(a=>a.role==='outfit'):keep('outfit')),
    ...(setting?copy.filter(a=>a.role==='scene'):keep('scene')),...keep('daily','beauty')];
  delete j.brief.lookRevision;
  if(j.stage==='look') j.fix='';
}

export function checkClipInputs(s,j) {
  ok(!j.guide || j.guide.hash!==j.source?.hash,'Source and motion guide must differ');
  for(const other of s.jobs) {
    for(const output of [other.video,other.music,other.final]) {
      if(!output) continue;
      ok(output.hash!==j.source?.hash,'Use the original clip, never a generated performance or delivery');
      ok(output.hash!==j.guide?.hash,'A generated performance cannot be a motion guide');
    }
    for(const h of other.history) {
      const matches=a=>a && (h.output?.hash===a.hash || h.resultHashes?.includes(a.hash));
      if(!matches(j.source) && !matches(j.guide)) continue;
      ok(!h.rejected && h.verdict!=='fail' && h.output,'Rejected or unresolved clip cannot be reused');
      ok(!matches(j.source),'Use the original clip, never a generated result');
      if(matches(j.guide)) ok(h.stage==='guide','Only a verified guide can be reused as a guide');
    }
  }
}

export function checkPerformance(j) {
  const take=j.history.findLast(h=>h.stage==='video' && !h.notSent);
  ok(j.video && take?.output?.hash===j.video.hash && !take.rejected &&
    j.video.hash!==j.source?.hash && j.video.hash!==j.guide?.hash,
    'Check the current performance against its original receipt before using it for audio or delivery');
  if(j.videoRequirement || take.checkRequirements) {
    ok(take.requirements==='pass','Confirm the requested details on the current take before audio or delivery');
  }
}

// Persistent user corrections outlive the single-attempt technical fix.
export function rememberRequirement(j,reason,replace=false) {
  ok(typeof replace==='boolean','Confirm replacement of the previous retake requirements');
  const goal=checkPromptText(words(reason,'retake requirement'));
  const prior=replace?'':j.videoRequirement;
  if(!prior || !prior.split('\n').includes(goal)) {
    j.videoRequirement=[prior,goal].filter(Boolean).join('\n');
  }
}

export function order(s,d,store) {
  ok(freeSlots(s)>0,'3/3 active. No extra task was queued.');
  const c=member(s.characters,d.character??s.current);
  requireBody(c,store);
  ok(c.ready,'Finish the character first');
  const b=prepareBrief(d);
  const id=serial('T',s.jobs.length+1), base=jobs+id;
  const j=make(id,c,base,b.retry);
  j.title=words(d.title,'title');
  j.brief=b;
  ok(d.source||d.guide,'Supply a source clip or a motion guide');
  if (d.source) j.source=store.asset(d.source,'source',base);
  if (d.guide) j.guide=store.asset(d.guide,'guide',base,{supplied:true});
  checkClipInputs(s,j);
  if (d.audio) j.audio=store.asset(d.audio,'audio',base);
  j.analysis=structuredClone(d.analysis??{});
  const {analysis}=j;
  const duration=(j.source??j.guide).meta.duration;
  if(analysis.shots===undefined) {
    for (const k of ['framing','timeline','camera']) words(analysis[k],k);
  } else if(analysis.ranges===undefined&&!analysis.keep) analysis.ranges=[[0,duration]];
  const plan=compileTimeline(analysis,duration);
  analysis.keep=plan.keep;
  j.seconds=plan.seconds;
  if(plan.shots.length){
    analysis.camera??=plan.shots.map(s=>s.camera).join(' / ');
    analysis.framing??=[...new Set(plan.shots.map(s=>s.framing))].join(' / ');
  }
  const body=d.body??shotReferences(c.body,plan.shots);
  const refs=[c.face,...select(c.body,body),...styleAssets(c,b,d,store,base)];
  const eligible=dailyIndices(c), daily=d.daily??[eligible[0]];
  ok(daily.every(i=>eligible.includes(i)),'Choose a distinct everyday photo');
  refs.push(...select(c.daily,daily),...select(c.beauty,d.beauty??[]));
  j.references=refs.map(r=>store.asset(store.verify(r).path,r.role,base,{part:r.part}));
  if(d.reuseLook) {
    const previous=member(s.jobs,d.reuseLook);
    ok(d.consent===true && previous.look && previous.look.accepted && previous.character===c.id && previous.version===c.version,'Need approval for this exact look and identity');
    ok(b.outfit!=='random' && b.setting!=='random','Resolve random styling before reusing a previous look');
    // Consent to reuse a preview cannot silently replace a newly specified design.
    for(const [field,role] of [['outfit','outfit'],['setting','scene']]){
      if(!['custom','source'].includes(b[field])) continue;
      const hashes=job=>job.references.filter(r=>r.role===role).map(r=>r.hash).join(',');
      ok(previous.brief[field+'Text']===b[field+'Text'] && hashes(previous)===hashes(j) &&
         (field!=='setting'||b.scene===previous.brief.scene),
         'Resolve the conflicting styling choice before reusing a previous look');
    }
    j.look=store.asset(store.verify(previous.look).path,'look',base,{accepted:true,from:previous.id});
  }
  if (!j.look && (b.reviewLook||d.needLook===true)) next(j,'look');
  else if(j.look&&b.reviewLook) next(j,'look','review');
  else toGuide(j);
  preflight(j);
  s.jobs.push(j);
  return j;
}
export function next(j,stage,status='ready') {
  Object.assign(j,{stage,status,attempt:0,fix:'',reason:''});
}
const toGuide=j=>next(j,'guide',j.guide?'check':'ready');
export function advance(j) {
  if (j.stage==='look') toGuide(j);
  else if (j.stage==='guide') next(j,'video');
  else if (j.stage==='video') next(j,'music',j.audio||j.source?.meta.hasAudio?'ready':'waiting');
  else if (j.stage==='music') { j.status='waiting'; j.awaitDelivery=true; }
}
export function reviewed(j) {
  if (j.stage==='look' && j.brief.reviewLook || j.stage==='guide' && j.brief.reviewGuide) j.status='review';
  else advance(j);
}
export function failed(j,why) {
  const reason=words(why,'failure reason');
  Object.assign(j,{fix:reason,reason,status:j.retry && j.attempt<3?'ready':'paused'});
}
export function recordLibrary(s,j,items) {
  const c=member(s.characters,j.character);
  const stage=j.stage;
  if(stage==='portrait') c.face=items[0];
  if(stage==='scene') c.scenes.push({...items[0],name:j.name,description:j.details});
  if(stage==='body') c.body.push({...items[0],part:j.part});
  if(stage==='daily'||stage==='beauty') c[stage].push(...items);
  j.outputs.push(...items);
  j.status=j.outputs.length===j.target?'done':'waiting';
  c.ready=progress(c).ready;
}

export function deliver(s,j,store,d) {
  ok(j.awaitDelivery && j.status==='waiting' && d.played===true,'Check playback before delivery');
  checkClipInputs(s,j);
  checkPerformance(j);
  const list=[j.source,j.guide,...j.references,j.look,j.audio,j.video,j.music].filter(Boolean);
  list.forEach(x=>store.verify(x));
  const selected=j.music??j.video;
  ok(![j.video,selected].some(a=>a.hash===j.source?.hash||a.hash===j.guide.hash),
    'Source and motion guide cannot be delivered as the performance');
  store.verify(selected,true);
  j.final=store.asset(selected.path,'final',j.base);
  ok(j.final.hash===selected.hash,'Final differs from selected file');
  const c=member(s.characters,j.character);
  const offerScene=!c.sceneOffered && !c.scenes.length;
  c.sceneOffered=true;
  j.stage=j.status='done';
  j.awaitDelivery=false;
  j.archive='pending';
  const lesson={job:j.id,camera:j.analysis.camera,method:d.lesson??'',failures:j.history.filter(h=>h.reason).map(h=>h.reason)};
  s.lessons.push(lesson);
  store.atomic(j.base+'/制作记录.json',JSON.stringify({job:j,lesson},null,2));
  return {id:j.id,final:j.final.path,source:j.source?.path,guide:j.guide.path,offerScene,slots:freeSlots(s)};
}
