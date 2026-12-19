// Geolocalización de predios. GeoJSON Polygon + métricas Turf.js + detección de superposiciones.
// Módulo puro reutilizable: las rutas (backend/routes/geometry.js) y la validación del dictamen
// (backend/routes/properties.js) comparten estas funciones para decidir con los mismos números.
import { createHash } from "node:crypto";
import * as turf from "@turf/turf";
import { rows } from "../db.js";
import { requireThat } from "../http.js";

const PRECISION = 7; // ~1 cm. Fija el hash de integridad de forma determinista.
const MAX_VERTICES = 500;
const MIN_AREA = 1; // m². Umbral para considerar una superposición significativa.

const round7 = (value) => Math.round(value * 1e7) / 1e7;
const round2 = (value) => Math.round(value * 100) / 100;

// Normaliza un polígono GeoJSON: valida rango, cierra anillos y redondea a precisión fija.
// Lanza HttpError 400 ante cualquier entrada inválida.
export function normalizePolygon(input) {
  const value = typeof input === "string" ? safeParse(input) : input;
  requireThat(value && value.type === "Polygon" && Array.isArray(value.coordinates) && value.coordinates.length >= 1,
    400, "INVALID_GEOMETRY", "La geometría debe ser un polígono GeoJSON.");
  const coordinates = value.coordinates.map((ring) => {
    requireThat(Array.isArray(ring) && ring.length >= 4, 400, "INVALID_GEOMETRY",
      "Cada anillo necesita al menos cuatro vértices.");
    const points = ring.map((pair) => {
      requireThat(Array.isArray(pair) && pair.length === 2 && Number.isFinite(pair[0]) && Number.isFinite(pair[1])
        && pair[0] >= -180 && pair[0] <= 180 && pair[1] >= -90 && pair[1] <= 90,
      400, "INVALID_GEOMETRY", "Coordenada fuera de rango.");
      return [round7(pair[0]), round7(pair[1])];
    });
    const first = points[0];
    const last = points[points.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) points.push([first[0], first[1]]);
    return points;
  });
  const vertices = coordinates.reduce((total, ring) => total + ring.length, 0);
  requireThat(vertices <= MAX_VERTICES, 400, "INVALID_GEOMETRY", "El polígono tiene demasiados vértices.");
  const geometry = { type: "Polygon", coordinates };
  requireThat(turf.booleanValid(geometry), 400, "INVALID_GEOMETRY",
    "El polígono no es válido. Evita anillos cruzados o repetidos.");
  requireThat(turf.area(geometry) >= MIN_AREA, 400, "INVALID_GEOMETRY", "El área delimitada es demasiado pequeña.");
  return geometry;
}

// Área (m²) y perímetro (m) calculados sobre la esfera con Turf.
export function polygonMetrics(geometry) {
  const feature = turf.feature(geometry);
  return {
    area: round2(turf.area(feature)),
    perimeter: round2(turf.length(turf.polygonToLine(feature), { units: "meters" })),
  };
}

// Hash SHA-256 de la geometría normalizada. Entra en el versionRef determinista del NFT (Fase C de Codex).
export function geometryHash(geometry) {
  return createHash("sha256").update(JSON.stringify(geometry)).digest();
}

// Compara el área declarada por el vendedor con la superficie calculada del polígono.
export function areaComparison(declared, geometry) {
  const computed = polygonMetrics(geometry).area;
  const base = Number(declared) || 0;
  const difference = round2(computed - base);
  const ratio = base > 0 ? round2(Math.abs(difference) / base) : null;
  return { declared: base, computed, difference, ratio };
}

// Superposiciones con otros expedientes vigentes (en revisión o aprobados). Usa el ejecutor que se
// pase (pool o conexión de transacción) para que el dictamen pueda consultar dentro de su transacción.
export async function findOverlaps(executor, propertyId, geometry) {
  const candidates = await rows(executor, `SELECT p.id, v.title, v.zone, v.geometry FROM properties p
    JOIN property_versions v ON v.property_id=p.id AND v.version=p.current_version
    WHERE p.id<>? AND v.geometry IS NOT NULL AND v.state IN ('review','approved') LIMIT 500`, [propertyId]);
  const subject = turf.feature(geometry);
  const overlaps = [];
  for (const candidate of candidates) {
    const other = typeof candidate.geometry === "string" ? safeParse(candidate.geometry) : candidate.geometry;
    if (!other) continue;
    try {
      const intersection = turf.intersect(turf.featureCollection([subject, turf.feature(other)]));
      if (!intersection) continue;
      const overlapArea = turf.area(intersection);
      if (overlapArea > MIN_AREA) {
        overlaps.push({ propertyId: candidate.id, zone: candidate.zone, overlapArea: round2(overlapArea) });
      }
    } catch {
      // Geometría almacenada inválida: se ignora, no debe tumbar la consulta.
    }
  }
  return overlaps;
}

function safeParse(value) {
  try { return JSON.parse(value); } catch { return null; }
}
