import {build} from './build.js';
import {unstable_dev} from 'wrangler';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os'; import {join} from 'node:path'; import {mkdtemp,rm} from 'node:fs/promises';
const dir=await mkdtemp(join(tmpdir(),'predio-worker-'));
const nft='0x'+'1'.repeat(40);
await build({chainId:11155111,nft,market:'0x'+'2'.repeat(40),origin:'https://prediounico-sepolia.fixture.workers.dev',height:3,tokens:[{tokenId:'1',area:'147.00',title:'Predio de ensayo',zone:'Sector ficticio',summary:'Demo',events:[{kind:'PropertyMinted',contract:nft,hash:'0x'+'a'.repeat(64),index:1,block:2,timestamp:1780000000}]}]},dir);
let cli;
try{
cli=await unstable_dev('src/index.js',{config:'wrangler.jsonc',assets:dir,local:true,experimental:{disableExperimentalWarning:true}});
for(const [path,expected] of [['/metadata/1',200],['/images/1',200],['/qr/1',200],['/history/1',200],['/pasaporte/11155111/'+nft+'/1',200],['/metadata/999',404],['/.env',404],['/api/v1/admin',404],['/public.json',404]]){
const r=await cli.fetch(path);console.log(path,r.status,r.headers.get('content-type'));assert.equal(r.status,expected);
}
}finally{await cli?.stop();await rm(dir,{recursive:true,force:true});}
