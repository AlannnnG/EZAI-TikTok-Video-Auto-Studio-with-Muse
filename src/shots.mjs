// Times in the analysis are absolute source seconds. Only guide and music
// need the edit map. Movement and facial cues use the retained clip's clock.
import {requireThat as ok, words} from './store.mjs';

const round = n => Number(n.toFixed(6));
const same = (x,y) => Math.abs(x-y) < 1e-6;
const span = (start,end) => round(start)+'–'+round(end)+'s';
const views = {
  head:['headViews','faceSide','faceFront','head'], headBack:['headViews','faceBack'],
  full:['views','fullFront','full'], fullSide:['views','fullSide','side'], fullBack:['views','fullBack','back'],
  torso:['torso'], arms:['arms'], hands:['hands'], legs:['legs'], feet:['feet']
};
const perspective = {
  mirror:'对镜拍摄。区分本人左右和画面左右，保持镜内外的持物侧、反射与遮挡，不再水平翻转。',
  selfie:'前置自拍。保持持机侧的切边与近臂透视，画外的设备不入镜。',
  observer:'他人视角。按拍摄者原来的高度、距离和跟随方式取景。'
};

// Use the operator's observed parts, never a keyword match on "feet out of frame".
export function shotReferences(body, shots) {
  const wanted = new Set(shots.flatMap(s=>s.parts));
  const selected = new Set();
  for (const [part,keys] of Object.entries(views)) {
    if (!wanted.has(part)) continue;
    const index=keys.map(key=>body.findIndex(r=>r.part===key)).find(i=>i>=0);
    ok(index!==undefined,'Missing verified reference for '+part);
    selected.add(index);
  }
  return [...selected];
}

function readShot(s, index, start, stop, shift) {
  const name='Shot '+(index+1);
  const move=t=>round(t+shift);
  const copy=(obj,keys,required=[])=>{
    const out={};
    for (const k of keys) {
      if(required.includes(k) || (obj[k]!=null && obj[k]!=='')) {
        out[k]=words(obj[k],name+' '+k).replace(/\s+/gu,' ');
      }
    }
    return out;
  };
  const shot=copy(s,['framing','camera','action','opening','transition','expression','light','sync'],
      ['framing','camera','action']);
  ok(index || !shot.transition,'First shot cannot have an incoming cut');
  ok(s.perspective===undefined || (typeof s.perspective==='string'&&Object.hasOwn(perspective,s.perspective)),name+' perspective');
  const parts=s.parts===undefined?[]:s.parts;
  ok(Array.isArray(parts)&&parts.every(x=>typeof x==='string'&&(x==='face'||Object.hasOwn(views,x))),name+' parts');
  ok(s.beats===undefined||Array.isArray(s.beats),name+' beats');
  let previous=start;
  const beats=(s.beats??[]).map(b=>{
    ok(Number.isFinite(b?.start)&&Number.isFinite(b.end),name+' beat times');
    const from=same(b.start,previous)?previous:b.start;
    const to=same(b.end,stop)?stop:b.end;
    ok(from>=previous&&to>from&&to<=stop&&move(to)>move(from),name+' beat outside shot or overlapping');
    previous=to;
    return {...copy(b,['action','camera','expression','sync'],['action']),start:move(from),end:move(to)};
  });
  return {...shot,parts:[...new Set(parts)],perspective:s.perspective,beats,start:move(start),end:move(stop)};
}

export function compileTimeline(analysis,duration) {
  const raw=analysis.shots;
  if (raw!==undefined) ok(Array.isArray(raw)&&raw.length>0,'Empty shot list');
  let ranges=analysis.ranges;
  if(ranges===undefined) {
    if(!raw) return {shots:[],keep:words(analysis.keep,'retained section')};
    ok(!analysis.keep,'Provide numeric ranges for a trimmed shot list');
    ranges=[[0,duration??raw.at(-1)?.end]];
  }
  ok(Array.isArray(ranges)&&ranges.length,'Empty retained intervals');
  const shots=[], map=[];
  let previous=0, seconds=0, i=0;
  for (const pair of ranges) {
    ok(Array.isArray(pair)&&pair.length===2,'Invalid retained interval');
    const [start,end]=pair;
    ok(Number.isFinite(start)&&Number.isFinite(end)&&start>=previous&&end>start&&
       (duration===undefined||end<=duration+(raw?1e-6:0.05)),'Invalid retained interval');
    const shift=seconds-start;
    const until=round(seconds+end-start);
    ok(until>seconds,'Empty retained interval');
    map.push(span(start,end)+' → '+span(seconds,until));
    if(raw){
      let cursor=start;
      while(cursor<end){
        const s=raw[i];
        ok(Number.isFinite(s?.start)&&Number.isFinite(s.end)&&same(s.start,cursor)&&s.end>s.start&&
           round(s.end+shift)>round(cursor+shift)&&(s.end<end||same(s.end,end)),
           'Shot '+(i+1)+' must cover the retained intervals without gaps, overlap or crossing a trim');
        const stop=same(s.end,end)?end:s.end;
        shots.push(readShot(s,i,cursor,stop,shift));
        cursor=stop;
        i++;
      }
    }
    seconds=until;
    previous=end;
  }
  ok(!raw||i===raw.length,'Shot outside retained intervals');
  return {shots,seconds,keep:map.join(', ')};
}

function focus(shot,live) {
  const has=k=>shot.parts.includes(k);
  return [
    shot.perspective && perspective[shot.perspective],
    has('hands')&&'逐拍保持掌背朝向、指节弯伸、指间空隙和触物点，未接触时保留间隙。',
    has('arms')&&'肩、肘、腕依次传力，肘腕原本出画时不要拉远补全。',
    has('torso')&&'肩线与骨盆按实际先后转动，保留腰部支点和重心。',
    (has('legs')||has('feet'))&&'髋膝踝同步换重，承重脚着地期间不滑移，抬脚后才离开支撑点。',
    live&&(has('head')||has('headBack'))&&'转头和遮挡只改变可见角度，重新露脸时耳位、发缝、轮廓与五官间距连贯。'
  ].filter(Boolean).join('');
}

export function shotLines(shots,live) {
  const out=[shots.length===1?'全程一个连续镜头，不加切镜。':'共 '+shots.length+' 镜，仅在列出的交接点换镜，不重演上一镜的动作。',
    '以下为成片绝对秒。起幅只呈现当下状态，后续动作不提前。本人左右与画面左右分别对齐。'];
  for (const [i,s] of shots.entries()) {
    out.push('镜头 '+String(i+1).padStart(2,'0')+' · '+span(s.start,s.end)+(s.transition?' · '+s.transition:''),
      '取景　'+s.framing, s.opening&&'起幅　'+s.opening,'机位　'+s.camera,'动作　'+s.action);
    for(const b of s.beats)out.push([span(b.start,b.end),b.action,b.camera,
      live&&b.expression,live&&b.sync].filter(Boolean).join('　'));
    if(live)out.push(s.expression&&'表情与视线　'+s.expression,s.light&&'光向　'+s.light,
      s.sync&&'仅对齐可见拍点与口型　'+s.sync);
    out.push(focus(s,live));
  }
  return out.filter(Boolean);
}
