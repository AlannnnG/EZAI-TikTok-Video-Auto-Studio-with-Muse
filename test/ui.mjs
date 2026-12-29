import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = [...page.matchAll(/<script(?: id="model")?>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n');

// Exercise the same rendering and brief logic as the local page without a browser dependency.
function launch(snapshot) {
  const nodes = new Map();
  const listeners = {};
  const clipboard = [];
  const querySelector = selector => {
    if (!nodes.has(selector)) nodes.set(selector, {innerHTML:'',focus(){}});
    return nodes.get(selector);
  };
  const context = {
    window:{EZAI:snapshot,scrollTo(){}}, navigator:{language:'en',clipboard:{writeText:value=>clipboard.push(value)}},
    document:{documentElement:{},querySelector,addEventListener(type,listener){listeners[type]=listener;}},
    setTimeout(){},clearTimeout(){}
  };
  const ui = runInNewContext(code + '\n({briefModel,fresh,localPath,characters,jobList,selectActor,draft,t,greeting,profileRequest})', context);
  return {...ui,clipboard,querySelector,get main(){return querySelector('main').innerHTML;},
    click:(dataset={},id='')=>listeners.click({target:{closest:()=>({dataset,id})}}),
    select:(name,value)=>listeners.input({target:{type:'radio',name,value}})};
}
const cast = [{id:'D01',name:'Sky',ready:true,bodyReady:true}, {id:'D02',name:'Sea',ready:false,bodyReady:false}];

test('an older dashboard must not treat photo count alone as permission to film',()=>{
  const ui=launch({characters:[{id:'D01',name:'Sky',ready:true}]});
  assert.match(ui.characters(),/Recheck body references/);
  assert.doesNotMatch(ui.characters(),/Use character/);
});

test('empty dashboard opens setup in both languages without a snapshot file', () => {
  assert.match(launch().main, /<code>hello<\/code>/);
  assert.match(launch({language:'zh'}).main, /<code>你好<\/code>/);
});

test('setup shows local guides and browser detection before and after a language change', () => {
  const ui = launch();
  assert.match(ui.main, /Edge and Chrome/);
  assert.match(ui.main, /only available browser/);
  assert.match(ui.main, /if both work/);
  assert.match(ui.main, /if neither is available/);
  assert.match(ui.main, /href="\.\/USER-GUIDE\.md"/);
  ui.click({},'language');
  assert.match(ui.main, /Edge 和 Chrome/);
  assert.match(ui.main, /两个都能用就请你选/);
  assert.match(ui.main, /href="\.\/使用说明\.md"/);
});

test('all mode combinations require three explicit decisions', () => {
  const {briefModel,fresh,t} = launch();
  for (const outfit of ['auto','source','random','custom']) {
    for (const setting of ['auto','source','random','custom']) {
      const fields = {...fresh(),actor:'D01',outfit,setting};
      const m = briefModel(fields,cast,t);
      assert.equal(m.missing.includes('outfit'), outfit === 'custom');
      assert.equal(m.missing.includes('setting'), setting === 'custom');
      for (const key of ['look','guide','retry']) {
        assert.ok(m.missing.includes(key));
        assert.ok(briefModel({...fields,[key]:'constructor'},cast,t).missing.includes(key));
        for (const answer of ['yes','no']) assert.ok(!briefModel({...fields,[key]:answer},cast,t).missing.includes(key));
      }
    }
  }
});

test('seven-item copy uses only a ready profile, preserves explicit choices and a pending attachment', () => {
  const {briefModel,fresh,t} = launch({language:'zh'});
  const draft = {...fresh(),actor:'D01',outfit:'custom',outfitAttach:true,setting:'custom',
    settingDetail:'客厅',look:'no',guide:'yes',retry:'no'};
  const result = briefModel(draft,cast,t);
  assert.equal(result.missing.length,0);
  assert.equal(result.body.split('\n').length,7);
  assert.match(result.body,/D01 · Sky/);
  assert.match(result.body,/附参考图/);
  assert.match(result.body,/定妆照：否\n5\. 亲自查收动态白模：是\n6\. 允许自动重做：否/);
  assert.ok(briefModel({...draft,actor:'D02'},cast,t).missing.includes('actor'));
});

test('switching people clears saved rooms, attached references and all three decisions', () => {
  const {selectActor,draft} = launch();
  Object.assign(draft,{actor:'D01',settingDetail:'Home',outfitAttach:true,guide:'no',look:'yes',retry:'yes'});
  selectActor('D03');
  assert.equal(draft.settingDetail,'');
  assert.equal(draft.outfitAttach,false);
  assert.equal(draft.retry,'');
  assert.equal(draft.guide,'');
  assert.equal(draft.look,'');
});

test('copy is blocked until every review and retry choice is explicit, even when video comes later', async () => {
  const ui=launch({language:'zh',characters:cast});
  ui.click({view:'brief'});
  assert.match(ui.main,/稍后再发原视频或动态白模/);
  assert.equal((ui.main.match(/<small>/g)||[]).length,6);
  assert.match(ui.main,/图片额度/);
  assert.match(ui.main,/视频额度/);
  assert.match(ui.main,/最多自动重做 2 次/);
  ui.select('actor','D01');
  ui.select('outfit','auto');
  ui.select('setting','source');
  assert.doesNotMatch(ui.main,/name="(guide|look|retry)"[^>]*checked/);
  assert.equal(ui.querySelector('#gaps').textContent,'请补全第 4、5、6 项');
  ui.select('guide','yes');
  ui.select('retry','no');
  assert.equal(ui.querySelector('.preview button').disabled,true);
  await ui.click({copy:'brief'});
  assert.equal(ui.clipboard.length,0);
  ui.select('look','no');
  assert.equal(ui.querySelector('.preview button').disabled,false);
  await ui.click({copy:'brief'});
  assert.equal(ui.clipboard[0],ui.querySelector('.preview pre').textContent);
  ui.click({},'language');
  assert.match(ui.querySelector('.preview pre').textContent,/Review the motion guide: Yes/);
  ui.click({},'clear');
  assert.equal(ui.querySelector('.preview button').disabled,true);
  assert.doesNotMatch(ui.main,/name="(guide|look|retry)"[^>]*checked/);
});

test('draft cards and copied requests show only the actual gaps, in either language', async () => {
  const c={...cast[1],bodyReady:false,approved:true,bodyMissing:['hands','fullSide','faceBack','<img>'],dailyCount:2};
  const ui=launch({language:'zh',characters:[c]});
  assert.match(ui.main,/头部背面/);
  assert.match(ui.main,/手部/);
  assert.match(ui.main,/全身侧面/);
  assert.match(ui.main,/2 \/ 10/);
  assert.match(ui.main,/已确认/);
  assert.doesNotMatch(ui.main,/头部正面|全身正面|<img>/);
  await ui.click({copy:'profile',index:'0'});
  assert.match(ui.clipboard[0],/D02/);
  assert.match(ui.clipboard[0],/头部背面、全身侧面、手部/);
  ui.click({},'language');
  assert.match(ui.main,/Head · back/);
  assert.match(ui.main,/3 missing/);
  assert.match(ui.profileRequest({...c,bodyReady:true,bodyMissing:[]}),/remaining 8 daily photos/);
});

test('all eleven missing reference labels are supported and an empty library can start with no photos', async () => {
  const ui=launch({language:'zh'});
  ui.click({view:'cast'});
  assert.match(ui.main,/没有照片也可以/);
  await ui.click({copy:'character'});
  assert.match(ui.clipboard[0],/稍后再补/);
  const bodyMissing=['faceFront','faceSide','faceBack','fullFront','fullSide','fullBack','torso','arms','hands','legs','feet'];
  const request=ui.profileRequest({...cast[1],bodyMissing,approved:false});
  assert.match(request,/确认一张人物预览/);
  assert.match(request,/头部正面、头部侧面、头部背面、全身正面、全身侧面、全身背面、躯干、手臂、手部、腿部、足部/);
});

test('only active jobs occupy slots, including unknown submission outcomes', () => {
  const {main} = launch({jobs:[{status:'cancelled'},{status:'done'},{status:'uncertain'},{status:'paused'}]});
  assert.match(main,/1 of 3/);
  assert.match(main,/Check receipt/);
});

test('rejects external, executable and traversal paths, escapes snapshot text and preserves job order', () => {
  const markup = '<img src=x onerror="danger">';
  const ui = launch({
    characters:[{id:'D01',name:markup,ready:true,photo:'//example.invalid/a.png',scenes:[{name:markup}]}],
    jobs:[{id:'J2',status:'waiting',title:markup,final:'later.mp4'},
          {id:'J3',status:'done',final:'clips/a #.mp4',guide:'javascript:danger'}]
  });
  for (const bad of ['//example.invalid/b.mp4','javascript:test.mp4','../a.mp4',['mixed','..','a.mp4'].join('\\'),
    'x/%2e%2e/a.mp4','x.mp4?key=a','broken.html','././a.mp4']) assert.equal(ui.localPath(bad),'');
  for (const content of [ui.characters(),ui.jobList()]) {
    assert.doesNotMatch(content, /<img|example\.invalid|javascript:|later\.mp4/);
    assert.match(content,/&lt;img/);
  }
  assert.match(ui.main,/href="\.\/clips\/a%20%23\.mp4"/);
  assert.ok(ui.main.indexOf('J2') < ui.main.indexOf('J3'));
});
