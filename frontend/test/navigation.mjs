import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {chromium} from "../../.cache/browser/node_modules/playwright-core/index.mjs";

// No server, database, browser extension or RPC. Only explicitly listed GETs.
const origin="http://predio.test";
const shots=".cache/clean25/screens";
await mkdir(shots,{recursive:true});
const data={
  "listings":{listings:["Parcela Valle de Moche","Terreno Mirador del Valle","Lote Senderos del Norte"].map((title,i)=>({
    title,id:"11111111-1111-1111-1111-11111111111"+i,area:150+i*25,zone:"La Libertad",state:"available",
    tokenId:String(i+1),priceWei:"50000000000000000",summary:"Terreno de prueba"
  }))},
  "admin/users":[], "admin/validators":[], "admin/reviews":[], "admin/audit":[], "admin/sync":{height:100},
  "review/queue":[], "properties/mine":{tokens:[],properties:[]}, "requests/mine":{requests:[]},
  "agreements":{agreements:[],creditWei:"0"}, "listings/mine":{listings:[]}, "chain/config":{chainId:31337}
};
const browser=await chromium.launch({channel:"chrome",headless:true});
const errors=[];
try{
 for(const role of ["guest","admin","validator","seller","buyer"]){
  const page=await browser.newPage({serviceWorkers:"block"});
  page.setDefaultTimeout(6000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  await page.route("**/*",async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname;
    if(url.origin===origin&&req.method()==="GET"){
      if(path==="/")return route.fulfill({path:"frontend/pages/index.html"});
      if(path==="/ui/vendor/ethers.js")return route.fulfill({path:"node_modules/ethers/dist/ethers.min.js"});
      if(/^\/ui\/(css|js|assets)\/[\w.-]+$/.test(path))return route.fulfill({path:path.replace("/ui/","frontend/")});
      if(path==="/api/v1/me")return route.fulfill({json:role==="guest"?null:{role,id:role,email:role+"@example.test",wallet:"0x"+"1".repeat(40)}});
      const key=path.slice("/api/v1/".length);
      if(path.startsWith("/api/v1/")&&Object.hasOwn(data,key))return route.fulfill({json:data[key]});
    }
    errors.push(path);
    await route.abort();
  });
  const guest=role==="guest";
  await page.goto(origin+"/#"+(guest?"proyecto":"panel"));
  await page.locator("main h1").first().waitFor();
  assert.equal(new URL(page.url()).hash,guest?"#inicio":"#panel");
  const links=page.locator("#nav a");
  const routes=await links.evaluateAll(nodes=>nodes.map(a=>a.hash));
  if(guest)routes.push("#ingresar","#registro");
  else assert(routes.length>=3);
  for(const width of [1440,820,721,720,360]){
    await page.setViewportSize({width,height:900});
    if(guest){
      await page.goto(origin+"/#proyecto");
      await page.waitForURL(origin+"/#inicio");
      await page.locator("main h1").first().waitFor();
      const menu=page.locator(".menu-toggle");
      assert.equal(await menu.isVisible(),width<=720);
      if(width<=720)await menu.click();
      assert.deepEqual(await page.locator("#nav a:visible,#access a:visible").allTextContents(),["Inicio","Explorar","Ingresar","Crear cuenta"]);
      if([1440,820,360].includes(width))await page.screenshot({path:shots+"/menu-"+width+".png",animations:"disabled"});
      if(width<=720){
        await page.keyboard.press("Escape");
        assert.equal(await menu.getAttribute("aria-expanded"),"false");
      }
    }
    for(const hash of routes){
      await page.goto(origin+"/"+hash);
      await page.locator("main h1").first().waitFor();
      assert.doesNotMatch(await page.locator("main h1").first().innerText(),/Acceso restringido|Página no disponible/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),role+hash+width);
      if(guest&&[1440,820,360].includes(width))await page.screenshot({path:shots+"/guest-"+hash.slice(1)+"-"+width+".png",fullPage:true,animations:"disabled"});
    }
  }
  if(!guest){
    await page.goto(origin+(role==="admin"?"#registro-predio":"#admin"));
    await page.getByRole("heading",{name:"Acceso restringido"}).waitFor();
  }
  console.log(role,routes.length,"routes x 5 OK");
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log("No unexpected requests or console errors");
}finally{await browser.close()}
