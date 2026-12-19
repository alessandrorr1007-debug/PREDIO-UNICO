import { readFileSync } from "node:fs";
import { checklist } from "../services/checklist.js";
import { normalizePolygon } from "../services/geometry.js";
import { integrity } from "../services/integrity.js";
import QRCode from "qrcode";
import { one, rows, transaction } from "../db.js";
import { buffer, hashPattern, object, requireThat, uint256 } from "../http.js";
import { passportFields, metadata } from "../services/metadata.js";
import { renderPassport } from "../../frontend/js/history.js";

const template = readFileSync(new URL("../../frontend/pages/pasaporte.html", import.meta.url), "utf8");
const missing = () => requireThat(false, 404, "NOT_FOUND", "Pasaporte no disponible.");
const nftKinds = new Set(["PropertyMinted", "Transfer"]);
const marketKinds = new Set(["AgreementAccepted", "DepositReceived", "AgreementSettled", "AgreementCancelled", "AgreementExpired"]);

// A deposit refers to an agreement, not directly to a token. Only the canonical
// acceptance binds the two. Withdrawals can aggregate credits from several tokens.
export function publicEvents(events, chain, tokenId) {
  const agreements = new Set();
  const result = [];
  for (const e of events) {
    const isNFT = nftKinds.has(e.kind);
    if ((!isNFT && !marketKinds.has(e.kind)) || e.address !== (isNFT ? chain.nft : chain.market)
      || e.chain_id !== chain.chainId || !hashPattern.test(e.tx_hash)) continue;
    const p = object(e.payload);
    if (e.kind === "DepositReceived" ? !agreements.has(p.agreementId) : p.tokenId !== tokenId) continue;
    if (e.kind === "AgreementAccepted") agreements.add(p.agreementId);
    if (e.kind === "Transfer" && /^0x0{40}$/i.test(p.from)) continue;
    const holder = e.kind === "Transfer" ? p.to : e.kind === "PropertyMinted" ? p.recipient : null;
    result.push({ kind:e.kind, contract:e.address, hash:e.tx_hash, block:e.height,
      ...(/^0x[0-9a-f]{40}$/i.test(holder) ? { holder: holder.slice(0,8)+"…"+holder.slice(-6) } : {}),
      index:e.log_index, timestamp:Number(e.block_time),
      explorer:chain.chainId === 11155111 ? "https://sepolia.etherscan.io/tx/" + e.tx_hash : null });
  }
  return result;
}

async function history(db, chain, tokenId, height) {
  const events = await rows(db, `SELECT e.chain_id,e.kind,e.address,e.tx_hash,e.height,e.log_index,e.payload,b.block_time
    FROM chain_events e JOIN chain_blocks b ON b.height=e.height
    WHERE e.chain_id=? AND e.height<=? AND e.address IN (?,?)
      AND (e.payload->>'$.tokenId'=? OR (e.kind='DepositReceived' AND EXISTS (
        SELECT 1 FROM chain_events a WHERE a.chain_id=e.chain_id AND a.address=e.address
        AND a.kind='AgreementAccepted' AND a.payload->>'$.tokenId'=?
        AND a.payload->>'$.agreementId'=e.payload->>'$.agreementId')))
    ORDER BY e.height,e.log_index`, [chain.chainId,height,chain.nft,chain.market,tokenId,tokenId]);
  return publicEvents(events,chain,tokenId);
}

export function installPassports(app, pool, config, chain) {
  function respond(format) {
    return async (req,res) => {
      const {id,network,contract} = req.params;
      uint256(id,true);
      res.set("Referrer-Policy","no-referrer");
      if (format === "html") {
        res.set("Content-Security-Policy","default-src 'self'; img-src 'self' https://server.arcgisonline.com https://*.tile.openstreetmap.org data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
        if (network !== String(chain.chainId) || contract !== chain.nft) missing();
      }
      const passport = await transaction(pool,async db => {
        const state = await chain.state(db);
        const token = state.projection.tokens[id];
        if (!token) return null;
        const row = await one(db,`SELECT v.property_id,v.version,v.title,v.summary,v.area,v.zone,v.geometry,v.geometry_hash,v.area_calc,v.perimeter_m,v.validator_id FROM properties p
          JOIN property_versions v ON p.id=v.property_id
          WHERE p.property_key=? AND v.version_ref=? AND v.state='approved'`,
          [buffer(token.propertyKey),buffer(token.versionRef)]);
        if (!row) return null;
        const p = passportFields(row,chain,id,config.origin,!state.fresh || !state.recent);
        if (format === "integrity") return { stale: p.stale, ...await integrity(db, config.storage, row, token, chain, id) };
        if (format === "data" || format === "html") {
          p.geometry = row.geometry ? normalizePolygon(row.geometry) : null;
          p.areaCalc = row.area_calc == null ? null : Number(row.area_calc);
          p.perimeter = row.perimeter_m == null ? null : Number(row.perimeter_m);
          const review = await checklist(db, { id: row.property_id, current_version: row.version, validator_id: row.validator_id });
          p.requirements = { complete: review.complete, accepted: review.accepted,
            checklist: review.items.map(({ item, checked }) => ({ item, checked })) };
          p.integrity = await integrity(db, config.storage, row, token, chain, id);
        }
        if (format==="html" || format==="history") p.events=await history(db,chain,id,state.height);
        return p;
      });
      if (!passport && format!=="html") missing();
      if (format==="html") return res.status(passport?200:404).type("html")
        .send(template.replace("<!--passport-->",()=>renderPassport(passport && {...passport,wifiQR:Boolean(config.wifiLink)})));
      res.set("X-Predio-Stale",String(passport.stale));
      if (format==="qr") return res.type("png").send(await QRCode.toBuffer(config.wifiLink?.(passport.tokenId) ?? passport.url,{width:480,margin:4,errorCorrectionLevel:"M"}));
      if (format==="metadata") return res.json(metadata(passport));
      if (format==="history") return res.json({id:passport.id,stale:passport.stale,events:passport.events});
      res.json(passport);
    };
  }
  app.get("/pasaporte/:id", (req,res) => {
    uint256(req.params.id,true);
    res.redirect(302, `/pasaporte/${chain.chainId}/${chain.nft}/${req.params.id}`);
  });
  app.get("/pasaporte/:network/:contract/:id",respond("html"));
  app.get("/api/v1/passports/:id",respond("data"));
  app.get("/api/v1/passports/:id/integrity",respond("integrity"));
  app.get("/api/v1/passports/:id/qr",respond("qr"));
  app.get("/api/v1/passports/:id/history",respond("history"));
  app.get(["/metadata/:id","/api/v1/metadata/:id"],respond("metadata"));
}
