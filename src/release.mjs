import fs from 'node:fs';
import {crc32,deflateRawSync} from 'node:zlib';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {project,snapshot} from './check.mjs';
import {digest,openStore,requireThat as check} from './store.mjs';

// Classic ZIP, UTF-8, fixed DOS date, no filesystem owner or local directory metadata.
const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b;};
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
export function zip(entries) {
  const files=[],directory=[];
  let start=0;
  for(const [path,data] of entries) {
    check(!/^[\\/]|[:\\\0]|(^|\/)\.\.?(\/|$)/.test(path),'Invalid ZIP path');
    const name=Buffer.from(path);
    const method=path.endsWith('.png')?0:8;
    const payload=method===8?deflateRawSync(data,{level:9}):data;
    const attrs=Buffer.concat([u16(20),u16(0x800),u16(method),u16(0),u16(0x5c21),
      u32(crc32(data)),u32(payload.length),u32(data.length),u16(name.length),u16(0)]);
    const header=Buffer.concat([u32(0x04034b50),attrs,name]);
    files.push(header,payload);
    directory.push(Buffer.concat([u32(0x02014b50),u16(20),attrs,Buffer.alloc(10),u32(start),name]));
    start+=header.length+payload.length;
  }
  const table=Buffer.concat(directory);
  return Buffer.concat([...files,table,u32(0x06054b50),u32(0),u16(entries.size),u16(entries.size),u32(table.length),u32(start),u16(0)]);
}
export function release(root=project) {
  const selected=snapshot(root);
  const version=JSON.parse(selected.get('package.json')).version;
  check(/^[0-9a-z.-]+$/i.test(version),'Invalid version');
  const name='EZAI-TikTok-Video-Auto-Studio-with-Muse-'+version;
  const bundle=new Map([...selected].map(([file,b])=>[name+'/'+file,b]));
  const bytes=zip(bundle), hash=digest(bytes);
  const store=openStore(root);
  const filename=name+'-'+hash.slice(0,10)+'.zip';
  const path='dist/'+filename;
  if (!fs.existsSync(store.inside(path))) store.atomic(path,bytes);
  check(digest(fs.readFileSync(store.inside(path)))===hash,'Archive verification failed');
  store.atomic(path+'.sha256',hash+'  '+filename+'\n');
  return {path,bytes:bytes.length,sha256:hash,files:selected.size};
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) console.log(release());
