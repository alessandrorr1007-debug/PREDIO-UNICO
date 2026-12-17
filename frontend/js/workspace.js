import {api,escape as h,route} from "./api.js";
import {eth} from "./web3.js";

export const labels={buyer:"Comprador",seller:"Vendedor",admin:"Administrador",validator:"Validador",unassigned:"Sin perfil"};
const menus={
 buyer:[["explorar","Explorar predios"],["solicitudes","Mis solicitudes"],["acuerdos","Acuerdos"],["adquiridos","Propiedades adquiridas"]],
 seller:[["registro-predio","Registrar predio"],["mis-predios","Mis predios"],["publicaciones","Publicaciones"],["solicitudes","Solicitudes recibidas"],["ventas","Ventas"],["creditos","Créditos"]],
 validator:[["validador","Validación"]],admin:[["admin","Administración"]],unassigned:[]
};
const paths={
 panel:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
 explorar:"M16 16l5 5 M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0",
 solicitudes:"M3 6l9 7 9-7 M3 5h18v14H3z",
 acuerdos:"M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h4",
 adquiridos:"M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15",
 "registro-predio":"M12 5v14 M5 12h14 M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0",
 "mis-predios":"M3 10l9-7 9 7v11h-7v-7h-4v7H3z",
 publicaciones:"M3 4h18v16H3z M3 10h18 M9 10v10",
 ventas:"M3 19V5 M3 19h18 M6 14l5-5 3 3 7-8 M16 4h5v5",
 creditos:"M3 6h18v12H3z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M6 12h.1 M18 12h.1",
 billetera:"M20 8V6H4a2 2 0 0 1 2-2h10 M4 6v14h16v-5 M21 10h-6v5h6z",
 validador:"M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10z M8 11l3 3 5-5",
 admin:"M3 7h6m4 0h8M3 17h11m4 0h3 M9 4h4v6H9z M14 14h4v6h-4z",
 arrow:"M5 12h14m-6-6 6 6-6 6", logout:"M10 4H4v16h6 M9 12h12l-5-5m5 5-5 5"
};
export const icon=name=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.panel}"/></svg>`;
export const linksFor=role=>[["panel","Resumen"],...menus[role],["billetera","Billetera"]];
export function permitted(role,name){
 if(linksFor(role).some(([key])=>key===name))return true;
 return ({buyer:["terreno","acuerdo","mis-compras"],seller:["expediente","acuerdo","mis-compras"],validator:["revision"]}[role]||[]).includes(name);
}
export const chooseRole=`<fieldset class="roles"><legend>Tipo de cuenta</legend>
<label><input type="radio" name="role" value="buyer" required>${icon("explorar")}<strong>Comprador</strong><small>Buscar y adquirir predios</small></label>
<label><input type="radio" name="role" value="seller" required>${icon("mis-predios")}<strong>Vendedor</strong><small>Registrar y vender predios</small></label></fieldset>`;
function bars(title,items){
 const max=Math.max(1,...items.map(([,n])=>n));
 return `<section class="panel chart"><h2>${title}</h2>${items.map(([label,n])=>
   `<div><span>${label}</span><meter aria-label="${label}" min="0" max="${max}" value="${n}"></meter><strong>${n}</strong></div>`).join("")}</section>`;
}
export async function dashboard(user,{tag,link,empty,stale}){
 const role=user.role, buyer=role==="buyer";
 const main=menus[role][0];
 const heading=`<section class="panorama"><div><p class="eyebrow">${labels[role]} · Red de prueba</p>
 <h1>${{buyer:"Mis compras",seller:"Mis ventas",validator:"Mis revisiones",admin:"Administración"}[role]}</h1>
 <p>${h(user.email)}</p><a class="button" href="${route(main[0])}">${main[1]} ${icon("arrow")}</a></div></section>`;
 const wallet=`<section class="panel wallet-summary"><span class="tile">${icon("billetera")}</span><div><h2>Billetera</h2><p>${user.wallet?h(user.wallet.slice(0,8)+"…"+user.wallet.slice(-6)):"Sin vincular"}</p></div>${link("Gestionar billetera","billetera")}</section>`;
 if(role==="admin"){
   const [accounts,validators,reviews]=await Promise.all(["users","validators","reviews"].map(path=>api("/admin/"+path)));
   return heading+`<div class="overview">${bars("Cuentas en el directorio",["seller","buyer","validator","admin"].map(key=>[labels[key],accounts.filter(x=>x.role===key).length]))}<div>${wallet}<section class="panel next"><h2>Supervisión</h2><p>${validators.filter(v=>v.active&&v.onChain?.active).length} validadores autorizados · ${reviews.length} expedientes</p>${link("Gestionar equipo","admin")}</section></div></div>`;
 }
 if(role==="validator"){
   const queue=user.wallet&&await api("/review/queue").catch(error=>{if(error.status===403)return null;throw error;});
   if(!queue)return heading+`<div class="overview"><section class="panel"><h2>Acceso a revisión</h2><p>${user.wallet?"Pendiente de confirmar el permiso en cadena.":"Vincula tu billetera para solicitar autorización."}</p></section>${wallet}</div>`;
   return heading+`<div class="overview">${bars("Expedientes asignados",[["En revisión",queue.filter(q=>q.state==="review").length],["Aprobados",queue.filter(q=>q.state==="approved").length]])}${wallet}</div>`;
 }
 const [assets,requests,agreements,list]=await Promise.all([api("/properties/mine"),api("/requests/mine"),api("/agreements"),buyer?api("/listings"):api("/listings/mine")]);
 const pending=requests.requests.filter(x=>["pending","signing"].includes(x.state));
 const active=agreements.agreements.filter(x=>["waiting","funded"].includes(x.state));
 const available=list.listings.filter(x=>x.state==="available");
 const stats=[buyer?["adquiridos","Propiedades adquiridas",assets.tokens.length]:["mis-predios","Predios registrados",assets.properties.length],
 ["solicitudes","Solicitudes pendientes",pending.length],buyer?["acuerdos","Acuerdos activos",active.length]:["publicaciones","Publicaciones disponibles",available.length],
 [buyer?"acuerdos":"creditos","Crédito disponible",eth(agreements.creditWei)+" ETH"]];
 const items=[...active,...agreements.agreements.filter(x=>!active.includes(x))].slice(0,4);
 const section=buyer?"acuerdos":"ventas";
 return heading+stale(assets.stale||requests.stale||agreements.stale||list.stale)+`<div class="stats">${stats.map(([key,label,value])=>`<a href="${route(key)}"><span class="tile">${icon(label==="Crédito disponible"?"creditos":key)}</span><strong>${h(value)}</strong><span>${label}</span></a>`).join("")}</div>
 ${bars("Estado de los acuerdos",[["Por depositar",agreements.agreements.filter(a=>a.state==="waiting").length],["Con depósito",agreements.agreements.filter(a=>a.state==="funded").length],["Finalizados",agreements.agreements.filter(a=>!active.includes(a)).length]])}
 <div class="overview"><section class="panel"><div class="section-head"><h2>${buyer?"Acuerdos":"Ventas"}</h2><a href="${route(section)}">Ver todo</a></div>
 ${items.length?items.map(x=>`<a class="deal" href="${route("acuerdo",x.id)}"><span><b>Predio NFT ${h(x.tokenId)}</b><small>${eth(x.priceWei)} ETH</small></span>${tag(x.state)}${icon("arrow")}</a>`).join(""):empty("Aún no hay acuerdos",buyer?"Las solicitudes aceptadas aparecerán aquí.":"Acepta una solicitud para iniciar una venta.")}</section>
 <div>${wallet}<section class="panel next"><h2>${pending.length?"Solicitudes pendientes":buyer?"Ofertas disponibles":"Publicaciones"}</h2>
 <p>${pending.length?h(pending[0].title||"Solicitud de compraventa"):buyer?(available.length===1?"Un predio disponible para explorar.":available.length+" predios disponibles para explorar."):"Revisa precios y disponibilidad de tus predios."}</p>
 ${pending.length?link("Ver solicitudes","solicitudes"):buyer?link("Abrir catálogo","explorar"):link("Gestionar publicaciones","publicaciones")}</section></div></div>`;
}
