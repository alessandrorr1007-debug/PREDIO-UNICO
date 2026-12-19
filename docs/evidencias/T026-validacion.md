# Evidencias consolidadas · T-026

19 de diciembre de 2026 · Windows · Ejecución local sobre la revisión de trabajo. Esta ficha distingue las comprobaciones repetidas hoy de los comprobantes previos. No incluye perfiles privados.

## Pruebas repetidas

| Entorno | Verificación | Resultado observado |
|---|---|---|
| Copia de código sin perfiles, artefactos ni dependencias iniciales | Node 24.14.1 y npm 11.11.0. `npm ci --prefer-offline --no-audit` con caché de paquetes | 291 paquetes instalados. Avisos de obsolescencia de inflight y glob. No se ejecutó auditoría de dependencias en este paso. |
| Copia limpia | `npm run test:contracts` | 40 casos Mocha y 20 casos del ejecutor Node, sin fallos. |
| Copia limpia | `npm run test:integration` | 3 aprobados, incluidos en la suite anterior. |
| Copia limpia | `npm run test:unit` | 25 aprobados. Evitar sumar suites con pruebas repetidas. |
| Copia limpia con Chrome y API anfitriona V2 | `npm run test:qr` | Primer intento sin Playwright fallido. Tras instalar playwright-core 1.65.2 en la carpeta de prueba, pasaron NFT 1 y 2. Se comprobaron PNG, URL, historial, ancho móvil y bloqueo de rutas privadas. |
| PC anfitriona | `npm run demo:check` y `npm run test:sepolia` | MySQL OK y Sepolia en bloque 12370751 durante el control de la demo. Auditoría de Sepolia con salida 0. |
| Laboratorio existente en 13012 | Lectura de `/estado` | Financiado, saldo del contrato 0,075 ETH de laboratorio y crédito cero. Véase el ensayo anterior para el desenlace. |
| Documentación | Representación local de Mermaid 11 en Chrome | Arquitectura, estados y secuencia se renderizaron correctamente. |

El usuario confirmó la apertura de la ficha del terreno al escanear el QR desde otro dispositivo. La comprobación automatizada de la URL se hizo por separado. La suite MySQL de API no se repitió porque el perfil temporal de pruebas carecía de contraseña. Se conserva el resultado anterior con su fecha.

## Comprobantes por escenario

| Escenario | Fuente y alcance |
|---|---|
| Acceso, privacidad, revisión, permisos, accesibilidad y recuperación RPC | [Regresión del 15 de diciembre](regresion-local.md). Incluye 14 casos de API aislada y pruebas de navegador en entorno de ensayo. |
| Venta de Valle de Moche | [Acuerdo 1 en Sepolia](compraventa-sepolia-v2-1.md). Pago de 0,01, transferencia al comprador y retiro del vendedor. |
| Devolución completa con cambio de hora | [Acuerdo 3 en Hardhat](devolucion-hardhat-3.md). Solo red 31337. |
| Las Palmeras de Laredo | [Acuerdo 2 en Sepolia](devolucion-sepolia-v2.md). Aceptación y depósito de 0,075 confirmados. Faltan cierre, retiro y titularidad posterior. |
| Cobertura y aceptación | [Matriz](../TRACEABILITY.md) y [validación independiente](../VALIDATION.md). |

## Registro del segundo integrante

Aún sin dictamen. Adjuntar fecha, iniciales, revisión, entorno, pasos completados, resultados e incidencias. La copia limpia en el mismo equipo no acredita una segunda instalación de MySQL ni la participación de otra persona.
