import { api } from "./api.js";

export async function loadCatalog(read = api, minimum = Infinity) {
  const listings = [];
  let next, stale = false;
  do {
    const page = await read("/listings" + (next ? "?after=" + encodeURIComponent(next) : ""));
    if (next && page.next && page.next <= next) throw new Error("No se pudo avanzar en el catálogo.");
    listings.push(...page.listings);
    stale ||= page.stale;
    next = page.next;
  } while (next && listings.length < minimum);
  return { listings, stale };
}

const plain = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function limit(value) {
  const raw = value?.trim().replace(",", ".");
  if (!raw) return null;
  if (!/^\d{1,60}(\.\d{1,18})?$/.test(raw)) throw new Error("Usa precios positivos o cero, con hasta 18 decimales.");
  const [whole, fraction = ""] = raw.split(".");
  const amount = BigInt(whole + fraction.padEnd(18,"0"));
  if (amount >= 2n ** 256n) throw new Error("Precio fuera de rango.");
  return amount;
}

export function catalogPage(listings, { search="", zone, state, min, max }, page=1) {
  const low = limit(min), high = limit(max), query = plain(search.trim());
  if (low !== null && high !== null && low > high) throw new Error("El mínimo supera al máximo.");
  const matches = listings.filter(item =>
    (!zone || item.zone === zone) && (!state || item.state === state) &&
    (low === null || BigInt(item.priceWei) >= low) && (high === null || BigInt(item.priceWei) <= high) &&
    plain(item.title+" "+item.zone+" "+item.summary).includes(query));
  const size = 9, pages = Math.max(1, Math.ceil(matches.length / size));
  const current = Math.max(1, Math.min(page, pages));
  return { items:matches.slice((current-1)*size,current*size), current, pages, total:matches.length };
}
