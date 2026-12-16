import assert from "node:assert/strict";

const address = /^0x[0-9a-f]{40}$/;
const keys = (obj, names) => assert.deepEqual(Object.keys(obj).sort(),names.split(" ").sort(),"Campos públicos inesperados");
const integer = n => Number.isSafeInteger(n) && n>=0;
const kinds = ["PropertyMinted","Transfer","AgreementAccepted","DepositReceived","AgreementSettled","AgreementCancelled","AgreementExpired"];

export function validate(snapshot) {
  if(snapshot===null) return;
  keys(snapshot,"chainId origin nft market height tokens");
  const {chainId,origin,nft,market,height,tokens}=snapshot;
  assert(chainId===11155111 && integer(height) && height>0);
  const u=new URL(origin);
  assert(u.origin===origin && u.protocol==="https:" && !u.port && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname));
  assert(!/(^|\.)(localhost|local|invalid|test|example|example\.com|trycloudflare\.com|lhr\.life)$/.test(u.hostname));
  assert(nft!==market && [nft,market].every(a=>typeof a==="string" && address.test(a) && BigInt(a)!==0n));
  assert(Array.isArray(tokens));
  const seen=new Set();
  for(const t of tokens){
    keys(t,"tokenId title summary zone area events");
    assert(typeof t.tokenId==="string" && /^[1-9]\d{0,77}$/.test(t.tokenId) && BigInt(t.tokenId)<2n**256n && !seen.has(t.tokenId));
    seen.add(t.tokenId);
    for(const value of [t.title,t.summary,t.zone]){
      assert(typeof value==="string" && value.trim() && value.length<=1000);
      assert(!/[@<>\\/]|https?:|www\.|\.pdf\b|0x[\da-f]{8}|(?:REG|CAT)[ -]*\d|\d{7}|\d+[.,]\d{4}|\p{C}/iu.test(value.normalize("NFKC")),"Texto no apto para publicación");
    }
    assert(typeof t.area==="string" && /^\d{1,12}(\.\d{1,2})?$/.test(t.area) && Number(t.area)>0);
    assert(Array.isArray(t.events) && t.events[0]?.kind==="PropertyMinted");
    let last;
    for(const e of t.events){
      keys(e,"kind contract hash block index timestamp");
      assert(kinds.includes(e.kind) && e.contract===(kinds.indexOf(e.kind)<2?nft:market));
      assert(typeof e.hash==="string" && /^0x[0-9a-f]{64}$/.test(e.hash));
      assert([e.block,e.index,e.timestamp].every(integer) && e.block<=height && e.timestamp>0);
      assert(!last || (e.kind!=="PropertyMinted" && (e.block>last.block || (e.block===last.block && e.index>last.index))));
      last=e;
    }
  }
}
