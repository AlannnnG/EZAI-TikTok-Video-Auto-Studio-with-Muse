#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execute} from './src/engine.mjs';

const [op='status',arg]=process.argv.slice(2);
try {
  const input=arg==='-'?readFileSync(0,'utf8'):arg?.startsWith('@')?readFileSync(arg.slice(1),'utf8'):arg;
  const data=input?JSON.parse(input.replace(/^\uFEFF/,'')):{};
  const result=execute(fileURLToPath(new URL('./',import.meta.url)),op,data);
  console.log(JSON.stringify(result,null,2));
  if (result?.env?.ok===false || op==='doctor'&&!result.ok) process.exitCode=2;
} catch(e) {
  console.error(JSON.stringify({error:e.message,action:'Check the request and run node ezai.mjs status. Do not resubmit blindly.'}));
  process.exitCode=1;
}
