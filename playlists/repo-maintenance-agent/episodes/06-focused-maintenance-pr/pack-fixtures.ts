import {cp,mkdtemp,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
for(const version of ['1.0.0','2.0.0','3.0.0']){
 const dir=await mkdtemp(join(tmpdir(),'rtfm-pack-'));
 try{
  await cp(new URL(`./fixtures/packages/formatter-${version}/`,import.meta.url),dir,{recursive:true});
  await cp(new URL('./fixtures/packages/labels-1.0.0/',import.meta.url),join(dir,'node_modules/@rtfm-fixture/labels'),{recursive:true});
  for(const file of ['package.json','index.js','index.d.ts','node_modules/@rtfm-fixture/labels/package.json','node_modules/@rtfm-fixture/labels/index.js'])await chmod(join(dir,file),0o644);
  const packed=spawnSync('npm',['pack','--ignore-scripts','--json'],{cwd:dir,encoding:'utf8'});if(packed.status!==0)throw Error(packed.stderr);
  const filename=JSON.parse(packed.stdout)[0].filename;
  await cp(join(dir,filename),new URL(`./fixtures/project/vendor/formatter-${version}.tgz`,import.meta.url));
  console.log(`Packed formatter ${version} with bundled labels 1.0.0`);
 }finally{await rm(dir,{recursive:true,force:true});}
}
