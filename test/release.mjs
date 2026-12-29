import {test} from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,approved} from '../src/check.mjs';
import {zip} from '../src/release.mjs';
import {compileTimeline} from '../src/shots.mjs';
import {prompt} from '../src/prompts.mjs';

test('public snapshot contains exactly reviewed files, clean dashboard, and 83 distinct original PNGs',()=>{
  const files=snapshot();
  assert.equal(files.size,approved.size+85);
  const names=Array.from(files.keys());
  assert.equal(names.filter(n=>n.endsWith('.png')).length,83);
  assert.deepEqual(names.filter(n=>n.startsWith('03_资源库/选图素材/')),['03_资源库/选图素材/README.md']);
  assert.deepEqual(names.filter(n=>n.startsWith('workspace/')),['workspace/dashboard.js']);
  assert.equal(files.get('workspace/dashboard.js').toString().trim(),'window.EZAI = {"characters":[],"jobs":[]};');
  assert.equal(names.filter(n=>n.startsWith('.agents/skills/')&&n.endsWith('SKILL.md')).length,2);
  assert.ok(names.every(n=>!/(?:^|\/)(?:\.git|\.env|node_modules|dist|studio|state\.json)(?:\/|$)/.test(n)));
  const readme=files.get('README.md').toString();
  const version=JSON.parse(files.get('package.json')).version;
  const page=files.get('index.html').toString();
  assert.ok(readme.includes(version));
  const commands=files.get('.agents/skills/ezai-director/references/commands.md').toString();
  const sample=JSON.parse(commands.match(/~~~json\s*([\s\S]+?)~~~/u)[1]);
  const cut=compileTimeline(sample.analysis,6);
  assert.equal(cut.seconds,4.5);
  assert.equal(cut.shots[1].beats[0].start,3.1);
  for(const stage of ['guide','video']){
    const assets=stage==='guide'?[{role:'source',label:'@Video1'}]:
      [{role:'guide',label:'@Video1'},{role:'face',label:'@Image1'}];
    const output=prompt({stage,assets,analysis:sample.analysis,brief:sample.brief});
    assert.match(output,/3\.1–3\.6s.*杯底贴桌/);
    assert.equal(output.includes('黑色短外套'),stage==='video');
  }
  for (const name of ['使用说明.md','USER-GUIDE.md']) {
    const guide=files.get(name).toString();
    assert.ok(readme.includes(']('+name+')') && page.includes('./'+name));
    assert.ok(guide.includes(version) && guide.includes('Edge') && guide.includes('Chrome'));
    assert.equal(guide.match(/^## [1-8]\./gm).length,8);
    for(const [,fragment] of guide.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(guide.includes('id="'+fragment+'"'));
  }
  for(const [,fragment] of readme.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(readme.includes('id="'+fragment+'"'));
  for (const [path,data] of files) {
    if (!path.endsWith('.md')) continue;
    for (const [,url] of data.toString().matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:|^#/.test(url)) continue;
      const relative=decodeURIComponent(new URL(url,'https://test.invalid/'+path).pathname.slice(1));
      assert.ok(files.has(relative),path+' → '+relative);
    }
  }
});
test('archive writer is deterministic and prevents traversal',()=>{
  const data=new Map([['demo/资料.md',Buffer.from('abc')]]);
  assert.deepEqual(zip(data),zip(data));
  assert.throws(()=>zip(new Map([['../bad',Buffer.alloc(1)]])));
});
