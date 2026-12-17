# Auditoría local · 17 de diciembre de 2026

[Galería](rediseno/index.html) · [Escritorio](rediseno/menu-1440.webp) · [Tableta](rediseno/menu-820.webp) · [Móvil abierto](rediseno/menu-360.webp)

## Alcance y referencia

Se comparó el árbol de trabajo con la copia de inicio de la limpieza, incluidos los avances locales del rediseño. La diferencia frente a HEAD incluye además tareas previas. Se revisaron fuentes de aplicación, contratos, scripts, pruebas, migraciones, recursos, configuración, manifiestos, paquetes y sus referencias. Se excluyeron secretos, cachés, dependencias instaladas y artefactos generados del conteo.

Se contaron líneas físicas, incluidas líneas vacías y comentarios, en JS, MJS, CSS, HTML, SQL, Solidity y PowerShell fuera de docs. Antes 7601, después 7732. Sin directorios test, 5093 y 5113. El aumento de 131 líneas incluye 111 de pruebas. No se midieron tiempos de carga comparables.

## Inventario de la limpieza

| Archivos | Motivo |
| --- | --- |
| frontend/js/app.js | Retirada de la entrada pública, redirección antigua a Inicio sin apilar historial, cierre al seleccionar un enlace o pulsar Escape. Con sesión se conserva la entrada normal al panel. |
| frontend/js/views.js | Se retiraron la página integrada y la rama de portada inalcanzable con sesión. Una función genera la cubierta de catálogo, detalle y adquisiciones. |
| frontend/pages/index.html | El control de menú identifica tanto la navegación como los accesos. Se conserva el aviso de red de prueba y alcance del NFT. |
| frontend/css/main.css, workspace.css, estate.css | Consolidación de estilos de portada, banda informativa, navegación y reglas superpuestas. Dos enlaces centrales y dos accesos, menú plegable hasta 720 px. |
| backend/routes/properties.js, scripts/deployment-checks.js | Parámetros posicionales no utilizados identificados con prefijo bajo. Se preservan las firmas. |
| scripts/deploy-sepolia.js | Se quitó una importación de lectura sin uso. El script no se ejecutó. |
| frontend/test/browser.mjs | Se quitó una constante sin lectura y la expectativa de una página retirada. Se conserva una prueba de la redirección. |
| frontend/test/roles.mjs, t020-mobile.mjs, t020-wallet-mobile.mjs, commercial-fixtures.mjs | Preparación común de cuentas de ensayo y origen aislado. Se mantiene la compatibilidad con los identificadores previos. |
| frontend/test/navigation.mjs | Nuevo ensayo reproducible en Chrome sin servidor, MySQL, RPC ni firma. Intercepta solicitudes y solo sirve lecturas permitidas. |
| docs/PERFILES.md, docs/EVIDENCES.md, docs/evidencias/rediseno.md, rediseno/index.html | Actualización de navegación, galería e inventario. |

Se actualizaron 12 capturas públicas y se agregaron tres del encabezado. Las tres copias guest-proyecto de 360, 820 y 1440 px se retiraron del directorio activo tras verificar la igualdad de hashes con sus copias históricas. Las 15 imágenes anteriores y el índice anterior se conservan en rediseno/historico. No se eliminó ningún archivo fuente completo, dependencia ni endpoint de negocio. Se conservaron los tres paisajes seleccionados por CSS y token, las hojas del pasaporte, scripts de operaciones, contratos, ABI, migraciones y recursos del Worker. Los dos paquetes tienen consumidores distintos de QR y de las herramientas de prueba.

## Resultados y límites

- Chrome aislado mediante node frontend/test/navigation.mjs. 24 entradas entre portada y cuatro roles por cinco anchos (360, 720, 721, 820 y 1440), 120 combinaciones. Se comprobaron también rutas ajenas, redirección, visibilidad de las cuatro opciones y Escape. Sin errores de consola ni solicitudes inesperadas en el ensayo. Los datos y sesiones son simulados.
- Galería de 35 vistas por tres anchos. Chrome decodificó las 105 imágenes distintas sin errores. Las imágenes de los paneles conservan el ensayo anterior. Las públicas nuevas usan datos sintéticos.
- 63 módulos analizados con el parser de Node y resolución de importaciones estáticas. El recurso virtual de ethers se sirvió en Chrome. Sin fallos de resolución detectados. No equivale a una certificación de tipos.
- 10 pruebas unitarias de API y Worker pasaron. 18 comprobaciones de denegación en Express con sesiones simuladas. Pruebas de teclado y foco en tres anchos, rechazo de firma, red y cuenta incorrectas y estados de transacción simulados. Sin operaciones de cadena.
- Dos RPC confirmaron código, recibos, enlaces y roles de T-024 en modo lectura. 456 archivos de estado y configuración local coinciden con el respaldo por SHA-256.
- El registro de la ejecución anterior contiene 40 pruebas Mocha aprobadas. La batería de 14 pruebas de API con MySQL y los recorridos transaccionales completos constan en el informe anterior al cambio de navegación. No se repitieron los escenarios que despliegan contratos o escriben en una cadena, ni los que requieren sus estados resultantes. No se han comprobado todos los enlaces externos ni la extensión real de MetaMask.

T-025 permanece en pausa. Sin publicación ni inicio de la Fase 9.
