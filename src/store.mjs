import fs from 'node:fs';
import {resolve, join, extname, dirname, relative, isAbsolute} from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {progress,bodyFolder} from './intake.mjs';

export function requireThat(value, message) {
  if (!value) throw new Error(message);
  return value;
}
export function words(value, name = 'text') {
  requireThat(typeof value === 'string' && value.trim() && value.length <= 12000, 'Missing or invalid ' + name);
  return value.trim();
}
export const digest = b => createHash('sha256').update(b).digest('hex');
export const sumFile = path => {
  const hash = createHash('sha256'), buf = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(path,'r');
  try {
    let n;
    while ((n = fs.readSync(fd,buf,0,buf.length,null))) hash.update(buf.subarray(0,n));
    return hash.digest('hex');
  } finally { fs.closeSync(fd); }
};
export const serial = (prefix,n) => prefix + String(n).padStart(3,'0');
export const member = (array,key) => requireThat(array.find(x => x.id === key),'Unknown id ' + key);
export const picture = ['face','body','look','scene','outfit','daily','beauty','pose'];
const kindOf = role => picture.includes(role) ? 'image' : role === 'audio' ? 'audio' : 'video';
const nameOf = {source:'原视频',guide:'动态白模',look:'定妆',scene:'场景库',face:'身份',body:'身体参考',
  daily:'生活照',beauty:'美妆图',pose:'构图',video:'真人视频',audio:'声音',final:'最终成片',outfit:'服装'};
const json = x => JSON.stringify(x, null, 2) + '\n';

export function openStore(root, inspect) {
  root = fs.realpathSync(root);
  const added=[];
  function inside(file) {
    const path = resolve(root, file);
    const rel = relative(root,path);
    requireThat(rel && !isAbsolute(rel) && !rel.startsWith('..') && !rel.includes(':'), 'Outside project');
    let p = root;
    for (const part of rel.split(/[\\/]/)) {
      p = join(p,part);
      const stat = fs.lstatSync(p,{throwIfNoEntry:false});
      requireThat(!stat?.isSymbolicLink(), 'No linked files or directories');
    }
    return path;
  }
  function atomic(path,data) {
    const out = inside(path);
    fs.mkdirSync(dirname(out),{recursive:true});
    const temp = out+'.'+randomUUID()+'.tmp';
    const fd=fs.openSync(temp,'wx',0o600);
    try {
      try { fs.writeFileSync(fd,data,{flush:true}); } finally { fs.closeSync(fd); }
      fs.renameSync(temp,out);
    } catch (err) {
      try { fs.unlinkSync(temp); } catch { /* Preserve the original write error. */ }
      throw err;
    }
  }
  function identify(file) {
    words(file,'file');
    requireThat(!/^[\\/]{2}|[\0\r\n]|^[a-z]+:\/\//i.test(file) && !file.replace(/^[a-z]:[\\/]/i,'').includes(':'),'Local files only');
    const path=resolve(root,file);
    const ext=extname(file).toLowerCase();
    requireThat(/^\.[a-z0-9]{2,5}$/.test(ext),'Invalid asset');
    requireThat(fs.lstatSync(path).isFile(),'Regular files only');
    return {path,ext,hash:sumFile(path)};
  }
  const fingerprint=file=>identify(file).hash;
  function asset(file,role,base,extra={}) {
    requireThat(Object.hasOwn(nameOf,role),'Invalid asset');
    const {path,ext,hash}=identify(file);
    const folder=role==='body'?nameOf.body+'/'+bodyFolder(extra.part):nameOf[role];
    const output=base+'/'+folder+'/'+role+'-'+hash.slice(0,16)+ext;
    const target=inside(output);
    fs.mkdirSync(dirname(target),{recursive:true});
    if (!fs.existsSync(target)) {
      fs.copyFileSync(path,target,fs.constants.COPYFILE_EXCL);
      added.push(target);
    }
    requireThat(sumFile(target)===hash,'Asset mismatch');
    const meta=inspect(target,kindOf(role));
    return {...extra,role,path:output,hash,meta};
  }
  function verify(a,decode=false) {
    const path=inside(a.path);
    requireThat(fs.lstatSync(path).isFile() && sumFile(path)===a.hash,'Missing or changed file '+a.path);
    if (decode) inspect(path,kindOf(a.role));
    return a;
  }
  const statePath='workspace/state.json';
  function read() {
    const state=inside(statePath);
    if (!fs.existsSync(state)) return {version:1,characters:[],jobs:[],requests:[],threads:{},lessons:[]};
    const data=JSON.parse(fs.readFileSync(state,'utf8'));
    requireThat(data.version===1,'Unknown workspace format');
    // Earlier workspaces used only Chrome and stored readiness based on photo count alone.
    if(data.probe&&!data.browser) data.browser='chrome';
    for(const c of data.characters) {
      c.wardrobe??=[];
      c.ready=progress(c).ready;
    }
    return data;
  }
  function snapshot(s) {
    return {language:s.language,browser:s.browser,characters:s.characters.map(c => ({
      id:c.id,name:c.name,...progress(c),photo:c.face?.path,scenes:c.scenes.map(x=>({name:x.name,photo:x.path}))
    })),jobs:s.jobs.map(j=>({
      id:j.id,title:j.title,character:j.character,stage:j.stage,status:j.status,
      final:j.final?.path,source:j.source?.path,guide:j.guide?.path,attempt:j.attempt
    }))};
  }
  function change(fn) {
    const lock=inside('workspace/.lock');
    fs.mkdirSync(dirname(lock),{recursive:true});
    const fd=fs.openSync(lock,'wx');
    try {
      fs.writeFileSync(fd,String(process.pid));
      const state=read();
      const result=fn(state);
      atomic(statePath,json(state));
      added.length=0;
      // The state is committed. A stale dashboard must never cause a second submission.
      try {
        atomic('workspace/dashboard.js','window.EZAI = '+JSON.stringify(snapshot(state)).replaceAll('<','\\u003c')+';\n');
      } catch (err) {
        const code=err.code?' ('+err.code+')':'';
        const dashboardWarning=state.language==='en'
          ? 'State saved. Dashboard refresh failed'+code+'. Do not repeat the request. Run node ezai.mjs refresh and reload the page.'
          : '状态已保存，仅看板刷新失败'+code+'。请勿重复提交。运行 node ezai.mjs refresh 后重新加载页面。';
        const reply=result!==null && typeof result==='object' && !Array.isArray(result)
          ? {...result} : {result};
        reply.dashboardWarning=dashboardWarning;
        reply.warning??=dashboardWarning;
        return reply;
      }
      return result;
    } catch(err) {
      for(const file of added) fs.unlinkSync(file);
      throw err;
    } finally { fs.closeSync(fd); fs.unlinkSync(lock); }
  }
  return {root,read,change,asset,fingerprint,verify,inside,atomic,snapshot};
}
