import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { Interface, getAddress } from "ethers";

const json = path => JSON.parse(readFileSync(new URL("../../deployments/"+path,import.meta.url)));
const manifest = json("sepolia-v2.json");
const nft = manifest.contracts.PredioNFT;
const abi = new Interface(json(nft.abi));

export function nftReader() {
  const env = parseEnv(readFileSync(process.env.PREDIO_RPC_PROFILE || ".env","utf8"));
  const endpoints = [env.SEPOLIA_RPC_URL,env.SEPOLIA_RPC_FALLBACK_URL].filter(Boolean).map(raw => {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !/sepolia/i.test(url.hostname) || /mainnet/i.test(url.hostname))
      throw Error("RPC incompatible");
    return url;
  });
  async function read(token) {
    for (const endpoint of endpoints) {
      try {
        const signal = AbortSignal.timeout(6000);
        async function rpc(method,params) {
          const response = await fetch(endpoint,{method:"POST",redirect:"error",signal,
            headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
          const {result} = await response.json();
          if (!response.ok || !result) throw Error("RPC sin resultado");
          return result;
        }
        const [chain,tag] = await Promise.all([rpc("eth_chainId",[]),rpc("eth_blockNumber",[])]);
        if (BigInt(chain)!==BigInt(manifest.chainId) || !/^0x[0-9a-f]+$/i.test(tag)) continue;
        async function call(method) {
          const data = abi.encodeFunctionData(method,[token]);
          const raw = await rpc("eth_call",[{to:nft.address,data},tag]);
          return abi.decodeFunctionResult(method,raw)[0];
        }
        const [owner,uri] = await Promise.all([call("ownerOf"),call("tokenURI")]);
        return {owner:getAddress(owner),uri,block:BigInt(tag).toString()};
      } catch { /* Intentar el segundo RPC sin revelar la URL privada. */ }
    }
    throw Error("No se pudo verificar el NFT de Sepolia.");
  }
  // Las recargas simultáneas de una misma ficha comparten la consulta.
  const cache = new Map();
  return token => {
    if (!cache.has(token)) {
      cache.set(token,read(token));
      setTimeout(()=>cache.delete(token),15000).unref();
    }
    return cache.get(token);
  };
}
