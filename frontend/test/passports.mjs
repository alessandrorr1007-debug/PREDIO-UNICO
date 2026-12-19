import assert from "node:assert/strict";
import {chromium} from "../../.cache/browser/node_modules/playwright-core/index.mjs";
import {createRequire} from "node:module";

const base=process.env.PREDIO_TEST_ORIGIN||"http://127.0.0.1:3000";
const browser=await chromium.launch({channel:"chrome",headless:true});
try {
  const cases=process.env.PREDIO_TEST_DIR?[[1,360],[2,820],[1,1440]]:[[4,360],[5,1280]];
  if (base==="http://127.0.0.1:13007") {
    assert(process.env.PREDIO_TEST_DIR);
    assert.equal((await (await fetch(base+"/api/v1/chain/config")).json()).chainId,11155111);
    // El NFT 2 puede no estar emitido todavía en una instalación nueva.
    const second=await fetch(base+"/api/v1/passports/2");
    if(second.status===404) cases[1][0]=1;
    else assert.equal(second.status,200);
  }
  for(const [id,width] of cases){
    const endpoint=base+"/api/v1/passports/"+id;
    const {url}=await (await fetch(endpoint)).json();
    const page=await browser.newPage({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500});
    const png=Buffer.from(await (await fetch(endpoint+"/qr")).arrayBuffer());
    await page.addScriptTag({path:createRequire(import.meta.url).resolve("jsqr")});
    const decoded=await page.evaluate(async data=>{
      const image=new Image();
      image.src="data:image/png;base64,"+data;
      await image.decode();
      const canvas=document.createElement("canvas");
      const w=canvas.width=image.width, h=canvas.height=image.height;
      const ctx=canvas.getContext("2d");
      ctx.drawImage(image,0,0);
      return jsQR(ctx.getImageData(0,0,w,h).data,w,h).data;
    },png.toString("base64"));
    assert.equal(decoded,url);
    assert.equal(new URL(decoded).origin,base);
    assert(url.endsWith("/"+id));
    assert.equal((await page.goto(decoded)).status(),200);
    const meta=await (await fetch(base+"/metadata/"+id)).json();
    assert.equal(meta.external_url,decoded);
    assert.equal(new URL(meta.image).origin,base);
    assert(await page.evaluate(async url=>{
      const image = new Image();
      image.src=url;
      await image.decode();
      return image.naturalWidth>0;
    },meta.image));
    assert.equal(page.url(),url);
    assert.equal((await page.context().cookies()).length,0);
    assert(await page.locator("#ficha details").count()>0);
    const firstEvent=page.locator(".timeline details").first();
    await firstEvent.locator("summary").click();
    assert.match(await firstEvent.innerText(),/0x[a-f0-9]{64}/i);
    const [download]=await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link",{name:"Descargar QR"}).click()
    ]);
    const chunks=[];
    for await(const chunk of await download.createReadStream())chunks.push(chunk);
    assert.deepEqual(Buffer.concat(chunks),png);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:process.env.PREDIO_TEST_DIR?process.env.PREDIO_TEST_DIR+"/shots/passport-"+width+".png":"docs/evidencias/fase7/nft-"+id+".png",fullPage:true});
    console.log(width,url,await page.locator("details").count());
    assert.equal((await page.goto(base+"/pasaporte/999999")).status(),404);
    await page.close();
  }
} finally {await browser.close()}
