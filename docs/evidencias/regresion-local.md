# T-023 · Regresión integral local

15 de diciembre de 2026. Resultado local satisfactorio. Se usaron contratos de ensayo, usuarios ficticios y esquemas de prueba. La demostración pública sigue pendiente.

| Prueba | Evidencia observada | Criterios locales |
| --- | --- | --- |
| npm run test:contracts | 40 casos Mocha aprobados. Restricción de transferencias, emisión única, roles, intento de reentrada, receptor que rechaza, depósito exacto, plazos, cancelación y retiros únicos. | CA-05, CA-09 a CA-12, CA-15, CA-17, CA-20 y CA-23 |
| npm run test:integration | 3 casos aprobados, ya incluidos en los 40. Runtime, enlace único, titularidad, custodia y devolución. | CA-05, CA-10 a CA-12 |
| npm run test:api:isolated | 14 casos aprobados en MySQL 8.4.13 de ensayo y Hardhat 18545. Permisos, firmas, PDF privado, revisión, suspensión, perfiles, exposición pública, reserva, aceptación tardía, reorganización y recuperación por RPC de respaldo. Los dos casos unitarios detectados también por Hardhat se cuentan aquí una sola vez. | CA-01 a CA-05, CA-07 a CA-09, CA-13 a CA-16 y CA-20 a CA-22 |
| node frontend/test/isolated.mjs | Código 0. API 13006 y Hardhat 18546. Navegador con firma simulada. Registro, vinculación, revisión, emisión, catálogo, red y cuenta incorrectas, firma rechazada, reserva tras reiniciar sesión, transferencia y cobro del vendedor, vencimiento con devolución y NFT conservado por el vendedor. | CA-01 a CA-03, CA-05 a CA-12 y CA-21 |
| roles.mjs, passports.mjs, accessibility.mjs y t020-wallet-mobile.mjs en frontend/test | Cuatro salidas 0. Comprador y vendedor a 1366, 1024, 768, 390 y 360 px. QR del NFT 4 a 360 px y NFT 5 a 1280 px con cinco y cuatro eventos. Teclado, foco, sin desborde y contrastes de 13,15 y 7,21. Proveedor móvil simulado. Las capturas se redirigieron a .cache/f8 para conservar las originales. | CA-01, CA-06, CA-13, CA-14 y CA-16 |

## Incidencia y repetición

El primer arranque de la API aislada falló con una copia de .env.example en la raíz. Hardhat cargaba variables de esa plantilla en el entorno heredado y Node les daba precedencia sobre el archivo privado del ensayo. Se filtraron las variables de configuración heredadas antes de iniciar los procesos hijos y se fijó la red de ensayo 31337. La segunda ejecución completó ambos recorridos con la plantilla presente.

Se amplió el caso de expiración y reinicio de backend/test/phase5.test.js para lanzar en paralelo el cierre de la publicación y la petición de permiso firmado. Solo se admite una operación exitosa y un conflicto 409. Se comprueba que el permiso se puede recuperar si ganó la firma o que se deniega si ganó el cierre. La repetición de la suite de API pasó 14/14 sin omisiones.

La API original respondió al finalizar con database=ok, chainId=31337, stale=false y altura 89. No se reinició la cadena persistente ni se reutilizó el esquema de la demostración para las ventas. El resultado local no acredita transacciones de Sepolia.
