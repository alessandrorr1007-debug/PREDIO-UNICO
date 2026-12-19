# Tareas de implementación de PredioÚnico

**19 de diciembre de 2026 · Fases 8 y 9**

Consulta el [inventario actualizado](../INVENTARIO_TRANSFERENCIA.md) para el avance global. [Evidencias consolidadas](evidencias/T026-validacion.md) · [Perfiles comerciales](PERFILES.md)

Se apoya en CONSTITUTION.md v0.2, SPECIFICATION.md v0.3 y PLAN.md v0.3, en el documento académico del Grupo 02, los ejercicios 000278309_JVL-main y BALLENITAWEB PARTE 8. Los ejemplos del profesor guían permisos, eventos, ERC-721 y separación entre proveedor RPC y firmante. Los nombres de scripts que se citan a continuación son contratos de verificación a crear en sus tareas. Los comandos son para ejecución futura.

El MVP incluye RF-001 a RF-018. Los filtros y la descarga del QR se consideran después de T-025 y no condicionan el MVP. Las actividades de pruebas de la fase 8 producen evidencia técnica. La validación final de la etapa SDD se somete al humano después de la revisión de implementación. Desarrollar exclusivamente en Visual Studio Code dentro de `D:\a UPAO\PREDIO UNICO`, sin Remix IDE, React, Angular ni Docker, con datos ficticios y dinero de prueba. La implementación de Fase 1 comienza solo tras la aprobación de este documento.

## Distribución

- Fase 1 · 3 tareas.
- Fase 2 · 3 tareas.
- Fase 3 · 3 tareas.
- Fase 4 · 2 tareas.
- Fase 5 · 6 tareas.
- Fase 6 · 3 tareas.
- Fase 7 · 2 tareas.
- Fase 8 · 3 tareas.
- Fase 9 · 4 tareas.

**Total de 29 tareas.** 26 son obligatorias del MVP y su documentación, una es obligatoria para publicar y está condicionada a autorización, una es deseable y una es opcional.

## Fase 1 · Configuración del proyecto

### T-001 · Preparar Git local y la estructura

**Fase 1 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Preparar Git local y la estructura.
- **Descripción técnica.** Inicializar Git en la carpeta existente, configurar origin hacia el remoto del usuario y crear solo la estructura prevista. Si origin ya apunta a otro repositorio, detener el cambio y revisar su procedencia.
- **Archivos.** `.git/`, `.gitignore`, carpetas aprobadas en PLAN §2.
- **Dependencias.** Ninguna.
- **Trazabilidad.** RNF-002, RNF-005.
- **Aceptación.** El directorio raíz coincide con la carpeta autorizada y origin identifica el repositorio existente. Archivos de entorno, PDF y respaldos quedan ignorados.
- **Pruebas.** Comprobar raíz, remoto, estado y patrones con nombres ficticios.
- **Verificación futura.** `git rev-parse --show-toplevel` · `git remote -v` · `git check-ignore --no-index .env storage/private/prueba.pdf`.

### T-002 · Fijar dependencias y verificar el runtime

**Fase 1 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Fijar dependencias y verificar el runtime.
- **Descripción técnica.** Configurar npm ESM y fijar Node 24.14.1, npm 11.11.0, Hardhat 3.24.0, toolbox 4.0.0, Solidity 0.8.34, OpenZeppelin 5.6.1 y Ethers 6.17.0. Validar pares y fijar lockfile. Declarar las dependencias de aplicación previstas en el plan. Registrar los scripts de verificación conforme se incorporen sus puntos de entrada.
- **Archivos.** `package.json`, `package-lock.json`.
- **Dependencias.** T-001.
- **Trazabilidad.** RNF-005.
- **Aceptación.** El árbol npm se resuelve y la compilación verifica la versión del compilador. Si el conjunto publicado no es compatible, documentar el fallo y revisar el pin antes de continuar.
- **Pruebas.** Instalación limpia reproducible en una etapa autorizada y comprobación de dependencias inválidas.
- **Verificación futura.** `node --version` · `npm --version` · `npm ci` · `npm ls --depth=0` · `npx hardhat --version`.

### T-003 · Configurar red local y variables de entorno

**Fase 1 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Configurar red local y variables de entorno.
- **Descripción técnica.** Configurar Hardhat para red simulada y HTTP local, con el perfil de compilación aprobado. Documentar variables separadas por entorno con placeholders. Reservar Sepolia con lectura y acceso de despliegue controlado.
- **Archivos.** `hardhat.config.js`, `.env.example`, `.gitignore`.
- **Dependencias.** T-002.
- **Trazabilidad.** RF-018, RNF-002, RNF-005.
- **Aceptación.** Hardhat ejecuta tareas locales sin secretos ni RPC público y el nodo local responde en loopback.
- **Pruebas.** Iniciar nodo local, comprobar red y configuración, revisar que el ejemplo de entorno sea publicable.
- **Verificación futura.** `npx hardhat compile` · `npx hardhat node`.

## Fase 2 · Contrato PredioNFT

### T-004 · Implementar ERC-721 y el gobierno del NFT

**Fase 2 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Implementar ERC-721 y el gobierno del NFT.
- **Descripción técnica.** Implementar herencia OpenZeppelin, origen fijo de tokenURI, interfaces, estado del marketplace y alta/revocación de validadores con generación monotónica. El enlace se efectúa una sola vez y el gobierno queda limitado.
- **Archivos.** `contracts/PredioNFT.sol`, `test/contracts/predio-nft.test.js`.
- **Dependencias.** T-003.
- **Trazabilidad.** RF-003, RF-007, RF-015, RNF-005.
- **Aceptación.** Interfaces ERC-721, metadatos y permisos visibles. Solo el rol previsto modifica validadores y se emite evidencia de cada cambio. El enlace no puede sustituirse.
- **Pruebas.** Pruebas de interfaces, roles, repetición idempotente, generaciones y límite del enlace.
- **Verificación futura.** `npm run test:contracts`.

### T-005 · Registrar aprobaciones y emitir por identidad permanente

**Fase 2 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Registrar aprobaciones y emitir por identidad permanente.
- **Descripción técnica.** Separar propertyKey y versionRef, validar constancia EIP-712 y generación de autor, y admitir una sola emisión. Invalidar y reemplazar aprobaciones previas sin reciclar nonces. Reservar identidad antes de entregar el token.
- **Archivos.** `contracts/PredioNFT.sol`, `test/contracts/predio-nft.test.js`.
- **Dependencias.** T-004.
- **Trazabilidad.** RF-005 a RF-008, RNF-002, RNF-005 · CA-04 a CA-06, CA-15.
- **Aceptación.** Solo una aprobación vigente permite emitir al destinatario exacto. Revocar y rehabilitar al autor no reactiva aprobaciones antiguas ni constancias de su generación anterior.
- **Pruebas.** Constancias alteradas, vencidas y repetidas, versiones diferentes, doble emisión, nuevo validador, revocación seguida de nueva alta y receptor que rechaza.
- **Verificación futura.** `npm run test:contracts`.

### T-006 · Restringir transferencias y emitir evidencia pública

**Fase 2 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Restringir transferencias y emitir evidencia pública.
- **Descripción técnica.** Restringir las transferencias entre titulares en el gancho común; admitir solo la vía estrecha del marketplace. Comprobar titular y receptor y emitir referencias opacas y eventos ERC-721.
- **Archivos.** `contracts/PredioNFT.sol`, `test/contracts/predio-nft.test.js`.
- **Dependencias.** T-005.
- **Trazabilidad.** RF-007, RF-013, RF-015, RF-016, RNF-002, RNF-005 · CA-05, CA-11, CA-13.
- **Aceptación.** Titular, operador y administrador no pueden trasladar un NFT por rutas directas. tokenURI usa únicamente datos públicos.
- **Pruebas.** Probar `transferFrom`, ambas variantes seguras, operador y actor no autorizado. Verificar URI y eventos.
- **Verificación futura.** `npm run test:contracts`.

## Fase 3 · Contrato PredioMarketplace

### T-007 · Validar aceptación y permisos de un solo uso

**Fase 3 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Validar aceptación y permisos de un solo uso.
- **Descripción técnica.** Construir el acuerdo con NFT, vendedor, comprador, precio, referencia, revisión, nonce y vencimiento. Usar dominio EIP-712 ligado a la red y contrato, firmante limitado y remitente titular. El contrato rechaza expiración desde el límite inclusive. La reserva MySQL se integra en T-016.
- **Archivos.** `contracts/PredioMarketplace.sol`, `test/contracts/predio-marketplace.test.js`.
- **Dependencias.** T-006.
- **Trazabilidad.** RF-010, RF-011, RF-017, RNF-003, RNF-005 · CA-09, CA-20, CA-23.
- **Aceptación.** Un único acuerdo activo por NFT. Un permiso es utilizable una vez y no se acepta tras expirar o con cambios, red o contrato ajenos, titular distinto o firmante inválido.
- **Pruebas.** Cubrir mutación de cada campo, repetición, límite temporal, otra red/contrato y aceptación simultánea.
- **Verificación ejecutada.** `npm run test:contracts` y `npm test` aprobaron las 37 pruebas. Ver [evidencias de la Fase 3](EVIDENCES.md#fase-3-prediomarketplace).

### T-008 · Configurar plazo, depósito y liquidación atómica

**Fase 3 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Configurar plazo, depósito y liquidación atómica.
- **Descripción técnica.** Fijar 86 400 segundos por defecto para acuerdos nuevos, controlar ajuste de gobierno y usar tiempo de bloque. Guardar depósito exacto y separar el crédito del envío de ETH al vendedor.
- **Archivos.** `contracts/PredioMarketplace.sol`, `test/contracts/predio-marketplace.test.js`.
- **Dependencias.** T-007.
- **Trazabilidad.** RF-012, RF-013, RF-017, RNF-005 · CA-10, CA-11, CA-17.
- **Aceptación.** Solo el comprador deposita importe exacto antes del límite. Una liquidación habilitada transfiere el NFT y acredita al vendedor en la misma transición. Los acuerdos previos conservan su vencimiento.
- **Pruebas.** Importe incorrecto, remitente ajeno, doble depósito, actualización de plazo, instante de vencimiento y fallo de transferencia con rollback.
- **Verificación ejecutada.** `npm run test:contracts` y `npm test` aprobaron las 37 pruebas. Ver [evidencias de la Fase 3](EVIDENCES.md#fase-3-prediomarketplace).

### T-009 · Cerrar acuerdos, devolver depósitos y proteger retiros

**Fase 3 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Cerrar acuerdos, devolver depósitos y proteger retiros.
- **Descripción técnica.** Cancelar antes del depósito, cerrar al vencer, acreditar devolución íntegra y retirar créditos propios. Aplicar checks-effects-interactions y protección de reentrada en llamadas externas.
- **Archivos.** `contracts/PredioMarketplace.sol`, `test/contracts/predio-marketplace.test.js`.
- **Dependencias.** T-008.
- **Trazabilidad.** RF-013, RF-014, RNF-005 · CA-11, CA-12, CA-15, CA-23.
- **Aceptación.** Un solo estado terminal. Un retiro rechazado conserva el crédito. Una cuenta administrativa no puede disponer de NFT ni de fondos ajenos.
- **Pruebas.** Cancelación antes/después del depósito, cierre simultáneo, vencimiento con/sin fondos, doble cobro y receptor que rechaza o reingresa.
- **Verificación ejecutada.** `npm run test:contracts` y `npm test` aprobaron las 37 pruebas. Ver [evidencias de la Fase 3](EVIDENCES.md#fase-3-prediomarketplace).

## Fase 4 · Integración blockchain

### T-010 · Desplegar localmente y exportar ABI

**Fase 4 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Desplegar localmente y exportar ABI.
- **Descripción técnica.** Preparar scripts reproducibles para desplegar NFT y marketplace, validar la referencia cruzada y enlazar una vez. Exportar direcciones, red, bloque, hash, perfil y ABI públicos.
- **Archivos.** `scripts/deploy.js`, `scripts/export-contracts.js`, `deployments/localhost.json`, ABI públicos.
- **Dependencias.** T-003, T-006, T-009.
- **Trazabilidad.** RF-007, RF-013, RF-018, RNF-002, RNF-005 · CA-05, CA-11.
- **Aceptación.** El manifiesto local describe contratos existentes en la red esperada y el NFT acepta solo el marketplace enlazado.
- **Pruebas.** Despliegue local nuevo, intento de enlace repetido y validación de ABI frente a artefactos.
- **Verificación ejecutada.** Nodo HTTP local, despliegue production, verificación independiente de recibos, bytecode y ABI, y segundo enlace rechazado en integración. Ver [evidencias](EVIDENCES.md#t-010-verificación-del-despliegue-y-de-los-abi).

### T-011 · Probar emisión, venta, devolución y medir gas

**Fase 4 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Probar emisión, venta, devolución y medir gas.
- **Descripción técnica.** Ejecutar ambos contratos con varias identidades en red Hardhat. Registrar gas de recibos para aprobación, emisión, aceptación, depósito, liquidación, cierre y retiro, con valores de primer uso y repetición.
- **Archivos.** `test/integration/blockchain.test.js`, `docs/evidencias/gas-local.md`.
- **Dependencias.** T-010.
- **Trazabilidad.** RF-007, RF-011 a RF-014, RF-018, RNF-005 · CA-05, CA-09 a CA-12, CA-16.
- **Aceptación.** Las rutas completas reproducen la titularidad y los créditos esperados. Los datos de gas distinguen mediciones de estimaciones del plan.
- **Pruebas.** Recorridos de venta y devolución, operación fallida atómica y conciliación de eventos con balances.
- **Verificación ejecutada.** `npm run test:integration` aprobó 3 de 3 y `npm test` aprobó 40 de 40. Ver [gas local](evidencias/gas-local.md).

## Fase 5 · Base de datos y backend

### T-012 · Provisionar MySQL y migraciones reproducibles

**Fase 5 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Provisionar MySQL y migraciones reproducibles.
- **Descripción técnica.** Preparar esquema predio_unico, usuario predio_unico_app con permisos mínimos y usuario independiente de migración. Usar MySQL 8.4.13 local de inicio manual. Versionar migraciones, claves, índices y unicidad.
- **Archivos.** `database/migrations/*.sql`, `scripts/migrate.js`, `.env.example`, `test/api/database.test.js`.
- **Dependencias.** T-003.
- **Trazabilidad.** RF-001, RF-004, RF-006, RF-018, RNF-001 a RNF-003.
- **Aceptación.** El backend usa una cuenta sin DDL ni privilegios globales. Las migraciones verifican checksum y el esquema prueba colisiones y rollback de cambios operativos.
- **Pruebas.** Esquema desechable, UQ de aliases y eventos, restricciones de permisos y recuperación tras interrupción.
- **Verificación ejecutada.** Suite de API con MySQL 8.4.13 y Hardhat local. Ver [evidencias de la Fase 5](EVIDENCES.md#fase-5-base-de-datos-y-backend).

### T-013 · Implementar API base, cuentas, sesión y roles

**Fase 5 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Implementar API base, cuentas, sesión y roles.
- **Descripción técnica.** Configurar Express, SQL preparado, cookies seguras, sesión revocable, scrypt, límites, CSRF, roles, errores y auditoría saneada.
- **Archivos.** `backend/app.js`, `backend/routes/auth.js`, `backend/middleware/`, `backend/services/auth.js`, `test/api/auth.test.js`.
- **Dependencias.** T-012.
- **Trazabilidad.** RF-001, RF-003, RF-017, RNF-001, RNF-002 · CA-01, CA-15.
- **Aceptación.** Registro, acceso, salida y suspensión cumplen su ciclo. Errores y auditoría preservan secretos.
- **Pruebas.** Correo repetido, intentos inválidos, CSRF, revocación de sesión, privilegios y consultas parametrizadas.
- **Verificación ejecutada.** Suite de API con MySQL 8.4.13 y Hardhat local. Ver [evidencias de la Fase 5](EVIDENCES.md#fase-5-base-de-datos-y-backend).

### T-014 · Vincular y cambiar billeteras con firmas verificables

**Fase 5 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Vincular y cambiar billeteras con firmas verificables.
- **Descripción técnica.** Crear desafíos de cinco minutos vinculados a contexto, nonce, cuenta, dirección y red. Consumir en transacción. Para cambio, exigir reautenticación, ambas firmas y ausencia de obligaciones.
- **Archivos.** `backend/routes/wallet.js`, `backend/services/wallet.js`, `test/api/wallet.test.js`.
- **Dependencias.** T-013.
- **Trazabilidad.** RF-002, RNF-001, RNF-002 · CA-02.
- **Aceptación.** Solo se vincula la dirección correcta una vez. El cambio queda bloqueado cuando hay obligaciones o solicitudes activas.
- **Pruebas.** Repetición, expiración, cuenta/red equivocadas, carrera entre consumo y cambio, crédito pendiente.
- **Verificación ejecutada.** Suite de API con MySQL 8.4.13 y Hardhat local. Ver [evidencias de la Fase 5](EVIDENCES.md#fase-5-base-de-datos-y-backend).

### T-015 · Gestionar expedientes, documentos y revisión

**Fase 5 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Gestionar expedientes, documentos y revisión.
- **Descripción técnica.** Crear expediente y versionado, HMAC con ámbitos y aliases, PDF privados con carga segura, revisión motivada, asignación y constancia de aprobación opaca. Implementar consultas de Mis predios y acciones administrativas relacionadas.
- **Archivos.** `backend/routes/properties.js`, `backend/routes/review.js`, `backend/routes/admin.js`, `backend/services/properties.js`, `storage/private/`, `test/api/properties.test.js`.
- **Dependencias.** T-005, T-012, T-014.
- **Trazabilidad.** RF-003 a RF-008, RF-017, RNF-001, RNF-002, RNF-005 · CA-03 a CA-06, CA-15.
- **Aceptación.** Se audita cada decisión y se bloquean duplicados. Los archivos privados solo se sirven a sujetos autorizados. La constancia vincula versión, destinatario y generación.
- **Pruebas.** Aliases, versiones concurrentes, archivo ajeno/inválido/grande, revisión propia, revocación y asignación.
- **Verificación ejecutada.** Suite de API con MySQL 8.4.13 y Hardhat local. Ver [evidencias de la Fase 5](EVIDENCES.md#fase-5-base-de-datos-y-backend).

### T-016 · Gestionar ofertas, solicitudes y reserva de firma

**Fase 5 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Gestionar ofertas, solicitudes y reserva de firma.
- **Descripción técnica.** Serializar por oferta la reserva, retirada/rechazo y edición/cierre. Usar tiempo de un bloque canónico verificable, vencimiento máximo de 300 segundos, guardado durable antes de entregar el permiso y respuesta de conflicto con vencimiento. Si el RPC carece de evidencia, no emitir ni liberar. La firma ocurre fuera del navegador en la autoridad de aplicación; MetaMask conserva la firma del vendedor.
- **Archivos.** `backend/routes/listings.js`, `backend/routes/requests.js`, `backend/routes/agreements.js`, `backend/services/acceptance.js`, `test/api/acceptance.test.js`.
- **Dependencias.** T-007, T-012 a T-015.
- **Trazabilidad.** RF-009 a RF-014, RNF-001, RNF-003, RNF-005 · CA-07 a CA-12, CA-20 a CA-23.
- **Aceptación.** Si gana la retirada o cambio de precio, el permiso obsoleto no se emite. Si gana la reserva, se impiden cambios incompatibles hasta decisión canónica. Ante caída entre firma y respuesta se conserva la reserva de forma durable.
- **Pruebas.** Escrituras concurrentes, reinicio, respuesta perdida, firma rechazada, reloj cliente alterado, límites temporales y permuta de parámetros.
- **Verificación ejecutada.** Suite de API con MySQL 8.4.13 y Hardhat local. Ver [evidencias de la Fase 5](EVIDENCES.md#fase-5-base-de-datos-y-backend).

### T-017 · Sincronizar, auditar y reconciliar eventos y reservas

**Fase 5 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Sincronizar, auditar y reconciliar eventos y reservas.
- **Descripción técnica.** Procesar recibos y eventos canónicos, deduplicar con transacciones SQL e identificar huérfanos. Antes de liberar por vencimiento, comprobar ancla canónica y reconciliar el intervalo hasta un bloque con tiempo igual o posterior al límite. Mantener bloqueo ante incertidumbre. Exponer salud y estado de transacciones.
- **Archivos.** `backend/chain/`, `backend/routes/transactions.js`, `backend/routes/admin.js`, `test/integration/sync.test.js`.
- **Dependencias.** T-010, T-012, T-016.
- **Trazabilidad.** RF-008, RF-011 a RF-014, RF-016 a RF-018, RNF-003, RNF-005 · CA-06, CA-14 a CA-17, CA-21 a CA-23.
- **Aceptación.** Aceptación observada tarde dentro del plazo produce acuerdo. Ausencia verificada permite liberar. Reorganización recalcula estado y bloqueos sin duplicar créditos. El respaldo retrasado no se confunde con una bifurcación.
- **Pruebas.** Relojes en el límite, RPC incompleto, eventos repetidos, aceptación tardía, confirmación huérfana, reinicio y discrepancia entre proveedores.
- **Verificación ejecutada.** Suite de API con MySQL 8.4.13 y Hardhat local. Ver [evidencias de la Fase 5](EVIDENCES.md#fase-5-base-de-datos-y-backend).

## Fase 6 · Frontend · Cerrada

### T-018 · Construir identidad visual, inicio y acceso

**Fase 6 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Construir identidad visual, inicio y acceso.
- **Descripción técnica.** Aplicar paleta y tipografía del plan con navegación adaptativa, catálogo y formularios de acceso. Crear componentes de foco, mensajes y estados de carga. Usar fotografías de terrenos ficticios con licencia revisada cuando estén disponibles.
- **Archivos.** `frontend/pages/`, `frontend/css/`, `frontend/js/`, `frontend/assets/`.
- **Dependencias.** T-013, T-016.
- **Trazabilidad.** RF-001, RF-009, RNF-002, RNF-004 · CA-01, CA-07.
- **Aceptación.** Inicio y catálogo tienen identidad inmobiliaria coherente. El acceso y las fichas se pueden usar por teclado a 360 y 1280 px.
- **Pruebas.** Recorrido de acceso, contraste, foco, catálogo vacío y revisión responsive.
- **Verificación ejecutada.** Recorridos de registro, acceso, foco y catálogo en escritorio y vistas móviles.

### T-019 · Implementar áreas privadas y gestión por rol

**Fase 6 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Implementar áreas privadas y gestión por rol.
- **Descripción técnica.** Crear Mis predios, registro de terreno, Mis compras y paneles del validador y administrador. Conectar expedientes, documentación, publicaciones, solicitudes y auditoría a sus capacidades permitidas.
- **Archivos.** `frontend/pages/mis-predios.html`, `frontend/pages/registro-predio.html`, `frontend/pages/mis-compras.html`, `frontend/pages/validador.html`, `frontend/pages/admin.html`, `frontend/js/`.
- **Dependencias.** T-015 a T-018.
- **Trazabilidad.** RF-003 a RF-011, RF-017, RNF-001, RNF-004 · CA-03 a CA-09, CA-15, CA-17.
- **Aceptación.** Cada rol accede a sus acciones y estados. Los documentos permanecen privados y las reservas explican el bloqueo y su vencimiento.
- **Pruebas.** Operar como propietario, comprador, validador y administrador, probar acceso denegado y subsanación.
- **Verificación ejecutada.** Registro comercial exclusivo, paneles, rutas directas y operaciones de API por rol. Ver [perfiles y regresión](PERFILES.md).

### T-020 · Integrar Ethers y MetaMask en los flujos de activos

**Fase 6 · Prioridad obligatoria · Estado completado**

- **Objetivo.** Integrar Ethers y MetaMask en los flujos de activos.
- **Descripción técnica.** Adaptar BALLENITAWEB PARTE 8: separar lectura y firmante, verificar dirección/red, escuchar cambios y esperar recibo. Guiar emisión, aceptación con reserva, depósito, liquidación, cierre y retiros, contrastando estado con API.
- **Archivos.** `frontend/js/web3.js`, `frontend/js/transactions.js`, `frontend/pages/mis-compras.html`, `frontend/pages/mis-predios.html`.
- **Dependencias.** T-010, T-014, T-017, T-019.
- **Trazabilidad.** RF-002, RF-007, RF-011 a RF-014, RNF-004, RNF-005 · CA-02, CA-05, CA-08 a CA-12, CA-20 a CA-23.
- **Aceptación.** MetaMask conserva custodia. El usuario ve firma rechazada, cambio de cuenta/red, pendiente, confirmada, fallida y reorganizada. Un hash no equivale a éxito.
- **Pruebas.** Comprador y vendedor distintos, firma rechazada, cambio de cuenta, transacción fallida, expiración y reserva que continúa tras cerrar el navegador.
- **Evidencia local.** Venta, vencimiento y retiros ejecutados con Hardhat y proveedor EIP-1193 de prueba. [Resultados](EVIDENCES.md#fase-6-frontend-y-validación-local).
- **Cierre.** Se verificaron las operaciones nativas de escritorio hasta el bloque 58. La regresión aislada cubrió dos cuentas distintas, rechazo de firma, cambio de red y cuenta, persistencia de la reserva, liquidación, devolución y retiros. Los estados de fallo y reorganización se comprobaron con pruebas controladas.
- **Mejora futura.** MetaMask Mobile nativo queda fuera del criterio obligatorio por decisión expresa. Se mantiene la interfaz adaptable y la prueba de navegación móvil. [Resultados de cierre](EVIDENCES.md#cierre-de-la-fase-6).

## Fase 7 · Pasaporte digital

### T-021 · Publicar ficha, QR y metadatos ERC-721

**Fase 7 · Prioridad obligatoria · Estado verificada en escritorio y iPhone**

- **Objetivo.** Publicar ficha, QR y metadatos ERC-721.
- **Descripción técnica.** Servir ficha anónima estable, QR de la misma URL y metadatos con lista permitida. Confirmar host HTTPS de demostración antes de fijar tokenURI de Sepolia.
- **Archivos.** `frontend/pages/pasaporte.html`, `backend/routes/passports.js`, `backend/services/metadata.js`, `test/api/passports.test.js`.
- **Dependencias.** T-006, T-015, T-017, T-018.
- **Trazabilidad.** RF-015, RNF-002, RNF-004 · CA-13.
- **Aceptación.** Escanear QR abre la ficha correcta sin sesión. Datos personales, códigos y PDF quedan fuera de HTML, QR, URI y API pública.
- **Pruebas.** Escaneo en móvil, accesos anónimos directos, inspección de campos y ficha inexistente.
- **Verificación local.** npm run test:api:isolated y node frontend/test/passports.mjs. El usuario confirmó el escaneo real del QR desde iPhone por HTTPS temporal. [Cierre de T-021](EVIDENCES.md#cierre-de-la-fase-7).

### T-022 · Mostrar historial verificable y enlaces de Sepolia

**Fase 7 · Prioridad obligatoria · Estado verificada en el entorno local**

- **Objetivo.** Mostrar historial verificable y enlaces de Sepolia.
- **Descripción técnica.** Vincular orden de eventos, contrato, token, hash y enlaces exactos de Etherscan. Separar eventos públicos de estados privados de operación y marcar datos desfasados.
- **Archivos.** `frontend/js/history.js`, `frontend/pages/pasaporte.html`, `backend/routes/passports.js`, `test/api/history.test.js`.
- **Dependencias.** T-017, T-021.
- **Trazabilidad.** RF-016, RF-018, RNF-002 a RNF-005 · CA-14, CA-16.
- **Aceptación.** El historial muestra solo eventos canónicos, comprobables en el explorador cuando corresponde, y corrige inclusiones descartadas.
- **Pruebas.** Contrastar orden, enlace, operación huérfana, RPC degradado y ausencia de campos privados.
- **Verificación.** npm run test:api:isolated y npm run test:contracts. Enlaces Sepolia probados con datos de ensayo.

## Fase 8 · Validación técnica y despliegue

### T-023 · Ejecutar regresión integral y pruebas de seguridad

**Fase 8 · Prioridad obligatoria · Estado verificada localmente**

- **Objetivo.** Ejecutar regresión integral y pruebas de seguridad.
- **Descripción técnica.** Ejecutar flujos locales completos y negativos, incluyendo reserva, permisos, reentradas, reembolsos, fallos RPC, reorganización y controles visuales. Documentar defectos y evidencias sin datos sensibles.
- **Archivos.** `test/integration/`, `test/api/`, `docs/evidencias/regresion-local.md`.
- **Dependencias.** T-011, T-017, T-020, T-022.
- **Trazabilidad.** RF-001 a RF-018, RNF-001 a RNF-005 · CA-01 a CA-17, CA-20 a CA-23.
- **Aceptación.** Todos los criterios obligatorios del recorrido local quedan verificados o con fallo que impide desplegar.
- **Pruebas.** Oferta retirada frente a firma concurrente, aceptación observada tarde, reemplazo de bloque, créditos conservados, seguridad de roles y pruebas responsive.
- **Verificación.** [Regresión integral y corrección de aislamiento](evidencias/regresion-local.md).

### T-024 · Preparar y verificar contratos en Sepolia

**Fase 8 · Prioridad obligatoria · Estado completada el 16 de diciembre de 2026**

- **Objetivo.** Preparar y verificar contratos en Sepolia.
- **Descripción técnica.** Con credenciales y ETH de prueba disponibles, comprobar Alchemy y respaldo, desplegar con perfil aprobado, enlazar una vez, exportar ABI/manifiesto y verificar ambos contratos en Etherscan.
- **Archivos.** `deployments/sepolia.json`, ABI públicos, `docs/evidencias/despliegue-sepolia.md`.
- **Dependencias.** T-010, T-021, T-023.
- **Trazabilidad.** RF-007, RF-013, RF-015, RF-016, RF-018, RNF-002, RNF-005 · CA-05, CA-13, CA-14, CA-16.
- **Aceptación.** Sepolia, contratos, roles, metadata, código verificado y despliegue coinciden con el manifiesto público.
- **Pruebas.** Verificar red 11155111, recibos, referencias cruzadas, perfil y lectura del respaldo.
- **Resultado.** [Contratos verificados en Sepolia](evidencias/despliegue-sepolia.md#despliegue-confirmado).

### T-025 · Demostrar compraventa y devolución en Sepolia

**Fase 8 · Prioridad obligatoria · Venta confirmada y devolución en curso**

- **Objetivo.** Demostrar compraventa y devolución en Sepolia.
- **Descripción técnica.** Ejecutar registro, validación, emisión, oferta, solicitud, depósito, liquidación y retiro en un caso. En otro, depositar, vencer, cerrar y retirar devolución. Si se acorta el plazo para demostrar, ajustarlo para el acuerdo nuevo y restaurar el valor inicial después.
- **Evidencias.** [Venta V2](evidencias/compraventa-sepolia-v2-1.md) y [devolución V2](evidencias/devolucion-sepolia-v2.md).
- **Dependencias.** T-024.
- **Trazabilidad.** RF-001 a RF-018, RNF-002 a RNF-005 · CA-01 a CA-17, CA-20 a CA-23.
- **Aceptación.** Los recibos, titularidad y créditos concuerdan con el pasaporte. Los importes y direcciones son de prueba. Las pruebas de reorganización se conservan en red local o fixtures.
- **Pruebas.** Contrastar montos, direcciones, estados, plazo guardado, retiro único y enlaces del explorador.
- **Verificación futura.** Guion reproducible y verificación de hashes públicos en Etherscan.

## Fase 9 · Documentación y demostración académica

### T-026 · Documentar instalación, uso, contratos y evidencias

**Fase 9 · Prioridad obligatoria · Documentación preparada, aceptación pendiente**

[Instalación](INSTALLATION.md) · [Manual](USER-GUIDE.md) · [Contratos y diagramas](CONTRACTS.md) · [Trazabilidad](TRACEABILITY.md) · [Evidencias](evidencias/T026-validacion.md) · [Validación independiente](VALIDATION.md)

- **Objetivo.** Documentar instalación, uso, contratos y evidencias.
- **Descripción técnica.** Redactar README, instalación local, manual por roles, referencia de contratos, diagramas Mermaid, trazabilidad, evidencias saneadas y guion para exponer las referencias del curso.
- **Archivos.** `README.md`, `docs/INSTALLATION.md`, `docs/USER-GUIDE.md`, `docs/CONTRACTS.md`, `docs/DEMO.md`, `docs/evidencias/`.
- **Dependencias.** T-025.
- **Trazabilidad.** RF-001 a RF-018, RNF-001 a RNF-005 · CA-01 a CA-17, CA-20 a CA-23.
- **Aceptación.** Otro integrante puede reproducir la demo y explicar permisos, eventos, ERC-721 y el flujo proveedor/firmante de la PARTE 8.
- **Pruebas.** Reproducir desde instalación limpia y revisar enlaces, instrucciones y material publicable.
- **Verificación futura.** `npm ci` · `npm run test:contracts` · `npm run test:api` · `npm run test:integration`.

### T-027 · Preparar entrega y publicación autorizada

**Fase 9 · Entrega completada en [main del repositorio original](https://github.com/alessandrorr1007-debug/PREDIO-UNICO/commit/8c0f9e826e00ac972872473de619a9214cce8734)**

- **Objetivo.** Preparar entrega y publicación autorizada.
- **Descripción técnica.** Revisar cambios, excluir credenciales, documentos, respaldos y datos personales, y registrar autorización explícita de publicación antes de crear commits o enviar al remoto.
- **Archivos.** `.gitignore`, staging Git y documentación publicable ya revisada.
- **Alcance autorizado el 19 de diciembre de 2026.** Publicar los cambios revisados directamente en [main](https://github.com/alessandrorr1007-debug/PREDIO-UNICO/tree/main) y verificar el hash remoto. La aceptación académica de T-025 y T-026 sigue su curso por separado.
- **Trazabilidad.** RNF-002, RNF-005.
- **Aceptación.** Se confirma el remoto exacto y solo se publica si existe autorización expresa. La entrega local sigue disponible si la autorización no llega.
- **Pruebas.** Inspeccionar diferencias, archivos ignorados, remotos y resultado de publicación cuando corresponda.
- **Verificación realizada.** Se revisaron los archivos preparados, el destino y el estado local. El hash publicado coincidió con `git ls-remote origin refs/heads/main`. Véase el [inventario](../INVENTARIO_TRANSFERENCIA.md).

### T-028 · Añadir filtros de catálogo si el MVP está aprobado

**Fase 9 · Prioridad deseable · Filtros verificados localmente**

- **Objetivo.** Añadir filtros de catálogo si el MVP está aprobado.
- **Descripción técnica.** Incorporar filtros por zona ficticia y rango en wei con estados vacíos y paginación. Ejecutar antes de cerrar la entrega si la mejora entra en alcance.
- **Archivos.** `frontend/js/catalog.js`, `backend/routes/listings.js`, `test/api/catalog.test.js`.
- **Dependencias.** T-025.
- **Trazabilidad.** RF-019, RNF-004, RNF-006 · CA-18.
- **Aceptación.** Los resultados coinciden con filtros y se puede limpiar una búsqueda vacía.
- **Pruebas.** Límites, coincidencias, vacíos y paginación sin omisiones.
- **Verificación futura.** `npm run test:api`.

### T-029 · Permitir descarga opcional del QR

**Fase 9 · Prioridad opcional · QR verificado en PC y desde otro dispositivo**

- **Objetivo.** Permitir descarga opcional del QR.
- **Descripción técnica.** Ofrecer una descarga que reutilice el QR público y su URL. Ejecutar antes de cerrar la entrega si la mejora entra en alcance.
- **Archivos.** `frontend/pages/pasaporte.html`, `frontend/js/passport.js`, `test/api/passports.test.js`.
- **Dependencias.** T-025.
- **Trazabilidad.** RF-020, RNF-002, RNF-004 · CA-19.
- **Aceptación.** El QR descargado lleva a la misma ficha pública que el visible.
- **Pruebas.** Descargar y escanear en dos dispositivos con el origen autorizado.
- **Verificación futura.** `npm run test:api` y escaneo manual.

## Ruta crítica y puntos de convergencia

La ruta se expresa por dependencias, sin estimaciones de duración. Fase 1 habilita el trabajo local y abre dos ramas que confluyen antes del frontend.

- **Contratos:** T-001 → T-002 → T-003 → T-004 → T-005 → T-006 → T-007 → T-008 → T-009 → T-010 → T-011.
- **Datos y API:** T-003 → T-012 → T-013 → T-014 → T-015 → T-016 → T-017. T-015 necesita T-005, T-016 necesita T-007 y T-017 necesita T-010.
- **Interfaz y pasaporte:** T-016 → T-018 → T-019 → T-020. En paralelo, T-017 y T-018 permiten T-021 → T-022.
- **Cierre del núcleo:** T-011, T-020 y T-022 convergen en T-023 → T-024 → T-025 → T-026. T-027 queda condicionado a autorización. T-028 y T-029 solo se evalúan después del MVP.

## Bloqueos previsibles

- **Aprobación SDD.** Ninguna tarea de implementación se inicia sin la aprobación humana de este documento. Cualquier cambio a reglas aprobadas se registra y se somete a revisión.
- **Git y dependencias.** T-001 requiere el remoto existente. T-002 debe comprobar compatibilidad real de pares npm y del compilador con el runtime instalado. No se sustituirán versiones en silencio.
- **MySQL.** T-012 depende del arranque manual de MySQL, del acceso de aprovisionamiento autorizado y de un usuario independiente para la aplicación. Las pruebas destructivas se limitan a un esquema desechable.
- **Reserva.** T-017 requiere observar la cadena canónica desde la emisión hasta el límite y reconciliar recibos. Si las lecturas son incompletas se conserva el bloqueo. Un error en esa decisión bloquea T-023.
- **Demo y despliegue.** T-024 depende de URL HTTPS estable, disponibilidad de Alchemy y respaldo y fondos de prueba para las cuentas. Los datos de pruebas y hashes públicos se revisan antes de T-027.
- **Publicación.** La aprobación de TAREAS autoriza iniciar la implementación según su propio alcance. T-027 requiere autorización explícita para publicar en GitHub.

## Coherencia de la reserva

No se identificó contradicción entre las condiciones autorizadas y el diseño de PLAN §3.3. EIP-712 vincula red y contrato en el dominio. El NFT queda vinculado por su identificador en el mensaje y por la referencia fija del marketplace al contrato NFT. La reserva reconciliada se libera tras el vencimiento canónico verificado; si hubo aceptación válida, el bloqueo continúa como reserva por acuerdo. La condición se prueba en T-007, T-016, T-017, T-020 y T-023, con CA-08, CA-09 y CA-20 a CA-23.

