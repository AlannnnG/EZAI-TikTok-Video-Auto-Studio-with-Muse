import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, join} from 'node:path';
import {digest,openStore,requireThat as check} from './store.mjs';

export const project=fileURLToPath(new URL('../',import.meta.url));
const poseDir='03_资源库/静态构图/';
const catalog=poseDir+'索引.json';
const fingerprint='3d0e60df4a1b78c15c85b9ec83e48c22890627530c6327242b314f37caafa0c1';
const names=(dir,stems)=>stems.split(' ').map(name=>dir+'/'+name+'.mjs');
export const approved = new Set([
  'README.md','AGENTS.md','ASSETS.md','LICENSE','package.json','ezai.mjs','index.html',
  '使用说明.md','USER-GUIDE.md',
  ...names('src','check dispatch engine intake media production prompts release shots store'),
  ...names('test','check media prompts release ui workflow'),
  ...['director','prompts'].map(x=>'skills/ezai-'+x+'/SKILL.md'),
  ...['commands','muse'].map(x=>'skills/ezai-director/references/'+x+'.md'),
  ...['portrait','motion','camera','review'].map(x=>'skills/ezai-prompts/references/'+x+'.md'),
  catalog,'03_资源库/选图素材/README.md'
]);
const rules = [
  ['本机路径', /\b[a-z]:[\\/]|\/(?:Users|home)\/|\\\\[a-z0-9_.-]+\\/i],
  ['私人会话', /https?:\/\/[^\s/]+\/(?:thread|chat|c)\//i],
  ['疑似凭据', /(?:sk-|ghp_|github_pat_)[\w-]{16,}|(?:api[_-]?key|password|token)["']?\s*[:=]\s*["']?[\w-]{6,}|BEGIN [\w ]*PRIVATE KEY/i],
  ['私人联系信息', /[\w.-]+@[\w.-]+\.(com|net|org|cn)\b/i],
  ['二进制内容', /\0/]
];

export function review(path, mode, read) {
  if (!approved.has(path)) return ['未审核文件'];
  if (mode !== '100644') return ['非常规文件或链接'];
  const body = read();
  return rules.filter(([,pattern])=>pattern.test(body)).map(([name])=>name);
}

// Build a new public snapshot. Never use a directory walk, Git history, or workspace data.
export function snapshot(root=project) {
  const store=openStore(root);
  const output=new Map();
  const packaged=fs.existsSync(join(root,'.agents','skills','ezai-director','SKILL.md'));
  function read(path) {
    const file=store.inside(path);
    const stat=fs.lstatSync(file);
    check(stat.isFile()&&stat.size>0&&stat.size<16*1024*1024,'Invalid release file '+path);
    return fs.readFileSync(file);
  }
  for (const path of approved) {
    const target=path.replace(/^skills\//,'.agents/skills/');
    const buf=read(packaged?target:path);
    const text=new TextDecoder('utf-8',{fatal:true}).decode(buf);
    const flags=review(path,'100644',()=>text);
    check(!flags.length,path+' '+flags.join(', '));
    if (path==='LICENSE') check(text.startsWith('MIT License') && text.includes('FITNESS FOR A PARTICULAR PURPOSE'),'License missing');
    output.set(target,buf);
  }
  const entries=JSON.parse(output.get(catalog));
  check(entries.length===83 && digest(JSON.stringify(entries))===fingerprint,'Unreviewed pose catalog');
  for (const item of entries) {
    const path=poseDir+item.file;
    const data=read(path);
    check(!output.has(path)&&data.readUInt32BE(0)===0x89504e47&&digest(data)===item.sha256,'Unexpected asset '+path);
    output.set(path,data);
  }
  const ignore=new Set(['/*','!/.gitignore']);
  for (const path of output.keys()) {
    const parts=path.split('/');
    for(let i=1;i<parts.length;i++) {
      const dir='/'+parts.slice(0,i).join('/');
      ignore.add('!'+dir+'/');
      ignore.add(dir+'/*');
    }
    ignore.add('!/'+path);
  }
  output.set('.gitignore',Buffer.from([...ignore].join('\n')+'\n'));
  output.set('workspace/dashboard.js',Buffer.from('window.EZAI = {"characters":[],"jobs":[]};\n'));
  return output;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log('Public snapshot verified.',snapshot().size,'files including 83 pose references.'); }
  catch(error) {console.error(error.message); process.exitCode=1;}
}
