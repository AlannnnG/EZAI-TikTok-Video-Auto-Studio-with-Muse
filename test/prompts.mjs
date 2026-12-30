import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {checkPromptText,prompt} from '../src/prompts.mjs';
import {bodyPlan, progress, referenceIndices} from '../src/intake.mjs';
import {compileTimeline,shotReferences} from '../src/shots.mjs';

const profile = {name:'测试角色甲', description:'自然卷发，脸型偏圆'};
const brief = {
  outfit:'custom', outfitText:'浅褐色拉链外套', setting:'custom',
  scene:'样板客厅', settingText:'窗下放矮柜', notes:'只靠窗，不倚墙'
};
const analysis = {
  framing:'竖幅，从半身到全身', timeline:'第 2 秒左脚落地',
  camera:'近处花架和远处门框均固定', keep:'原片 1–5 秒 → 成片 0–4 秒',
  expression:'第 3 秒略抬眉', light:'右侧窗光'
};
const task = {id:'DEMO', character:'EX12', profile, brief, analysis};

function assets(...roles) {
  const indexes = {Video:0, Audio:0, Image:0};
  return roles.map(role => {
    const type = ['source','guide','video'].includes(role) ? 'Video' : role === 'audio' ? 'Audio' : 'Image';
    return {role, label:'@'+type+(++indexes[type]), path:'omit-path', hash:'omit-hash'};
  });
}

test('动态白模仅从本轮原片提取运动和保留时段，人物与造型不影响稿件', () => {
  const stage = 'guide';
  const input = {id:task.id, stage, assets:assets('source')};
  const {framing, timeline, camera, keep} = analysis;
  const result = prompt({...task, ...input});
  assert.equal(result, prompt({...input, analysis:{framing,timeline,camera,keep}}));
  for (const fact of [framing,timeline,camera,keep]) assert.ok(result.includes(fact));
  assert.doesNotMatch(result, /omit-|undefined|null/);
  assert.match(result, /静音/);
});

test('真人稿自足，按传入标签顺序引用有效素材，不泄露本地数据或白模制作指令', () => {
  const refs = assets('guide','face','body','outfit','outfit','scene','daily','beauty','look');
  refs[0].label = '@动作片A';
  const data = {...task, stage:'video', assets:refs, history:[{body:'制作动态白模'}]};
  const result = prompt(data);
  const labels = refs.map(ref => ref.label);
  assert.deepEqual(result.match(/@\S+/gu), labels);
  assert.ok(!result.includes(profile.name) && !result.includes(task.character) && !result.includes(task.id));
  for (const fact of [profile.description, brief.outfitText, brief.settingText, brief.scene,
    brief.notes, analysis.timeline, analysis.camera, analysis.expression, analysis.light, analysis.framing]) {
    assert.ok(result.includes(fact), fact);
  }
  assert.doesNotMatch(result, /omit-|白模|人偶|undefined|null/);
  assert.ok(!result.includes(analysis.keep), '不在真人阶段重复执行原片剪裁');
  assert.match(result, /动作视频首帧/);
  assert.match(result, /定妆照.*不作首帧/);
  assert.throws(() => prompt({...data, details:'再生成一条静音动态白模'}), /混入/);
});

test('返修保留原始有效资料和新目标，不继承被否决的结果', () => {
  const data = {...task, stage:'video', assets:assets('guide','face')};
  const fix = '左手始终经过下颌前方';
  const retry = prompt({...data, attempt:2, fix, previous:'失败回件', history:[{output:'已弃片'}]});
  assert.ok(retry.includes(fix));
  assert.ok(retry.includes(analysis.timeline));
  assert.match(retry, /原始输入全新生成/);
  assert.doesNotMatch(retry, /失败回件|已弃片/);
  assert.ok(!prompt(data).includes(fix));
});

test('配乐使用选定画面与单一原音源，复用保留时段，忽略身份和构图', () => {
  for (const sound of ['source','audio']) {
    const data = {stage:'music', id:task.id, assets:assets('video',sound)};
    const result = prompt({...task, ...data});
    assert.equal(result, prompt({...data,analysis:{keep:analysis.keep}}));
    assert.ok(result.includes(analysis.keep));
    assert.match(result, /背景音乐/);
    assert.doesNotMatch(result, /omit-|身份|白模/);
  }
});

test('文字构思与已有角色分别出身份预览，表情参考独立于身体建档', () => {
  const draft = prompt({stage:'portrait',profile});
  assert.ok(draft.includes(profile.description));
  assert.doesNotMatch(draft, /身份母图|@Image/);
  const existing = prompt({stage:'portrait',profile,assets:assets('face')});
  assert.ok(existing.includes('@Image1'));
  assert.doesNotMatch(existing, /设计一个新角色/);
  const body = {stage:'body', assets:assets('face','body')};
  assert.throws(() => prompt(body), /部位/);
  assert.match(prompt({...body,part:'hands'}), /手部参考照/);
  assert.match(prompt({...body,part:'expression',analysis}), /略抬眉/);
  const refs = assets('guide','face','body');
  refs[2].part = 'expression';
  const expression = prompt({stage:'video',assets:refs}).split('\n').find(line => line.includes('@Image2'));
  assert.match(expression, /表情/);
  assert.doesNotMatch(expression, /四肢/);
});

test('头部和全身各自支持完整三视图或分开的正、侧、背照', () => {
  const data = {stage:'body', assets:assets('face')};
  const byPart = part => prompt({...data,part});
  const targets = [
    ['faceFront','头部正面',/正对镜头/], ['faceSide','头部侧面',/严格侧面/],
    ['faceBack','头部背面',/后脑/], ['fullFront','全身正面',/正面直立/],
    ['fullSide','全身侧面',/严格侧面/], ['fullBack','全身背面',/背对镜头/]
  ];
  for (const [part,name,angle] of targets) {
    const result = byPart(part);
    assert.ok(result.includes(name));
    assert.match(result, angle);
    assert.match(result, part.startsWith('face') ? /头顶到肩颈/ : /头顶到脚底/);
    assert.doesNotMatch(result,/三视图|三栏/);
  }
  for (const part of ['headViews','views']) {
    const result = byPart(part);
    assert.match(result,/正面、严格侧面、背面/);
    assert.match(result,part === 'headViews' ? /头部三视图/ : /全身三视图/);
    assert.match(result,part === 'headViews' ? /头顶到肩颈/ : /头顶到脚底/);
    assert.doesNotMatch(result, part === 'headViews' ? /脚底/ : /头顶到肩颈/);
  }
  for (const [oldPart,part] of Object.entries({head:'faceFront',full:'fullFront',side:'fullSide',back:'fullBack'})) {
    assert.equal(byPart(oldPart), byPart(part));
  }
  assert.throws(() => byPart('unknown'), /部位/);
});

test('五个独立局部各自限定拍摄视角、画面边界与检查重点', () => {
  const targets = {
    torso:['躯干','正面平视','颈根','胯部','腰线'],
    arms:['手臂','正面略偏侧','肩峰','手腕','肘尖'],
    hands:['手部','正对双手','腕部','指尖','手背'],
    legs:['腿部','正面平视','胯部','双踝','膝盖'],
    feet:['足部','低机位','脚踝','趾尖','接地']
  };
  for (const [part,checks] of Object.entries(targets)) {
    const result = prompt({stage:'body',part,assets:assets('face')});
    assert.match(result,/独立特写/);
    for (const check of checks) assert.ok(result.includes(check),part + ' ' + check);
    assert.doesNotMatch(result,/三视图|三栏|头顶到脚底/);
  }
});

test('从批准预览到十张生活照，按身体清单逐项出稿，完整主图只抵扣正面', () => {
  for (const front of [false,true]) {
    const c = {name:profile.name, face:{role:'face'}, approved:false, front, body:[], daily:[]};
    assert.deepEqual(bodyPlan(c,'zh').plan, []);
    c.approved = true;
    const plan = bodyPlan(c,'zh').plan;
    const head = front ? ['faceSide','faceBack'] : ['headViews'];
    assert.deepEqual(plan, [...head,'views','torso','arms','hands','legs','feet']);
    const selected = (stage,part) => {
      const indices = referenceIndices(c, stage, part);
      const refs = assets('face',...indices.map(() => 'body'));
      indices.forEach((index,i) => { refs[i+1].part = c.body[index].part; });
      return refs;
    };
    for (const part of plan) {
      assert.equal(progress(c).bodyReady, false);
      const result = prompt({stage:'body',part,assets:selected('body',part)});
      assert.ok(result.includes('@Image1'));
      assert.doesNotMatch(result,/undefined|10 张/);
      c.body.push({part});
    }
    assert.equal(progress(c).bodyReady, true);
    const daily = prompt({stage:'daily',assets:selected('daily'),count:bodyPlan(c,'zh').dailyNeeded});
    assert.match(daily, /10 张/);
    assert.match(daily, /全身三视图参考/);
    c.daily = Array.from({length:9}, (_,i) => ({hash:'photo-'+i}));
    assert.equal(progress(c).ready, false);
    c.daily.push({hash:'photo-9'});
    assert.equal(progress(c).ready, true);
    c.body.pop();
    assert.equal(progress(c).ready, false);
  }
});

test('生活照附上已选身体依据时，逐项说明头部、全身与独立部位的不同用途', () => {
  const refs = assets('face','body','body','body');
  refs[1].part = 'headViews';
  refs[2].part = 'views';
  refs[3].part = 'hands';
  const result = prompt({stage:'daily',assets:refs});
  assert.match(result,/@Image2.*头部三视图.*身份以母图为准/);
  assert.match(result,/@Image3.*全身三视图.*比例/);
  assert.match(result,/@Image4.*手部独立特写.*不沿用裁切/);
  assert.match(result,/10 张/);
  refs[1].part = 'nonexistent';
  assert.throws(() => prompt({stage:'daily',assets:refs}), /部位/);
});

test('生活照与可选美妆默认十张，补缺批次不重复请求整批', () => {
  for (const stage of ['daily','beauty']) {
    const data = {...task, stage, assets:assets('face','pose')};
    assert.match(prompt(data), /10 张/);
    const rest = prompt({...data,count:2});
    assert.match(rest,/2 张/);
    assert.doesNotMatch(rest,/10 张/);
    for (const count of [0, 11, 1.5]) assert.throws(() => prompt({...data,count}));
    if (stage === 'beauty') assert.match(rest, /禁止五官重塑/);
  }
});

test('场景和静态构图不带角色身份，支持无图和指定参考', () => {
  for (const [stage,role] of [['still','pose'],['scene','scene']]) {
    const details = '窗边放一张矮凳';
    const data = {stage, id:task.id, details};
    const clean = prompt(data);
    assert.ok(clean.includes(details));
    assert.equal(clean,prompt({...data, profile,character:task.character,brief}));
    assert.match(prompt({...data,assets:assets(role)}), /@Image1/);
  }
});

test('穿搭与场景四选项独立，已有定妆照时不重复随机选择', () => {
  const modes = ['auto','source','custom','random'];
  const results = new Set();
  for (const outfit of modes) for (const setting of modes) {
    const result = prompt({...task,stage:'look',assets:assets('face'),brief:{...brief,outfit,setting}});
    assert.equal(result.includes(brief.scene),setting === 'custom');
    results.add(result);
  }
  assert.equal(results.size,16);
  const data = {stage:'video',assets:assets('guide','face','look')};
  assert.equal(prompt({...data,brief:{outfit:'random',setting:'random'}}),prompt(data));
});

test('浏览器与三项开关只控制本地操作，不改写发送给 Muse 的画面要求', () => {
  const base = {stage:'look',assets:assets('face'),brief};
  const first = prompt({...base,browser:'chrome',brief:{...brief,reviewLook:true,reviewGuide:false,retry:true}});
  const second = prompt({...base,browser:'edge',brief:{...brief,reviewLook:false,reviewGuide:true,retry:false}});
  assert.equal(first,second);
  assert.doesNotMatch(first,/Chrome|Edge|查收|自动返修/i);
});

test('拦截错序、漏件、混用角色以及歧义标签', () => {
  for (const [stage,...roles] of [
    ['guide'], ['guide','source','face'], ['guide','guide'], ['video','face','guide'],
    ['video','guide'], ['video','guide','face','video'], ['video','guide','face','source'],
    ['daily','body'], ['body','face','face'], ['portrait','audio'], ['look','face','video'],
    ['scene','face'], ['still','daily'], ['music','source'], ['music','video','source','audio'],
    ['missing'], ['toString'], ['video','guide','face','unknown']
  ]) {
    assert.throws(() => prompt({stage,assets:assets(...roles)}), [stage,...roles].join(' '));
  }
  for (const label of ['', '@ ', ' @Video1 ', 'video1', 'a\nb']) {
    const refs = assets('guide','face');
    refs[1].label = label;
    assert.throws(() => prompt({stage:'video',assets:refs}), /标签/);
  }
});

function shotsFixture() {
  return {ranges:[[1.25,3.5],[7,8.875]],shots:[
    {start:1.25,end:2.125,framing:'齐腰',camera:'窗框不动',opening:'右手停在桌沿',
     action:'先抬肘',parts:['head','arms','hands'],perspective:'mirror',expression:'眉尾略抬',light:'左窗光',
     beats:[{start:1.375,end:1.625,action:'食指弯曲',expression:'收起笑容',sync:'重拍闭口'}]},
    {start:2.125,end:3.5,transition:'切到手部近景',framing:'下巴以下',camera:'俯视',action:'拇指松开',
     parts:['hands'],beats:[{start:2.125,end:2.75,action:'杯底触桌',camera:'停止跟随'}]},
    {start:7,end:8.875,transition:'硬切到门外',framing:'膝下',camera:'低机位',action:'迈步',parts:['legs','feet'],
     beats:[{start:7.125,end:8.5,action:'右脚跟落下'}]}
  ]};
}

test('剪去片头与中段后，白模与真人共用连续动作时码，表情、光向与口型只进真人稿',()=>{
  const analysis={...shotsFixture(),timeline:'过时的时间概括',camera:'过时的机位',expression:'过时的表情'};
  const guide=prompt({...task,analysis,stage:'guide',assets:assets('source')});
  const video=prompt({...task,analysis,stage:'video',assets:assets('guide','face','look')});
  for(const body of [guide,video]) {
    for(const s of ['镜头 01 · 0–0.875s','镜头 02 · 0.875–2.25s','镜头 03 · 2.25–4.125s',
      '0.125–0.375s','0.875–1.5s','2.375–3.75s','停止跟随','对镜拍摄','起幅　右手停在桌沿','硬切到门外','承重脚']) assert.ok(body.includes(s),s);
    assert.doesNotMatch(body,/过时的|undefined|null/);
  }
  assert.match(guide,/7–8.875s → 2.25–4.125s/);
  for(const s of ['眉尾略抬','收起笑容','重拍闭口','左窗光',profile.description,brief.outfitText]){
    assert.ok(!guide.includes(s));assert.ok(video.includes(s));
  }
  assert.doesNotMatch(video,/8\.875|白模|人偶|裁掉/);
  assert.match(video,/定妆照.*不作首帧/);
  assert.match(video,/动作视频首帧/);
});

test('拍点容差与镜头一致，只有缺少逐镜记录时才使用全局表情与光线',()=>{
  const shot={start:0,end:2.5000001,framing:'半身',camera:'固定',action:'回头',
    beats:[{start:2,end:2.5000001,action:'停下'}]};
  const analysis={ranges:[[0,2.5]],shots:[shot],expression:'保持严肃',light:'日光'};
  const base={stage:'video',analysis,assets:assets('guide','face')};
  assert.match(prompt(base),/2–2\.5s[\s\S]*保持严肃[\s\S]*日光/);
  shot.beats[0].expression='微笑';
  shot.light='顶灯';
  assert.doesNotMatch(prompt(base),/保持严肃|日光/);
  assert.doesNotMatch(prompt({stage:'guide',analysis,assets:assets('source')}),/微笑|顶灯/);
});

test('逐镜材料选择按实际可见清单去重，避免从反例或画外描述猜选素材',()=>{
  const refs=['hands','faceSide','headViews','views','feet','arms','legs'].map(part=>({part}));
  assert.deepEqual(shotReferences(refs,[{parts:['head','headBack','arms','hands']},{parts:['hands']}]),[2,5,0]);
  assert.deepEqual(shotReferences(refs,[{parts:['fullSide','fullBack','feet']}]),[3,4]);
  assert.deepEqual(shotReferences(refs,[{parts:[],action:'腿脚都在画外'}]),[]);
  assert.deepEqual(shotReferences([{part:'faceBack'},{part:'side'},{part:'back'}],
    [{parts:['headBack','fullSide','fullBack']}]),[0,1,2]);
  assert.throws(()=>shotReferences(refs,[{parts:['torso']}]),/Missing/);
});

test('只做一个连续镜头时不加转场，画外动作和设备不凭空补入',()=>{
  const shot={start:0,end:3.25,framing:'上半身',camera:'前置',action:'看镜头，腿脚在画外',parts:[],perspective:'selfie'};
  const body=prompt({stage:'video',analysis:{shots:[shot]},assets:assets('guide','face')});
  assert.match(body,/全程一个连续镜头/);
  assert.match(body,/近臂透视/);
  assert.doesNotMatch(body,/承重脚|侧边反射/);
});

test('拒绝漏镜、重叠、跨删段、失效的拍点及超出原片范围的时码',()=>{
  for(const damage of [
    a=>a.shots=[], a=>a.shots[0].start=1.5,a=>a.shots[1].start=2,a=>a.shots[1].end=7.1,
    a=>a.shots.pop(),a=>a.shots[0].transition='切入',a=>a.shots[0].camera='',
    a=>a.shots[0].parts=['missing'],a=>a.shots[0].perspective='unknown',
    a=>a.shots[1].beats[0].start=0.1,a=>a.shots[0].beats[0].end=3.25,
    a=>a.shots[0].beats.push({start:1.5,end:2,action:'重叠'}),
    a=>a.ranges[1][1]=9.5,a=>a.shots[0].end=NaN,a=>a.shots[0].beats[0].action=''
  ]) {
    const input=shotsFixture();
    damage(input);
    assert.throws(()=>compileTimeline(input,9),String(damage));
  }
});

test('网页中英媒体标签不能串型、重复或改写实际标签',()=>{
  const make=(...labels)=>prompt({stage:'video',assets:assets('guide','face','daily').map((a,i)=>({...a,label:labels[i]}))});
  assert.match(make('@视频 1','图像1','@Image2'),/1\. @视频 1[\s\S]*2\. 图像1[\s\S]*3\. @Image2/);
  for(const labels of [['图片1','视频1','Image2'],['视频1','Image1','@图片 1'],['Video1','音频1','图2'],
    ['视频1','图1','图像01'],['视频1','@图1','@image１']])assert.throws(()=>make(...labels),/标签/);
});

test('真人稿拒绝历史附件、路径、私链和跨阶段英文指令，不附带本地角色和任务名称',()=>{
  const base={...task,stage:'video',assets:assets('guide','face')};
  for(const details of ['@Image7','@视频 2','workspace/inbox/clip.mp4','https://example.invalid/private','Generate a mannequin video now','再制作动态白膜']){
    assert.throws(()=>prompt({...base,details}),/标签|混入|路径/);
  }
  const a=shotsFixture();
  a.shots[0].beats[0].action='@图2';
  assert.throws(()=>prompt({...base,analysis:a}),/标签/);
  const result=prompt({...base,profile:{...profile,name:'local-only-name'},title:'local-title',id:'local-job'});
  assert.doesNotMatch(result,/local-only-name|local-title|local-job/);
});

test('紧邻中文的本地路径、共享目录、私链及旧附件标签不得进入正文或报错',()=>{
  const slash=String.fromCharCode(92);
  const home='/'+'Users/demo/Private';
  const drive='D'+':/素材/任务资料';
  const bad=[
    '参考图在'+home,'参考图在 '+home,'在/'+'home/demo/图','参考：/tmp/demo',
    '保存在'+drive,'保存在'+drive.replaceAll('/',slash),'参考Ｄ：＼素材＼照片.png',
    '参考Ｅ：／素材／照片.png','截图见'+slash.repeat(2)+'server'+slash+'share',
    '见资料'+slash+'样片','见workspace/inbox/样片','见workspace'+slash+'inbox',
    '参考../相册/照片','参考./素材/照片','参考~/素材','图在相册/照片.jpg',
    '私链https：／／example.invalid/private','参考//example.invalid/video',
    '打开example.invalid/private','参考photos.example.invalid','打开file:///tmp/demo','地址localhost:8080/share',
    '签名?X-Amz-Signature=demo','引用@Image1','空格 @ 图片 2','＠视频 1','旧图@\u200bImage2'
  ];
  for(const details of bad){
    const safeError=e=>/路径|链接|标签/.test(e.message)&&!e.message.includes(details);
    assert.throws(()=>checkPromptText(details),safeError,details);
    assert.throws(()=>prompt({stage:'portrait',details}),safeError,details);
  }
});

test('保留摄影参数、常用斜杠写法以及经过独立核验的真实中英标签',()=>{
  const samples=['4K@60fps，1080p @ 30 fps，3840×2160@23.976fps','拍摄４Ｋ＠６０ｆｐｓ，9:16',
    'f/1.8，快门1/60s，人物占画宽1/3。','Pan left/right, 24 fps.','左/右，手持 /自拍，近景 / 中景'];
  for(const value of [null,undefined,'',...samples])assert.equal(checkPromptText(value),value);
  const base={stage:'video',assets:[{role:'guide',label:'@视频 1'},{role:'face',label:'@Image1'}]};
  const result=prompt({...base,details:samples.join(' ')});
  for(const value of ['@视频 1','@Image1',...samples]) assert.ok(result.includes(value));
  assert.throws(()=>prompt({...base,fix:'保留4K@60fps并使用@Image1'}),/标签/);
});

test('正文检查覆盖人物描述、服装、场景、备注、真人镜头、返修目标和配乐说明',()=>{
  const bad='详见workspace/inbox/demo';
  const live={...task,stage:'video',assets:assets('guide','face')};
  for(const key of ['outfitText','settingText','scene','notes']){
    assert.throws(()=>prompt({...live,brief:{...brief,[key]:bad}}),/路径/);
  }
  for(const data of [
    {stage:'portrait',profile:{description:bad}},
    {...live,fix:bad},
    {...live,analysis:{...analysis,timeline:bad}},
    {stage:'music',assets:assets('video','source'),analysis:{keep:bad}}
  ])assert.throws(()=>prompt(data),/路径/);
});

test('技能名称、说明和相对路径覆盖全部随附参考资料', () => {
  const installed = new URL('../.agents/skills/ezai-prompts/', import.meta.url);
  const base = existsSync(installed) ? installed : new URL('../skills/ezai-prompts/', import.meta.url);
  const content = readFileSync(new URL('SKILL.md', base),'utf8').replaceAll('\r\n','\n');
  assert.match(content,/^---\nname: ezai-prompts\ndescription: [^<>\n]{1,1024}\n---\n/u);
  const refs = [...content.matchAll(/\]\(references\/([^()]+\.md)\)/g)].map(match => match[1]);
  const root = new URL('references/', base);
  assert.deepEqual(refs.sort(),readdirSync(root).filter(file => file.endsWith('.md')).sort());
  for (const ref of refs) assert.ok(readFileSync(new URL(ref, root),'utf8').trim());
});
