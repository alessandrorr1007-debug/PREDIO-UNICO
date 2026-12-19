import test from "node:test";
import assert from "node:assert/strict";
import { passportFields, metadata } from "../../backend/services/metadata.js";
import { renderPassport } from "../../frontend/js/history.js";

test("el pasaporte publica únicamente los campos permitidos y conserva la URL",()=>{
  const chain={chainId:31337,nft:"0x"+"1".repeat(40)};
  const record={title:"Parcela",summary:"Prueba",area:"152.00",zone:"Moche",email:"privado@example.org",owner:"privado",storage_key:"privado"};
  const make=r=>passportFields(r,chain,"4","http://127.0.0.1:3000",false);
  const p=make(record);
  assert.equal(p.url,make({...record,owner:"otro"}).url);
  assert.equal(metadata(p).external_url,p.url);
  assert.equal(metadata(p).image,"http://127.0.0.1:3000/ui/assets/valle.webp");
  assert.deepEqual(Object.keys(p).sort(),"area chainId contract id network stale summary title tokenId url zone".split(" "));
  assert.doesNotMatch(JSON.stringify([p,metadata(p)]),/privado/);
  for (const field of ["REG-00000001","CAT-12345678","nombre@ejemplo.org","-8.123456, -79.123456","expediente.pdf","https://example.org","<script>"]){
    const blocked=make({...record,title:field,summary:field,zone:field});
    assert(!JSON.stringify([blocked,metadata(blocked)]).includes(field));
    assert(!renderPassport({...blocked,events:[]}).includes(field));
  }
});
