import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,dirname,join} from 'node:path';
import {review} from '../src/check.mjs';
import {digest,openStore} from '../src/store.mjs';

test('拒绝清单外文件和软链接，且不读取内容', () => {
  for (const [path, mode] of [['.env', '100644'], ['README.md', '120000'], ['photos/a.jpg', '100644']]) {
    assert.equal(review(path, mode, assert.fail).length, 1);
  }
});
test('拦截本机路径、会话、凭据和二进制数据', () => {
  for (const value of ['Z' + ':\\demo', '/' + 'home/demo', 'https://' + 'example.org/thread/demo',
    'password' + '=example123', 'a\0b']) {
    assert.equal(review('README.md', '100644', () => value).length, 1);
  }
});
test('允许相对路径', () => {
  assert.deepEqual(review('README.md', '100644', () => './src/check.mjs'), []);
});

function scratch(t) {
  const parent=fs.realpathSync(tmpdir());
  const root=fs.mkdtempSync(join(parent,'ezai-store-'));
  t.after(()=>{
    assert.equal(dirname(root),parent);
    assert.match(basename(root),/^ezai-store-[a-zA-Z0-9]{6}$/);
    assert.equal(fs.realpathSync(root),root);
    fs.rmSync(root,{recursive:true,maxRetries:3});
  });
  return {root,file:path=>join(root,path),db:openStore(root,(_,kind)=>({kind}))};
}

test('看板刷新失败不撤销已保存的状态和文件，修复后可独立刷新',t=>{
  const {root,file,db}=scratch(t);
  const dashboard=file('workspace/dashboard.js');
  // A directory at the destination makes the atomic rename fail on every OS.
  fs.mkdirSync(dashboard,{recursive:true});
  fs.writeFileSync(file('clip.mp4'),'fictional clip');
  const answer=Object.freeze({id:'T001',clickOnce:true,warning:'existing production warning'});
  const response=db.change(s=>{
    s.language='zh';
    s.source=db.asset('clip.mp4','source','workspace/demo');
    return answer;
  });
  assert.equal(response.id,answer.id);
  assert.equal(response.clickOnce,true);
  assert.equal(response.warning,answer.warning);
  assert.match(response.dashboardWarning,/已保存.*node ezai\.mjs refresh/);
  assert.ok(!response.dashboardWarning.includes(root));
  const reloaded=openStore(root).read();
  assert.equal(reloaded.language,'zh');
  assert.equal(db.verify(reloaded.source).hash,digest('fictional clip'));
  assert.equal(reloaded.dashboardWarning,undefined);
  assert.ok(!fs.readdirSync(file('workspace')).some(name=>name.endsWith('.tmp')||name==='.lock'));
  fs.rmdirSync(dashboard);
  assert.strictEqual(db.change(()=>answer),answer);
  assert.match(fs.readFileSync(dashboard,'utf8'),/"language":"zh"/);
});

test('看板失败时警告可经 JSON 传递，不丢失布尔值、数组或普通命令字段',t=>{
  const {file,db}=scratch(t);
  fs.mkdirSync(file('workspace/dashboard.js'),{recursive:true});
  for(const result of [true,false,null,0,'done',[1,2]]){
    const reply=JSON.parse(JSON.stringify(db.change(s=>{s.language='en';return result;})));
    assert.deepEqual(reply.result,result);
    assert.match(reply.warning,/saved.*node ezai\.mjs refresh/i);
  }
  const reply=db.change(()=>({id:'A01'}));
  assert.equal(reply.id,'A01');
  assert.equal(reply.warning,reply.dashboardWarning);
});

test('状态写入自身失败仍须报错，不能伪装成看板刷新失败',t=>{
  const {file,db}=scratch(t);
  let saved;
  fs.writeFileSync(file('sample.jpg'),'sample');
  assert.throws(()=>db.change(s=>{
    saved=s.face=db.asset('sample.jpg','face','workspace/demo');
    fs.mkdirSync(file('workspace/state.json'));
    return true;
  }));
  assert.ok(saved);
  assert.equal(fs.existsSync(file(saved.path)),false);
  assert.equal(fs.existsSync(file('workspace/dashboard.js')),false);
  assert.deepEqual(fs.readdirSync(file('workspace')).sort(),['demo','state.json']);
});

test('指纹与导入使用同一原件检查，单独读取不会复制或解码',t=>{
  const {root,file,db}=scratch(t);
  const bytes=Buffer.alloc(1024*1024+17,0x42);
  fs.writeFileSync(file('样本.MP4'),bytes);
  const readOnly=openStore(root,assert.fail);
  const hash=readOnly.fingerprint('样本.MP4');
  assert.equal(hash,digest(bytes));
  assert.equal(readOnly.fingerprint(file('样本.MP4')),hash);
  assert.deepEqual(fs.readdirSync(root),['样本.MP4']);
  const imported=db.change(()=>db.asset('样本.MP4','video','workspace/demo'));
  assert.equal(hash,imported.hash);
  fs.appendFileSync(file('样本.MP4'),'changed');
  assert.notEqual(db.fingerprint('样本.MP4'),hash);
  fs.mkdirSync(file('directory.mp4'));
  for(const path of ['',null,'https://example.org/sample.mp4','//network/demo.jpg','clip.mp4:extra','directory.mp4','missing.jpg','bad\nname.jpg','no-extension']){
    assert.throws(()=>db.fingerprint(path));
    assert.throws(()=>db.asset(path,'video','workspace/demo'));
  }
});
