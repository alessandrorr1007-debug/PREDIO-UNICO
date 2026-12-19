import { api, segment } from "./api.js";
import { config, sendContract } from "./web3.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const key = (user) => "predio-tx-" + user.id;
export function history(user) {
  try { return JSON.parse(localStorage.getItem(key(user)) || "[]"); } catch { return []; }
}
function remember(user, item) {
  try {
    const items = [item, ...history(user).filter(({ hash }) => hash !== item.hash)].slice(0, 12);
    localStorage.setItem(key(user), JSON.stringify(items));
  } catch { /* La operación también puede consultarse por el hash. */ }
}
export async function refreshHistory(user) {
  const { chainId } = await config();
  const results = await Promise.all(history(user).map(async (entry) => {
    if (entry.chainId !== undefined && entry.chainId !== chainId) return { ...entry, state: "unverified" };
    if (chainId === 11155111 && entry.chainId === undefined) return { ...entry, state: "unverified" };
    try {
      const url = "/transactions/" + segment(entry.hash);
      const { state } = await api(url).catch(async (error) => {
        if (error.status !== 404) throw error;
        await api("/transactions", "POST", { hash: entry.hash });
        return api(url);
      });
      const wasConfirmed = Boolean(entry.wasConfirmed || ["confirmed", "reorganized"].includes(entry.state) || state === "confirmed");
      const display = state === "pending" && wasConfirmed ? "reorganized" : state;
      return { ...entry, chainId, state: display, wasConfirmed };
    } catch { return { ...entry, state: "unverified" }; }
  }));
  for (const item of [...results].reverse()) remember(user, item);
  return results;
}

export async function transact(options, report) {
  const { user, label } = options;
  report(options.summary ? options.summary+" · Revisa MetaMask." : "Revisa la operación en MetaMask.", "pending");
  const { chainId } = await config();
  let tx = await sendContract(options);
  let item = { hash: tx.hash, label, state: "pending", chainId };
  remember(user, item);
  report("Transacción enviada. Esperando inclusión en la red de prueba.", "pending");
  await api("/transactions", "POST", { hash: tx.hash }).catch(() => {});
  try {
    const receipt = await tx.wait(1, 60000);
    if (!receipt) return { ...item, state: "pending" };
  } catch (error) {
    if (error.code === "TRANSACTION_REPLACED") {
      if (error.cancelled) {
        remember(user, { ...item, state: "cancelled" });
        return { ...item, state: "cancelled" };
      }
      remember(user, { ...item, state: "replaced" });
      tx = error.replacement;
      item = { hash: tx.hash, label, state: "pending", chainId };
      remember(user, item);
    } else if (error.receipt?.status === 0) {
      remember(user, { ...item, state: "failed" });
      return { ...item, state: "failed" };
    } else if (error.code === "TIMEOUT") {
      return item;
    } else throw error;
  }
  report("Recibo detectado. Esperando la verificación del servidor.", "pending");
  await api("/transactions", "POST", { hash: tx.hash }).catch(() => {});
  const attempts = chainId === 11155111 ? 20 : 12;
  for (let i = 0; i < attempts; i++) {
    const status = await api("/transactions/" + segment(tx.hash)).catch(() => null);
    if (["confirmed", "failed", "unrelated"].includes(status?.state)) {
      item.state = status.state;
      item.wasConfirmed = status.state === "confirmed";
      remember(user, item);
      return item;
    }
    if (i+1 < attempts) await sleep(chainId === 11155111 ? 3000 : 1400);
  }
  return item;
}
