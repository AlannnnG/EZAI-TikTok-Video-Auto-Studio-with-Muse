import {randomUUID} from 'node:crypto';

// Browser discovery belongs to the host. A local installation is not evidence of a live connection.
export function route(available,selected,pinned) {
  const supported=['chrome','edge'];
  if(!Array.isArray(available)) throw Error('Ask the host for connected browsers first');
  const options=supported.filter(x=>available.includes(x));
  if(selected && !supported.includes(selected)) throw Error('Choose Chrome or Edge');
  if(pinned) {
    if(selected && pinned!==selected) throw Error('Workspace is bound to '+pinned+'. Reconnect there or use a separate workspace.');
    return {action:options.includes(pinned)?'use':'reconnect',browser:pinned,options};
  }
  if(!options.length) return {action:'install',options:supported};
  if(selected && !options.includes(selected)) throw Error('Selected browser is unavailable');
  if(options.length>1 && !selected) return {action:'choose',options};
  return {action:'use',browser:selected??options[0],options};
}

const sections=[
  ['01_头部',['faceFront','faceSide','faceBack'],['头部正面','头部侧面','头部背面'],['head front','head profile','head back']],
  ['07_全身',['fullFront','fullSide','fullBack'],['全身正面','全身侧面','全身背面'],['full body front','full body side','full body back']],
  ['02_躯干',['torso'],['躯干特写'],['torso detail']],
  ['03_手臂',['arms'],['手臂特写'],['arm detail']],
  ['04_手部',['hands'],['手部特写'],['hand detail']],
  ['05_腿部',['legs'],['腿部特写'],['leg detail']],
  ['06_脚部',['feet'],['脚部特写'],['foot detail']]
];
const names=new Map(sections.flatMap(([,keys,zh,en])=>keys.map((key,i)=>[key,[zh[i],en[i]]])));
const coverage={headViews:sections[0][1],views:sections[1][1],head:['faceFront'],full:['fullFront'],side:['fullSide'],back:['fullBack']};
export const parts=[...names.keys(),...Object.keys(coverage),'expression'];
const covers=key=>Object.hasOwn(coverage,key)?coverage[key]:[key];
export function bodyFolder(part) {
  return (sections.find(([,keys])=>keys.includes(covers(part)[0]))??sections[0])[0];
}
// Keep original indices stable for old profiles. A photo can be present on
// disk and still be ineligible for the ten-image everyday library.
export function dailyIndices(c) {
  const used=new Set([c.face,...c.body,...(c.beauty??[]),...(c.wardrobe??[]),...(c.scenes??[])].map(a=>a?.hash));
  const indices=[];
  c.daily.forEach((a,i)=>{
    if(!a.hash || used.has(a.hash)) return;
    used.add(a.hash);
    indices.push(i);
  });
  return indices;
}
export function progress(c) {
  const found=new Set();
  if(c.approved && c.face && c.front===true) found.add('faceFront');
  for(const ref of c.body) for(const key of covers(ref.part)) found.add(key);
  const bodyMissing=[...names.keys()].filter(k=>!found.has(k));
  const bodyReady=!!(c.approved && c.face && !bodyMissing.length);
  const dailyCount=dailyIndices(c).length;
  return {approved:c.approved,bodyReady,bodyMissing,dailyCount,ready:bodyReady && dailyCount>=10};
}
export function bodyPlan(c,language) {
  const check=progress(c);
  const en=language==='en';
  const missing=check.bodyMissing;
  const labels=keys=>keys.map(k=>names.get(k)[Number(en)]).join(en?', ':'、');
  const list=labels(missing);
  const plan=sections.flatMap(([,keys],i)=>{
    const gaps=keys.filter(k=>missing.includes(k));
    if(i===1 && gaps.length===3) return ['views'];
    if(i===0 && gaps.length===3) return ['headViews'];
    return gaps;
  });
  const message=!check.approved
    ? en?'Confirm one identity portrait first.':'请先确认一张身份主图。'
    : missing.length
    ? en?'Still needed for '+c.name+' — '+list+'. Choose any combination of uploading existing photos, authorizing Muse to make the missing references ('+plan.length+' images with the proposed grouping, credits may apply), or saving the draft for later. Everyday photos come after these checks.'
        :'「'+c.name+'」还缺'+list+'。可选 ① 上传已有参考 ② 授权 Muse 补缺（按当前分组预计 '+plan.length+' 张，可能消耗图片额度）③ 先保存草稿。也可以先上传一部分，再让 Muse 补齐。核对完成后才进入生活照。'
    : en?'All head, full-body and detail references are covered.':'头部、全身和局部参考已齐全。';
  return {...check,character:c.id,present:labels([...names.keys()].filter(k=>!missing.includes(k))),
    plan:check.approved?plan:[],message,dailyNeeded:Math.max(0,10-check.dailyCount)};
}
export function requireBody(c,store) {
  const summary=progress(c);
  if(!summary.bodyReady) throw Error('Complete body references before everyday photos or production. Run body. Missing '+summary.bodyMissing.join(', '));
  store.verify(c.face);
  for (const ref of c.body) if(ref.part!=='expression') store.verify(ref);
}
export function referenceIndices(c,stage,part) {
  const groups=stage==='daily' ? [['headViews','faceSide'],['views','fullFront','full']] :
    bodyFolder(part)==='01_头部' ? [['headViews','faceSide','faceFront']] : [['views','fullFront','full'],['torso']];
  return groups.map(keys=>keys.map(k=>c.body.findIndex(a=>a.part===k && a.part!==part)).find(i=>i>=0)).filter(Number.isInteger);
}

export const switches=['reviewLook','reviewGuide','retry'];
const cn=[
  '出演人物（选择一个编号，或新建人物）',
  '服装　指定（附图、衣橱编号或描述） / 无指定 / 沿用原片 / 随机',
  '场景　指定（场景名、图片或描述） / 无指定 / 沿用原片 / 随机',
  '亲自查收定妆照？ 是 → 先看人物、服装和场景的合照，你确认后再做白模。否 → 自动检查资料，必要且已获授权才出图，不等你确认。定妆照不用作视频首帧。',
  '亲自查收动态白模？ 是 → 先看动作、节奏和运镜，等你确认后再做真人视频。否 → 仍会审核，有可用结果就自动进入真人制作。自带白模同样适用。',
  '允许自动重做？ 是 → 审核不合格、你否决或可合规调整的拦截，都会从原始资料整版重做。定妆、白模、真人各阶段首版加最多 2 次，共 3 次，可能额外消耗额度，仍失败就暂停。否 → 每阶段只提交 1 次，有可用首版就说明问题并按查收选择继续，无可用结果或你否决则停下问你。',
  '特殊要求（可留空）'
];
const en=[
  'Character — choose an ID or create one',
  'Outfit — specify (attach, name a wardrobe item or describe) / default / follow source / random',
  'Setting — specify (name a room, attach or describe) / no preference / follow source / random',
  'Review the outfit preview? Yes → see the person, clothes and location together and approve before motion work. No → automatic checks, a still only if needed and authorized, no approval pause. This still never sets the opening frame.',
  'Review the motion guide? Yes → check timing, movement and camera work before the performance. No → still check the guide and continue automatically with a usable result. This also applies to a supplied guide.',
  'Allow automatic retries? Yes → for failed checks, your rejection or a block that allows a compliant revision, start fresh from original inputs. Each preview, guide and performance stage gets 1 initial attempt plus up to 2 retries (3 total). Extra credits may apply. Stop if all fail. No → one submission per stage. Flag any problems and follow your review choices if usable. Stop if unusable or rejected by you.',
  'Special requests (optional)'
];
export function questionnaire(s,language) {
  const english=language==='en';
  const cast=s.characters.filter(c=>progress(c).ready).map(c=>c.id+' · '+c.name);
  const questions=(english?en:cn).map((q,i)=>(i+1)+'. '+q+(i===0&&cast.length?' — '+cast.join(' / '):''));
  const tip=english?'Choose Yes or No separately for 4, 5 and 6. You may send the source clip or guide later.':'请分别为第 4、5、6 项选「是」或「否」。参考视频或白模可以稍后补发。';
  const template=english?'Character ___ | Outfit ___ | Setting ___ | Preview ___ | Guide ___ | Retry ___ | Notes ___':
    '人物___｜服装___｜场景___｜定妆查收___｜白模查收___｜自动重做___｜特殊要求___';
  const formId=randomUUID();
  (s.openForms??=[]).push(formId);
  return {formId,questions,required:switches,message:[...questions,tip,template].join('\n')};
}
