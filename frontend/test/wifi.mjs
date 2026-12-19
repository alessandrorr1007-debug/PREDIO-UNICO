import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chromium } from "../../.cache/browser/node_modules/playwright-core/index.mjs";
import { sharePassport, validAddress } from "../../scripts/pasaporte-wifi.mjs";

for(const ip of ["0.0.0.0","8.8.8.8","172.32.0.1","::1","192.168.0.999"]) assert(!validAddress(ip));
for(const ip of ["10.0.0.2","172.16.0.2","192.168.1.2"]) assert(validAddress(ip));
const browser=await chromium.launch({channel:"chrome"});
try {
  for(const token of ["1","2"]){
    const {server,url}=await sharePassport("127.0.0.1",token);
    try {
      const page=await browser.newPage({viewport:{width:360,height:800}});
      const origin=new URL(url).origin;
      for(const path of ["/","/api/v1/me","/api/v1/health","/api/v1/documents/1","/.env","/ui/js/app.js","/metadata/1","/pasaporte/2"])
        assert.equal((await fetch(origin+path)).status,404);
      assert.equal((await fetch(url,{method:"POST"})).status,403);
      const png=await fetch(url+"/qr");
      assert.equal(png.status,200);
      await page.addScriptTag({path:createRequire(import.meta.url).resolve("jsqr")});
      const decoded=await page.evaluate(async data=>{
        const img=new Image();
        img.src="data:image/png;base64,"+data;
        await img.decode();
        const c=document.createElement("canvas");
        c.width=img.width;c.height=img.height;
        const ctx=c.getContext("2d");
        ctx.drawImage(img,0,0);
        return jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height).data;
      },Buffer.from(await png.arrayBuffer()).toString("base64"));
      assert.equal(decoded,url);
      assert.equal((await page.goto(decoded)).status(),200);
      assert.equal(await page.locator("script").count(),0);
      assert((await page.locator(".timeline li").count())>0);
      assert((await page.locator(".eyebrow").textContent()).includes("NFT "+token));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.images[0].naturalWidth>0));
      console.log("QR temporal, historial y aislamiento correctos · NFT",token);
      await page.close();
    } finally { await new Promise(resolve=>server.close(resolve)); }
  }
} finally {await browser.close();}
