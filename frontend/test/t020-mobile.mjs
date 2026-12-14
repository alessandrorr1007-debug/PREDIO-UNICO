import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from '../../.cache/browser/node_modules/playwright-core/index.mjs';
const accounts=JSON.parse(readFileSync('.cache/phase6/t020-native-accounts.json'));
const b=await chromium.launch({channel:'chrome',headless:true});
const origin='http://127.0.0.1:3000',errors=[];
try{
for(const [index,{email,password}] of accounts.entries()){
 const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:360,height:800},locale:'es-PE'});
 const p=await ctx.newPage();p.setDefaultTimeout(5500);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/#ingresar');
 await p.getByLabel('Correo electrónico',{exact:true}).fill(email);
 await p.getByLabel('Contraseña',{exact:true}).fill(password);
 await p.locator('main').getByRole('button',{name:'Ingresar',exact:true}).tap();
 await p.getByRole('heading',{name:index===0?'Mis ventas':'Mis compras',exact:true}).waitFor();
 for(const width of [360,390,412]){
 await p.setViewportSize({width,height:820});
 for(const [id,state] of [[3,'Liquidado'],[4,'Vencido']]){
 await p.goto(origin+'/#mis-compras');
 await p.getByRole('heading',{name:'Mis operaciones'}).waitFor();
 const card=p.locator('article').filter({hasText:'Predio NFT '+(id+1)});
 await card.getByText(state,{exact:true}).waitFor();
 assert.equal(await p.getByText('Retirar crédito',{exact:true}).count(),0);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await card.getByRole('link',{name:'Ver acuerdo'}).tap();
 await p.getByRole('heading',{name:'Acuerdo '+id,exact:true}).waitFor();
 await p.locator('.details').getByText(state,{exact:true}).waitFor();
 assert.match(await p.locator('.details').innerText(),/Tu crédito: 0([.,]0+)? ETH/);
 assert.equal(await p.locator('.details button').count(),0);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(width===390&&id===index+3)await p.screenshot({path:'docs/evidencias/fase6/t020-final-'+id+'.png',fullPage:true});
 }
 console.log(index,width,'OK');
 }
 await ctx.request.post(origin+'/api/v1/auth/logout',{headers:{Origin:origin,'X-Predio-Request':'1'}});
 await ctx.close();
}
assert.deepEqual(errors,[]);
}finally{await b.close()}

