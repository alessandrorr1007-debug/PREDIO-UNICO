import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, mkdir } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import mysql from "mysql2/promise";
import { Contract, JsonRpcProvider, Wallet, getBytes } from "ethers";

const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE||".cache/browser/node_modules/playwright-core/index.mjs")));
const browser=await chromium.launch({executablePath:process.env.CHROME_EXE||"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
const testDir=process.env.PREDIO_TEST_DIR||".cache/phase6";
const fixture=JSON.parse(await readFile(testDir+"/browser.json","utf8"));
const origin=process.env.PREDIO_TEST_ORIGIN||"http://127.0.0.1:3000";
const rpc=new JsonRpcProvider(process.env.TEST_LOCAL_RPC||"http://127.0.0.1:8545",undefined,{cacheTimeout:-1});
assert.equal((await rpc.getNetwork()).chainId,31337n);
const account=Object.fromEntries(Object.entries(fixture.accounts).map(([role,item])=>[role,{...item,wallet:new Wallet(item.key,rpc)}]));
const issues=[];
const capture=resolve(process.env.PREDIO_TEST_DIR?testDir+"/shots":"docs/evidencias/fase6");
await mkdir(capture,{recursive:true});
const shot=(page,name)=>page.screenshot({path:resolve(capture,name+".png"),fullPage:true,animations:"disabled"});
const verifyWidth=async page=>{
 const sizes=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
 assert.equal(sizes[0],sizes[1],"Desborde en "+page.url()+" "+sizes.join("/"));
};
async function inspectScreen(page,name){
 if(process.env.PREDIO_VISUAL!=="1")return;
 const before=page.viewportSize();
 for(const width of [1440,820,360]){
   await page.setViewportSize({width,height:900});
   await verifyWidth(page);
   await shot(page,name+"-"+width);
 }
 await page.setViewportSize(before);
}
const heading=async(page,name)=>{
 await page.getByRole("heading",{name,exact:true}).first().waitFor();
 await verifyWidth(page);
};
const status=async(page,text)=>{
 try{await page.locator("#feedback").filter({hasText:text}).waitFor({state:"visible",timeout:35000});}
 catch(error){console.log(page.url(),await page.locator("#feedback").textContent());throw error;}
 await verifyWidth(page);
};
const go=async (page,name)=>{
 const url=origin+"/#"+name;
 if(page.url()===url) {
   await page.evaluate(()=>window.dispatchEvent(new HashChangeEvent("hashchange")));
 } else await page.goto(url);
};
const click=(page,name)=>page.getByRole("button",{name,exact:true}).first().click();
const fill=(page,name,value)=>page.getByLabel(name,{exact:true}).fill(value);

async function context(role,viewport={width:1280,height:900}) {
 const mobile=Boolean(role && process.env.PREDIO_MOBILE==="1");
 if(mobile)viewport={width:360,height:800};
 const ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
 const page=await ctx.newPage();
 page.on("pageerror",(error)=>issues.push(error.message));
 page.on("response",r=>{if(r.status()>=400&&r.status()!==401)console.log(r.status(),r.url());});
 if(role) {
   const wallet=account[role].wallet;
   await page.exposeFunction("predioRpc",async ({method,params=[]})=>{
     try {
       if(method==="personal_sign")return {result:await wallet.signMessage(getBytes(params[0]))};
       if(method==="eth_sendTransaction"){
         const {to,data,value,gas}=params[0];
         const tx=await wallet.sendTransaction({to,data,value,gasLimit:gas||undefined});
         return {result:tx.hash};
       }
       return {result:await rpc.send(method,params)};
     } catch(error){return {error:{code:Number.isInteger(error.code)?error.code:-32603,message:error.shortMessage||"RPC de pruebas"}};}
   });
   await page.addInitScript(({address})=>{
     let current=address;
     let chain="0x7a69";
     let reject=false;
     const events=new Map();
     const emit=(name,value)=>events.get(name)?.forEach((fn)=>fn(value));
     window.testWallet={nextReject:()=>{reject=true;},chain:(id)=>{chain=id;emit("chainChanged",id);},
       account:(value)=>{current=value;emit("accountsChanged",[value]);}};
     window.ethereum={
       isMetaMask:true,
       on:(name,callback)=>events.set(name,[...(events.get(name)||[]),callback]),
       async request({method,params=[]}) {
         if(["eth_requestAccounts","eth_accounts"].includes(method))return [current];
         if(method==="eth_chainId")return chain;
         if(method==="wallet_switchEthereumChain"){window.testWallet.chain(params[0].chainId);return null;}
         if(reject&&["personal_sign","eth_sendTransaction"].includes(method)){
           reject=false;throw Object.assign(new Error("User rejected"),{code:4001});
         }
         const {result,error}=await window.predioRpc({method,params});
         if(error)throw Object.assign(new Error(error.message),{code:error.code});
         return result;
       },
     };
   },{address:wallet.address});
 }
 return {ctx,page};
}

async function register(page,role) {
 if(["seller","buyer"].includes(role)){
 await go(page,"registro");
 await heading(page,"Crea tu cuenta");
 await page.locator(`input[name="role"][value="${role==="seller"?"seller":"buyer"}"]`).check();
 await fill(page,"Correo electrónico",account[role].email);
 await fill(page,"Contraseña",fixture.password);
 await page.locator("main").getByRole("button",{name:"Crear cuenta",exact:true}).click();
 }else await go(page,"ingresar");
 await heading(page,"Ingresa a PredioÚnico");
 await fill(page,"Correo electrónico",account[role].email);
 await fill(page,"Contraseña",fixture.password);
 await page.locator("main").getByRole("button",{name:"Ingresar",exact:true}).click();
 await heading(page,{admin:"Administración",validator:"Mis revisiones",buyer:"Mis compras",seller:"Mis ventas"}[role]);
 await page.getByRole("link",{name:"Gestionar billetera"}).click();
 await click(page,"Conectar MetaMask");
 await page.getByText(account[role].wallet.address.toLowerCase(),{exact:true}).waitFor();
 if(role==="buyer"){
   await page.evaluate(()=>window.testWallet.nextReject());
   await click(page,"Firmar y vincular");
   await status(page,"Cancelaste");
 }
 await click(page,"Firmar y vincular");
 await status(page,"Billetera vinculada.");
 await page.locator("[data-balance]").filter({hasText:"ETH"}).waitFor();
 await inspectScreen(page,role+"-connected");
}

const schema=JSON.parse(await readFile(testDir+"/manifest.json","utf8"));
const nftABI=JSON.parse(await readFile("deployments/abi/PredioNFT.json","utf8"));
const marketABI=JSON.parse(await readFile("deployments/abi/PredioMarketplace.json","utf8"));
const nft=new Contract(schema.contracts.PredioNFT.address,nftABI,rpc);
const market=new Contract(schema.contracts.PredioMarketplace.address,marketABI,rpc);
const send=async (p)=>(await p).wait();

async function sessionApi(ctx,path,method="GET",data){
 const response=await ctx.request.fetch(origin+"/api/v1"+path,{method,headers:{"X-Predio-Request":"1",Origin:origin},
   ...(method!=="GET"?(data?.multipart?data:{data:data??{}}):{})});
 assert(response.ok(),`${method} ${path} ${response.status()}: ${await response.text()}`);
 return response.status()===204?null:response.json();
}
const awaitToken=async (ctx,id)=>{
 for(let i=0;i<25;i++){
  const data=await sessionApi(ctx,"/properties/mine");
  if(data.tokens.some((item)=>item.tokenId===id)&&!data.stale)return;
  await new Promise((r)=>setTimeout(r,600));
 }
 assert.fail("No se proyectó el NFT.");
};

async function projection() {
 const db=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),
   database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD,
   serverPublicKey:await readFile(process.env.DB_SERVER_PUBLIC_KEY)});
 try {
   const [[row]]=await db.query("SELECT projection FROM chain_state WHERE id=1 AND fresh=TRUE");
   return typeof row.projection==="string"?JSON.parse(row.projection):row.projection;
 } finally {await db.end();}
}

async function addListing(contexts,index,title,zone,amount) {
 const [seller,admin,validator]=contexts;
 const app=await sessionApi(seller,"/properties","POST",{title,summary:"Terreno académico con acceso por camino y entorno agrícola.",area:"245.00",zone,
   identifiers:[{kind:"registry",authority:"REG-DEMO",jurisdiction:"TRUJILLO-DEMO",code:"REG-0000000"+index}]});
 await sessionApi(seller,`/properties/${app.id}/documents`,"POST",{multipart:{version:"1",document:{name:"respaldo.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.7\n%%EOF")}}});
 await sessionApi(seller,`/properties/${app.id}/submit`,"POST",{version:1});
 const {id:validatorId}=await sessionApi(validator,"/me");
 await sessionApi(admin,`/admin/reviews/${app.id}/assignment`,"POST",{validatorId,version:1});
 await sessionApi(validator,`/review/${app.id}/decision`,"POST",{decision:"approved",reason:"Expediente académico revisado.",version:1});
 const permit=await sessionApi(validator,`/review/${app.id}/approval-permit`,"POST",{version:1});
 const p=permit.terms;
 const contract=nft.connect(account.validator.wallet);
 await send(contract.approveProperty(p.propertyKey,p.versionRef,p.recipient,p.epoch,p.sigExpiry,p.nonce,permit.signature));
 await send(contract.mintProperty(p.propertyKey,p.versionRef,p.recipient));
 const tokenId=String(await nft.tokenByProperty(p.propertyKey));
 await awaitToken(seller,tokenId);
 await sessionApi(seller,"/listings","POST",{tokenId,priceWei:amount});
}

try {
 const admin=await context("admin"), validator=await context("validator"), seller=await context("seller"), buyer=await context("buyer");
 loadEnvFile(testDir+"/server.env");
 await promisify(execFile)(process.execPath,["scripts/bootstrap-admin.js"],{env:{...process.env,BOOTSTRAP_ADMIN_EMAIL:account.admin.email,BOOTSTRAP_ADMIN_PASSWORD:fixture.password}});
 await register(admin.page,"admin");
 await go(admin.page,"admin");
 await fill(admin.page,"Correo del validador",account.validator.email);
 await fill(admin.page,"Contraseña del validador",fixture.password);
 await click(admin.page,"Crear validador");
 await status(admin.page,"Validador creado");
 for(const [name,{page}] of Object.entries({validator,seller,buyer}))await register(page,name);
 console.log("Cuentas y billeteras verificadas.");
 await go(admin.page,"admin");
 await heading(admin.page,"Administración");
 const line=admin.page.locator(".record").filter({hasText:account.validator.email});
 await line.getByRole("button",{name:"Autorizar en cadena"}).click();
 await status(admin.page,"El servidor confirmó");
 assert.equal(await admin.page.getByText("Habilitar acceso",{exact:true}).count(),0);
 await go(buyer.page,"admin");
 await heading(buyer.page,"Acceso restringido");
 assert.equal((await buyer.ctx.request.get(origin+"/api/v1/admin/users")).status(),403);

 await go(seller.page,"registro-predio");
 await fill(seller.page,"Código registral","REG-00000001");
 await fill(seller.page,"Título público","Parcela Valle de Moche");
 await fill(seller.page,"Descripción pública","Terreno académico con acceso por camino vecinal y vista a los campos del valle.");
 await fill(seller.page,"Área en m²","150");
 await fill(seller.page,"Zona pública ficticia","Moche · La Libertad");
 await click(seller.page,"Guardar borrador");
 await heading(seller.page,"Parcela Valle de Moche");
 await inspectScreen(seller.page,"expediente");
 await seller.page.getByLabel("PDF de hasta 10 MiB").setInputFiles({name:"expediente.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.7\n%%EOF")});
 await click(seller.page,"Cargar PDF");
 await status(seller.page,"PDF guardado");
 const documentURL=await seller.page.getByRole("link",{name:"Descargar PDF · versión 1"}).getAttribute("href");
 assert.equal((await buyer.ctx.request.get(origin+documentURL)).status(),404);
 await click(seller.page,"Enviar a revisión");
 await status(seller.page,"Expediente enviado");
 await go(admin.page,"admin");
 await heading(admin.page,"Administración");
 await click(admin.page,"Asignar");
 await status(admin.page,"Expediente asignado");
 await go(validator.page,"validador");
 await validator.page.getByRole("link",{name:"Abrir revisión"}).click();
 await heading(validator.page,"Parcela Valle de Moche");
 assert.equal((await validator.ctx.request.get(origin+documentURL)).status(),200);
 await validator.page.locator("select[name=decision]").selectOption("observed");
 await fill(validator.page,"Motivo","Completa el respaldo del expediente.");
 await click(validator.page,"Registrar decisión");
 await status(validator.page,"Decisión registrada");
 await go(seller.page,"mis-predios");
 await seller.page.getByRole("link",{name:"Abrir expediente"}).click();
 await click(seller.page,"Crear versión de subsanación");
 await status(seller.page,"Nueva versión creada.");
 await seller.page.getByLabel("PDF de hasta 10 MiB").setInputFiles({name:"subsanacion.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.7\n%%EOF")});
 await click(seller.page,"Cargar PDF");
 await status(seller.page,"PDF guardado");
 await click(seller.page,"Enviar a revisión");
 await status(seller.page,"Expediente enviado");
 await go(admin.page,"admin");
 await click(admin.page,"Asignar");
 await status(admin.page,"Expediente asignado");
 await go(validator.page,"validador");
 await validator.page.getByRole("link",{name:"Abrir revisión"}).click();
 await heading(validator.page,"Parcela Valle de Moche");
 await fill(validator.page,"Motivo","El expediente académico cumple las condiciones de revisión.");
 await click(validator.page,"Registrar decisión");
 await status(validator.page,"Decisión registrada");
 await shot(validator.page,"validacion");
 await inspectScreen(validator.page,"revision");
 console.log("Acceso, PDF privado, asignación y decisión verificados.");
 await click(validator.page,"Registrar aprobación en cadena");
 await status(validator.page,"El servidor confirmó");
 await click(validator.page,"Emitir NFT");
 await status(validator.page,"El servidor confirmó");
 await go(seller.page,"mis-predios");
 await fill(seller.page,"Precio (ETH de prueba)","0.05");
 await click(seller.page,"Publicar terreno");
 await status(seller.page,"Terreno publicado");

 await addListing([seller.ctx,admin.ctx,validator.ctx],2,"Terreno Mirador del Valle","Laredo · La Libertad","75000000000000000");
 await addListing([seller.ctx,admin.ctx,validator.ctx],3,"Lote Senderos del Norte","Trujillo · La Libertad","62000000000000000");
 const visitor=await context();
 await go(visitor.page,"inicio");
 await heading(visitor.page,"Terrenos con historia verificable.");
 await visitor.page.keyboard.press("Tab");
 assert.equal(await visitor.page.evaluate(()=>document.activeElement.textContent),"Ir al contenido");
 assert(await visitor.page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
 await shot(visitor.page,"inicio-escritorio");
 if(process.env.PREDIO_VISUAL==="1"){
   await import("./accessibility.mjs");
   const header=await visitor.ctx.newPage();
   header.on("pageerror",error=>issues.push(error.message));
   header.on("response",r=>{
     if(r.status()>=400 && !(r.status()===401 && r.url()===origin+"/api/v1/me"))issues.push(r.status()+" "+r.url());
   });
   for(const width of [1440,820,721,720,360]){
     await header.setViewportSize({width,height:900});
     await go(header,"proyecto");
     await header.waitForURL(origin+"/#inicio");
     await heading(header,"Terrenos con historia verificable.");
     const menu=header.locator(".menu-toggle");
     assert.equal(await menu.isVisible(),width<=720);
     if(width<=720)await menu.click();
     const links=header.locator(".masthead nav a:visible, .masthead .access a:visible");
     assert.deepEqual(await links.allTextContents(),["Inicio","Explorar","Ingresar","Crear cuenta"]);
     assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(a=>a.hash)),["#inicio","#explorar","#ingresar","#registro"]);
     await verifyWidth(header);
     if([1440,820,360].includes(width))await shot(header,"menu-"+width);
     if(width<=720){
       await header.keyboard.press("Escape");
       assert.equal(await menu.getAttribute("aria-expanded"),"false");
       await menu.click();
       await links.first().click();
       assert.equal(await menu.getAttribute("aria-expanded"),"false");
     }
   }
   await header.close();
   console.log("Menú y redirección comprobados a 1440, 820, 721, 720 y 360 px.");
   for(const [role,owner,routes] of [
    ["guest",visitor,["inicio","ingresar","registro","explorar"]],
    ["admin",admin,["panel","admin","billetera"]],
    ["validator",validator,["panel","validador","billetera"]],
    ["seller",seller,["panel","registro-predio","mis-predios","publicaciones","solicitudes","ventas","creditos","billetera"]],
    ["buyer",buyer,["panel","explorar","solicitudes","acuerdos","adquiridos","billetera"]]
   ]){
    const preview=await owner.ctx.newPage();
    preview.on("pageerror",error=>issues.push(error.message));
    for(const route of routes){
      await go(preview,route);
      await preview.locator("main h1").first().waitFor();
      assert.equal(await preview.locator("main h1").first().textContent()==="Acceso restringido",false);
      for(const width of [1440,820,360]){
        await preview.setViewportSize({width,height:900});
        await verifyWidth(preview);
        await shot(preview,role+"-"+route+"-"+width);
      }
    }
    await preview.close();
   }
 }

 const mobile=await context(null,{width:360,height:800});
 await go(mobile.page,"inicio");
 await heading(mobile.page,"Terrenos con historia verificable.");
 assert(await mobile.page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
 await shot(mobile.page,"inicio-movil");
 await click(mobile.page,"Menú");
 await mobile.page.getByRole("navigation").getByRole("link",{name:"Explorar"}).click();
 await heading(mobile.page,"Explora terrenos");
 await fill(mobile.page,"Buscar terreno","moche");
 assert.equal(await mobile.page.locator("#results article").count(),1);
 await fill(mobile.page,"Buscar terreno","inexistente");
 await heading(mobile.page,"Sin coincidencias");
 await click(mobile.page,"Limpiar filtros");
 await fill(mobile.page,"Mínimo (ETH)","0,05");
 await fill(mobile.page,"Máximo (ETH)","0.05");
 assert.equal(await mobile.page.locator("#results article").count(),1);
 await fill(mobile.page,"Mínimo (ETH)","0.050000000000000001");
 await heading(mobile.page,"Revisa el precio");
 await click(mobile.page,"Limpiar filtros");
 await mobile.page.locator("#results article").nth(2).waitFor();
 assert.equal(await mobile.page.locator("#results article").count(),3);
 await verifyWidth(mobile.page);

 await go(buyer.page,"explorar");
 await heading(buyer.page,"Explora terrenos");
 await shot(buyer.page,"catalogo");
 console.log("Catálogo y navegación a 360 y 1280 px verificados.");
 await fill(buyer.page,"Buscar terreno","Moche");
 await buyer.page.getByRole("link",{name:"Ver terreno"}).click();
 await heading(buyer.page,"Sobre el terreno");
 await inspectScreen(buyer.page,"detalle");
 await click(buyer.page,"Solicitar compra");
 await heading(buyer.page,"Mis operaciones");
 await go(seller.page,"billetera");
 await seller.page.evaluate(()=>window.testWallet.chain("0x1"));
 await seller.page.getByText("Cambiar a la red de prueba",{exact:true}).waitFor();
 await click(seller.page,"Cambiar a la red de prueba");
 await seller.page.evaluate(()=>window.testWallet.account("0x0000000000000000000000000000000000000001"));
 await go(seller.page,"mis-compras");
 await click(seller.page,"Aceptar con MetaMask");
 await status(seller.page,"Selecciona la billetera vinculada");
 await seller.page.evaluate((address)=>window.testWallet.account(address),account.seller.wallet.address);
 seller.page.on("dialog",(dialog)=>dialog.accept());
 await seller.page.evaluate(()=>window.testWallet.nextReject());
 await click(seller.page,"Aceptar con MetaMask");
 await status(seller.page,"Cancelaste");
 const held=(await sessionApi(seller.ctx,"/requests/mine")).requests.find(x=>x.state==="signing");
 assert(held?.expiresAt);
 await seller.ctx.close();
 Object.assign(seller,await context("seller"));
 seller.page.on("dialog",dialog=>dialog.accept());
 await go(seller.page,"ingresar");
 await fill(seller.page,"Correo electrónico",account.seller.email);
 await fill(seller.page,"Contraseña",fixture.password);
 await seller.page.locator("main button[type=submit]").click();
 await heading(seller.page,"Mis ventas");
 await seller.page.getByRole("link",{name:"Gestionar billetera"}).click();
 await click(seller.page,"Conectar MetaMask");
 await seller.page.locator("p").filter({hasText:"Cuenta de MetaMask:"}).getByText(account.seller.wallet.address.toLowerCase(),{exact:true}).waitFor();
 const restored=(await sessionApi(seller.ctx,"/requests/mine")).requests.find(x=>x.id===held.id);
 assert.equal(restored.state,"signing");
 assert.equal(restored.expiresAt,held.expiresAt);
 console.log("Reserva verificada tras cerrar el contexto del vendedor e iniciar una sesión nueva.");
 await go(seller.page,"mis-compras");
 await seller.page.getByText("En firma",{exact:true}).waitFor();
 await click(seller.page,"Aceptar con MetaMask");
 await status(seller.page,"El servidor confirmó");
 await go(buyer.page,"mis-compras");
 await buyer.page.getByRole("link",{name:"Ver acuerdo"}).first().click();
 await heading(buyer.page,"Acuerdo 1");
 await shot(buyer.page,"acuerdo");
 await inspectScreen(buyer.page,"acuerdo");
 await click(buyer.page,"Depositar");
 await status(buyer.page,"El servidor confirmó");
 await click(buyer.page,"Liquidar");
 await status(buyer.page,"El servidor confirmó");
 const sold=await projection();
 assert.equal((await nft.ownerOf(1n)).toLowerCase(),account.buyer.wallet.address.toLowerCase());
 assert.equal(sold.sales["1"].state,"settled");
 assert.equal(sold.tokens["1"].owner,account.buyer.wallet.address.toLowerCase());
 await go(seller.page,"mis-compras");
 await click(seller.page,"Retirar crédito");
 await status(seller.page,"El servidor confirmó");
 assert.equal(await market.claimableWei(account.seller.wallet.address),0n);
 console.log("Compraventa liquidada: nuevo titular y crédito del vendedor retirado.");
 await go(buyer.page,"explorar");
 await fill(buyer.page,"Buscar terreno","Mirador");
 await buyer.page.getByRole("link",{name:"Ver terreno"}).click();
 await heading(buyer.page,"Sobre el terreno");
 await inspectScreen(buyer.page,"detalle");
 await click(buyer.page,"Solicitar compra");
 await heading(buyer.page,"Mis operaciones");
 await go(seller.page,"mis-compras");
 await click(seller.page,"Aceptar con MetaMask");
 await status(seller.page,"El servidor confirmó");
 await go(buyer.page,"acuerdo/2");
 await heading(buyer.page,"Acuerdo 2");
 await click(buyer.page,"Depositar");
 await status(buyer.page,"El servidor confirmó");
 const funded=await sessionApi(buyer.ctx,"/agreements/2");
 assert.equal(funded.state,"funded");
 await buyer.page.locator("[data-expiry]").filter({hasText:"Tiempo restante"}).waitFor();
 await rpc.send("evm_setNextBlockTimestamp",[Number(funded.expiresAt)]);
 await rpc.send("evm_mine",[]);
 for(let i=0;i<20;i++){
   const state=await sessionApi(buyer.ctx,"/agreements/2");
   if(state.actions.includes("expire"))break;
   await new Promise((done)=>setTimeout(done,400));
 }
 await buyer.page.getByRole("button",{name:"Cerrar por vencimiento"}).waitFor({timeout:30000});
 await click(buyer.page,"Cerrar por vencimiento");
 await status(buyer.page,"El servidor confirmó");
 const refunded=await sessionApi(buyer.ctx,"/agreements/2");
 const contract=await market.getAgreement(2);
 assert.equal(refunded.state,"expired");
 assert.equal(refunded.creditWei,"75000000000000000");
 assert.equal(contract.state,5n);
 const stored=await projection();
 assert.equal(stored.sales["2"].state,refunded.state);
 assert.equal(stored.credits[account.buyer.wallet.address.toLowerCase()],refunded.creditWei);
 assert.equal(refunded.creditWei,String(await market.claimableWei(account.buyer.wallet.address)));
 assert.equal((await nft.ownerOf(2n)).toLowerCase(),account.seller.wallet.address.toLowerCase());
 await shot(buyer.page,"devolucion-vencimiento");
 await inspectScreen(buyer.page,"devolucion");
 await click(buyer.page,"Retirar crédito");
 await status(buyer.page,"El servidor confirmó");
 assert.equal(await market.claimableWei(account.buyer.wallet.address),0n);
 assert.equal((await sessionApi(buyer.ctx,"/agreements/2")).creditWei,"0");
 console.log("Devolución por vencimiento: crédito retirado y NFT conservado por el vendedor.");
 await go(admin.page,"admin");
 await heading(admin.page,"Administración");
 await shot(admin.page,"administracion");
 if(process.env.PREDIO_VISUAL==="1"){
   await fill(admin.page,"Filtrar cuentas","validator@");
   assert.equal(await admin.page.locator(".directory .record:visible").count(),1);
   await click(admin.page,"Suspender");
   await inspectScreen(admin.page,"confirmacion");
   await click(admin.page,"Cancelar");
   await import("./passports.mjs");
   await import("./roles.mjs");
   await import("./t020-wallet-mobile.mjs");
 }
 if(process.env.PREDIO_MOBILE==="1")await import("./t020-mobile.mjs");
 assert.deepEqual(issues,[]);
 console.log("Navegador: cuentas, roles, PDF privado, validación, emisión, catálogo, firma rechazada, red/cuenta, venta y retiro verificados.");
} finally {
 await browser.close();
 rpc.destroy();
}




