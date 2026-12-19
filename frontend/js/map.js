// Geolocalización de predios en el navegador. Leaflet (vista satelital gratuita + OSM) y Turf para
// área/perímetro en vivo. Se carga de forma perezosa: nada de Leaflet entra hasta que una vista pide
// un mapa. El backend (backend/routes/geometry.js) guarda la delimitación y calcula lo oficial.
import { api } from "./api.js";

const SATELLITE = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const STREETS = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CENTER = [-8.112, -79.028]; // Trujillo (demo). Se ajusta con fitBounds si hay geometría.
const COLORS = { draft: "#f59e0b", review: "#38bdf8", observed: "#f59e0b", rejected: "#ef4444", approved: "#22c55e", self: "#2563eb", conflict: "#ef4444" };

let loader;
let active = null; // Editor vigente: { id, points, geometry() }. Solo hay uno visible a la vez.

// Inyecta Leaflet, Turf y los estilos del mapa una sola vez, desde el servidor local (sin CDN).
function load() {
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    addStyle("/ui/vendor/leaflet/leaflet.css");
    addStyle("/ui/css/map.css");
    addScript("/ui/vendor/leaflet/leaflet.js")
      .then(() => addScript("/ui/vendor/turf.js"))
      .then(() => {
        // Iconos de marcador servidos localmente.
        window.L.Icon.Default.imagePath = "/ui/vendor/leaflet/images/";
        resolve(window.L);
      })
      .catch(reject);
  });
  return loader;
}
function addStyle(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.append(link);
}
function addScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) return existing.dataset.ready ? resolve() : existing.addEventListener("load", () => resolve());
    const script = document.createElement("script");
    script.src = src;
    script.addEventListener("load", () => { script.dataset.ready = "1"; resolve(); });
    script.addEventListener("error", () => reject(new Error("No se pudo cargar " + src)));
    document.head.append(script);
  });
}

function baseLayers(L, map) {
  const satellite = L.tileLayer(SATELLITE, { maxZoom: 19, attribution: "Imágenes © Esri, Maxar, Earthstar Geographics" });
  const streets = L.tileLayer(STREETS, { maxZoom: 19, attribution: "© OpenStreetMap" });
  satellite.addTo(map);
  L.control.layers({ "Satélite": satellite, "Calles": streets }, {}, { position: "topright" }).addTo(map);
}

const round = (value) => Math.round(value * 100) / 100;
const fmt = (value) => round(value).toLocaleString("es-PE", { maximumFractionDigits: 2 });

// Métricas de un anillo [[lng,lat],...] con Turf.
function metrics(ring) {
  if (ring.length < 3) return { area: 0, perimeter: 0 };
  const closed = ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring : [...ring, ring[0]];
  const turf = window.turf;
  return { area: round(turf.area(turf.polygon([closed]))), perimeter: round(turf.length(turf.lineString(closed), { units: "meters" })) };
}
function toGeoJSON(points) {
  if (points.length < 3) return null;
  const ring = points.map((p) => [p.lng, p.lat]);
  ring.push(ring[0]);
  return { type: "Polygon", coordinates: [ring] };
}
function toLatLngs(geometry) {
  return geometry.coordinates[0].slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
}

// Geometría dibujada por el editor vigente, o null. La usa app.js al guardar.
export function draftGeometry() {
  return active ? toGeoJSON(active.points) : null;
}
export function hasDraft() {
  return Boolean(active && active.points.length >= 3);
}

// Escanea la vista renderizada y monta cada contenedor [data-map].
export async function renderMaps(root) {
  const nodes = [...root.querySelectorAll("[data-map]")];
  if (!nodes.length) { active = null; return; }
  const L = await load();
  active = null;
  for (const node of nodes) {
    try {
      if (node.dataset.map === "editor") await mountEditor(L, node);
      else if (node.dataset.map === "collection") await mountCollection(L, node);
      else await mountViewer(L, node);
    } catch (error) {
      node.innerHTML = `<p class="feedback error">No se pudo cargar el mapa. ${error.message}</p>`;
    }
  }
}

function readout(node) {
  const box = document.createElement("div");
  box.className = "estate-readout";
  node.after(box);
  return box;
}

async function mountEditor(L, node) {
  const id = node.dataset.id;
  const declared = Number(node.dataset.area) || 0;
  const existing = await api("/geometry/" + id).catch(() => null);
  const map = L.map(node, { center: CENTER, zoom: 16 });
  baseLayers(L, map);
  const info = readout(node);
  const points = [];
  const markers = L.layerGroup().addTo(map);
  const shape = L.polygon([], { color: COLORS.self, weight: 2, fillOpacity: 0.15 }).addTo(map);
  active = { id, points };

  const paint = () => {
    markers.clearLayers();
    points.forEach((p, index) => L.circleMarker(p, { radius: 5, color: COLORS.self, fillColor: "#fff", fillOpacity: 1 })
      .bindTooltip(String(index + 1), { permanent: false }).addTo(markers));
    shape.setLatLngs(points);
    const ring = points.map((p) => [p.lng, p.lat]);
    const m = metrics(ring);
    const diff = declared ? m.area - declared : null;
    info.innerHTML = `<div class="estate-metrics">
      <span><b>${fmt(m.area)}</b> m² calculados</span>
      <span><b>${fmt(m.perimeter)}</b> m de perímetro</span>
      <span>${points.length} vértices</span>
      ${declared ? `<span class="${Math.abs(diff) > declared * 0.1 ? "warn" : "ok"}">Área declarada ${fmt(declared)} m² · diferencia ${diff > 0 ? "+" : ""}${fmt(diff)} m²</span>` : ""}
    </div><p class="subtle">Haz clic en el mapa para marcar cada esquina. Cierra el polígono y guarda la delimitación.</p>`;
  };

  if (existing?.geometry) { toLatLngs(existing.geometry).forEach((p) => points.push(L.latLng(p.lat, p.lng))); map.fitBounds(shape.getBounds?.() || [], { padding: [20, 20] }); }
  map.on("click", (event) => { points.push(event.latlng); paint(); refit(map, shape); });

  const controls = L.control({ position: "topleft" });
  controls.onAdd = () => {
    const bar = L.DomUtil.create("div", "estate-tools");
    bar.innerHTML = '<button type="button" data-tool="undo">Deshacer</button><button type="button" data-tool="clear">Borrar</button>';
    L.DomEvent.disableClickPropagation(bar);
    bar.addEventListener("click", (event) => {
      const tool = event.target.dataset.tool;
      if (tool === "undo") points.pop();
      if (tool === "clear") points.length = 0;
      if (tool) { paint(); }
    });
    return bar;
  };
  controls.addTo(map);
  paint();
  if (points.length) refit(map, shape);
}

function refit(map, shape) {
  const bounds = shape.getBounds?.();
  if (bounds && bounds.isValid && bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20], maxZoom: 18 });
}

async function mountViewer(L, node) {
  const id = node.dataset.id;
  const declared = Number(node.dataset.area) || 0;
  const data = node.dataset.geometry ? { geometry: JSON.parse(node.dataset.geometry) } : await api("/geometry/" + id).catch(() => null);
  const map = L.map(node, { center: CENTER, zoom: 16 });
  baseLayers(L, map);
  const info = readout(node);
  if (!data?.geometry) {
    info.innerHTML = '<p class="subtle">Este expediente todavía no tiene una delimitación en el mapa.</p>';
    return;
  }
  const latlngs = toLatLngs(data.geometry).map((p) => [p.lat, p.lng]);
  const shape = L.polygon(latlngs, { color: COLORS.self, weight: 2, fillOpacity: 0.15 }).addTo(map);
  refit(map, shape);
  const overlaps = data.overlaps || [];
  overlaps.forEach((item) => item.geometry && L.polygon(toLatLngs(item.geometry).map((p) => [p.lat, p.lng]),
    { color: COLORS.conflict, weight: 2, dashArray: "5 5", fillOpacity: 0.12 }).addTo(map));
  const m = data.areaCalc != null ? { area: data.areaCalc, perimeter: data.perimeter } : metrics(data.geometry.coordinates[0]);
  const comp = data.comparison;
  info.innerHTML = `<div class="estate-metrics">
    <span><b>${fmt(m.area)}</b> m² calculados</span>
    <span><b>${fmt(m.perimeter)}</b> m de perímetro</span>
    ${comp ? `<span class="${comp.ratio != null && comp.ratio > 0.1 ? "warn" : "ok"}">Área declarada ${fmt(comp.declared)} m² · diferencia ${comp.difference > 0 ? "+" : ""}${fmt(comp.difference)} m²</span>` : ""}
    ${overlaps.length ? `<span class="warn">⚠ ${overlaps.length} superposición(es) con otros predios: ${overlaps.map((o) => fmt(o.overlapArea) + " m²").join(", ")}</span>` : '<span class="ok">Sin superposiciones detectadas</span>'}
  </div>`;
}

async function mountCollection(L, node) {
  const data = await api("/geometry/admin/map").catch(() => null);
  const map = L.map(node, { center: CENTER, zoom: 13 });
  baseLayers(L, map);
  const info = readout(node);
  if (!data?.features?.length) {
    info.innerHTML = '<p class="subtle">Aún no hay terrenos delimitados en el mapa.</p>';
    return;
  }
  const conflictIds = new Set(data.conflicts.flatMap((c) => [c.a, c.b]));
  const group = L.featureGroup().addTo(map);
  for (const feature of data.features) {
    const inConflict = conflictIds.has(feature.id);
    const latlngs = toLatLngs(feature.geometry).map((p) => [p.lat, p.lng]);
    L.polygon(latlngs, { color: inConflict ? COLORS.conflict : (COLORS[feature.properties.state] || COLORS.self), weight: 2, fillOpacity: 0.18 })
      .bindPopup(`<strong>${escapeHtml(feature.properties.title)}</strong><br>${escapeHtml(feature.properties.zone)} · ${feature.properties.state}<br>${fmt(feature.properties.areaCalc || feature.properties.area)} m²${inConflict ? "<br><b style='color:#ef4444'>En conflicto geográfico</b>" : ""}`)
      .addTo(group);
  }
  if (group.getBounds().isValid()) map.fitBounds(group.getBounds(), { padding: [25, 25] });
  info.innerHTML = `<div class="estate-metrics"><span><b>${data.features.length}</b> terrenos delimitados</span>
    <span class="${data.conflicts.length ? "warn" : "ok"}">${data.conflicts.length ? "⚠ " + data.conflicts.length + " conflicto(s) geográfico(s)" : "Sin conflictos geográficos"}</span></div>`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
