import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "../../.cache/browser/node_modules/playwright-core/index.mjs";
const users=JSON.parse(readFileSync(".cache/phase6/t020-native-accounts.json"));
const browser=await chromium.launch({channel:"chrome",headless:true});
const base="http://127.0.0.1:3000",dir="docs/evidencias/fase6/";
const errors=[];
try{
 for(const [i,user] of users.entries()){
  const role=i?"buyer":"seller",name=i?"comprador":"vendedor";
  const ctx=await browser.newContext({viewport:{width:1366,height:910}});
  const p=await ctx.newPage();p.setDefaultTimeout(6000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/#registro");
  await p.getByRole("radio",{name:/Comprador/}).waitFor();
  assert.equal(await p.locator("input[name=role]:checked").count(),0);
  if(!i)await p.screenshot({path:dir+"registro-roles.png"});
  await p.goto(base+"/#ingresar");
  await p.getByRole("heading",{name:"Ingresa a PredioÚnico"}).waitFor();
  await p.getByLabel("Correo electrónico").fill(user.email);
  await p.getByLabel("Contraseña").fill(user.password);
  await p.locator("main button[type=submit]").click();
  await p.locator(".panorama").waitFor();
  const expected=i?["panel","explorar","solicitudes","acuerdos","adquiridos","billetera"]:["panel","registro-predio","mis-predios","publicaciones","solicitudes","ventas","creditos","billetera"];
  assert.deepEqual(await p.locator("nav a").evaluateAll(as=>as.map(a=>a.hash.slice(1))),expected);
  for(const width of [1366,1024,768,390,360]){
   await p.setViewportSize({width,height:910});
   for(const key of expected){
    await p.goto(base+"/#"+key);
    await p.locator('nav [aria-current="page"][href="#'+key+'"]').waitFor({state:"attached"});
    await p.locator("main h1").waitFor();
    assert.equal(await p.locator("main .feedback.error").count(),0);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),role+" "+key+" "+width);
    if(key==="adquiridos")await p.getByText("NFT 4",{exact:true}).waitFor();
    if(key==="panel"&&[1366,390].includes(width)){
     await p.locator(".panorama").waitFor();
     await p.screenshot({path:dir+name+"-"+width+".png",fullPage:true,animations:"disabled"});
    }
   }
   if(width===390){
    await p.getByRole("button",{name:"Menú"}).click();
    await p.locator("nav a").first().click();
    await p.locator(".panorama").waitFor();
   }
  }
  for(const key of (i?["registro-predio","mis-predios","publicaciones","ventas","creditos","admin","validador"]:["adquiridos","explorar","acuerdos","admin","validador"])){
   await p.goto(base+"/#"+key);
   await p.getByRole("heading",{name:"Acceso restringido"}).waitFor();
  }
  await ctx.request.post(base+"/api/v1/auth/logout",{headers:{Origin:base,"X-Predio-Request":"1"}});
  await ctx.close();console.log(role,"OK");
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
