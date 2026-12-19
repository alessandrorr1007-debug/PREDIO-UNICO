# Matriz de trazabilidad y evidencias

Corte del 19 de diciembre de 2026. La [especificación](SPECIFICATION.md) define requisitos, historias y criterios. Esta matriz relaciona cada uno con una comprobación observable. La columna de evidencia indica su alcance. Un resultado de Hardhat solo acredita la red de laboratorio.

## Requisitos funcionales

| Requisito | Historia y criterio | Qué comprobar | Evidencia |
|---|---|---|---|
| RF-001 | HU-01 · CA-01 | Registro comercial, correo único y sesión | [API y navegador](evidencias/regresion-local.md) |
| RF-002 | HU-01 · CA-02 | Vinculación, rechazo de reto usado o cuenta incorrecta | [Regresión](evidencias/regresion-local.md) |
| RF-003 | HU-07 · CA-15 | Permisos de aplicación y revocación en contrato | [Roles](PERFILES.md) y [pruebas](evidencias/regresion-local.md) |
| RF-004 | HU-02 · CA-03 | Expediente, versión y PDF privado | [API](evidencias/regresion-local.md) |
| RF-005 | HU-02 · CA-03 | Asignación, acceso del revisor y dictamen | [Las Palmeras](evidencias/devolucion-sepolia-v2.md) |
| RF-006 | HU-02 · CA-04 | Bloquear códigos duplicados y resolver coincidencias | [Regresión](evidencias/regresion-local.md) |
| RF-007 | HU-03 · CA-05 | Aprobación y emisión única al destinatario | [NFT 2](evidencias/devolucion-sepolia-v2.md) |
| RF-008 | HU-03 · CA-06 | Estado del predio, titular y pasaporte | [Interfaz](evidencias/regresion-local.md) |
| RF-009 | HU-04 · CA-07, CA-21 | Publicar y proteger precio durante la reserva | [Navegador](evidencias/regresion-local.md) |
| RF-010 | HU-04 · CA-08, CA-21 | Solicitar y retirar antes de la reserva | [API](evidencias/regresion-local.md) |
| RF-011 | HU-04 · CA-09, CA-20, CA-21, CA-22, CA-23 | Aceptación única, firmante, nonce, reserva y conciliación tardía | [Pruebas de contrato y API](evidencias/regresion-local.md) |
| RF-012 | HU-05 · CA-10 | Depósito exacto del comprador designado | [Depósito de 0,075](evidencias/devolucion-sepolia-v2.md) |
| RF-013 | HU-05 · CA-11 | Transferencia al comprador y crédito retirado por el vendedor | [Venta de 0,01](evidencias/compraventa-sepolia-v2-1.md) |
| RF-014 | HU-05 · CA-12 | Cancelar sin depósito o vencer, acreditar y retirar | [Cancelación local](evidencias/regresion-local.md) y [devolución Hardhat](evidencias/devolucion-hardhat-3.md). [Depósito confirmado en Sepolia](evidencias/devolucion-sepolia-2.md). Faltan cierre y retiro |
| RF-015 | HU-06 · CA-13 | Pasaporte público sin expediente privado | [QR y restricciones](evidencias/T026-validacion.md) |
| RF-016 | HU-06 · CA-14 | Historial cronológico y recibos verificables | [Venta y eventos](evidencias/compraventa-sepolia-v2-1.md) |
| RF-017 | HU-07 · CA-15, CA-17 | Gestión de cuentas, permisos y duración solo para acuerdos futuros | [Regresión](evidencias/regresion-local.md) |
| RF-018 | HU-04 y HU-07 · CA-16, CA-22 | Evitar duplicados y recuperar proyección tras reorganización | [Regresión API](evidencias/regresion-local.md) y [control de bloque](evidencias/devolucion-sepolia-v2.md) |
| RF-019 | HU-08 · CA-18 | Filtros de zona y precio | [Casos del catálogo](../test/api/catalog.test.js) |
| RF-020 | HU-08 · CA-19 | Descargar el QR y abrir la misma ficha | [Prueba QR y confirmación del usuario](evidencias/T026-validacion.md) |

## Requisitos no funcionales

| Requisito | Criterios relacionados | Comprobación y alcance |
|---|---|---|
| RNF-001 · Seguridad | CA-01, CA-02, CA-03, CA-15, CA-23 | [Accesos, roles y desafíos](evidencias/regresion-local.md). Revisar también [autenticación](../backend/services/auth.js). |
| RNF-002 · Privacidad | CA-03, CA-04, CA-13 | [PDF privado](evidencias/regresion-local.md) y [aislamiento de rutas del QR](../frontend/test/wifi.mjs). Revisar el paquete antes de publicar. |
| RNF-003 · Consistencia | CA-16, CA-21, CA-22 | [Reorganización, reserva y recuperación RPC](evidencias/regresion-local.md). |
| RNF-004 · Accesibilidad | CA-01, CA-06, CA-13, CA-14, CA-18 | [Teclado, contraste y anchos de pantalla](evidencias/regresion-local.md). |
| RNF-005 · Integridad | CA-05, CA-09, CA-10, CA-11, CA-12, CA-16, CA-20, CA-23 | [Contratos e integración](evidencias/T026-validacion.md) y [comprobación de recibos](../test/api/sepolia-receipts.test.js). |
| RNF-006 · Capacidad deseable | HU-08 · prueba específica | La prueba con 100 registros requiere evidencia propia. No se deduce del filtrado ni forma parte de la aceptación obligatoria de T-026. |

## Qué queda por acreditar

El protocolo de [T-025](evidencias/T025-preparacion.md) distingue el importe de referencia de 0,050 SepoliaETH de la venta registrada de 0,01. Documentar la aceptación de la diferencia o completar la prueba exacta con autorización. Añadir los recibos de cierre y retiro al registro del acuerdo 2 cuando existan. Para cerrar T-026 se necesita la [reproducción por otro integrante](VALIDATION.md).
