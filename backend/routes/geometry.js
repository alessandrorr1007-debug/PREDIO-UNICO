// Rutas de geolocalización de predios. Delimitación por el vendedor, consulta del validador/admin y
// mapa general con supervisión de conflictos. El frontend (frontend/js/map.js) dibuja con Leaflet.
import { Router } from "express";
import * as turf from "@turf/turf";
import { audit, one, rows, transaction } from "../db.js";
import { hex, requireThat, version } from "../http.js";
import { auth, lockUser, role } from "../services/auth.js";
import { areaComparison, findOverlaps, geometryHash, normalizePolygon, polygonMetrics } from "../services/geometry.js";

const detail = `SELECT p.id,p.owner_id,v.version AS current_version,v.state,v.validator_id,v.title,v.zone,
 v.area,v.geometry,v.area_calc,v.perimeter_m FROM properties p
 JOIN property_versions v ON v.property_id=p.id AND v.version=p.current_version WHERE p.id=?`;

const parse = (value) => (value == null ? null : typeof value === "string" ? JSON.parse(value) : value);

export function geometryRoutes(pool, config, chain) {
  const router = Router();
  router.use(auth);

  // Mapa general de terrenos y conflictos geográficos para el administrador (Req 6).
  router.get("/admin/map", role("admin"), async (_req, res) => {
    const terrains = await rows(pool, `SELECT p.id,v.title,v.zone,v.state,v.area,v.area_calc,v.perimeter_m,v.geometry
      FROM properties p JOIN property_versions v ON v.property_id=p.id AND v.version=p.current_version
      WHERE v.geometry IS NOT NULL ORDER BY p.id LIMIT 500`);
    const features = [];
    const active = [];
    for (const terrain of terrains) {
      const geometry = parse(terrain.geometry);
      if (!geometry) continue;
      features.push({ type: "Feature", id: terrain.id,
        properties: { id: terrain.id, title: terrain.title, zone: terrain.zone, state: terrain.state,
          area: terrain.area, areaCalc: terrain.area_calc, perimeter: terrain.perimeter_m },
        geometry });
      if (terrain.state === "review" || terrain.state === "approved") active.push({ id: terrain.id, geometry });
    }
    const conflicts = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        try {
          const intersection = turf.intersect(turf.featureCollection([turf.feature(active[i].geometry), turf.feature(active[j].geometry)]));
          if (!intersection) continue;
          const overlapArea = turf.area(intersection);
          if (overlapArea > 1) {
            conflicts.push({ a: active[i].id, b: active[j].id, overlapArea: Math.round(overlapArea * 100) / 100 });
          }
        } catch { /* geometría inválida almacenada: se omite */ }
      }
    }
    res.json({ type: "FeatureCollection", features, conflicts });
  });

  // Guardar o actualizar la delimitación de un predio en borrador (vendedor propietario).
  router.put("/:id", role("seller"), async (req, res) => {
    const geometry = normalizePolygon(req.body.geometry);
    const metrics = polygonMetrics(geometry);
    const digest = geometryHash(geometry);
    const result = await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const property = await one(db, detail + " FOR UPDATE", [req.params.id]);
      requireThat(property && property.owner_id === actor.id, 404, "NOT_FOUND", "Expediente no disponible.");
      requireThat(property.current_version === version(req.body.version), 409, "STALE_VERSION", "La versión cambió.");
      requireThat(property.state === "draft", 409, "INVALID_STATE", "Solo un borrador admite editar el mapa.");
      await db.execute(`UPDATE property_versions SET geometry=?,area_calc=?,perimeter_m=?,geometry_hash=?
        WHERE property_id=? AND version=?`,
      [JSON.stringify(geometry), metrics.area, metrics.perimeter, digest, property.id, property.current_version]);
      await audit(db, actor.id, "property.geometry", property.id);
      const overlaps = await findOverlaps(db, property.id, geometry);
      return { overlaps, comparison: areaComparison(property.area, geometry) };
    });
    res.json({ geometry, ...metrics, geometryHash: hex(digest), ...result });
  });

  // Consultar la geometría, métricas y conflictos (vendedor propietario, validador asignado o admin).
  router.get("/:id", async (req, res) => {
    const property = await one(pool, detail, [req.params.id]);
    requireThat(property, 404, "NOT_FOUND", "Expediente no disponible.");
    const isOwner = req.user.role === "seller" && property.owner_id === req.user.id;
    const isValidator = req.user.role === "validator" && property.validator_id === req.user.id && property.owner_id !== req.user.id;
    const isAdmin = req.user.role === "admin";
    requireThat(isOwner || isValidator || isAdmin, 404, "NOT_FOUND", "Expediente no disponible.");
    if (isValidator) {
      const state = await chain.state(pool);
      requireThat(state.fresh && state.recent && state.projection.validators[req.user.wallet]?.active,
        403, "REVIEW_UNAVAILABLE", "Acceso de revisión sin vigencia verificable.");
    }
    const geometry = parse(property.geometry);
    const overlaps = geometry ? await findOverlaps(pool, property.id, geometry) : [];
    res.json({ id: property.id, zone: property.zone, geometry, area: property.area,
      areaCalc: property.area_calc, perimeter: property.perimeter_m,
      comparison: geometry ? areaComparison(property.area, geometry) : null, overlaps });
  });

  return router;
}
