import {linksFor,labels,icon} from "./workspace.js";
import { api, requestPermit, route, segment as s } from "./api.js";
import { paintBalance, assertWallet, config, connect, disconnect, eth, networkName, friendlyError, switchNetwork, walletProof, wei } from "./web3.js";
import { refreshHistory, transact } from "./transactions.js";
import { catalogPage } from "./catalog.js";
import { watchAgreement } from "./deadline.js";
import { btn, content, date, empty, land, link, operations, walletMarkup } from "./views.js";
import { renderMaps, draftGeometry } from "./map.js";

const main=document.querySelector("main");
const nav=document.querySelector("#nav");
const access=document.querySelector("#access");
const mast=document.querySelector(".mast-inner");
const publicLinks=[["inicio","Inicio"],["explorar","Explorar"]];
const context={user:null,chain:null,oldProof:null,listings:[],refreshHistory};
let page, renderId=0, notice, busy=false, stopClock;

function currentRoute() {
 try {
   const [name,id]=location.hash.slice(1).split("/");
   if(name==="proyecto"){
     history.replaceState(null,"","#inicio");
     return {name:"inicio",id:""};
   }
   return {name:name||"inicio",id:id?decodeURIComponent(id):""};
 } catch { return {name:"missing",id:""}; }
}

function navigation() {
 const {user}=context;
 document.body.classList.toggle("signed", Boolean(user));
 document.querySelector(".brand").href=user?"#panel":"#inicio";
 const links=user?linksFor(user.role):publicLinks;
 const active=({acuerdo:user?.role==="seller"?"ventas":"acuerdos",terreno:"explorar",expediente:"mis-predios",revision:"validador"})[page?.name]||page?.name;
 nav.innerHTML=links.map(([name,label])=>`<a href="${route(name)}"${active===name?' aria-current="page"':""}>${user?icon(name):""}${label}</a>`).join("");
 access.innerHTML=user?`<div class="identity"><strong>${labels[user.role]}</strong><small></small></div><button class="button ghost" data-action="logout">${icon("logout")}Salir</button>`:
   link("Ingresar","ingresar","","ghost")+link("Crear cuenta","registro","","");
 if(user)access.querySelector("small").textContent=user.email;
}
function feedback(message,kind="success") {
 const node=main.querySelector("#feedback");
 if (!node) return;
 node.className="feedback "+kind;
 node.hidden=!message;
 node.textContent=message;
 if (kind==="error") node.focus();
}

async function render({focus=false}={}) {
 stopClock?.();
 const ticket=++renderId;
 page=currentRoute();
 navigation();
 main.innerHTML='<p class="feedback" role="status">Cargando…</p>';
 try {
   const user=await api("/me").catch((error)=>{if(error.status===401)return null;throw error;});
   if(ticket!==renderId)return;
   if(context.user?.id!==user?.id){
     if(context.user)disconnect();
     context.oldProof=null;context.listings=[];
   }
   context.user=user;
   if(user&&["inicio","registro","ingresar"].includes(page.name)){
     history.replaceState(null,"","#panel");
     page=currentRoute();
   }
   if(page.name==="billetera")context.chain=await config().catch(()=>null);
   if(ticket!==renderId)return;
   navigation();
   const markup=await content(page,context);
   if(ticket!==renderId)return;
   main.innerHTML='<p id="feedback" class="feedback" role="status" tabindex="-1" hidden></p>'+markup;
   if(page.name==="explorar")drawCatalog();
   renderMaps(main);
   const clock=main.querySelector("[data-expiry]");
   if(clock)stopClock=watchAgreement(clock,page.id,()=>busy,()=>render());
   if(page.name==="billetera")paintBalance(main.querySelector("[data-balance]"),context.chain?.chainId,user);
   if(notice){feedback(notice.message,notice.kind);notice=null;}
   if(focus)main.focus({preventScroll:true});
 } catch(error) {
   if(ticket!==renderId)return;
   main.innerHTML='<p id="feedback" role="alert" tabindex="-1"></p>'+
   `<div class="row">${btn("Reintentar","reload")}${context.user?link("Volver al panel","panel"):link("Volver al inicio","inicio")}</div>`;
   feedback(friendlyError(error),"error");
 }
}

function navigate(name,id) {
 const next=route(name,id);
 if(location.hash===next)return render();
 location.hash=next;
}
async function show(message,name,id) {
 notice={message};
 return name?navigate(name,id):render();
}
function paintWallet() {
 const node=document.querySelector("#wallet-state");
 if(node&&context.user)node.innerHTML=walletMarkup(context.user,context.chain?.chainId,context.oldProof);
 paintBalance(node?.querySelector("[data-balance]"),context.chain?.chainId,context.user);
}

async function chainAction(options,ticket=renderId) {
 const result=await transact({user:context.user,...options},(message,kind)=>{if(ticket===renderId)feedback(message,kind);});
 if(ticket!==renderId)return;
 const messages={confirmed:"El servidor confirmó la operación en la cadena.",failed:"La transacción falló.",
   unrelated:"El servidor no pudo vincular la transacción con tu billetera y los contratos del proyecto. Revisa el hash en Billetera antes de repetirla.",
   cancelled:"La transacción se canceló en la billetera.",pending:"Transacción pendiente de verificación. Consulta Billetera → Transacciones recientes."};
 notice={message:messages[result.state],kind:result.state==="confirmed"?"success":["failed","cancelled","unrelated"].includes(result.state)?"error":"pending"};
 await render();
}

const publicFields=({title,summary,area,zone})=>({title,summary,area,zone});
async function processForm(action,id,values,data) {
 const version=Number(values.version);
 switch(action) {
   case "profile": await api("/auth/profile","POST",values);return show("Perfil guardado.","panel");
   case "register": await api("/auth/register","POST",values); return show("Cuenta creada. Inicia sesión para continuar.","ingresar");
   case "login": await api("/auth/login","POST",values); return show("Sesión iniciada.","panel");
   case "property-create": {
     const {jurisdiction,registry,cadastre}=values;
     if(!registry&&!cadastre)throw new Error("Ingresa al menos un identificador.");
     const identifiers=[];
     if(registry)identifiers.push({kind:"registry",authority:"REG-DEMO",jurisdiction,code:registry});
     if(cadastre)identifiers.push({kind:"cadastre",authority:"CAT-DEMO",jurisdiction,code:cadastre});
     const item=await api("/properties","POST",{...publicFields(values),identifiers});
     return show("Borrador guardado.","expediente",item.id);
   }
   case "property-edit": await api(`/properties/${s(id)}/draft`,"PATCH",{...publicFields(values),version});return show("Expediente actualizado.");
   case "document":
     if(data.get("document").size>10*1024*1024)throw new Error("El PDF supera 10 MiB.");
     await api(`/properties/${s(id)}/documents`,"POST",data);return show("PDF guardado con acceso privado.");
   case "decision": await api(`/review/${s(id)}/decision`,"POST",{...values,version});return show("Decisión registrada.");
   case "checklist": {
     const keys=["documental","geografica","identidad","colindancias"];
     const items=keys.map((it)=>({item:it,checked:values["chk_"+it]==="on",note:values["note_"+it]||""}));
     await api(`/review/${s(id)}/checklist`,"PUT",{items,version});return show("Lista de verificación guardada.");
   }
   case "doc-observe": await api(`/review/${s(id)}/documents/${s(values.doc)}`,"POST",{decision:"observado",reason:values.reason,version});return show("Documento observado.");
   case "listing-publish": await api("/listings","POST",{tokenId:values.tokenId,priceWei:wei(values.price)});return show("Terreno publicado.");
   case "listing-edit": await api(`/listings/${s(id)}`,"PATCH",{revision:Number(values.revision),priceWei:wei(values.price)});return show("Precio actualizado.");
   case "validator-create":
     await api("/admin/validators","POST",{email:values.email,password:values.password});
     return show("Validador creado. Vincula su billetera antes de autorizarlo en cadena.");
   case "assign": await api(`/admin/reviews/${s(id)}/assignment`,"POST",{version,validatorId:values.validatorId});return show("Expediente asignado.");
   case "duration": return chainAction({type:"market",method:"setDuration",args:[Number(values.hours)*3600],label:"Cambio de plazo"});
   case "wallet-change": {
     if(!context.oldProof)throw new Error("Primero firma con la billetera vinculada.");
     const next=await walletProof("change-new");
     await api("/wallet/change","POST",{password:values.password,old:context.oldProof,next});
     context.oldProof=null;
     return show("Billetera actualizada.");
   }
 }
}

async function processButton(action,d) {
 const id=s(d.id||"");
 const version=Number(d.version);
 const user=context.user;
 switch(action) {
   case "reload": return render();
   case "catalog-page": drawCatalog(Number(d.page));main.querySelector("#results").scrollIntoView();return;
   case "logout":
     await api("/auth/logout","POST");context.oldProof=null;disconnect();context.user=null;return show("Sesión cerrada.","inicio");
   case "connect": await connect();return;
   case "disconnect": context.oldProof=null;disconnect();return;
   case "switch": return switchNetwork();
   case "wallet-link": await api("/wallet/link","POST",await walletProof("link"));return show("Billetera vinculada.");
   case "wallet-change-old": context.oldProof=await walletProof("change-old",user.wallet);return paintWallet();
   case "save-geometry": {
     const geometry=draftGeometry();
     if(!geometry)throw new Error("Marca al menos tres esquinas en el mapa para delimitar el terreno.");
     const result=await api(`/geometry/${id}`,"PUT",{version,geometry});
     const extra=result.overlaps?.length?` Atención: se detectaron ${result.overlaps.length} superposición(es) con otros predios.`:"";
     return show(`Delimitación guardada: ${Math.round(result.area)} m² y ${Math.round(result.perimeter)} m de perímetro.`+extra);
   }
   case "submit-property": await api(`/properties/${id}/submit`,"POST",{version});return show("Expediente enviado a revisión.");
   case "revise": await api(`/properties/${id}/revise`,"POST",{version});return show("Nueva versión creada.");
   case "doc-accept": await api(`/review/${id}/documents/${s(d.doc)}`,"POST",{decision:"aceptado",version});return show("Documento aceptado.");
   case "listing-close": await api(`/listings/${id}`,"DELETE",{revision:Number(d.revision)});return show("Publicación cerrada.");
   case "request-buy": await api(`/listings/${id}/requests`,"POST",{revision:Number(d.revision)});return show("Solicitud enviada.","mis-compras");
   case "request-withdraw":
   case "request-reject": await api(`/requests/${id}/${action.split("-")[1]}`,"POST");return show("Solicitud actualizada.");
   case "user-status": await api(`/admin/users/${id}/status`,"PATCH",{active:d.active==="true"});return show("Estado de la cuenta actualizado.");
   case "validator-chain": return chainAction({type:"nft",method:"setValidator",args:[d.wallet,d.enabled==="true"],label:"Permiso de validador"});
   case "approval":
   case "mint": {
     await assertWallet(user.wallet);
     const permit=await requestPermit(`/review/${id}/approval-permit`,{version});
     const p=permit.terms;
     if(action==="mint"){
       if(!permit.approvedOnChain)throw new Error("Primero registra y confirma la aprobación en cadena.");
       return chainAction({type:"nft",method:"mintProperty",args:[p.propertyKey,p.versionRef,p.recipient],permit,label:"Emisión ERC-721"});
     }
     if(permit.approvedOnChain)return show("La aprobación ya está confirmada. Puedes emitir el NFT.");
     return chainAction({type:"nft",method:"approveProperty",args:[p.propertyKey,p.versionRef,p.recipient,p.epoch,p.sigExpiry,p.nonce,permit.signature],permit,label:"Aprobación de predio"});
   }
   case "accept": {
     await assertWallet(user.wallet);
     const permit=await requestPermit(`/requests/${id}/acceptance-permit`);
     const terms=permit.terms;
     if(terms.seller.toLowerCase()!==user.wallet?.toLowerCase())throw new Error("Vincula la billetera vendedora.");
     if(!window.confirm(`Aceptar la compra del NFT ${terms.tokenId} por ${eth(terms.priceWei)} ETH de prueba en ${networkName(permit.chainId)}. El permiso para aceptar vence el ${date(terms.sigExpiry)}. El plazo de pago comienza cuando se confirma la aceptación en cadena.`)){
       feedback("La reserva permanece activa hasta comprobar su vencimiento.","pending");return;
     }
     return chainAction({type:"market",method:"accept",args:[terms,permit.signature],permit,label:"Aceptación de compraventa"});
   }
   case "agreement-action": {
     const latest=await api("/agreements/"+id);
     if(!latest.actions.includes(d.operation)||d.operation==="withdraw")throw new Error("La operación ya no está disponible.");
     const summary=`${operations[d.operation]} · NFT ${latest.tokenId} · ${eth(latest.priceWei)} ETH · ${networkName((await config()).chainId)}`;
     return chainAction({summary,type:"market",method:d.operation,args:[d.id],value:d.operation==="deposit"?latest.priceWei:undefined,label:operations[d.operation]});
   }
   case "withdraw": {
     const latest=await api("/agreements");
     if(latest.stale||BigInt(latest.creditWei)<=0n)throw new Error("El crédito aún no está disponible para retirar.");
     return chainAction({type:"market",method:"withdraw",args:[latest.creditWei],label:"Retiro de crédito"});
   }
 }
}

async function run(control,action) {
 if(busy||control?.disabled)return;
 busy=true;
 if(control)control.disabled=true;
 const ticket=renderId;
 feedback("Procesando…","pending");
 try {
   await action();
   const node=main.querySelector("#feedback");
   if(ticket===renderId&&node?.textContent==="Procesando…")feedback("");
 } catch(error) {
   if(ticket!==renderId)return;
   if(error.status===401 && context.user && (await api("/me").catch(e=>e.status===401?null:context.user))===null){
     notice={message:"Tu sesión venció. Vuelve a ingresar.",kind:"error"};
     await navigate("ingresar");
   } else feedback(friendlyError(error),"error");
 }
 finally {busy=false;if(control)control.disabled=false;}
}

document.addEventListener("click",(event)=>{
 const control=event.target.closest("[data-action]");
 if(!control)return;
 const apply=()=>run(control,()=>processButton(control.dataset.action,control.dataset));
 if(control.dataset.action!=="user-status")return apply();
 const dialog=document.createElement("dialog");
 dialog.setAttribute("aria-labelledby","confirm-title");
 dialog.innerHTML='<h2 id="confirm-title"></h2><p></p><form method="dialog" class="row"><button class="button secondary" autofocus value="cancel">Cancelar</button><button class="button" value="ok">Confirmar</button></form>';
 dialog.querySelector("h2").textContent=control.textContent+" cuenta";
 dialog.querySelector("p").textContent=control.closest(".record").querySelector("strong").textContent;
 dialog.onclose=()=>{dialog.remove();if(dialog.returnValue==="ok"&&control.isConnected)apply();};
 document.body.append(dialog);
 dialog.showModal();
});
main.addEventListener("submit",(event)=>{
 event.preventDefault();
 const element=event.target;
 if(!element.dataset.form)return;
 const data=new FormData(element);
 run(event.submitter,()=>processForm(element.dataset.form,element.dataset.id,Object.fromEntries(data),data));
});
main.addEventListener("input",(event)=>{
 if(event.target.id==="account-filter"){
   const q=event.target.value.trim().toLowerCase();
   for(const row of main.querySelectorAll(".directory .record"))row.hidden=!row.textContent.toLowerCase().includes(q);
   return;
 }
 if(event.target.closest("#filters"))drawCatalog();
});
main.addEventListener("reset", event=>{
 if(event.target.id==="filters")setTimeout(()=>drawCatalog(),0);
});
function drawCatalog(page=1){
 const form=main.querySelector("#filters");
 if(!form)return;
 const results=main.querySelector("#results"), nav=main.querySelector("#pagination");
 nav.replaceChildren();
 try {
   const {items,current,pages,total}=catalogPage(context.listings,Object.fromEntries(new FormData(form)),page);
   results.innerHTML=items.length?items.map(land).join(""):context.listings.length?
     empty("Sin coincidencias","Prueba otro precio o usa Limpiar filtros."):empty("Sin terrenos disponibles");
   if(pages>1)nav.innerHTML=(current>1?btn("Anterior","catalog-page",{page:current-1}):"")+
     `<span>Página ${current} de ${pages} · ${total} terrenos</span>`+
     (current<pages?btn("Siguiente","catalog-page",{page:current+1}):"");
 } catch(error){results.innerHTML=empty("Revisa el precio",error.message);}
}
const menu=document.querySelector(".menu-toggle");
function setMenu(open){
 mast.classList.toggle("open",open);
 menu.setAttribute("aria-expanded",String(open));
}
menu.addEventListener("click",()=>setMenu(!mast.classList.contains("open")));
mast.addEventListener("click",event=>{
 if(event.target.closest("a"))setMenu(false);
});
mast.addEventListener("keydown",event=>{
 if(event.key==="Escape"&&mast.classList.contains("open")){
   setMenu(false);
   menu.focus();
 }
});
document.querySelector(".skip").addEventListener("click",(event)=>{event.preventDefault();main.focus();});
window.addEventListener("hashchange",()=>{
 setMenu(false);window.scrollTo(0,0);render({focus:true});
});
window.addEventListener("predio-wallet",paintWallet);
render();
