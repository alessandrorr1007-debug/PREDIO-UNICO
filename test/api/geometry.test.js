import test from "node:test";
import assert from "node:assert/strict";
import { areaComparison, geometryHash, normalizePolygon, polygonMetrics } from "../../backend/services/geometry.js";

// Cuadrado ficticio ~0.001° cerca de Trujillo. Área aproximada: 111 m x 110 m ≈ 12 200 m².
const square = {
  type: "Polygon",
  coordinates: [[[-79.030, -8.110], [-79.029, -8.110], [-79.029, -8.109], [-79.030, -8.109]]],
};

test("normalizePolygon cierra el anillo y conserva los vértices", () => {
  const geometry = normalizePolygon(square);
  const ring = geometry.coordinates[0];
  assert.equal(ring.length, 5, "el anillo debe quedar cerrado");
  assert.deepEqual(ring[0], ring.at(-1), "el primer y último punto coinciden");
});

test("normalizePolygon acepta GeoJSON como texto", () => {
  const geometry = normalizePolygon(JSON.stringify(square));
  assert.equal(geometry.type, "Polygon");
});

test("normalizePolygon rechaza entradas inválidas", () => {
  assert.throws(() => normalizePolygon({ type: "Point", coordinates: [0, 0] }), /INVALID_GEOMETRY|polígono/);
  assert.throws(() => normalizePolygon({ type: "Polygon", coordinates: [[[0, 0], [1, 1]]] }), /cuatro vértices|INVALID/);
  assert.throws(() => normalizePolygon({ type: "Polygon", coordinates: [[[200, 0], [1, 1], [2, 2], [200, 0]]] }), /rango|INVALID/);
});

test("polygonMetrics calcula área y perímetro plausibles", () => {
  const { area, perimeter } = polygonMetrics(normalizePolygon(square));
  assert.ok(area > 10000 && area < 14000, `área fuera de rango: ${area}`);
  assert.ok(perimeter > 400 && perimeter < 480, `perímetro fuera de rango: ${perimeter}`);
});

test("geometryHash es determinista y sensible al contenido", () => {
  const a = geometryHash(normalizePolygon(square));
  const b = geometryHash(normalizePolygon(JSON.parse(JSON.stringify(square))));
  assert.ok(a.equals(b), "mismo polígono → mismo hash");
  const moved = { type: "Polygon", coordinates: [square.coordinates[0].map(([x, y]) => [x + 0.002, y])] };
  assert.ok(!a.equals(geometryHash(normalizePolygon(moved))), "polígono distinto → hash distinto");
  assert.equal(a.length, 32, "hash SHA-256 de 32 bytes");
});

test("areaComparison contrasta el área declarada con la calculada", () => {
  const geometry = normalizePolygon(square);
  const computed = polygonMetrics(geometry).area;
  const result = areaComparison(computed, geometry);
  assert.equal(result.declared, computed);
  assert.ok(Math.abs(result.difference) < 0.01, "sin diferencia cuando coinciden");
  assert.equal(result.ratio, 0);
  const off = areaComparison(computed / 2, geometry);
  assert.ok(off.ratio > 0.9, "la razón refleja una gran diferencia");
});
