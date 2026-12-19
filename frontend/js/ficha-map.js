// Mapa de solo lectura para la ficha pública del pasaporte. Script autocontenido (sin imports ni
// peticiones de datos): lee la geometría del contenedor y dibuja el polígono sobre vista satelital.
// Se sirve tanto desde la app como desde el servidor público read-only de ngrok.
(function () {
  var el = document.getElementById("estate-map");
  if (!el || !el.dataset.geometry || typeof L === "undefined") return;
  var geometry;
  try { geometry = JSON.parse(el.dataset.geometry); } catch (e) { return; }
  if (!geometry || geometry.type !== "Polygon" || !Array.isArray(geometry.coordinates)) return;
  var latlngs = geometry.coordinates.map(function (ring) {
    return ring.map(function (c) { return [c[1], c[0]]; });
  });
  var map = L.map(el, { scrollWheelZoom: false });
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 19, attribution: "Imágenes © Esri, Maxar, Earthstar Geographics" }).addTo(map);
  var polygon = L.polygon(latlngs, { color: "#2563eb", weight: 2, fillOpacity: 0.15 }).addTo(map);
  try { map.fitBounds(polygon.getBounds(), { padding: [20, 20], maxZoom: 18 }); }
  catch (e) { map.setView([-8.112, -79.028], 15); }
})();
