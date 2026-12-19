import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogPage, loadCatalog } from "../../frontend/js/catalog.js";
import { timeLeft } from "../../frontend/js/deadline.js";

const listings = Array.from({length:204}, (_,i)=>({
  id:i, title:"Parcela río", zone:i%2?"Norte":"Sur", state:"available",
  summary:"Moche", priceWei:String(10n**18n+BigInt(i))
}));

test("Zona y rango inclusivo con precisión de un wei",()=>{
  const result=catalogPage(listings,{search:"RIO",zone:"Norte",min:"1,000000000000000001",max:"1.000000000000000003"});
  assert.deepEqual(result.items.map(x=>x.id),[1,3]);
  assert.equal(catalogPage(listings,{max:"0"}).total,0);
  assert.equal(catalogPage(listings,{state:"reserved"}).total,0);
  assert.throws(()=>catalogPage(listings,{min:"2",max:"1"}));
  for(const min of ["-1","1e3","1.0000000000000000001"])assert.throws(()=>catalogPage(listings,{min}));
});

test("La paginación avanza incluso con un lote de ofertas cerradas",async()=>{
  const batches = new Map([
    ["/listings",{listings:listings.slice(0,100),next:"a"}],
    ["/listings?after=a",{listings:[],next:"b",stale:true}],
    ["/listings?after=b",{listings:listings.slice(100,200),next:"c"}],
    ["/listings?after=c",{listings:listings.slice(200),next:null}]
  ]);
  const data=await loadCatalog(path=>batches.get(path));
  assert.equal(data.stale,true);
  const {pages}=catalogPage(data.listings,{});
  const result=Array.from({length:pages},(_,i)=>catalogPage(data.listings,{},i+1).items).flat();
  assert.deepEqual(result,listings);
});

test("El contador no se hace negativo ni reinicia a las 24 horas",()=>{
  assert.equal(timeLeft(86400),"24:00:00");
  assert.equal(timeLeft(604800),"168:00:00");
  assert.equal(timeLeft(59.4),"00:01:00");
  assert.equal(timeLeft(-1),"00:00:00");
});
