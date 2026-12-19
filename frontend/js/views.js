import {dashboard,permitted,chooseRole,labels} from "./workspace.js";
import { api, escape as h, route, segment as s } from "./api.js";
import { eth, walletState, networkName, explorerTx } from "./web3.js";
import { loadCatalog } from "./catalog.js";
import { walletCodes } from "./wallet-qr.js";

export const states = {
 draft:"Borrador",review:"En revisión",observed:"Observado",rejected:"Rechazado",approved:"Aprobado",available:"Disponible",
 reserved:"Reservado",closed:"Cerrado",pending:"Pendiente",signing:"En firma",accepted:"Aceptada",withdrawn:"Retirada",
 superseded:"Sin vigencia",waiting:"Por financiar",funded:"Financiado",settled:"Liquidado",cancelled:"Cancelado",expired:"Vencido",
 confirmed:"Confirmada",failed:"Fallida",unverified:"Por verificar",unrelated:"Sin vinculación comprobada",reorganized:"Inclusión reorganizada",replaced:"Reemplazada",
};
export const operations = {deposit:"Depositar",settle:"Liquidar",cancel:"Cancelar acuerdo",expire:"Cerrar por vencimiento",withdraw:"Retirar crédito"};
export const date = (n) => new Date(Number(n)*1000).toLocaleString("es-PE");
export const tag = (status) => `<span class="tag ${["reserved","signing","pending","unverified"].includes(status)?"warning":""}">${h(states[status]||status)}</span>`;
export const link = (label,name,id,style="secondary") => `<a class="button ${style}" href="${route(name,id)}">${h(label)}</a>`;
export const btn = (label,action,data={},style="secondary") => `<button class="button ${style}" data-action="${action}"${Object.entries(data).map(([k,v])=>` data-${k}="${h(v)}"`).join("")}>${h(label)}</button>`;
export const empty = (label,text="") => `<div class="empty"><h3>${h(label)}</h3>${text?`<p>${h(text)}</p>`:""}</div>`;
export const head = (label,text) => `<header class="page-head"><h1>${h(label)}</h1><p>${h(text)}</p></header>`;
const field = (name,label,opts="") => `<label>${h(label)}<input name="${name}" ${opts}></label>`;
const hidden = (name,value) => `<input type="hidden" name="${name}" value="${h(value)}">`;
const area = (name,label,value="") => `<label>${h(label)}<textarea name="${name}" maxlength="1000" required>${h(value)}</textarea></label>`;
const form = (action,fields,label,id="",inline=false) => `<form data-form="${action}" data-id="${h(id)}"${inline?' class="inline"':""}>${fields}<button type="submit" class="button">${h(label)}</button></form>`;
const stale = (value) => value?'<p class="feedback pending">Cadena pendiente de verificación. Las acciones que dependen de ella pueden quedar bloqueadas.</p>':"";
const money = (value) => h(eth(value))+" ETH";
const short = (value) => value?value.slice(0,8)+"…"+value.slice(-4):"Sin conectar";
const grid = (items, label) => items.length ? `<div class="grid">${items.join("")}</div>` : empty(label);

const passport = id => `<a class="button secondary" href="/pasaporte/${s(id)}" target="_blank" rel="noopener noreferrer">Ver pasaporte</a>`;
const landCover = tokenId => `<div class="land-cover" data-photo="${Number(BigInt(tokenId)%3n)}"><span>Imagen ilustrativa</span></div>`;
export function land(item) {
 return `<article class="card land">${landCover(item.tokenId)}<div class="land-body">
 <div class="section-head">${tag(item.state)}<span class="subtle">${h(item.area)} m²</span></div><h3>${h(item.title)}</h3><p>${h(item.zone)}</p>
 <div class="row"><strong class="metric">${money(item.priceWei)}</strong>${link("Ver terreno","terreno",item.id)}${passport(item.tokenId)}</div></div></article>`;
}

function home(listings) {
 return `<section class="hero"><div class="hero-content"><p class="eyebrow">Terrenos · Perú</p><h1>Terrenos con <em>historia verificable.</em></h1>
 <p>Consulta el expediente público de cada predio y sigue su historial en la red de prueba.</p>
 <div class="row">${link("Explorar terrenos","explorar","","")}${link("Crear cuenta","registro")}</div>
 </div><div class="hero-image" role="img" aria-label="Casa de campo en un valle andino, imagen ilustrativa"><span>Imagen ilustrativa</span></div></section>
 <div class="trust"><span><b aria-hidden="true">✓</b> Revisión de expedientes</span><span><b aria-hidden="true">✓</b> Documentos con acceso privado</span><span><b aria-hidden="true">✓</b> Historial verificable</span></div>
 <section><div class="section-head"><div><h2>Terrenos publicados</h2><p class="subtle">Consulta el área, el precio y el pasaporte de cada terreno.</p></div>${link("Ver catálogo","explorar")}</div>
 ${grid(listings.slice(0,3).map(land),"Todavía no hay terrenos publicados")}</section>`;
}

function authentication(register) {
 return head(register?"Crea tu cuenta":"Ingresa a PredioÚnico",register?"Usa un correo de prueba para participar.":"Consulta tus propiedades y operaciones.") +
 `<section class="panel form-panel">${form(register?"register":"login",
 (register?chooseRole:"")+field("email","Correo electrónico",'type="email" maxlength="254" autocomplete="email" required')+
 field("password","Contraseña",`type="password" ${register?'minlength="12"':""} maxlength="128" autocomplete="${register?"new-password":"current-password"}" required`),
 register?"Crear cuenta":"Ingresar")}<p class="row">${register?link("Ya tengo cuenta","ingresar"):link("Crear una cuenta","registro")}</p></section>`;
}

export function walletMarkup(user, expected, oldProof) {
 const w = walletState();
 if (!w.installed) return `<span class="wallet-label">MetaMask</span><p data-balance aria-live="polite"></p><p>Billetera vinculada: <code>${h(user.wallet||"Aún no vinculada")}</code></p><p class="feedback pending">Para firmar, abre esta página en el navegador de MetaMask o usa la extensión.</p>`;
 return `<div class="stack"><div><span class="wallet-label">MetaMask</span><p data-balance aria-live="polite"></p><p>Billetera vinculada: <code>${h(user.wallet||"Aún no vinculada")}</code></p>
 <p>Cuenta de MetaMask: <code>${h(w.selected||"Desconectada")}</code></p><p>Red del proyecto: ${h(expected?networkName(expected):"por verificar")}.${w.connected?" Activa: "+h(networkName(w.chainId)):""}</p></div>
 ${w.connected&&user.wallet&&w.selected!==user.wallet.toLowerCase()?'<p class="feedback pending">La cuenta activa no coincide con la billetera vinculada.</p>':""}
 <div class="row">${w.connected?btn("Desconectar de la aplicación","disconnect"):btn("Conectar MetaMask","connect",{},"")}
 ${w.connected&&expected&&w.chainId!==expected?btn("Cambiar a la red de prueba","switch"):""}
 ${w.connected&&!user.wallet&&w.selected?btn("Firmar y vincular","wallet-link",{},""):""}</div>
 ${user.wallet&&w.connected&&!oldProof?btn("Firmar con mi billetera actual","wallet-change-old"):""}
 ${oldProof?form("wallet-change",field("password","Contraseña de tu cuenta",'type="password" required autocomplete="current-password"'),"Firmar con la nueva billetera")+"<p>Selecciona la nueva cuenta en MetaMask antes de continuar.</p>":""}</div>`;
}

function propertyFields(item={}) {
 return field("title","Título público",`maxlength="120" value="${h(item.title)}" required`)+area("summary","Descripción pública",item.summary)+
 `<div class="grid two">${field("area","Área en m²",`type="number" min="0.01" step="0.01" value="${h(item.area)}" required`)}
 ${field("zone","Zona pública ficticia",`maxlength="80" value="${h(item.zone)}" required`)}</div>`;
}

function draft() {
 return head("Registrar terreno","Crea un borrador con datos ficticios y adjunta los documentos en el expediente.")+
 `<section class="panel form-panel">${form("property-create",`<fieldset><legend>Identificación privada</legend>
 <label>Jurisdicción ficticia<select name="jurisdiction"><option>TRUJILLO-DEMO</option><option>LIMA-DEMO</option><option>PIURA-DEMO</option></select></label>
 <div class="grid two">${field("registry","Código registral",'placeholder="REG-00000001" pattern="REG-[0-9]{8}"')}
 ${field("cadastre","Código catastral",'placeholder="CAT-00000001" pattern="CAT-[0-9]{8}"')}</div><p class="subtle">Ingresa al menos un código.</p></fieldset>`+propertyFields(),"Guardar borrador")}</section>`;
}

function properties(data,listings,onlyListings) {
 const management=
 ` <section><h2>Mis publicaciones</h2>${grid(listings.listings.map((item)=>`<article class="card">${tag(item.state)}<h3>${h(item.title)}</h3><p>${money(item.priceWei)} · Revisión ${h(item.revision)}</p>${passport(item.tokenId)}
 ${item.state==="available"?form("listing-edit",hidden("revision",item.revision)+field("price","Nuevo precio (ETH)",`inputmode="decimal" value="${h(eth(item.priceWei))}" required`),"Cambiar precio",item.id)+
 `<div class="row">${btn("Cerrar publicación","listing-close",{id:item.id,revision:item.revision},"danger")}</div>`:item.expiresAt?`<p>Permiso reservado hasta ${h(date(item.expiresAt))}.</p>`:""}</article>`),"Sin publicaciones")}</section>`;
 if(onlyListings)return head("Publicaciones","Actualiza precios y administra la disponibilidad de tus terrenos.")+stale(listings.stale)+management;
 return head("Mis predios","Consulta expedientes, sigue su validación y administra tus terrenos tokenizados.")+stale(data.stale||listings.stale)+
 `<section><div class="section-head"><h2>Expedientes</h2>${link("Registrar terreno","registro-predio","","")}</div>
 ${grid(data.properties.map((item)=>`<article class="card">${tag(item.state)}<h3>${h(item.title)}</h3><p>${h(item.zone)} · Versión ${h(item.current_version)}</p>${link("Abrir expediente","expediente",item.id)}</article>`),"Aún no tienes expedientes")}</section>
 <section><h2>NFT en mi billetera</h2>${grid(data.tokens.map((item)=>`<article class="card"><h3>${h(item.title)}</h3><p>${h(item.zone)} · NFT ${h(item.tokenId)}</p>${passport(item.tokenId)}
 ${listings.listings.some((listing)=>listing.tokenId===item.tokenId&&listing.state!=="closed")?"<p>Este terreno ya está publicado.</p>":
 form("listing-publish",hidden("tokenId",item.tokenId)+field("price","Precio (ETH de prueba)",'inputmode="decimal" placeholder="0.05" required'),"Publicar terreno")}</article>`),"Aún no tienes predios tokenizados")}</section>`;

}

export const docKinds={titulo:"Título",plano:"Plano",memoria:"Memoria descriptiva",identidad:"Identidad",colindancias:"Colindancias"};
const checkLabels={documental:"Verificación documental",geografica:"Verificación geográfica",identidad:"Identidad del solicitante",colindancias:"Colindancias"};
const docDecision={aceptado:"Aceptado",observado:"Observado",subsanado:"Subsanado"};
const kindSelect=`<label>Tipo de documento<select name="kind" required>${Object.entries(docKinds).map(([k,l])=>`<option value="${k}">${h(l)}</option>`).join("")}</select></label>`;

function documentRecord(doc,review,property) {
 const meta=`${h(docKinds[doc.kind]||"Sin clasificar")} · ${Math.ceil(doc.bytes/1024)} KB${doc.sha256?` · SHA-256 <code title="${h(doc.sha256)}">${h(doc.sha256.slice(0,10))}…</code>`:""}`;
 const mark=doc.decision?`<span class="tag ${doc.decision==="observado"?"warning":""}">${h(docDecision[doc.decision]||doc.decision)}</span>`:"";
 const controls=review&&property.state==="review"?`<div class="row">${btn("Aceptar","doc-accept",{id:property.id,doc:doc.id,version:property.current_version},"")}</div>`+
 form("doc-observe",hidden("doc",doc.id)+hidden("version",property.current_version)+area("reason","Motivo de la observación"),"Observar documento",property.id):"";
 return `<div class="record"><p><a href="/api/v1/documents/${s(doc.id)}">Descargar PDF · v${h(doc.version)}</a><br>${meta}</p>${mark}</div>${controls}`;
}

function checklistPanel(data,checklist) {
 if(!checklist)return "";
 const required=Object.keys(docKinds);
 const pending=required.filter((k)=>!checklist.accepted.includes(k));
 const items=Object.entries(checkLabels).map(([item,label])=>{
   const saved=checklist.items.find((x)=>x.item===item)||{};
   return `<label class="check"><input type="checkbox" name="chk_${item}"${saved.checked?" checked":""}> ${h(label)}</label>`+
   field("note_"+item,"Nota (opcional)",`maxlength="500" value="${h(saved.note||"")}"`);
 }).join("");
 return `<section class="panel"><h2>Lista de verificación</h2>
 <p class="feedback ${checklist.complete?"success":"pending"}">${checklist.complete?"Checklist completo: la aprobación está habilitada.":"Completa los controles y acepta los cinco documentos antes de aprobar."}</p>
 <p class="subtle">Documentos aceptados: ${required.map((k)=>`${h(docKinds[k])} ${checklist.accepted.includes(k)?"✓":"—"}`).join(" · ")}</p>
 ${pending.length?`<p class="feedback pending">Faltan por aceptar: ${pending.map((k)=>h(docKinds[k])).join(", ")}.</p>`:""}
 ${form("checklist",hidden("version",data.current_version)+items,"Guardar verificación",data.id)}</section>`;
}

function expediente(data, review, checklist) {
 const version=data.current_version;
 const editable=!review&&data.state==="draft";
 const mapBlock=`<section class="panel estate-panel"><h2>Delimitación del terreno</h2>`+
 (editable?`<div class="estate-map" data-map="editor" data-id="${s(data.id)}" data-version="${version}" data-area="${h(data.area)}"></div>
 <p class="row">${btn("Guardar delimitación","save-geometry",{id:data.id,version},"")}</p>`
 :`<div class="estate-map" data-map="viewer" data-id="${s(data.id)}" data-area="${h(data.area)}"></div>`)+`</section>`;
 return head(data.title,`${data.zone} · ${data.area} m² · Versión ${version}`)+`<div class="grid two">
 <section class="panel">${tag(data.state)}<h2>Expediente</h2><p class="details">${h(data.summary)}</p>
 ${data.possible_alias?'<p class="feedback pending">Existe una posible coincidencia. La aprobación requiere una resolución motivada.</p>':""}
 ${!review&&data.state==="draft"?form("property-edit",hidden("version",version)+propertyFields(data),"Guardar cambios",data.id):""}
 ${!review&&data.state==="observed"?btn("Crear versión de subsanación","revise",{id:data.id,version},""):""}
 ${review&&data.state==="review"?form("decision",hidden("version",version)+
 '<label>Resultado<select name="decision"><option value="approved">Aprobar</option><option value="observed">Solicitar subsanación</option><option value="rejected">Rechazar</option></select></label>'+
 area("reason","Motivo")+'<label>Si existe coincidencia, explica por qué es un predio distinto<textarea name="aliasResolution" maxlength="1000"></textarea></label>',"Registrar decisión",data.id):""}
 ${stale(data.stale)}
 ${data.tokenId?`<p>Se emitió el NFT #${h(data.tokenId)}.</p>${passport(data.tokenId)}`:
   review&&data.state==="approved"&&!data.stale?
   (data.approvedOnChain?`<p>Aprobación confirmada en cadena.</p>${btn("Emitir NFT","mint",{id:data.id,version},"")}`:
    btn("Registrar aprobación en cadena","approval",{id:data.id,version},"")):""}</section>
 <section class="panel"><h2>Documentos privados</h2>${data.documents.length?data.documents.map((doc)=>documentRecord(doc,review,data)).join(""):"<p>Sin PDF adjuntos.</p>"}
 ${!review&&data.state==="draft"?form("document",hidden("version",version)+kindSelect+field("document","PDF de hasta 10 MiB",'type="file" accept="application/pdf,.pdf" required'),"Cargar PDF",data.id)+
 `<p class="subtle">Adjunta los cinco tipos clasificados antes de enviar a revisión.</p><p class="row">${btn("Enviar a revisión","submit-property",{id:data.id,version},"")}</p>`:""}
 <h3>Decisiones</h3>${data.decisions.length?data.decisions.map((item)=>`<div class="record"><p>${tag(item.decision)} · v${h(item.version)}<br>${h(item.reason)}</p></div>`).join(""):"<p>Sin decisiones registradas.</p>"}</section></div>`+mapBlock+(review?checklistPanel(data,checklist):"");
}

function recentTransactions(receipts) {
 return `<section class="panel"><div class="section-head"><h2>Transacciones recientes</h2>${btn("Actualizar","reload")}</div>
 ${receipts.length?receipts.map((item)=>{
   const href=item.state==="confirmed"&&explorerTx(item.chainId,item.hash);
   return `<div class="record"><p>${h(item.label)}<br><code title="${h(item.hash)}">${h(short(item.hash))}</code>
   ${href?`<br><a href="${h(href)}" target="_blank" rel="noopener noreferrer">Ver en Sepolia Etherscan</a>`:""}</p>${tag(item.state)}</div>`;
 }).join(""):"<p>Sin transacciones en este navegador.</p>"}</section>`;
}

function sales(requests,agreements,receipts,view) {
 const cards=requests.requests.map((item)=>`<article class="card">${tag(item.state)}<h3>${h(item.title||"Solicitud de compraventa")}</h3>
 <p>${item.direction==="buy"?"Compra":"Venta"} · Revisión ${h(item.revision)}</p>
 ${item.expiresAt?`<p>Reserva hasta ${h(date(item.expiresAt))}. Se mantiene hasta verificar la cadena.</p>`:""}
 <div class="row">${item.agreementId?link("Ver acuerdo","acuerdo",item.agreementId):""}
 ${item.state==="pending"&&item.direction==="buy"?btn("Retirar solicitud","request-withdraw",{id:item.id}):""}
 ${item.state==="pending"&&item.direction==="sell"?btn("Rechazar","request-reject",{id:item.id},"danger"):""}
 ${["pending","signing"].includes(item.state)&&item.direction==="sell"?btn("Aceptar con MetaMask","accept",{id:item.id},""):""}</div></article>`);
 const credit=`<section class="panel"><h2>Crédito disponible</h2><strong class="metric">${money(agreements.creditWei)}</strong>
 ${!agreements.stale&&BigInt(agreements.creditWei)>0n?`<div class="row">${btn("Retirar crédito","withdraw",{},"")}</div>`:""}</section>`;
 const inbox=`<section><h2>Solicitudes</h2>${grid(cards,"Sin solicitudes")}</section>`;
 const deals=`<section><h2>Acuerdos</h2>${grid(agreements.agreements.map((item)=>`<article class="card">${tag(item.state)}<h3>Predio NFT ${h(item.tokenId)}</h3><p>${money(item.priceWei)}</p>${link("Ver acuerdo","acuerdo",item.id)}</article>`),"Sin acuerdos")}</section>`;
 const history=recentTransactions(receipts);
 const warning=stale(requests.stale||agreements.stale);
 if(view==="solicitudes")return head("Solicitudes","Consulta el estado de cada solicitud y sus acciones disponibles.")+warning+inbox;
 if(view==="creditos")return head("Créditos","Retira los fondos disponibles en tu billetera vinculada.")+warning+credit+history;
 if(view==="ventas")return head("Ventas","Sigue el estado de tus acuerdos de venta.")+warning+deals+history;
 if(view==="acuerdos")return head("Acuerdos","Gestiona depósitos, liquidaciones y devoluciones.")+warning+credit+deals+history;
 return head("Mis operaciones","Revisa solicitudes, acuerdos y créditos de tu billetera.")+warning+credit+inbox+deals+history;
}

function admins(accounts,validators,reviews,audit,sync) {
 const choices=validators.filter((item)=>item.active&&item.onChain?.active).map((item)=>`<option value="${h(item.id)}">${h(accounts.find((a)=>a.id===item.id)?.email||short(item.wallet))}</option>`).join("");
 return head("Administración","Gestiona cuentas, asignaciones y disponibilidad de la cadena.")+
 `<section class="panel"><h2>Sincronización</h2>${stale(sync.stale)}<p>Último bloque: ${h(sync.height??"Pendiente")}</p>${form("duration",field("hours","Plazo de nuevos acuerdos en horas",'type="number" min="1" max="168" value="24" required'),"Firmar cambio de plazo","",true)}</section>
 <section class="panel estate-panel"><h2>Mapa general de terrenos</h2><p class="subtle">Supervisa la delimitación de los predios y los conflictos geográficos entre expedientes vigentes.</p><div class="estate-map" data-map="collection"></div></section>
 <section class="panel"><h2>Nuevo validador</h2>
 ${form("validator-create",field("email","Correo del validador",'type="email" required maxlength="254" autocomplete="off"')+field("password","Contraseña del validador",'type="password" required minlength="12" maxlength="128" autocomplete="new-password"'),"Crear validador")}
 </section><section class="panel directory"><div class="section-head"><h2>Cuentas</h2><label>Filtrar cuentas<input type="search" id="account-filter" placeholder="Correo o rol"></label></div>${accounts.map((item)=>`<div class="record"><p><strong>${h(item.email)}</strong><br>${h(labels[item.role])} · ${item.active?"Activa":"Suspendida"} · ${h(short(item.wallet))}</p>
 <div class="row">${item.role!=="admin"?btn(item.active?"Suspender":"Reactivar","user-status",{id:item.id,active:!item.active}):""}
 ${item.role==="validator"&&item.wallet&&(item.active||validators.find(v=>v.id===item.id)?.onChain?.active)?btn(validators.find((v)=>v.id===item.id)?.onChain?.active?"Revocar en cadena":"Autorizar en cadena","validator-chain",{wallet:item.wallet,enabled:!validators.find((v)=>v.id===item.id)?.onChain?.active}):""}</div></div>`).join("")}</section>
 <section class="panel"><h2>Asignación de expedientes</h2>${reviews.length?reviews.map((item)=>`<div class="record"><p>${h(item.zone)} · v${h(item.current_version)}<br>${tag(item.state)}</p>
 ${choices?form("assign",hidden("version",item.current_version)+`<label>Validador<select name="validatorId">${choices}</select></label>`,"Asignar",item.id,true):"<p>Primero habilita un validador confirmado.</p>"}</div>`).join(""):"<p>Sin expedientes para asignar.</p>"}</section>
 <section class="panel"><h2>Auditoría</h2><table><thead><tr><th>Acción</th><th>Fecha</th></tr></thead><tbody>${audit.slice(0,12).map(item=>`<tr><td>${h(item.action)}</td><td>${h(new Date(item.created_at).toLocaleString("es-PE",{timeZone:"America/Lima"}))}</td></tr>`).join("")||'<tr><td colspan="2">Sin acciones registradas</td></tr>'}</tbody></table></section>`;
}

const privateRoutes=new Set(["adquiridos","publicaciones","ventas","creditos","solicitudes","acuerdos","panel","billetera","mis-predios","registro-predio","expediente","mis-compras","acuerdo","validador","revision","admin"]);
const ids=/^[0-9a-f-]{36}$/i;
export async function content({name,id},ctx) {
 const {user,chain,oldProof,refreshHistory}=ctx;
 if (privateRoutes.has(name)&&!user) return head("Inicia sesión","Accede con tu cuenta para utilizar esta sección.")+link("Ingresar","ingresar","","");
 if(user?.role==="unassigned")return head("Elige tu perfil","Esta elección se guarda una sola vez para tu cuenta.")+form("profile",chooseRole,"Guardar perfil");
 if(user&&!permitted(user.role,name)) return head("Acceso restringido","Tu cuenta no tiene permisos para esta sección.")+link("Mi cuenta","panel");
 if (name==="inicio") {
   const result=await loadCatalog(api,3).catch(()=>null);
   return home(result?.listings||[])+(result?stale(result.stale):'<p class="feedback error">El catálogo no está disponible temporalmente.</p>');
 }
 if (name==="explorar") {
   const data=await loadCatalog();
   ctx.listings=data.listings;
   const zones=[...new Set(data.listings.map((item)=>item.zone))].sort();
   return head("Explora terrenos","Compara zonas, superficies y precios en ETH de prueba.")+stale(data.stale)+
   `<form id="filters" class="filters"><label>Buscar terreno<input name="search" type="search" placeholder="Nombre o ubicación"></label>
   <label>Zona<select name="zone"><option value="">Todas</option>${zones.map((zone)=>`<option>${h(zone)}</option>`).join("")}</select></label>
   <label>Estado<select name="state"><option value="">Todos</option><option value="available">Disponible</option><option value="reserved">Reservado</option></select></label>
   <label>Mínimo (ETH)<input name="min" inputmode="decimal" placeholder="0" maxlength="79"></label>
   <label>Máximo (ETH)<input name="max" inputmode="decimal" placeholder="Sin límite" maxlength="79"></label>
   <button type="reset" class="button secondary">Limpiar filtros</button></form>
   <div id="results" class="grid" aria-live="polite"></div><div class="row" id="pagination"></div>`;
 }
 if (name==="terreno"&&ids.test(id)) {
   const item=await api("/listings/"+s(id));
   return head(item.title,item.zone)+stale(item.stale)+`<div class="grid two"><article class="card land">${landCover(item.tokenId)}
   <div class="land-body"><h2>Sobre el terreno</h2><p class="details">${h(item.summary)}</p><p>${h(item.area)} m² · NFT ${h(item.tokenId)}</p>${passport(item.tokenId)}</div></article>
   <section class="panel">${tag(item.state)}<h2>${money(item.priceWei)}</h2><p>Importe en ETH de prueba.</p>
   ${item.state==="available"&&!item.stale?(user?user.wallet?btn("Solicitar compra","request-buy",{id,revision:item.revision},""):link("Vincular billetera","billetera"):link("Ingresa para solicitar","ingresar","","")):""}
   <p class="row">${link("Volver al catálogo","explorar")}</p></section></div>`+
   (item.geometry?`<section class="panel estate-panel"><h2>Ubicación y límites del terreno</h2>
   <div class="estate-map" data-map="viewer" data-geometry='${h(JSON.stringify(item.geometry))}' data-area="${h(item.area)}"></div>
   <p class="subtle">Superficie calculada sobre el polígono. Los límites son ilustrativos para la práctica académica.</p></section>`:"");
 }
 if (name==="ingresar"||name==="registro") return authentication(name==="registro");
 if(name==="panel")return dashboard(user,{tag,link,empty,stale});
 if(name==="adquiridos"){
   const data=await api("/properties/mine");
   return head("Propiedades adquiridas","Titularidad digital de tu billetera en la red de prueba.")+stale(data.stale)+
   grid(data.tokens.map(item=>`<article class="card land">${landCover(item.tokenId)}<div class="land-body"><span class="tag">NFT ${h(item.tokenId)}</span><h3>${h(item.title)}</h3><p>${h(item.zone)} · ${h(item.area)} m²</p><p>${h(item.summary)}</p>${passport(item.tokenId)}</div></article>`),"Aún no tienes propiedades adquiridas");
 }
 if(name==="publicaciones")return properties(null,await api("/listings/mine"),true);
 if (name==="billetera") {
   const [history,codes]=await Promise.all([
     chain?.chainId===11155111 ? refreshHistory(user).then(recentTransactions) : "",
     walletCodes(user,chain?.chainId,api)
   ]);
   return head("Mi billetera","Conecta MetaMask para verificar tu dirección y autorizar operaciones de prueba.")+
     `<section class="panel form-panel details wallet-layout"><div id="wallet-state">${walletMarkup(user,chain?.chainId,oldProof)}</div>${codes}</section>`+history;
 }
 if (name==="mis-predios") return properties(...await Promise.all([api("/properties/mine"),api("/listings/mine")]));
 if (name==="registro-predio") return draft();
 if (["expediente","revision"].includes(name)&&ids.test(id)) {
   const review=name==="revision";
   const [property,checklist]=await Promise.all([api("/properties/"+s(id)),
     review?api("/review/"+s(id)+"/checklist").catch(()=>null):null]);
   return expediente(property,review,checklist);
 }
 if (["solicitudes","ventas","creditos","acuerdos","mis-compras"].includes(name)) return sales(...await Promise.all([api("/requests/mine"),api("/agreements"),refreshHistory(user)]),name);
 if (name==="acuerdo"&&/^[1-9][0-9]{0,77}$/.test(id)) {
   const item=await api("/agreements/"+s(id));
   return head("Acuerdo "+id,"El servidor verifica la inclusión y el estado de la operación.")+stale(item.stale)+
   `<section class="panel form-panel details">${tag(item.state)}<h2>${money(item.priceWei)}</h2><p>NFT ${h(item.tokenId)} · Vence el ${h(date(item.expiresAt))}</p>
   ${passport(item.tokenId)}<p>Vendedor: <code>${h(item.seller)}</code><br>Comprador: <code>${h(item.buyer)}</code></p><p>Tu crédito: ${money(item.creditWei)}</p>
   ${["waiting","funded"].includes(item.state)?`<p data-expiry="${h(item.expiresAt)}" data-state="${h(item.state)}" data-stale="${Boolean(item.stale)}" data-block-time="${h(item.blockTime)}"></p>
   <p class="subtle">${item.state==="funded"?"Al liquidar, el comprador recibe el NFT y el vendedor obtiene el crédito. Si vence, cierra el acuerdo y el comprador podrá retirar su depósito.":"Deposita antes del vencimiento. Si vence sin depósito, se puede cerrar sin mover fondos."}</p>`:""}
   ${item.state==="expired"?"<p>Acuerdo vencido. El NFT permanece con el vendedor. Si se depositó, el crédito corresponde al comprador.</p>":""}
   <div class="row">${item.actions.map((action)=>btn(operations[action],action==="withdraw"?"withdraw":"agreement-action",{id,operation:action},"")).join("")}${btn("Actualizar estado","reload")}</div></section>`;
 }
 if (name==="validador"&&!user.wallet)return head("Validación institucional","Vincula tu billetera para acceder a los expedientes.")+link("Gestionar billetera","billetera");
 if (name==="validador") return head("Validación institucional","Consulta y decide sobre expedientes asignados a tu cuenta.")+
 grid((await api("/review/queue").catch(e=>{if(e.status===403)return [];throw e;})).map((item)=>`<article class="card">${tag(item.state)}<h3>${h(item.title)}</h3><p>${h(item.zone)} · v${h(item.current_version)}</p>${link("Abrir revisión","revision",item.id)}</article>`),"No hay expedientes accesibles. Comprueba tu autorización en cadena.");
 if (name==="admin") return admins(...await Promise.all(["/users","/validators","/reviews","/audit","/sync"].map((path)=>api("/admin"+path))));
 return head("Página no disponible","Revisa el enlace o vuelve al inicio.")+link("Ir al inicio","inicio");
}
