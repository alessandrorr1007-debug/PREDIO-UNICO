import assert from "node:assert/strict";
import { chromium } from "../../.cache/browser/node_modules/playwright-core/index.mjs";

const url="http://127.0.0.1:13012";
const read=async()=> (await fetch(url+"/estado")).json();
const browser=await chromium.launch({channel:"chrome"});
try {
  for(const width of [1280,360]){
    const p=await browser.newPage({timezoneId:"Europe/Madrid",viewport:{width,height:850}});
    p.setDefaultTimeout(5000);
    await p.goto(url);
    const start=await read();
    assert.equal(start.stage,0);
    const change=async seconds=>{
      const stamp=start.expiry+seconds;
      await p.locator("#target").fill(new Date((stamp-18000)*1000).toISOString().slice(0,19));
      const response=p.waitForResponse(r=>r.url().includes("/reloj/"));
      await p.locator("#apply").click();
      assert.equal((await response).status(),200);
      const s=await read();
      assert.equal(s.stage,seconds<0?1:2);
      assert.equal(s.now,stamp);
      await p.getByText(s.title,{exact:true}).waitFor();
      assert.equal(s.credit,"0.0");
    };
    for(const offset of [-3600,3600,-1,0]) await change(offset);
    const step=async()=>{
      const s=await read();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.locator("#step").click();
      await p.waitForFunction(action=>!document.querySelector("#step").disabled && document.querySelector("#step").textContent!==action,s.action);
      return read();
    };
    const closed=await step();
    assert.equal(closed.credit,"0.075");
    assert.equal((await fetch(url+"/reloj/3/"+start.first,{method:"POST",headers:{Origin:url}})).status,400);
    const paid=await step();
    assert.equal(paid.owner,start.owner);
    assert.equal(paid.balance,"0.0");
    assert.equal(paid.credit,"0.0");
    assert.equal(paid.withdrawal.amount,"0.075");
    assert(await p.locator("#proof").isVisible());
    assert.equal((await step()).stage,0);
    console.log(width,"· fechas antes, después, retroceso, límite, cierre, retiro y reinicio correctos");
    await p.close();
  }
} finally { await browser.close(); }
