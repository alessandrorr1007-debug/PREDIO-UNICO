# Integración del backend V2

## Migración de una instalación con PDF anteriores

Usar el perfil de migración V2 y el directorio privado de documentos de esa instalación.
Ejecutar el migrador del proyecto en orden desde la 006 hasta la 009. La 007 usa Node para calcular
el SHA-256 de los PDF existentes. Ejecutar solo los archivos SQL omitiría ese paso.

Si la cuenta de migración carece de UPDATE, la 007 se detendrá después de crear las columnas.
El DBA puede conceder a esa cuenta UPDATE (sha256) sobre property_documents en ese punto,
repetir el migrador y retirar el permiso temporal. No hace falta borrar columnas ni versiones.
Los documentos históricos conservan kind nulo y las referencias originales.

La cuenta de aplicación requiere SELECT e INSERT en document_reviews e integrity_manifest,
y SELECT, INSERT y UPDATE en review_checklist. Ver scripts/migrate.js, appPermissions.
Comprobar los pasaportes 1 y 2 tras reiniciar la API. Deben indicar legacy=true y matches=null.

## Interfaz bajo /api/v1

- POST /properties/:id/documents recibe multipart con document, version y kind.
  Los tipos son titulo, plano, memoria, identidad y colindancias. La respuesta incluye sha256 hexadecimal.
- POST /review/:id/documents/:documentId recibe version, decision (aceptado u observado) y reason obligatorio al observar.
  El dictamen general observed permite al vendedor abrir una versión con revise y adjuntar sus cinco archivos.
  El documento observado debe cambiar. La delimitación se carga de nuevo para esa versión.
- GET /review/:id/checklist devuelve version, items, accepted y complete.
  PUT recibe version e items con item, checked booleano y note opcional.
  Los controles son documental, geografica, identidad y colindancias.
- POST /review/:id/decision admite geoResolutions con una justificación por ID de predio en conflicto.
  El servidor devuelve los solapes pendientes en error.details y conserva las resoluciones en reviews.
- GET /passports/:id añade geometry, areaCalc, perimeter, requirements e integrity.
  GET /passports/:id/integrity devuelve legacy, verifiable, matches y stale.
  Un resultado positivo requiere matches=true y una proyección vigente.
- GET /admin/observations devuelve las últimas 100 observaciones de versiones y documentos.
