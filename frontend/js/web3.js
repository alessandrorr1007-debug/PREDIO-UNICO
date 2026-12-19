import { BrowserProvider, Contract, formatEther, parseEther } from "/ui/vendor/ethers.js";
import { api } from "./api.js";

export const eth = (value) => formatEther(value ?? "0");
export function wei(value) {
  if (!/^(0|[1-9]\d{0,59})(\.\d{1,18})?$/.test(String(value))) throw new Error("Ingresa un importe ETH válido.");
  const amount = parseEther(value);
  if (amount <= 0n || amount >= 2n ** 256n) throw new Error("El importe está fuera de rango.");
  return amount.toString();
}

let raw;
let provider;
let selected = null;
let chainId = null;
let connected = false;
let configuration;
const interfaces = new Map();
const change = () => dispatchEvent(new Event("predio-wallet"));

function injector() {
  const injected = globalThis.ethereum;
  return injected?.providers?.find((item) => item.isMetaMask) || (injected?.isMetaMask ? injected : null);
}

export function walletState() { return { installed: Boolean(injector()), selected, chainId, connected }; }
export const networkName = (id) => id === 31337 ? "Hardhat local" : id === 11155111 ? "Sepolia" : "Red no admitida";
export const config = () => configuration ??= api("/chain/config").catch((error) => { configuration = undefined; throw error; });

function initialize() {
  if (raw) return;
  raw = injector();
  if (!raw) throw new Error("MetaMask no está disponible en este navegador.");
  provider = new BrowserProvider(raw, "any");
  raw.on?.("accountsChanged", (accounts) => {
    selected = connected ? accounts[0]?.toLowerCase() || null : null;
    if (!selected) connected = false;
    change();
  });
  raw.on?.("chainChanged", (value) => { chainId = Number(BigInt(value)); change(); });
  raw.on?.("disconnect", () => { connected = false; selected = null; change(); });
}

export async function connect() {
  initialize();
  const accounts = await raw.request({ method: "eth_requestAccounts" });
  chainId = Number(BigInt(await raw.request({ method: "eth_chainId" })));
  selected = accounts[0]?.toLowerCase() || null;
  connected = Boolean(selected);
  change();
  if (!connected) throw new Error("Selecciona una cuenta en MetaMask y vuelve a conectar.");
  return selected;
}

export function disconnect() { connected = false; selected = null; change(); }

export async function switchNetwork() {
  initialize();
  const { chainId: expected } = await config();
  await raw.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + expected.toString(16) }] });
  chainId = Number(BigInt(await raw.request({ method: "eth_chainId" })));
  change();
}

async function signer(expectedWallet) {
  const expected = await config();
  if (!connected) throw new Error("Abre Billetera y pulsa Conectar MetaMask antes de continuar.");
  const [accounts, network] = await Promise.all([raw.request({ method: "eth_accounts" }), raw.request({ method: "eth_chainId" })]);
  if (Number(BigInt(network)) !== expected.chainId) throw new Error("Selecciona " + networkName(expected.chainId) + " en MetaMask.");
  const current = accounts[0]?.toLowerCase();
  if (!current || (expectedWallet && current !== expectedWallet.toLowerCase())) {
    throw new Error("Selecciona la billetera vinculada a tu cuenta en MetaMask.");
  }
  return provider.getSigner(current);
}

export async function assertWallet(address) {
  if (!address) throw new Error("Vincula tu billetera para continuar.");
  await signer(address);
}

export async function walletProof(purpose, expectedWallet) {
  const active = await signer(expectedWallet);
  const { chainId: expected } = await config();
  const address = await active.getAddress();
  const challenge = await api("/wallet/challenges", "POST", { address, purpose, chainId: expected });
  const rechecked = await signer(address);
  return { nonce: challenge.nonce, signature: await rechecked.signMessage(challenge.message) };
}

export async function sendContract({ user, type, method, args, value, permit }) {
  if (!user?.wallet) throw new Error("Vincula tu billetera para continuar.");
  const chain = await config();
  const name = type === "nft" ? "PredioNFT" : "PredioMarketplace";
  const address = chain[type];
  if (permit && (permit.chainId !== chain.chainId || permit.verifyingContract.toLowerCase() !== address.toLowerCase())) {
    throw new Error("El permiso corresponde a otro contrato o red.");
  }
  if (!interfaces.has(name)) interfaces.set(name, await api("/chain/abi/" + name));
  const active = await signer(user.wallet);
  const contract = new Contract(address, interfaces.get(name), active);
  const params = value === undefined ? args : [...args, { value }];
  if (chain.chainId === 11155111) {
    // MetaMask must submit the transaction for this wallet and this network.
    const request = await contract[method].populateTransaction(...params);
    const latest = await api("/chain/config");
    if (latest.chainId !== chain.chainId || latest.nft !== chain.nft || latest.market !== chain.market) {
      throw new Error("El despliegue cambió. Recarga la página y revisa la operación antes de firmar.");
    }
    const current = await signer(user.wallet);
    return current.sendTransaction({ ...request, chainId: 11155111, from: user.wallet });
  }
  try {
    await contract[method].staticCall(...params);
  } catch (error) {
    const code = error.revert?.name;
    const messages = { PermitExpired: "El permiso de aceptación venció.", InvalidState: "El acuerdo cambió de estado.",
      DeadlineReached: "El acuerdo venció.", DeadlinePending: "El acuerdo aún está vigente.", TokenReserved: "El predio ya tiene un acuerdo activo.",
      SellerNotOwner: "La billetera ya no figura como titular del NFT.", InvalidWithdrawal: "El crédito disponible cambió.",
      InvalidPermitSigner: "El permiso de compraventa no es válido." };
    if (error.code === "CALL_EXCEPTION") {
      throw new Error(messages[code] || "El contrato rechazó la simulación. Actualiza el estado y verifica tus permisos.");
    }
    throw error;
  }
  await signer(user.wallet);
  return contract[method](...params);
}

export function friendlyError(error) {
  if (error?.status === 401 && error.code!=="INVALID_CREDENTIALS") return "La sesión no está activa. Vuelve a ingresar.";
  if (error?.code === "CHAIN_STALE") return "Esperando la sincronización del último bloque. Actualiza el estado antes de continuar.";
  if (error?.code === -32002) return "Ya hay una solicitud abierta. Revísala en MetaMask.";
  if ([4001, "ACTION_REJECTED"].includes(error?.code) || error?.info?.error?.code === 4001) {
    return "Cancelaste la firma o la transacción en MetaMask.";
  }
  if (error?.details?.expiresAt) return error.message + " Límite del permiso: " +
    new Date(error.details.expiresAt * 1000).toLocaleString("es-PE");
  if (error?.code === "INSUFFICIENT_FUNDS") return "La billetera no tiene ETH de prueba suficiente para el importe y el gas.";
  if (error?.code === "CALL_EXCEPTION") return "El contrato rechazó la operación.";
  if ([4902, -32603].includes(error?.code)) return "Añade o selecciona la red de prueba correspondiente en MetaMask.";
  return error?.message || "No se pudo completar la operación.";
}

export function explorerTx(chainId, hash) {
  return chainId === 11155111 && /^0x[0-9a-f]{64}$/i.test(hash)
    ? "https://sepolia.etherscan.io/tx/" + hash : null;
}

export async function paintBalance(node,expected,user){
  if(node && expected===11155111 && user?.wallet){
    node.textContent="Consultando la dirección vinculada en Sepolia…";
    try {
      const info=await api("/chain/wallet");
      if(info.chainId!==expected || info.address.toLowerCase()!==user.wallet.toLowerCase()
          || !/^\d+$/.test(info.balanceWei)) throw new Error("Dirección o red incorrecta");
      if(!node.isConnected)return;
      node.textContent=formatEther(info.balanceWei)+" SepoliaETH";
      const detail=document.createElement("p");
      detail.textContent="Ethereum Sepolia · Bloque "+info.height;
      if(user.role==="admin")detail.textContent+=
        " · Administración NFT: "+(info.nftAdmin?"sí":"no")+" · Mercado: "+(info.marketAdmin?"sí":"no");
      if(user.role==="validator")detail.textContent+=info.validator?" · Validador activo":" · Validador sin autorización en el contrato";
      const href=explorerTx(expected,info.bindingHash);
      if(href){
        const link=document.createElement("a");
        link.href=href;
        link.target="_blank";
        link.rel="noopener noreferrer";
        link.textContent="Ver vinculación de contratos en Etherscan";
        detail.append(" · ",link);
      }
      node.after(detail);
    } catch {
      node.textContent="Saldo de Sepolia no verificable. Vuelve a intentarlo.";
    }
    return;
  }
  if(expected===11155111)return;
  if(!node||!connected||!selected||chainId!==expected)return;
  const address=selected;
  try{
    const balance=await raw.request({method:"eth_getBalance",params:[address,"latest"]});
    if(node.isConnected&&address===selected&&chainId===expected)node.textContent=formatEther(balance)+" ETH de prueba";
  }catch{node.textContent="Saldo no disponible";}
}
