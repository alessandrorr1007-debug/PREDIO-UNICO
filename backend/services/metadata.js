// Reviewed display fields only. Never serialize a property, user or chain payload.
const sensitive = /@|(?:REG|CAT)[\s-]*\d{8}|0x[\da-f]{40}|https?:|www\.|\.pdf\b|[<>]|[+-]?\d{1,3}[.,]\d{4,}|\b\d{7,}\b/iu;
function display(value, fallback) {
  const text = String(value ?? "").normalize("NFKC").replace(/[\p{Cf}]/gu, "").trim();
  return !text || sensitive.test(text) ? fallback : text;
}

export function passportFields(row, chain, tokenId, origin, stale) {
  const { chainId, nft } = chain;
  const id = `${chainId}/${nft}/${tokenId}`;
  return {
    id, tokenId, chainId, contract: nft, network: chainId === 11155111 ? "Sepolia" : "Hardhat local",
    url: new URL("/pasaporte/" + id, origin).href,
    title: display(row.title, "Predio NFT " + tokenId),
    summary: display(row.summary, "Resumen no disponible para publicación."),
    zone: display(row.zone, "Zona no publicada"), area: String(row.area), stale
  };
}

// Solo portadas públicas del catálogo, nunca documentos privados.
export function coverPath(tokenId) {
  return "/ui/assets/" + ["andes", "valle", "costa"][Number(BigInt(tokenId) % 3n)] + ".webp";
}

export function metadata(p) {
  return {
    name: p.title, description: p.summary, external_url: p.url,
    image: new URL(coverPath(p.tokenId), p.url).href,
    attributes: [
      { trait_type: "Área (m²)", value: p.area },
      { trait_type: "Zona", value: p.zone },
      { trait_type: "Red", value: p.network },
      { trait_type: "Contrato", value: p.contract },
      { trait_type: "Token", value: p.tokenId }
    ], stale: p.stale
  };
}
