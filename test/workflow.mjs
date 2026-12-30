import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join} from 'node:path';
import {execute} from '../src/engine.mjs';

// Simulated files contain only JSON. Reopen the workspace on every command, including
// after interrupted submissions, so tests exercise persisted state and local copies.
function fixture(t) {
  const parent = fs.realpathSync(tmpdir());
  const root = fs.mkdtempSync(join(parent, 'ezai-test-'));
  t.after(() => {
    assert.equal(dirname(root), parent);
    assert.match(basename(root), /^ezai-test-[a-zA-Z0-9]{6}$/);
    assert.equal(fs.realpathSync(root), root);
    fs.rmSync(root, {recursive:true, maxRetries:3});
  });
  const path = name => join(root, name);
  const read = name => fs.readFileSync(path(name), 'utf8');
  const inspect = (file, kind) => {
    const meta = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(meta.kind, kind, 'wrong media kind');
    return meta;
  };
  const raw = (op, data) => execute(root, op, data, {inspect});
  const run = (op, data) => {
    if(op==='order') return raw(op,{formId:raw('brief').formId,...data});
    if(['verify','arm','bind','receipt','archive','result'].includes(op)) return raw(op,{browser:'chrome',...data});
    return raw(op,data);
  };
  let sequence = 0;
  function sample(kind = 'image', duration = kind === 'image' ? 0 : 6, hasAudio = kind === 'audio') {
    const id = ++sequence;
    const file = 'sample-' + id + {image:'.jpg', video:'.mp4', audio:'.wav'}[kind];
    fs.writeFileSync(path(file), JSON.stringify({id, kind, duration, hasAudio, width:720, height:1280, fps:30}));
    return file;
  }
  const images = count => Array.from({length:count}, () => sample());
  const info = id => run('info', {id});
  const profile = character => run('info', {character});
  const connect = {available:['chrome'],thread:'test-chat', empty:true, cleared:true, draftRead:true, language:'en'};
  function login() {
    const {probe} = run('connect', connect);
    return run('verify', {thread:connect.thread, echo:read(probe).trim(), authorized:true});
  }
  function packet(id) {
    const lane = run('pack', {id}).lane;
    run('bind', {id, thread:'test-' + lane, side:true});
    return run('pack', {id});
  }
  const inputs = p => ({id:p.id, thread:p.thread, seal:p.seal, names:p.assets.map(a => a.name),
    body:p.body, authorized:true, clean:true,labels:p.assets.map(a=>a.label),mode:'new',selectedResult:null});
  function submit(id) {
    const p = packet(id);
    assert.equal(run('arm', inputs(p)).clickOnce, true);
    const ref = {id, thread:p.thread, receipt:'example-' + ++sequence};
    assert.equal(run('receipt', ref).status, 'submitted');
    return ref;
  }
  const receive = (ref, fields) => run('result', {...ref, verdict:'pass', note:'checked', ...fields});
  const create = (id, options = {}) => run('character', {
    id, name:'Example ' + id, description:'Fictional adult character ' + id, ...options
  });
  function approve(id) {
    const check=run('approve', {character:id, hash:profile(id).face.hash, confirm:true,front:true});
    for(const part of check.plan) run('add',{character:id,role:'body',part,files:images(1),confirm:true});
  }
  const request = (character, stage, extra = {}) => run('request', {character, stage, ...extra}).id;
  function ready(id = 'A01') {
    create(id, {face:sample(), body:[{part:'hands', file:sample()}]});
    approve(id);
    receive(submit(request(id, 'daily', {ten:true})), {files:images(10)});
    assert.equal(profile(id).ready, true);
  }
  function orderData(brief = {}, extra = {}) {
    return {title:'Example clip', source:sample('video', 8, true),
      analysis:{framing:'wide', timeline:'walk then stop', camera:'fixed', ranges:[[0, 3], [5, 8]]},
      brief:{outfit:'auto', setting:'random', reviewLook:false,reviewGuide:false, retry:true, ...brief}, ...extra};
  }
  const order = (...args) => run('order', orderData(...args)).accepted[0].id;
  const video = (id, file = sample('video')) => receive(submit(id), {face:'pass', limbs:'pass', requirements:'pass', file});
  return {run, raw, path, read, sample, images, info, profile, connect, login, packet, inputs, submit,
    receive, create, approve, request, ready, orderData, order, video};
}

test('discover actual Chrome and Edge connections and keep the chosen browser through receipt', t=>{
  const {raw,connect,read,create,request,inputs,images}=fixture(t);
  assert.equal(raw('browsers',{available:[]}).action,'install');
  assert.equal(raw('browsers',{available:['chrome']}).browser,'chrome');
  assert.equal(raw('browsers',{available:['edge']}).browser,'edge');
  const both={available:['edge','chrome']};
  assert.equal(raw('browsers',both).action,'choose');
  assert.throws(()=>raw('connect',{...connect,...both}),/selection/);
  const r=raw('connect',{...connect,...both,browser:'edge'});
  const proof={thread:r.thread,authorized:true,echo:read(r.probe).trim()};
  assert.throws(()=>raw('verify',{...proof,browser:'chrome'}),/browser/);
  raw('verify',{...proof,browser:'edge'});
  assert.equal(raw('browsers',both).browser,'edge');
  assert.equal(raw('browsers',{available:['chrome']}).action,'reconnect');
  assert.throws(()=>raw('connect',{...connect,browser:'chrome'}),/bound/);
  create('A01');
  const id=request('A01','portrait'), thread='edge-portrait';
  raw('bind',{id,thread,side:true,browser:'edge'});
  const data=inputs(raw('pack',{id}));
  assert.throws(()=>raw('arm',{...data,browser:'chrome'}),/browser/);
  assert.equal(raw('arm',{...data,browser:'edge'}).clickOnce,true);
  const ref={id,thread,receipt:'sample-order',browser:'edge'};
  raw('receipt',ref);
  const result={...ref,files:images(1),verdict:'pass',note:'checked'};
  assert.throws(()=>raw('result',{...result,browser:'chrome'}),/browser/);
  raw('result',result);
});

test('an approved portrait and full-body sheet alone cannot unlock daily photos',t=>{
  const {login,create,run,request,profile,sample,images,submit,receive}=fixture(t);
  login();
  const character='A01';
  create(character,{face:sample(),body:[{part:'views',file:sample()}]});
  const plan=run('approve',{character,hash:profile(character).face.hash,confirm:true});
  assert.deepEqual(plan.plan,['headViews','torso','arms','hands','legs','feet']);
  assert.equal(plan.bodyMissing.length,8);
  assert.match(run('body',{character,language:'zh'}).message,/头部侧面.*手臂.*腿部.*脚部.*上传.*Muse/);
  const daily={character,role:'daily',files:images(10),confirm:true};
  assert.throws(()=>run('add',daily),/body references/);
  assert.throws(()=>request(character,'daily',{ten:true}),/body references/);
  assert.throws(()=>request(character,'beauty',{ten:true}),/body references/);
  assert.throws(()=>request(character,'body'),/missing view/);
  const add=(part,files)=>run('add',{character,role:'body',part,files,confirm:true});
  const sheet=images(1);
  add('headViews',sheet);
  assert.throws(()=>add('torso',sheet),/Duplicate/);
  for(const part of ['torso','arms','hands','legs']) add(part,images(1));
  assert.deepEqual(run('body',{character}).plan,['feet']);
  assert.throws(()=>request(character,'daily',{ten:true}),/feet/);
  receive(submit(request(character,'body',{part:'feet'})),{files:images(1)});
  assert.equal(run('body',{character}).bodyReady,true);
  assert.equal(profile(character).ready,false);
  assert.equal(run('add',daily).ready,true);
  assert.equal(run('body',{character}).dailyNeeded,0);
});

test('one clear frontal portrait counts only as head front. Partial input preserves all missing views', t=>{
  const {login,create,profile,sample,run}=fixture(t);
  login();
  create('A01',{face:sample(),body:['faceSide','fullFront','torso','arms','feet'].map(part=>({part,file:sample()}))});
  const r=run('approve',{character:'A01',hash:profile('A01').face.hash,front:true,confirm:true});
  assert.deepEqual(r.plan,['faceBack','fullSide','fullBack','hands','legs']);
  assert.equal(r.bodyReady,false);
});

test('brief works before a clip or connection. All three answers are required and not inferred',t=>{
  const {raw,login,ready,orderData,info}=fixture(t);
  for(const language of ['zh','en']){
    const form=raw('brief',{language});
    assert.equal(form.questions.length,7);
    for(const q of form.questions.slice(3,6))assert.match(q,language==='en'?/Yes → .+No → /:/是 → .+否 → /);
    assert.match(form.message,language==='en'?/credits/:/消耗额度/);
    assert.match(form.message,language==='en'?/later/:/稍后/);
  }
  login(); ready();
  const {formId,message}=raw('brief');
  assert.match(message,/A01 · Example A01/);
  const job=orderData({reviewGuide:true,retry:false});
  assert.throws(()=>raw('order',job),/brief first/);
  for(const key of ['reviewLook','reviewGuide','retry']){
    const brief={...job.brief};
    delete brief[key];
    assert.throws(()=>raw('order',{...job,brief,formId}),new RegExp(key));
    assert.throws(()=>raw('order',{...job,brief:{...brief,[key]:'no'},formId}),new RegExp(key));
  }
  const {accepted}=raw('order',{formId,...job});
  assert.deepEqual(info(accepted[0].id).brief,job.brief);
  assert.throws(()=>raw('order',{formId,...job}),/brief first/);
});

test('all eight review and retry combinations respect independent stops and first-version limits',t=>{
  const {login,ready,order,submit,sample,run,receive,info}=fixture(t);
  login();ready();
  for(const reviewLook of [true,false]) for(const reviewGuide of [true,false]) for(const retry of [true,false]){
    const id=order({reviewLook,reviewGuide,retry});
    assert.equal(info(id).stage,reviewLook?'look':'guide');
    if(reviewLook){
      assert.equal(receive(submit(id),{file:sample()}).status,'review');
      assert.throws(()=>run('pack',{id}),/review/);
      assert.equal(run('decide',{id,accept:true}).stage,'guide');
    }
    const guide=receive(submit(id),{file:sample('video')});
    assert.equal(guide.status,reviewGuide?'review':'ready');
    if(reviewGuide)run('decide',{id,accept:true});
    assert.equal(info(id).stage,'video');
    const video=receive(submit(id),{face:'fail',limbs:'pass',file:sample('video'),reason:'identity mismatch',usable:'false'});
    assert.equal(video.status,retry?'ready':'paused');
    assert.equal(video.attempt,1);
    run('cancel',{id,confirm:true});
  }
});

test('reopening an older photo-only profile preserves daily photos but requires missing references',t=>{
  const {login,ready,path,run,profile,orderData,images}=fixture(t);
  login();ready();
  const file=path('workspace/state.json');
  const legacy=JSON.parse(fs.readFileSync(file,'utf8'));
  delete legacy.browser;
  const c=legacy.characters[0];
  delete c.wardrobe;
  c.body=c.body.filter(r=>r.part!=='hands');
  fs.writeFileSync(file,JSON.stringify(legacy));
  const r=run('refresh');
  assert.equal(r.browser,'chrome');
  assert.equal(r.characters[0].ready,false);
  assert.deepEqual(run('body').bodyMissing,['hands']);
  assert.throws(()=>run('order',orderData()),/hands/);
  assert.equal(run('add',{role:'body',part:'hands',files:images(1),confirm:true}).ready,true);
  assert.deepEqual(profile('A01').daily,c.daily);
});

test('a new Muse side chat gets a permanent binding only on verified first reply', t => {
  const {run,create,request,connect,inputs,read}=fixture(t);
  const setup=run('connect',{...connect,thread:'new'});
  const verify={thread:setup.thread,authorized:true,echo:read(setup.probe).trim()};
  assert.throws(()=>run('verify',verify));
  run('verify',{...verify,actualThread:'public-test-check'});
  create('A01');
  const id=request('A01','portrait');
  const bound=run('bind',{id,thread:'new',side:true});
  const p=run('pack',{id});
  assert.equal(p.thread,bound.thread);
  run('arm',inputs(p));
  const receipt={id,thread:p.thread,receipt:'one'};
  assert.throws(()=>run('receipt',{...receipt,actualThread:'public-test-check'}));
  run('receipt',{...receipt,actualThread:'public-test-person'});
  assert.equal(run('info',{id}).history[0].thread,'public-test-person');
});

test('existing photos count toward ten, default wardrobe is scoped to its profile',t=>{
  const {run,login,create,approve,sample,images,request,submit,receive,order,packet,profile}=fixture(t);
  login();
  create('A01',{face:sample()});
  approve('A01');
  const add=(role,files,extra={})=>run('add',{role,files,confirm:true,...extra});
  assert.equal(add('daily',images(8)).dailyNeeded,2);
  const id=request('A01','daily',{ten:true});
  assert.equal(run('status').next[0].remaining,2);
  receive(submit(id),{files:images(2)});
  assert.equal(profile('A01').daily.length,10);
  add('outfit',[sample()],{makeDefault:true});
  const one=order({reviewLook:true});
  assert.deepEqual(packet(one).assets.map(x=>x.role),['face','outfit','daily']);
  create('B02',{face:sample()});
  approve('B02');
  assert.equal(add('daily',images(10)).ready,true);
  assert.deepEqual(packet(order({reviewLook:true})).assets.map(x=>x.role),['face','daily']);
});

test('redo uses the original request even after a rejected portrait and delivered video',t=>{
  const {run,login,create,approve,request,submit,receive,order,packet,profile,sample,images,video,path}=fixture(t);
  login();
  create('A01');
  const portrait=request('A01','portrait');
  const old=sample();
  receive(submit(portrait),{files:[old]});
  const redo=id=>run('redo',{id,reason:'window light',authorized:true,discard:true});
  redo(portrait);
  assert.equal(profile('A01').face,undefined);
  assert.deepEqual(packet(portrait).assets,[]);
  const second=submit(portrait);
  assert.throws(()=>receive(second,{files:[old]}),/Rejected/);
  receive(second,{files:[sample()]});
  approve('A01');
  run('add',{role:'daily',files:images(10),confirm:true});
  const id=order();
  receive(submit(id),{file:sample('video')});
  function finish(){
    video(id);
    receive(submit(id),{file:sample('video',6,true)});
    return run('deliver',{id,played:true});
  }
  const first=finish();
  redo(id);
  assert.deepEqual(packet(id).assets.map(a=>a.role),['guide','face','daily']);
  assert.equal(fs.existsSync(path(first.final)),true);
  const last=finish();
  assert.equal(last.guide,first.guide);
  assert.equal(last.offerScene,false);
  assert.notEqual(last.final,first.final);
  assert.equal(run('cleanup',{id,confirm:true}).removed.length,3);
  assert.ok(fs.existsSync(path(last.final)));
});

test('retake: a delivered clip cannot become a source, guide, or renamed input in a different order', t=>{
  const {login,ready,order,run,info,receive,submit,video,sample,path}=fixture(t);
  login();ready();
  const id=order();
  receive(submit(id),{file:sample('video')});
  video(id);
  receive(submit(id),{file:sample('video',6,true)});
  run('deliver',{id,played:true});
  const job=info(id);
  for(const clip of [job.video,job.final]){
    const copy=sample('video');
    fs.copyFileSync(path(clip.path),path(copy));
    assert.throws(()=>order({},{source:copy,analysis:{framing:'wide',timeline:'turn',camera:'fixed',ranges:[[0,6]]}}),/original|generated/i);
    assert.throws(()=>order({},{guide:copy}),/guide/);
  }
  assert.equal(run('status').slots,3);
  assert.equal(info(order({},{guide:job.guide.path})).status,'check');
});

test('retake: user correction survives other failures, and the previous video cannot be selected',t=>{
  const {login,ready,order,run,info,receive,submit,video,sample,packet,inputs,images}=fixture(t);
  login();ready();
  const id=order({reviewLook:true});
  receive(submit(id),{file:sample()});
  run('decide',{id,accept:true});
  receive(submit(id),{file:sample('video')});
  video(id);
  run('sound',{id,silent:true,confirm:true});
  run('deliver',{id,played:true});
  const old=info(id), reason='按画面左右，左侧全程不戴戒指，右侧保留原戒指';
  run('redo',{id,authorized:true,reason,retry:true,hands:images(2),omitLook:true});
  const p=packet(id);
  assert.deepEqual(p.assets.map(x=>x.part??x.role),['guide','face','hands','hands','daily']);
  assert.equal(p.assets[0].hash,old.guide.hash);
  assert.ok(!p.assets.some(a=>[old.video.hash,old.final.hash,old.look.hash].includes(a.hash)));
  assert.ok(p.body.includes(reason));
  assert.match(p.body,/画面左侧/);
  for(const patch of [{mode:'edit'},{mode:undefined},{selectedResult:old.video.path},{selectedResult:undefined},{labels:undefined}]){
    assert.throws(()=>run('arm',{...inputs(p),...patch}),/new generation|labels/i);
  }
  assert.equal(info(id).attempt,0);
  const first=submit(id);
  const checks={face:'pass',limbs:'pass',file:sample('video')};
  assert.throws(()=>receive(first,checks),/requirements/);
  assert.equal(receive(first,{...checks,requirements:'unknown',reason:'hand hidden'}).status,'requirements');
  assert.throws(()=>receive(first,{...checks,file:sample('video'),requirements:'pass'}),/same file/);
  assert.equal(receive(first,{...checks,requirements:'fail',reason:'bare fingers',usable:true}).status,'ready');
  const second=submit(id);
  assert.throws(()=>receive(second,{...checks,requirements:'pass'}),/Rejected/);
  receive(second,{...checks,file:sample('video'),limbs:'fail',requirements:'pass',reason:'natural wrist'});
  const retry=packet(id);
  assert.ok(retry.body.includes(reason));
  assert.match(retry.body,/natural wrist/);
  assert.deepEqual(retry.assets,p.assets);
  assert.equal(video(id).stage,'music');
});

test('retake: a failed explicit requirement never moves to music even with usable true',t=>{
  const {login,ready,order,receive,submit,sample,info,run}=fixture(t);
  login();ready();
  for(const specific of [true,false]){
    const id=order({retry:false,notes:specific?'左侧不戴戒指':''});
    receive(submit(id),{file:sample('video')});
    const data={file:sample('video'),face:'pass',limbs:'pass',reason:'left fingers bare',usable:true};
    const response=receive(submit(id),{...data,...(specific?{requirements:'fail'}:{verdict:'fail'})});
    assert.equal(response.status,'paused');
    assert.equal(response.stage,'video');
    assert.equal(info(id).video,undefined);
    assert.throws(()=>run('pack',{id}),/paused/);
  }
});

test('retake: a visual rejection before delivery returns to the verified guide, never to audio editing',t=>{
  const {login,ready,order,run,info,receive,submit,video,sample,packet}=fixture(t);
  login();ready();
  for(const withMusic of [false,true]){
    const id=order();
    receive(submit(id),{file:sample('video')});
    video(id);
    assert.throws(()=>run('amend',{id,fix:'remove a ring',confirm:true}),/redo/);
    const redo=()=>run('redo',{id,authorized:true,reason:'no ring on screen left'});
    if(withMusic){
      const ref=submit(id);
      assert.throws(redo,/pending|original|completed/);
      receive(ref,{file:sample('video',6,true)});
    }
    const old=info(id);
    assert.equal(redo().stage,'video');
    assert.ok(!info(id).awaitDelivery);
    assert.throws(()=>run('deliver',{id,played:true}),/playback/);
    const p=packet(id);
    assert.equal(p.assets[0].hash,old.guide.hash);
    assert.ok(!p.assets.some(a=>a.hash===old.video.hash||a.hash===old.music?.hash));
    assert.equal(info(id).retry,false);
    assert.equal(video(id).stage,'music');
    assert.notEqual(packet(id).assets[0].hash,old.video.hash);
  }
});

test('retake: music cannot send the selected take with a visual rewrite or a stale video file',t=>{
  const {login,ready,order,run,info,receive,submit,video,sample,packet,path}=fixture(t);
  login();ready();
  const id=order();
  receive(submit(id),{file:sample('video')});
  video(id);
  receive(submit(id),{file:sample('video',6,false)});
  const resume={id,authorized:true,newRound:true,fix:'remove the ring'};
  assert.throws(()=>run('resume',resume),/audio only/);
  run('resume',{...resume,audioOnly:true});
  assert.doesNotMatch(packet(id).body,/remove the ring/);
  const other=order();
  receive(submit(other),{file:sample('video')});
  video(other);
  const file=path('workspace/state.json');
  const state=JSON.parse(fs.readFileSync(file,'utf8'));
  state.jobs[0].video=info(other).video;
  fs.writeFileSync(file,JSON.stringify(state));
  assert.throws(()=>packet(id),/current performance/);
});

test('retake: a newly discovered detail survives a different defect on the next attempt',t=>{
  const {login,ready,order,receive,submit,sample,packet}=fixture(t);
  login();ready();
  const id=order();
  receive(submit(id),{file:sample('video')});
  const checks={face:'pass',limbs:'pass'};
  const reason='画面左侧的手全程无戒指';
  receive(submit(id),{...checks,requirements:'fail',file:sample('video'),reason});
  assert.equal(packet(id).checkRequirements,true);
  receive(submit(id),{...checks,limbs:'fail',requirements:'pass',file:sample('video'),reason:'手腕自然'});
  const p=packet(id);
  assert.ok(p.body.includes(reason));
  assert.match(p.body,/手腕自然/);
  const ref=submit(id), file=sample('video');
  assert.throws(()=>receive(ref,{...checks,file}),/requirements/);
  assert.equal(receive(ref,{...checks,file,requirements:'pass'}).stage,'music');
});

test('retake: a pending detail cannot disappear during rechecking of the same file',t=>{
  const {login,ready,order,receive,submit,sample}=fixture(t);
  login();ready();
  const id=order();
  receive(submit(id),{file:sample('video')});
  const ref=submit(id), data={face:'pass',limbs:'pass',file:sample('video')};
  assert.equal(receive(ref,{...data,requirements:'unknown',reason:'ring hidden'}).status,'requirements');
  assert.throws(()=>receive(ref,data),/requirements/);
  assert.equal(receive(ref,{...data,face:'unknown',reason:'face hidden'}).status,'identity');
  assert.throws(()=>receive(ref,data),/requirements/);
  assert.equal(receive(ref,{...data,requirements:'pass'}).stage,'music');
});

test('retake: later requests add to the confirmed details unless the user replaces them',t=>{
  const {login,ready,order,run,receive,submit,video,sample,packet}=fixture(t);
  login();ready();
  const id=order();
  receive(submit(id),{file:sample('video')});
  const redo=(reason,extra={})=>{
    video(id);
    run('sound',{id,silent:true,confirm:true});
    run('deliver',{id,played:true});
    run('redo',{id,authorized:true,reason,...extra});
    return packet(id).body;
  };
  redo('screen left bare');
  const second=redo('keep the right ring');
  assert.match(second,/screen left bare/);
  assert.match(second,/keep the right ring/);
  const changed=redo('both hands bare',{replaceRequirements:true});
  assert.match(changed,/both hands bare/);
  assert.doesNotMatch(changed,/keep the right ring/);
});

test('retake: selecting a prior result blocks guide, outfit and soundtrack submissions too',t=>{
  const {login,ready,order,run,receive,submit,video,sample,packet,inputs,info}=fixture(t);
  login();ready();
  const id=order({reviewLook:true});
  function check(){
    const p=packet(id);
    for(const changes of [{mode:'edit'},{selectedResult:'previous'},{mode:undefined},{labels:undefined}])
      assert.throws(()=>run('arm',{...inputs(p),...changes}),/new generation|labels/i);
    assert.equal(info(id).attempt,0);
  }
  check();
  receive(submit(id),{file:sample()});
  run('decide',{id,accept:true});
  check();
  receive(submit(id),{file:sample('video')});
  video(id);
  check();
});

test('setup requires an empty side chat, explicit consent and the current attachment echo', t => {
  const {run, create, connect, read, login} = fixture(t);
  for (const op of ['hello', '你好']) {
    const r = run(op);
    assert.match(r.welcome, op === 'hello' ? /Welcome/ : /欢迎/);
    assert.equal(r.setup, r.env.ok ? 'browsers' : 'dependencies');
    assert.deepEqual(r.next, []);
  }
  assert.throws(() => create('A01'), /verify/);
  assert.throws(() => run('connect', {...connect, thread:'main'}), /side chat/);
  assert.throws(() => run('connect', {...connect, cleared:false}), /draft/);
  const first = run('connect', connect);
  const verify = {thread:first.thread, echo:read(first.probe).trim()};
  assert.throws(() => run('verify', verify), /authorized/);
  run('connect', {...connect, thread:'other-test'});
  assert.throws(() => run('verify', {...verify, authorized:true}), /authorized/);
  assert.equal(login().attachmentVerified, true);
  assert.equal(run('status').language, 'en');
});

test('one portrait approval gates ten distinct daily images, including partial receipts', t => {
  const {run, login, create, profile, approve, request, packet, submit, receive, images, info} = fixture(t);
  login();
  create('A01');
  assert.throws(() => request('A01', 'daily', {ten:true}), /Approve/);
  const portrait = request('A01', 'portrait');
  assert.deepEqual(packet(portrait).assets, []);
  receive(submit(portrait), {files:images(1)});
  assert.throws(() => run('approve', {character:'A01', hash:'wrong', confirm:true}), /portrait/);
  approve('A01');
  assert.throws(() => request('A01', 'daily'), /ten/);
  const id = request('A01', 'daily', {ten:true});
  assert.throws(() => create('A01', {revise:true}), /request/);
  const ref = submit(id);
  const files = images(10);
  assert.throws(() => receive(ref, {files:[files[0], files[0]]}), /Duplicate/);
  assert.equal(receive(ref, {files:files.slice(0, 4), moreComing:true}).remaining, 6);
  assert.equal(profile('A01').ready, false);
  assert.throws(() => receive(ref, {files:files.slice(3)}), /number/);
  assert.equal(receive(ref, {files:files.slice(4)}).status, 'done');
  assert.equal(info(id).history[0].received.length, 10);
  assert.equal(profile('A01').ready, true);
  const beauty = submit(request('A01', 'beauty', {ten:true}));
  assert.throws(() => receive(beauty, {files}), /already used/);
  receive(beauty, {files:images(10)});
  assert.equal(profile('A01').beauty.length, 10);
  assert.equal(profile('A01').daily.length, 10);
});

test('restarting a cancelled partial batch requests only the missing daily images', t => {
  const {run, login, create, approve, request, packet, submit, receive, sample, images, profile} = fixture(t);
  login();
  create('A01', {face:sample()});
  approve('A01');
  const first = request('A01', 'daily', {ten:true});
  const partial = images(4);
  assert.equal(receive(submit(first), {files:partial}).status, 'waiting');
  run('cancel', {id:first, confirm:true});
  const second = request('A01', 'daily', {ten:true});
  assert.match(packet(second).body, /6 张/);
  const ref = submit(second);
  assert.throws(() => receive(ref, {files:partial}), /Duplicate|already used/);
  assert.equal(receive(ref, {files:images(6)}).status, 'done');
  assert.equal(profile('A01').daily.length, 10);
  assert.equal(profile('A01').ready, true);
});

test('separate characters keep distinct scenes, references and frozen identity versions', t => {
  const {run, login, ready, create, request, sample, profile, submit, receive, order, packet, info} = fixture(t);
  login();
  ready('A01');
  const room = {name:'Room', details:'window on the left'};
  receive(submit(request('A01', 'scene', room)), {files:[sample()]});
  assert.throws(() => request('A01', 'scene', room), /exists/);
  ready('B02');
  const brief = {setting:'custom', scene:room.name, reviewLook:true};
  assert.throws(() => order(brief), /Scene missing/);
  run('select', {character:'A01'});
  const id = order(brief, {body:[0], daily:[1, 2]});
  const original = profile('A01');
  create('A01', {revise:true, face:sample()});
  run('select', {character:'B02'});
  const p = packet(id);
  assert.equal(p.lane, 'person-A01');
  assert.deepEqual(p.assets.map(a => a.role), ['face', 'body', 'scene', 'daily', 'daily']);
  assert.equal(p.assets[0].hash, original.face.hash);
  assert.equal(p.assets[1].part, 'hands');
  assert.match(p.body, /window on the left/);
  assert.doesNotMatch(p.body, /B02/);
  assert.equal(info(id).version, 1);
  assert.equal(profile('A01').version, 2);
  assert.equal(profile('A01').ready, false);
});

test('three active jobs, no hidden fourth order, and only one outstanding submission per side chat', t => {
  const {run, login, ready, orderData, packet, inputs, submit, receive, sample} = fixture(t);
  login();
  ready();
  const jobs = [1, 2, 3, 4].map(n => orderData({}, {title:'Clip ' + n}));
  const batch = run('order', {jobs});
  assert.equal(batch.slots, 0);
  assert.deepEqual(batch.unaccepted, ['Clip 4']);
  assert.equal(run('status').jobs.length, 3);
  const [a, b, c] = batch.accepted.map(job => job.id);
  const ref = submit(a);
  assert.throws(() => run('arm', inputs(packet(b))), /busy/);
  assert.throws(() => run('cancel', {id:a, confirm:true}), /outstanding/);
  receive(ref, {file:sample('video')});
  assert.equal(submit(a).thread, 'test-video');
  assert.equal(submit(b).thread, 'test-guide');
  run('cancel', {id:c, confirm:true});
  assert.equal(run('status').slots, 1);
  assert.equal(run('status').jobs.length, 3);
});

test('global three-submission cap includes uncertain library requests on different lanes', t => {
  const {run, login, create, request, packet, inputs} = fixture(t);
  login();
  const drafts = ['A01', 'B02', 'C03', 'D04'].map(character => {
    create(character);
    return inputs(packet(request(character, 'portrait')));
  });
  for (const draft of drafts.slice(0, 3)) run('arm', draft);
  assert.throws(() => run('arm', drafts[3]), /three/);
  run('receipt', {...drafts[0], notSent:true, evidence:'empty history'});
  assert.equal(run('arm', drafts[3]).clickOnce, true);
});

test('lost confirmation freezes a draft until the original submission is reconciled', t => {
  const {run, login, ready, order, packet, inputs, info, submit, receive, sample} = fixture(t);
  login();
  ready();
  const id = order();
  const draft = inputs(packet(id));
  for (const patch of [{authorized:false}, {clean:false}, {thread:'main'}, {seal:'stale'}, {names:[]}, {body:'edited'}]) {
    assert.throws(() => run('arm', {...draft, ...patch}));
  }
  assert.equal(info(id).history.length, 0);
  run('arm', draft);
  assert.equal(run('refresh').next[0].status, 'uncertain');
  assert.throws(() => run('arm', draft), /uncertain/);
  assert.throws(() => run('resume', {id, authorized:true}), /original/);
  assert.throws(() => run('receipt', {id, thread:draft.thread, notSent:true}), /proof/);
  run('receipt', {id, thread:draft.thread, notSent:true, evidence:'empty history'});
  assert.equal(info(id).attempt, 0);
  const ref = submit(id);
  assert.throws(() => receive({...ref, receipt:'different'}, {file:sample('video')}), /receipt/);
  assert.equal(receive(ref, {file:sample('video')}).stage, 'video');
});

test('look approval precedes guide review, then one verified final and individual archival', t => {
  const {run, login, ready, order, packet, submit, receive, sample, video, info, path, read} = fixture(t);
  login();
  ready();
  const id = order({outfit:'custom', outfitText:'blue jacket', reviewLook:true, reviewGuide:true});
  assert.equal(info(id).stage, 'look');
  const rejected = sample();
  assert.equal(receive(submit(id), {file:rejected}).status, 'review');
  assert.throws(() => run('pack', {id}), /review/);
  const discarded = info(id).look.path;
  run('decide', {id, accept:false, reason:'grey jacket', discard:true});
  assert.ok(fs.existsSync(path(discarded)));
  assert.throws(() => run('cleanup', {id, confirm:true}), /Delivery/);
  const retry = submit(id);
  assert.throws(() => receive(retry, {file:rejected}), /Rejected/);
  receive(retry, {file:sample()});
  assert.equal(run('decide', {id, accept:true}).stage, 'guide');
  const guide = packet(id);
  assert.deepEqual(guide.assets.map(a => a.role), ['source']);
  assert.match(guide.body, /5–8s → 3–6s/);
  assert.equal(receive(submit(id), {file:sample('video')}).status, 'review');
  assert.equal(run('decide', {id, accept:true}).stage, 'video');
  const live = packet(id);
  assert.deepEqual(live.assets.map(a => a.role), ['guide', 'face', 'daily', 'look']);
  assert.match(live.body, /不作首帧/);
  assert.equal(video(id).stage, 'music');
  assert.deepEqual(packet(id).assets.map(a => a.role), ['video', 'source']);
  const music = sample('video', 6, true);
  assert.equal(receive(submit(id), {file:music}).awaitDelivery, true);
  assert.throws(() => run('deliver', {id}), /playback/);
  const delivery = run('deliver', {id, played:true, lesson:'fixed camera'});
  assert.equal(delivery.offerScene, true);
  assert.equal(delivery.slots, 3);
  assert.equal(read(delivery.final), read(music));
  assert.equal(run('show')[0].guide, delivery.guide);
  assert.equal(run('lessons', {query:'fixed camera'})[0].job, id);
  assert.deepEqual(run('status').pendingArchive, [id]);
  assert.throws(() => run('archive', {id}), /Ask/);
  const archive = {id, authorized:true};
  const {receipts} = run('archive', archive);
  assert.equal(receipts.length, 5);
  assert.throws(() => run('archive', {...archive, readback:receipts}), /individual/);
  assert.throws(() => run('archive', {...archive, individual:true, readback:receipts.slice(1)}), /individual/);
  run('archive', {...archive, individual:true, readback:receipts});
  assert.deepEqual(run('status').pendingArchive, []);
  assert.deepEqual(run('cleanup', {id, confirm:true}).removed, [discarded]);
  assert.deepEqual(run('cleanup', {id, confirm:true}).removed, []);
  assert.equal(fs.existsSync(path(discarded)), false);
  assert.ok(fs.existsSync(path(rejected)));
  assert.equal(read(delivery.final), read(music));
  assert.throws(() => order({}, {reuseLook:id}), /approval/);
  assert.throws(()=>order({setting:'random'}, {reuseLook:id,consent:true}),/random styling/);
  const second = order({setting:'auto'}, {reuseLook:id, consent:true});
  assert.equal(info(second).look.hash, info(id).look.hash);
  assert.equal(info(second).stage, 'guide');
});

test('first attempt plus two retries covers both blocked prompts and rejected outputs', t => {
  const {run, login, ready, order, submit, receive, packet, info, sample} = fixture(t);
  login();
  ready();
  const id = order();
  const source = packet(id).assets[0].hash;
  for (let n = 1; n <= 3; n++) {
    const p = packet(id);
    assert.deepEqual(p.assets.map(a => a.hash), [source]);
    const response = run('result',{...submit(id),blocked:true, reason:'revise scene ' + n});
    assert.equal(response.attempt, n);
    assert.equal(response.status, n < 3 ? 'ready' : 'paused');
  }
  assert.throws(() => run('pack', {id}), /paused/);
  const resume = {id, authorized:true, fix:'new explicit instructions'};
  assert.throws(() => run('resume', resume), /Limit/);
  run('resume', {...resume, newRound:true});
  assert.equal(info(id).attempt, 0);
  receive(submit(id), {file:sample('video')});
  const first = submit(id);
  assert.throws(()=>receive(first,{face:'unknown',reason:'obscured'}),/file/);
  assert.equal(receive(first, {face:'unknown', file:sample('video'), reason:'obscured'}).status, 'identity');
  assert.throws(()=>run('pack',{id}),/identity/);
  assert.throws(()=>receive({...first,receipt:'wrong'},{face:'pass',limbs:'pass'}),/Wrong receipt/);
  assert.equal(receive(first, {face:'fail', limbs:'pass', reason:'identity mismatch'}).status, 'ready');
  assert.equal(receive(submit(id), {face:'pass', limbs:'fail', file:sample('video'), reason:'hand overlap'}).status, 'ready');
  const last = receive(submit(id), {face:'fail', limbs:'fail', file:sample('video'), reason:'identity mismatch'});
  assert.equal(last.status, 'paused');
  assert.equal(last.attempt, 3);
  assert.throws(() => run('pack', {id}), /paused/);
});

test('order, reload, guide, performance, retry and audio respect a trimmed two-shot plan', t=>{
  const {login,ready,order,run,packet,submit,receive,sample,info,inputs}=fixture(t);
  login();ready();
  const analysis={ranges:[[1,4],[5,8]],shots:[
    {start:1,end:4,framing:'上半身',camera:'窗沿固定',action:'抬手挡脸',parts:['head','arms','hands'],expression:'抬眼'},
    {start:5,end:8,framing:'手部',camera:'俯视',action:'放下手',parts:['hands'],transition:'遮挡时切换',
      beats:[{start:5.5,end:6.75,action:'落在桌沿'}]}
  ]};
  const bad=structuredClone(analysis);
  bad.shots[0].end=6;
  assert.throws(()=>order({},{analysis:bad}),/Shot/);
  assert.equal(run('status').slots,3);
  const id=order({},{analysis});
  const guide=packet(id);
  assert.deepEqual(guide.assets.map(a=>a.role),['source']);
  assert.match(guide.body,/720 × 1280.*目标时长 6 秒/);
  assert.doesNotMatch(guide.body,/抬眼|Example/);
  assert.match(guide.body,/3\.5–4\.75s/);
  receive(submit(id),{file:sample('video')});
  const live=packet(id);
  assert.deepEqual(live.assets.map(a=>a.part??a.role),['guide','face','faceSide','arms','hands','daily']);
  assert.match(live.body,/抬眼/);
  assert.match(live.body,/3\.5–4\.75s/);
  assert.doesNotMatch(live.body,/5–8s|白模|人偶/);
  const labels=live.assets.map((a,i)=>i?'图片 '+i:'视频 1');
  const changed=run('pack',{id,labels});
  assert.notEqual(live.seal,changed.seal);
  assert.throws(()=>run('arm',{...inputs(live),labels}),/latest packet/);
  receive(submit(id),{face:'pass',limbs:'fail',file:sample('video'),reason:'肘部连续'});
  const retry=packet(id);
  assert.deepEqual(retry.assets,live.assets);
  assert.match(retry.body,/3\.5–4\.75s/);
  receive(submit(id),{face:'pass',limbs:'pass',file:sample('video')});
  assert.equal(info(id).stage,'music');
  assert.match(packet(id).body,/5–8s → 3–6s/);
  assert.doesNotMatch(packet(id).body,/落在桌沿|手部|抬眼/);
});

test('explicit reference selection wins, unwanted clothing and room inputs never reach the packet', t=>{
  const {login,ready,order,packet,run,submit,receive,sample}=fixture(t);
  login();ready();
  const analysis={shots:[{start:0,end:8,action:'抬手',framing:'近景',camera:'静止',parts:['hands']}]};
  assert.throws(()=>order({outfit:'random'},{outfits:[sample()]}),/custom outfit/);
  assert.throws(()=>order({setting:'random'},{rooms:[sample()]}),/custom setting/);
  const id=order({reviewLook:true},{analysis,body:[],daily:[]});
  assert.deepEqual(packet(id).assets.map(a=>a.role),['face']);
  receive(submit(id),{file:sample()});
  run('decide',{id,accept:true});
  assert.throws(()=>order({setting:'custom',settingText:'different room'},{reuseLook:id,consent:true}),/styling/);
  const automatic=order({reviewLook:true},{analysis});
  assert.deepEqual(packet(automatic).assets.map(a=>a.part??a.role),['face','hands','daily']);
});

test('a portrait supplied later preserves draft references and still needs approval', t=>{
  const {login,create,profile,sample,run,request}=fixture(t);
  login();
  create('A01',{body:[{part:'arms',file:sample()}]});
  const data={character:'A01',role:'face',confirm:true,files:[sample()]};
  const id=request('A01','portrait');
  assert.throws(()=>run('add',data),/pending portrait/);
  run('cancel',{id,confirm:true});
  const r=run('add',data);
  assert.equal(r.approved,false);
  assert.equal(profile('A01').body[0].part,'arms');
  assert.throws(()=>run('add',data),/draft/);
  assert.ok(!run('approve',{character:'A01',confirm:true,hash:r.face.hash}).bodyMissing.includes('arms'));
});

test('confirmed blocks without a receipt use the same three attempts and require evidence', t=>{
  const {login,create,request,run,packet,inputs}=fixture(t);
  login();create('A01');
  const id=request('A01','portrait',{retry:true});
  for(let i=1;i<=3;++i){
    const p=packet(id);
    run('arm',inputs(p));
    const d={id,thread:p.thread,blocked:true,reason:'compliant change'};
    assert.throws(()=>run('receipt',d),/confirmed block/);
    const r=run('receipt',{...d,evidence:'observed refusal for this attempt'});
    assert.equal(r.attempt,i);
    assert.equal(r.status,i<3?'ready':'paused');
  }
});

test('a supplied guide skips generation and requires a source before any regeneration', t => {
  const {run, login, ready, order, sample, receive, info, video} = fixture(t);
  login();
  ready();
  const supplied = () => ({source:undefined, guide:sample('video'),
    analysis:{framing:'full', timeline:'walk', camera:'pan', keep:'all'}});
  const id = order({reviewGuide:true}, supplied());
  assert.equal(info(id).status, 'check');
  assert.equal(receive({id}, {}).status, 'review');
  assert.equal(run('decide', {id, accept:false, reason:'unclear hands'}).status, 'paused');
  assert.throws(() => run('resume', {id, authorized:true, fix:'choose new source'}), /source/);
  const second = order({}, supplied());
  assert.equal(receive({id:second}, {}).stage, 'video');
  const actual = sample('video');
  assert.equal(video(second, actual).status, 'waiting');
  assert.throws(() => run('deliver', {id:second, played:true}), /playback/);
  run('sound', {id:second, silent:true, confirm:true});
  const done = run('deliver', {id:second, played:true});
  assert.equal(done.source, undefined);
  assert.equal(info(second).final.hash, info(second).video.hash);
});

test('audit: a pending identity review owns its clip across jobs and restarts',t=>{
  const {login,ready,order,submit,receive,sample,path,info}=fixture(t);
  login();
  ready('A01');
  const a=order();
  receive(submit(a),{file:sample('video')});
  const original=submit(a), file=sample('video'), copy=sample('video');
  fs.copyFileSync(path(file),path(copy));
  assert.equal(receive(original,{file,face:'unknown',reason:'face partly covered'}).status,'identity');
  ready('B02');
  const b=order();
  receive(submit(b),{file:sample('video')});
  const other=submit(b), checks={face:'pass',limbs:'pass'};
  assert.throws(()=>receive(other,{...checks,file:copy}),/another job/);
  assert.throws(()=>receive(original,{...checks,file:sample('video')}),/same file/);
  assert.equal(info(a).status,'identity');
  assert.equal(info(b).status,'submitted');
  assert.equal(receive(original,{...checks,file:copy}).stage,'music');
  assert.equal(receive(other,{...checks,file:sample('video')}).stage,'music');
});

test('audit: the original is never a generated performance even at identical duration',t=>{
  const {login,ready,order,submit,receive,sample,info,path}=fixture(t);
  login();ready();
  const source=sample('video',6), file=sample('video',6);
  fs.copyFileSync(path(source),path(file));
  const id=order({},{source,analysis:{framing:'wide',timeline:'turn',camera:'fixed',ranges:[[0,6]]}});
  receive(submit(id),{file:sample('video')});
  const ref=submit(id), checks={face:'pass',limbs:'pass'};
  assert.throws(()=>receive(ref,{...checks,file}),/input/);
  assert.equal(info(id).status,'submitted');
  assert.equal(receive(ref,{...checks,file:sample('video')}).stage,'music');
});

test('audit: rejected files cannot become new results after automatic retries',t=>{
  const {login,ready,order,submit,receive,sample,info}=fixture(t);
  login();ready();
  const id=order(), bad=sample('video');
  receive(submit(id),{verdict:'fail',file:bad,reason:'wrong motion'});
  assert.equal(info(id).history.at(-1).output,undefined);
  const second=submit(id);
  assert.throws(()=>receive(second,{file:bad}),/Rejected/);
  receive(second,{file:sample('video')});
  const file=sample('video');
  receive(submit(id),{face:'fail',limbs:'pass',file,reason:'different face'});
  const next=submit(id);
  assert.throws(()=>receive(next,{file,face:'pass',limbs:'pass'}),/Rejected/);
  assert.equal(receive(next,{file:sample('video'),face:'pass',limbs:'pass'}).stage,'music');
});

test('audit: contradictory receipts do not unlock a second attempt',t=>{
  const {login,ready,order,run,packet,inputs,info}=fixture(t);
  login();ready();
  const id=order({retry:false}), p=packet(id);
  run('arm',inputs(p));
  const data={id,thread:p.thread,notSent:true,evidence:'empty history'};
  for(const patch of [{receipt:'already-submitted'},{blocked:true},{notSent:'true',receipt:'another'}]){
    assert.throws(()=>run('receipt',{...data,...patch}),/receipt|conflict|blocked/i);
    assert.equal(info(id).status,'uncertain');
    assert.equal(info(id).attempt,1);
    assert.throws(()=>run('pack',{id}),/uncertain/);
  }
  assert.equal(run('receipt',{id,thread:p.thread,receipt:'real-receipt'}).status,'submitted');
});

test('audit: imported makeup images cannot count toward the ten daily photos',t=>{
  const {login,create,approve,run,sample,images,request,submit,receive,profile}=fixture(t);
  login();
  create('A01',{face:sample()});
  approve('A01');
  const makeup=images(8);
  run('add',{role:'beauty',files:makeup,confirm:true});
  const ref=submit(request('A01','daily',{ten:true}));
  assert.throws(()=>receive(ref,{files:[...makeup,...images(2)]}),/Duplicate|already used/);
  assert.equal(profile('A01').daily.length,0);
  assert.equal(profile('A01').ready,false);
  receive(ref,{files:images(10)});
  assert.equal(profile('A01').ready,true);
});

test('audit: validate the future video prompt before placing a guide order',t=>{
  const {login,ready,run,raw,orderData}=fixture(t);
  login();ready();
  const formId=run('brief').formId;
  for(const notes of ['请制作动态白模','见workspace/inbox/photo.png','@Image1']){
    assert.throws(()=>raw('order',{formId,...orderData({notes})}),/白模|路径|标签/);
    assert.equal(run('status').slots,3);
  }
  const data=orderData();
  data.analysis.expression='请生成白模';
  assert.throws(()=>raw('order',{formId,...data}),/白模/);
  assert.equal(raw('order',{formId,...orderData()}).accepted.length,1);
});

test('audit: a revised look replaces the old clothing and keeps the chosen room',t=>{
  const {login,ready,run,order,packet,submit,receive,sample}=fixture(t);
  login();ready();
  const blue=sample();
  const id=order({outfit:'custom',outfitText:'蓝外套',setting:'custom',reviewLook:true},
    {outfits:[blue],rooms:[sample()]});
  const prior=packet(id).assets;
  const hash=role=>prior.find(a=>a.role===role).hash;
  receive(submit(id),{file:sample()});
  run('decide',{id,accept:false,reason:'改成灰外套',changes:{outfitText:'灰外套',outfits:[sample()]}});
  function check(){
    const {assets,body}=packet(id);
    assert.doesNotMatch(body,/蓝外套/);
    assert.match(body,/灰外套/);
    assert.notEqual(assets.find(a=>a.role==='outfit').hash,hash('outfit'));
    assert.equal(assets.find(a=>a.role==='scene').hash,hash('scene'));
  }
  check();
  const ref=submit(id);
  assert.throws(()=>receive(ref,{file:blue}),/previous input/);
  receive(ref,{file:sample()});
  run('decide',{id,accept:true});
  receive(submit(id),{file:sample('video')});
  check();
});

test('audit: legacy free-text corrections cannot revive old styling in the video',t=>{
  const {login,ready,run,order,packet,submit,receive,sample}=fixture(t);
  login();ready();
  const id=order({outfit:'custom',outfitText:'blue jacket',reviewLook:true},{outfits:[sample()]});
  receive(submit(id),{file:sample()});
  run('decide',{id,accept:false,reason:'grey jacket'});
  receive(submit(id),{file:sample()});
  run('decide',{id,accept:true});
  receive(submit(id),{file:sample('video')});
  const {body,assets}=packet(id);
  assert.doesNotMatch(body,/blue jacket/);
  assert.match(body,/grey jacket/);
  assert.ok(!assets.some(a=>a.role==='outfit'));
});

test('audit: older mixed photo libraries retain their files but only request missing daily photos',t=>{
  const {login,ready,run,images,profile,request,packet,submit,receive,order,path}=fixture(t);
  login();ready();
  run('add',{role:'beauty',files:images(8),confirm:true});
  const file=path('workspace/state.json');
  const state=JSON.parse(fs.readFileSync(file,'utf8'));
  const c=state.characters[0];
  c.daily=[...c.beauty.map(a=>({...a,role:'daily'})),...c.daily.slice(0,2)];
  fs.writeFileSync(file,JSON.stringify(state));
  assert.equal(run('body').dailyNeeded,8);
  assert.equal(profile('A01').ready,false);
  const id=request('A01','daily',{ten:true});
  assert.match(packet(id).body,/8 张/);
  receive(submit(id),{files:images(8)});
  assert.equal(run('body').dailyNeeded,0);
  assert.equal(profile('A01').daily.length,18);
  assert.throws(()=>order({},{daily:[0]}),/distinct everyday/);
  const look=packet(order({reviewLook:true}));
  assert.equal(look.assets.find(x=>x.role==='daily').hash,c.daily[8].hash);
});

test('audit: preview revisions respect a manual stop and invalidate only replaced inputs',t=>{
  const {login,ready,run,order,packet,submit,receive,sample,info,inputs}=fixture(t);
  login();ready();
  const id=order({reviewLook:true,retry:false,outfit:'custom',outfitText:'blue jacket'},
    {outfits:[sample()]});
  const before=packet(id);
  receive(submit(id),{file:sample()});
  assert.throws(()=>run('decide',{id,accept:true,changes:{outfitText:'grey jacket'}}),/rejected/);
  run('decide',{id,accept:false,reason:'hand position',keepStyle:true});
  assert.equal(info(id).status,'paused');
  assert.equal(info(id).references.find(r=>r.role==='outfit').hash,before.assets.find(a=>a.role==='outfit').hash);
  const changes={outfitText:'grey jacket'};
  assert.throws(()=>run('resume',{id,authorized:true,fix:'grey jacket',changes}),/Limit/);
  run('resume',{id,authorized:true,fix:'grey jacket',changes,newRound:true});
  const grey=packet(id);
  assert.ok(!grey.assets.some(a=>a.role==='outfit'));
  run('amend',{id,confirm:true,changes:{outfitText:'red jacket'}});
  assert.throws(()=>run('arm',inputs(grey)),/latest packet/);
  assert.doesNotMatch(packet(id).body,/grey|blue/);
  assert.match(packet(id).body,/red jacket/);
  assert.equal(info(id).attempt,0);
  const ref=submit(id);
  assert.throws(()=>run('amend',{id,confirm:true,changes:{notes:'late'}}),/unsent draft/);
  receive(ref,{file:sample()});
  run('decide',{id,accept:true});
  assert.throws(()=>run('amend',{id,confirm:true,changes:{outfitText:'green'}}),/confirmed look/);
});

test('audit: repair an older video brief in place without replacing the guide or its receipt',t=>{
  const {login,ready,run,order,packet,submit,receive,sample,info,path}=fixture(t);
  login();ready();
  const id=order();
  receive(submit(id),{file:sample('video')});
  const file=path('workspace/state.json');
  const state=JSON.parse(fs.readFileSync(file,'utf8'));
  state.jobs[0].brief.notes='制作白模';
  fs.writeFileSync(file,JSON.stringify(state));
  assert.throws(()=>packet(id),/白模/);
  const amend=changes=>run('amend',{id,confirm:true,changes});
  assert.throws(()=>amend({notes:'参考workspace/private/notes.txt'}),/路径/);
  assert.throws(()=>amend({retry:true}),/editable/);
  assert.equal(info(id).brief.notes,'制作白模');
  amend({notes:'窗边侧光'});
  assert.match(packet(id).body,/窗边侧光/);
  assert.deepEqual(info(id).history,state.jobs[0].history);
  assert.equal(info(id).guide.hash,state.jobs[0].guide.hash);
});

test('audit: a bad correction never removes an approved delivery or a pending guide review',t=>{
  const {login,ready,run,order,submit,receive,sample,video,info}=fixture(t);
  login();ready();
  const id=order({reviewGuide:true});
  receive(submit(id),{file:sample('video')});
  assert.throws(()=>run('decide',{id,accept:false,reason:'图在workspace/shared/shot.jpg'}),/路径/);
  assert.equal(info(id).status,'review');
  run('decide',{id,accept:true});
  video(id);
  run('sound',{id,silent:true,confirm:true});
  const delivered=run('deliver',{id,played:true});
  assert.throws(()=>run('redo',{id,authorized:true,reason:'生成白模'}),/白模/);
  assert.equal(info(id).final.path,delivered.final);
  assert.equal(info(id).status,'done');
});

test('audit: refresh can recover a stale dashboard before browser setup',t=>{
  const {run,path,read}=fixture(t);
  const file=path('workspace/dashboard.js');
  fs.mkdirSync(file,{recursive:true});
  const form=run('brief');
  assert.match(form.dashboardWarning,/refresh/);
  fs.rmdirSync(file);
  assert.deepEqual(run('refresh').openForms,[form.formId]);
  assert.match(read('workspace/dashboard.js'),/window.EZAI/);
});

test('audit: only a valid existing guide can be reused in a new order',t=>{
  const {login,ready,order,receive,submit,sample}=fixture(t);
  login();ready();
  const id=order(), rejected=sample('video'), guide=sample('video');
  receive(submit(id),{verdict:'fail',file:rejected,reason:'wrong framing'});
  assert.throws(()=>order({},{guide:rejected}),/Rejected/);
  assert.throws(()=>order({},{guide,source:guide}),/must differ/);
  receive(submit(id),{file:guide});
  const file=sample('video');
  receive(submit(id),{face:'unknown',file,reason:'blurred'});
  assert.throws(()=>order({},{guide:file}),/unresolved/);
  const second=order({},{guide});
  assert.throws(()=>receive({id:second,receipt:'other-order'},{file}),/supplied guide/);
  assert.equal(receive({id:second},{}).stage,'video');
});

test('audit: invalid status flags and blank attachment labels cannot change the submission',t=>{
  const {login,ready,order,packet,inputs,run,submit,receive,sample,info}=fixture(t);
  login();ready();
  const id=order();
  assert.throws(()=>run('arm',{...inputs(packet(id)),labels:[null]}),/label/);
  const ref=submit(id), file=sample('video');
  for(const patch of [{blocked:'false'},{failed:true,blocked:true},{stop:'false'},{blocked:true}]){
    assert.throws(()=>receive(ref,{...patch,file,reason:'test'}),/flag|conflict/i);
    assert.equal(info(id).status,'submitted');
  }
  assert.equal(receive(ref,{file}).stage,'video');
});

test('a returned clip cannot be confused with input media or another job output', t => {
  const {login, ready, order, sample, submit, receive, info, video} = fixture(t);
  login();
  ready();
  const a = order();
  const guide = sample('video');
  const oldVideo = sample('video');
  receive(submit(a), {file:guide});
  video(a, oldVideo);
  const b = order();
  const ref = submit(b);
  assert.throws(() => receive(ref, {file:info(b).source.path}), /input/);
  assert.throws(() => receive(ref, {file:guide}), /another job/);
  receive(ref, {file:sample('video')});
  const live = submit(b);
  const checks = {face:'pass', limbs:'pass'};
  assert.throws(() => receive(live, {...checks, file:oldVideo}), /another job/);
  assert.equal(receive(live, {...checks, file:sample('video')}).stage, 'music');
});

test('duration and soundtrack checks prevent premature delivery and release the video lane', t => {
  const {run, login, ready, order, sample, submit, receive, video, packet, info} = fixture(t);
  login();
  ready();
  const id = order();
  const short = () => sample('video', 1, true);
  assert.match(receive(submit(id), {file:short()}).reason, /Duration/);
  receive(submit(id), {file:sample('video')});
  const wrongClip = video(id, short());
  assert.match(wrongClip.reason, /Duration/);
  assert.equal(wrongClip.status, 'paused');
  run('resume', {id, authorized:true, fix:'match all six seconds of the guide'});
  video(id);
  const mismatch = receive(submit(id), {file:short()});
  assert.equal(mismatch.status, 'paused');
  assert.match(mismatch.reason, /Duration/);
  assert.throws(() => run('deliver', {id, played:true}), /playback/);
  run('sound', {id, file:sample('audio'), confirm:true});
  assert.deepEqual(packet(id).assets.map(a => a.role), ['video', 'audio']);
  const silent = receive(submit(id), {file:sample('video')});
  assert.equal(silent.status, 'paused');
  assert.match(silent.reason, /soundtrack/);
  assert.equal(run('sound', {id, silent:true, confirm:true}).awaitDelivery, true);
  run('deliver', {id, played:true});
  assert.equal(info(id).final.hash, info(id).video.hash);
});

test('without automatic retry, a failed attempt pauses and never submits again on refresh', t => {
  const {run, login, ready, order, submit, receive, info, sample} = fixture(t);
  login();
  ready();
  const id = order({retry:false});
  const failed = receive(submit(id), {verdict:'fail', file:sample('video'), reason:'lost a movement'});
  assert.equal(failed.status, 'paused');
  assert.equal(run('refresh').next[0].status, 'paused');
  assert.equal(info(id).history.length, 1);
  assert.throws(() => run('pack', {id}), /paused/);
});

test('failed imports roll back new files and preserve existing references and original inputs', t => {
  const {run, login, create, ready, orderData, path, sample, read, profile} = fixture(t);
  login();
  const files = () => fs.readdirSync(path('workspace'), {recursive:true, withFileTypes:true})
    .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort();
  const before = files();
  const invalid = sample('audio');
  assert.throws(() => create('A01', {face:invalid}), /wrong media kind/);
  assert.deepEqual(files(), before);
  assert.ok(read(invalid));
  ready();
  const face = profile('A01').face.path;
  const original = read(face);
  const saved = files();
  const first = orderData();
  const second = orderData({}, {analysis:{}});
  assert.throws(() => run('order', {jobs:[first, second]}), /framing/);
  assert.deepEqual(files(), saved);
  assert.equal(run('status').jobs.length, 0);
  assert.equal(read(face), original);
  assert.ok(read(first.source));
  const id = run('order', first).accepted[0].id;
  const stored = run('info', {id}).source.path;
  fs.writeFileSync(path(stored), 'changed');
  assert.throws(() => run('pack', {id}), /changed/);
});
