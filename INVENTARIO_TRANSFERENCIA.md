# PredioÚnico · Inventario de transferencia

Corte del 17 de diciembre de 2026. Rama `main`, base `e9e5032`, con 29 archivos modificados y ocho entradas nuevas en el estado resumido de Git antes de crear este documento. Una entrada es un directorio completo. El árbol de trabajo incluye el rediseño y la limpieza que aún no están publicados. El ZIP debe reflejar ese árbol.

**Punto de relevo**. Abrir la raíz en VS Code con la cuenta propia de Codex. Leer [Constitución](docs/CONSTITUTION.md), [especificación](docs/SPECIFICATION.md), [plan](docs/PLAN.md), [tareas](docs/TASKS.md), [perfiles](docs/PERFILES.md) y [evidencias](docs/EVIDENCES.md). Mantener Sepolia en lectura. No hay permiso para reanudar T-025, desplegar, firmar, publicar, crear commits ni empezar la fase 9. Este inventario no cambia el estado del plan. Solo datos ficticios y ETH de prueba. El NFT carece de efecto registral inmobiliario.

## 1. Estado de las nueve fases

24 de 29 tareas completadas o verificadas. Fases 1 a 7 con todas sus tareas resueltas, fase 8 con dos de tres y fase 9 con cero de cuatro. RF-019 y RF-020 quedan fuera del MVP. Se conserva la distinción entre verificación local y demostración pública.

### Fase 1 · Configuración del proyecto

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-001 · Preparar Git local y la estructura|Prioridad obligatoria|Estado completado|
|T-002 · Fijar dependencias y verificar el runtime|Prioridad obligatoria|Estado completado|
|T-003 · Configurar red local y variables de entorno|Prioridad obligatoria|Estado completado|

### Fase 2 · Contrato PredioNFT

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-004 · Implementar ERC-721 y el gobierno del NFT|Prioridad obligatoria|Estado completado|
|T-005 · Registrar aprobaciones y emitir por identidad permanente|Prioridad obligatoria|Estado completado|
|T-006 · Restringir transferencias y emitir evidencia pública|Prioridad obligatoria|Estado completado|

### Fase 3 · Contrato PredioMarketplace

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-007 · Validar aceptación y permisos de un solo uso|Prioridad obligatoria|Estado completado|
|T-008 · Configurar plazo, depósito y liquidación atómica|Prioridad obligatoria|Estado completado|
|T-009 · Cerrar acuerdos, devolver depósitos y proteger retiros|Prioridad obligatoria|Estado completado|

### Fase 4 · Integración blockchain

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-010 · Desplegar localmente y exportar ABI|Prioridad obligatoria|Estado completado|
|T-011 · Probar emisión, venta, devolución y medir gas|Prioridad obligatoria|Estado completado|

### Fase 5 · Base de datos y backend

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-012 · Provisionar MySQL y migraciones reproducibles|Prioridad obligatoria|Estado completado|
|T-013 · Implementar API base, cuentas, sesión y roles|Prioridad obligatoria|Estado completado|
|T-014 · Vincular y cambiar billeteras con firmas verificables|Prioridad obligatoria|Estado completado|
|T-015 · Gestionar expedientes, documentos y revisión|Prioridad obligatoria|Estado completado|
|T-016 · Gestionar ofertas, solicitudes y reserva de firma|Prioridad obligatoria|Estado completado|
|T-017 · Sincronizar, auditar y reconciliar eventos y reservas|Prioridad obligatoria|Estado completado|

### Fase 6 · Frontend · Cerrada

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-018 · Construir identidad visual, inicio y acceso|Prioridad obligatoria|Estado completado|
|T-019 · Implementar áreas privadas y gestión por rol|Prioridad obligatoria|Estado completado|
|T-020 · Integrar Ethers y MetaMask en los flujos de activos|Prioridad obligatoria|Estado completado|

### Fase 7 · Pasaporte digital

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-021 · Publicar ficha, QR y metadatos ERC-721|Prioridad obligatoria|Estado verificada en escritorio y iPhone|
|T-022 · Mostrar historial verificable y enlaces de Sepolia|Prioridad obligatoria|Estado verificada en el entorno local|

### Fase 8 · Validación técnica y despliegue

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-023 · Ejecutar regresión integral y pruebas de seguridad|Prioridad obligatoria|Estado verificada localmente|
|T-024 · Preparar y verificar contratos en Sepolia|Prioridad obligatoria|Estado completada el 16 de diciembre de 2026|
|T-025 · Demostrar compraventa y devolución en Sepolia|Prioridad obligatoria|Pausada para [aprobación del rediseño](docs/evidencias/rediseno.md)|

### Fase 9 · Documentación y demostración académica

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-026 · Documentar instalación, uso, contratos y evidencias|Prioridad obligatoria|Estado pendiente|
|T-027 · Preparar entrega y publicación autorizada|Prioridad obligatoria para publicar, condicionada a autorización|Estado pendiente|
|T-028 · Añadir filtros de catálogo si el MVP está aprobado|Prioridad deseable|Estado pendiente|
|T-029 · Permitir descarga opcional del QR|Prioridad opcional|Estado pendiente|

## 2. Arquitectura y directorios

|Ruta|Responsabilidad|
|---|---|
|`frontend/pages`, `css`, `assets`, `js`, `test` dentro de frontend|HTML, CSS y módulos JS sin framework, navegación por hash, paneles, pasaporte y ensayos Chrome. Inicio, Explorar, Ingresar y Crear cuenta. El hash antiguo de proyecto vuelve a Inicio.|
|`backend/`|`server.js` inicia Express y sincroniza al arrancar y cada 4 s. `app.js`, `http.js`, `config.js`, `db.js`, middleware, rutas, controladores, servicios y repositorios separan HTTP, permisos y persistencia. `chain/` proyecta eventos. `test/` contiene la suite de fase 5.|
|`database/migrations/`|SQL ordenado para MySQL. Los documentos privados se almacenan aparte.|
|`contracts/` y `contracts/test/`|PredioNFT ERC-721, PredioMarketplace con depósitos y créditos, dobles de prueba.|
|`deployments/`|Manifiestos de red y `abi/` compartidas.|
|`scripts/`|Hardhat, exportación, aprovisionamiento, arranque, comprobaciones y operaciones de administración. Revisar el destino antes de ejecutar.|
|`test/`|`contracts`, `integration`, `api` y `fixtures`.|
|`worker/`|Proyecto npm independiente, `src/`, `test/`, entrada `public.json`, validación, sincronización, compilación y vista local.|
|`docs/`|Gobierno del proyecto, decisiones, evidencias y galería en `evidencias/rediseno/`.|
|`storage/private/`, `.cache/`|Estado sensible local. `cache/`, `artifacts/`, `types/` y `node_modules/` son regenerables.|

La interfaz consume la API local y usa Ethers con MetaMask para las operaciones del usuario. El servidor valida sesión, rol, billetera y expediente, emite autorizaciones firmadas y contrasta eventos con MySQL. El Worker sirve una copia pública revisada. El RPC no reconstruye cuentas web, documentos ni expedientes.

## 3. Versiones reproducibles

- Node.js **24.14.1**, npm **11.11.0**, módulos ESM. Git, VS Code, PowerShell en Windows, MySQL 8.4 LTS (instalación utilizada 8.4.13 winx64), Chrome y extensión MetaMask para interacción manual. Sin Remix, React, Angular ni Docker.
- Raíz `predio-unico` 0.1.0. Producción `@openzeppelin/contracts` 5.6.1, `ethers` 6.17.0, `express` 5.3.0, `multer` 2.5.0, `mysql2` 3.26.1, `qrcode` 1.5.4. Desarrollo `hardhat` 3.24.0, `@nomicfoundation/hardhat-toolbox-mocha-ethers` 4.0.0, `jsqr` 1.4.0 y `pngjs` 7.0.0.
- Solidity 0.8.34, EVM Prague, optimizador 200 ejecuciones en ambos perfiles. Worker con `qrcode`, `jsqr` y `pngjs` en las mismas versiones, Wrangler 4.173.1, compatibilidad 2026-06-01. Ambos `package-lock.json` fijan las transitivas. Playwright Core 1.65.2 está fuera de los dos locks. Chrome, MetaMask y Codex no tienen versión fijada por npm.

## 4. Configuración privada

Los 33 nombres de `.env` coinciden con [.env.example](.env.example). No se certifican valores ni vigencia de credenciales. Crear perfiles nuevos en ubicaciones privadas. No pegar secretos en Codex, consola compartida, historial o Git. Conservar los valores públicos de los contratos existentes y generar material independiente para cada entorno nuevo.

|Variable|Finalidad, origen y decisión de transferencia|
|---|---|
|`SEPOLIA_RPC_URL`|HTTPS de una aplicación Ethereum Sepolia en Alchemy. Crear endpoint propio y restringir su uso.|
|`SEPOLIA_RPC_FALLBACK_URL`|Segundo proveedor. Puede conservarse `https://ethereum-sepolia-rpc.publicnode.com`.|
|`SEPOLIA_DEPLOYER_PRIVATE_KEY`|Clave de despliegue. Dejar vacía. La custodia permanece con el titular.|
|`ETHERSCAN_API_KEY`|API V2. Crear clave propia en Etherscan si se requiere API. La consulta web pública no la necesita.|
|`SEPOLIA_INITIALIZER_ADDRESS`|Remitente histórico de creación y enlace. Obtener del recibo de creación y conservar.|
|`SEPOLIA_ADMIN_ADDRESS`|Administrador inicial en ambos constructores. Verificar también el actual en cadena.|
|`SEPOLIA_ATTESTATION_SIGNER_ADDRESS`|Argumento 3 del NFT. Conservar y cotejar con `attestationSigner()`.|
|`SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS`|Argumento 4 del mercado. Conservar y cotejar con `acceptanceSigner()`.|
|`SEPOLIA_VALIDATOR_ADDRESS`|Dirección pública comunicada por el validador. Actualizar solo tras autorizar y vincular el reemplazo.|
|`SEPOLIA_SELLER_ADDRESS`|Cuenta pública del vendedor en MetaMask. Cambiar para un actor nuevo antes de crear activos.|
|`SEPOLIA_BUYER_ADDRESS`|Cuenta pública del comprador en MetaMask. Cambiar para un actor nuevo antes de reservar o depositar.|
|`SEPOLIA_METADATA_BASE_URI`|Copiar literalmente `PredioNFT.args[3]` del manifiesto, incluida la barra final.|
|`SEPOLIA_ADMIN_DELAY`|Retardo inicial de transferencia administrativa, 3600 segundos según constructores. Consultar el vigente antes de una transferencia.|
|`PUBLIC_BASE_URL`|Origen de enlaces públicos. Local `http://127.0.0.1:3000` o el origen HTTPS estable del Worker en Sepolia, sin ruta.|
|`DB_HOST`|Servidor MySQL. Usar `127.0.0.1` para el aprovisionador.|
|`DB_PORT`|Puerto de la instancia propia según sección 5.|
|`DB_NAME`|Esquema propio o copia autorizada del correspondiente a la red.|
|`DB_USER`|Usuario limitado creado por aprovisionamiento. Elegir uno por entorno.|
|`DB_PASSWORD`|Generar contraseña propia para ese usuario y coordinarla con MySQL.|
|`PROPERTY_HMAC_SECRET`|Secreto de identificación de predios. Generar aleatoriamente al menos 32 bytes para una instancia nueva. Preservar bajo custodia si se continúa una base existente.|
|`APPROVAL_SIGNER_PRIVATE_KEY`|Firma de aprobación. Generar localmente para Hardhat. Sepolia exige la autoridad inmutable del NFT.|
|`ACCEPTANCE_SIGNER_PRIVATE_KEY`|Firma de aceptación. Generar otra distinta en local. Sepolia exige la autoridad inmutable del mercado.|
|`APP_CHAIN_ID`|Seleccionar 31337 local o 11155111 Sepolia.|
|`LOCAL_RPC_URL`|Nodo propio `http://127.0.0.1:8545`. Alinear con Hardhat.|
|`CHAIN_MANIFEST`|Elegir `deployments/localhost.json` recién generado o `deployments/sepolia.json` según red.|
|`PRIVATE_STORAGE_DIR`|Crear directorio restringido propio por red, fuera de la zona pública. Rehacer rutas absolutas.|
|`PORT`|Puerto HTTP local 3000 o 13007 para la interfaz Sepolia.|
|`DB_MIGRATION_USER`|Elegir migrador distinto del usuario de aplicación.|
|`DB_MIGRATION_PASSWORD`|Generar contraseña exclusiva de migración. Retirar del proceso de servicio.|
|`DB_PROVISION_USER`|Cuenta DBA local con creación de esquema, cuentas y permisos. Obtener del administrador MySQL.|
|`DB_PROVISION_PASSWORD`|Contraseña de ese DBA en la nueva máquina. Inyectar solo al aprovisionar.|
|`BOOTSTRAP_ADMIN_EMAIL`|Correo del nuevo administrador interno autorizado. Solo para inicialización.|
|`DB_SERVER_PUBLIC_KEY`|Ruta al `public_key.pem` de la instancia MySQL correspondiente. Obtenerlo de su datadir y verificar origen.|

`.env.sepolia` contiene 17 nombres de la tabla, los diez `DB_*` y `PUBLIC_BASE_URL`, `SEPOLIA_METADATA_BASE_URI`, `APP_CHAIN_ID`, `PORT`, `CHAIN_MANIFEST`, `PRIVATE_STORAGE_DIR`, `PROPERTY_HMAC_SECRET`. No incluye RPC ni las claves de firma. El entorno heredado prevalece sobre `--env-file` y el servidor completa faltantes desde `.env`. Usar directorios y terminales independientes. Evitar heredar firmantes de Hardhat. La variable adicional `BOOTSTRAP_ADMIN_PASSWORD` debe inyectarse temporalmente desde un gestor de secretos junto al correo y retirarse después.

## 5. MySQL y arranque de datos

|Uso|Instancia y estado|
|---|---|
|Nueva local|`127.0.0.1:3306`, `predio_unico`, `prediounico_app`, `prediounico_migrator` según plantilla.|
|Histórica T-020|33316, `.cache/mysql-8.4.13/data-phase5`, perfil `.cache/phase6/server.env`. No restaurarla como instancia nueva.|
|Sepolia|33317, `predio_unico_sepolia`, `predio_sep_app` y `predio_sep_mig`, `storage/private/mysql-sepolia/data`.|
|Ensayos|Reservar otra instancia desechable, por ejemplo 33318. Fijar el puerto explícitamente porque varias pruebas usan 33316 por defecto.|

En Windows instalar MySQL 8.4.13 y agregar `bin` al PATH. Ejemplo para una instancia nueva con directorio inexistente y padre protegido. Ejecutar desde raíz. La inicialización genera una contraseña temporal en el registro privado, que se cambia mediante el cliente interactivo. No compartir ese registro. En otra terminal tras iniciar el servidor usar `mysql --connect-expired-password -h 127.0.0.1 -P 3306 -u root -p` y establecer la contraseña con `ALTER USER USER() IDENTIFIED BY '<nueva contraseña única>'` sustituyendo el marcador en privado. Omitir la inicialización si MySQL Installer ya creó el servicio.

```powershell
$datos = Join-Path $PWD 'storage/private/mysql-local/data'
New-Item -ItemType Directory -Force (Split-Path $datos)
mysqld --no-defaults --initialize --datadir="$datos"
mysqld --no-defaults --datadir="$datos" --bind-address=127.0.0.1 --port=3306 --mysqlx=OFF --console
```

Después de instalar dependencias y completar el perfil local, `npm run db:provision` crea el esquema utf8mb4 con cotejamiento utf8mb4_0900_ai_ci, usuarios localhost distintos con contraseñas distintas, permisos y migraciones. No rota cuentas preexistentes. `npm run db:migrate` aplica pendientes con el migrador y bloqueo. Revisar permisos por tabla de `scripts/migrate.js` al actualizar. Orden en [database/migrations](database/migrations) según prefijo.

1. `001_identity.sql` cuentas, sesiones e identidad.
2. `002_properties.sql` expedientes y revisión.
3. `003_market.sql` mercado y solicitudes.
4. `004_chain.sql` seguimiento de cadena.
5. `005_commercial_profiles.sql` separación comercial según actividad. Revisar casos ambiguos en [PERFILES](docs/PERFILES.md).

`npm run db:bootstrap-admin` inicializa solo una base sin administrador, con correo nuevo y las dos variables temporales. Para otro perfil los equivalentes son `node --env-file=.env.sepolia scripts/provision-db.js`, `node --env-file=.env.sepolia scripts/migrate.js` y `node --env-file=.env.sepolia scripts/bootstrap-admin.js`. Son escrituras de base de datos. No usarlas para explorar ni sobre la instancia actual durante el relevo. Para continuidad solicitar por canal separado copia lógica autorizada y coherente, almacenamiento privado y custodia del HMAC. Revisar migraciones, usuarios y alturas antes de sincronizar. No se consultaron filas en este inventario.

## 6. Instalación y Hardhat independiente

Comandos de referencia para la computadora receptora. Ejecutar en una copia limpia, sin perfiles originales. No sobrescribir un `.env` existente.

```powershell
node --version
npm --version
npm ci
npm --prefix worker ci
npm install --prefix .cache/browser --no-save playwright-core@1.65.2
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run compile
node scripts/hardhat.js compile --build-profile production
```

Completar el perfil 31337, dejar vacío el material Sepolia, generar los dos firmantes locales, aprovisionar MySQL y usar almacenamiento exclusivo. Para reconstruir solo en un laboratorio local autorizado, abrir una terminal con `npm run node:local`. En otra, comprobar primero la respuesta `0x7a69` del nodo y detenerse ante cualquier diferencia.

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8545 -ContentType application/json -Body '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
npm run hardhat -- run scripts/deploy.js --network localhost --build-profile production
npm run start:local
```

El segundo comando despliega y vincula **solo en localhost**, verifica y reescribe `deployments/localhost.json` y las ABI en la copia. Revisar diferencias de ABI y conservar intacto el manifiesto Sepolia. `npm start` equivale al último comando. Abrir `http://127.0.0.1:3000`. Finalizar API y nodo con Ctrl+C. El nodo aleatorio de 20 cuentas pierde su estado al reiniciar. El manifiesto histórico no restaura una cadena. Regenerar despliegue, esquema y almacenamiento aislados como conjunto. Para probar con cuentas propias de MetaMask usar una billetera exclusiva de laboratorio, financiarla solo en 31337 y comprobar quién posee la administración local. El nodo no exporta automáticamente la cuenta administrativa a MetaMask. Para recorridos reproducibles sin claves originales preferir el ensayo aislado de la sección 10.

## 7. Servicios externos

- MetaMask en perfil de navegador propio. Mostrar redes de prueba y elegir Ethereum Sepolia 11155111 (0xaa36a7), ETH de prueba y [explorador](https://sepolia.etherscan.io/). Para laboratorio añadir RPC local 8545, 31337, ETH. Separar perfiles de navegador por actor. Verificar cuenta, red, origen, destino, método e importe antes de cualquier autorización futura. Desconectar sitios y cerrar sesión al cambiar actor.
- Alchemy y PublicNode deben coincidir en cadena, bloque común, código y recibos. Etherscan V2 usa `chainid=11155111`. Revisar código verificado y eventos. No repetir la verificación de fuentes por cambiar de PC. No ejecutar scripts de generación, planificación o despliegue para comprobar un contrato existente.
- Backend Sepolia preparado para `node --use-system-ca --env-file=.env.sepolia backend/server.js` en `http://127.0.0.1:13007`. Requiere perfil independiente y MySQL correspondiente. El arranque escribe proyecciones locales y expone la API operativa. No usar como comprobación pasiva.
- Cloudflare Workers Builds requiere acceso delegado a la cuenta original, al Worker `prediounico-sepolia` y al repositorio si se mantiene la integración. Directorio `worker/`, Node 24, build `npm test && npm run build`, entrada `src/index.js`, assets `dist/` vía `ASSETS`. Mantener desactivadas las publicaciones de vista previa. La raíz responde 404 por diseño. `public.json` local contiene `null`. El contenido remoto no se consultó. No subir perfiles ni secretos. Ver [procedimiento](worker/README.md). Publicar en main puede activar una compilación pública.

## 8. Siete cuentas y sustitución

Cuatro cuentas interactivas, dos autoridades de servidor y un inicializador. Las direcciones de operadores se cotejan con el titular por canal privado. Se evita distribuir la asociación de identidades personales con billeteras. Las autoridades del constructor son públicas.

|Cuenta|Función y continuidad|
|---|---|
|Inicializador|`0x854B0e16E77b706e491A27b32dd028D0481dBCc9`. Creó los contratos y realizó el enlace único. No se necesita para operar.|
|Administrador inicial|`0xdCA8aB86EE317B247549C9792d03Fc0fC62d6Afc`. Administración web interna y autoridad de contratos separadas. Para un relevo autorizado comprobar `defaultAdmin()` y `defaultAdminDelay()` en ambos, iniciar `beginDefaultAdminTransfer` por contrato, confirmar destinatario y fecha en `pendingDefaultAdmin()`, esperar y aceptar desde el sucesor con `acceptDefaultAdminTransfer()`. Revisar compatibilidad de la aplicación con el nuevo titular antes de iniciar.|
|Autoridad de aprobación|`0xD749F54E4e315b9BC256563642213B54c6124572`. Firma los datos que sustentan la validación. Inmutable.|
|Autoridad de aceptación|`0xe8Cf044beE6c6A4b86dD8A4B2ec9BdDcc0E99F1d`. Firma términos reservados para el mercado. Inmutable.|
|Validador|Creación interna desde Administración, `POST /api/v1/admin/validators`. Correo nuevo, contraseña única, firma de vinculación y permiso NFT `setValidator(dirección,true)`. Revisar `validatorStatus` y época. Suspender al anterior y revocar su permiso por separado cuando proceda. Revisar expedientes abiertos.|
|Vendedor|Registro público, vinculación por reto, registro de predio, oferta, aceptación y retiro. La sustitución web no mueve NFT ni créditos.|
|Comprador|Registro público, vinculación por reto, solicitud, depósito y eventual devolución. La sustitución no modifica acuerdos previos.|

No promover compradores a roles internos. El bootstrap rechaza un administrador existente. El relevo de una cuenta web administrativa ya creada requiere acordar un procedimiento con el titular, sin editar roles directamente en SQL. Verificar las firmas de cambio de billetera y cerrar sesiones antiguas. Mantener acceso al titular original hasta resolver todos los activos y créditos. Para las dos autoridades inmutables conservar el backend bajo custodia o autorizar una inyección segura de las claves originales al proceso de confianza. Sin ellas la nueva instalación no puede emitir las firmas compatibles. No compartir semillas ni importar cuentas ajenas en Codex.

## 9. Contratos definitivos de Ethereum Sepolia

[Manifiesto](deployments/sepolia.json) y [evidencia T-024](docs/evidencias/despliegue-sepolia.md). Ambas fuentes figuran verificadas en Etherscan. Referencia documental, sin consulta nueva.

|Operación|Dirección y bloque|Recibo|
|---|---|---|
|PredioNFT|[0x586542F67952B717B8ADC5F1A618D4A05B8BA68f](https://sepolia.etherscan.io/address/0x586542F67952B717B8ADC5F1A618D4A05B8BA68f#code) · 12351600|[Creación](https://sepolia.etherscan.io/tx/0x91e56a618e5dc6d37d83d2ae9704f49fffabd9ce1d4ebf103a77ccc3ac895893)|
|PredioMarketplace|[0xa375826758F9562debcacEd1EC2521B145Ed166a](https://sepolia.etherscan.io/address/0xa375826758F9562debcacEd1EC2521B145Ed166a#code) · 12351603|[Creación](https://sepolia.etherscan.io/tx/0x3d1440088d416e2594f7b16f9786ea288d4151d728ce33bea9e3c49b1f1f759d)|
|MarketplaceBound|12351606|[Enlace](https://sepolia.etherscan.io/tx/0x5565f491e2c91810c67e34d0302aeaa7f87cbf38b31374fc53e12091018c0cea)|

Comparar génesis, hashes de bloque, recibos exitosos, hash keccak256 del código desplegado con `runtimeHash`, `marketplace()` del NFT y `nft()` del mercado. Conservar `deployments/abi/PredioNFT.json` y `deployments/abi/PredioMarketplace.json`. Si hay discrepancias detener el arranque. La URI fijada es `https://prediounico-sepolia.alessandrorr1007.workers.dev/metadata/`. Otra cuenta Workers con otro subdominio no sustituye ese origen. Para saldos de lectura `node --use-system-ca scripts/sepolia-balances.js` lee directamente `.env` y requiere las siete direcciones y ambos RPC. No extrapolar fondos históricos.

## 10. Comandos de pruebas

Usar un laboratorio sin credenciales Sepolia. Las suites de contratos, integración, API completa y navegador aislado realizan operaciones **en cadenas locales efímeras**. No ejecutarlas bajo una prohibición de transacciones. La navegación simulada y las unitarias independientes pueden ejecutarse por separado.

```powershell
node --test test/api/*.test.js
node frontend/test/navigation.mjs
Push-Location worker
npm test
npm run build
npm run check
node verify-local.js
npx wrangler versions upload --dry-run
Pop-Location
```

`check` ya incluye test, build y ensayo seco de Wrangler. Para el resto, preparar `.cache/mysql-8.4.13/.env.test` privado con `TEST_MYSQL_PORT`, `TEST_MYSQL_USER`, `TEST_MYSQL_PASSWORD` y `TEST_MYSQL_PUBLIC_KEY`. Usar una instancia vacía con capacidad de crear esquemas y usuarios. Definir también `$env:TEST_MYSQL_PUBLIC_KEY` en la sesión con la ruta absoluta del PEM de ensayo porque el lanzador API inyecta una ruta heredada. Compilar primero. Ejecutar secuencialmente.

```powershell
npm test
npm run test:contracts
npm run test:integration
npm run test:api:isolated
node frontend/test/isolated.mjs
$env:PREDIO_VISUAL="1"
node frontend/test/isolated.mjs
Remove-Item Env:PREDIO_VISUAL
$env:PREDIO_MOBILE="1"
node frontend/test/isolated.mjs
Remove-Item Env:PREDIO_MOBILE
```

`npm test` y las selecciones Mocha se solapan. `test:api:isolated` abre RPC 18545 y ejecuta fase 5, historial y pasaportes. `npm run test:api` solo ejecuta fase 5 y requiere exportar las variables de ensayo y `TEST_LOCAL_RPC` a un nodo desechable, por defecto 8545. No apuntar al nodo histórico. La UI aislada usa HTTP/RPC 13006/18546 o 13008/18548 en móvil y escribe en `.cache/ui-*`. El modo visual añade comprobaciones de roles, accesibilidad, pasaportes y billetera simulada.

## 11. Regresión tras la limpieza

Según [auditoría del 17 de diciembre](docs/evidencias/limpieza-interfaz.md) y [rediseño](docs/evidencias/rediseno.md), sin repetir pruebas para este inventario.

- Chrome con sesiones simuladas, portada y cuatro roles, 24 entradas × 5 anchos (360, 720, 721, 820 y 1440 px), 120 combinaciones sin errores de consola ni solicitudes inesperadas. Redirección, rutas ajenas, menú y Escape cubiertos.
- 105 imágenes decodificadas de 35 vistas en tres tamaños. Las capturas privadas proceden del ensayo anterior. 63 módulos sin fallos detectados de importación estática.
- 10 unitarias API/Worker aprobadas y 18 comprobaciones de denegación Express. Teclado, foco, red y cuenta incorrectas, firma rechazada y estados simulados.
- Dos RPC de lectura confirmaron T-024 y 456 archivos locales coincidieron por SHA-256 con el respaldo.
- **Cobertura anterior**. 40 pruebas Mocha aprobadas, batería de 14 de API/MySQL y recorridos transaccionales documentados antes del cambio de navegación. No se repitieron íntegramente después. Pendientes de reconfirmación en laboratorio, además de enlaces externos y MetaMask real. El inventario no declara una nueva regresión completa.

## 12. Trabajo futuro sujeto a autorización

### T-025 · Depende de T-024

1. Obtener aprobación de interfaces y permiso expreso de reanudación y operaciones. Confirmar custodia, origen público, perfiles, red, saldos para importes más gas, permisos, sesiones y estado previo de acuerdos. Ante un fallo parcial cotejar primero hashes, recibos y eventos.
2. Crear solo los usuarios que falten según sección 8. Vincular las cuatro billeteras, confirmar autorización vigente del validador. Usar interfaz y MetaMask, con intervención del titular en cada firma.
3. Venta. Registrar predio ficticio, asignar y validar, emitir NFT al vendedor, publicar, solicitar como comprador y aceptar como vendedor. Comprobar términos y plazo. Depositar exactamente 0,050 SepoliaETH (50000000000000000 wei), liquidar antes del vencimiento, confirmar NFT del comprador, crédito del vendedor y retiro único.
4. Devolución. Repetir con otro predio y NFT hasta la solicitud. Si se autoriza acortar, leer y registrar el plazo vigente (inicial 86400 s). `setDuration` es global, admite de 3600 a 604800 s. Solo cambiarlo si se pueden excluir otras aceptaciones, restaurarlo inmediatamente tras la aceptación o ante fallo y verificar `expiresAt` guardado. Si no se puede aislar, esperar el plazo normal. Depositar 0,075 SepoliaETH (75000000000000000 wei) antes de vencer. Tras alcanzar la hora de bloque ejecutar `expire`, comprobar crédito y retiro íntegro del comprador y titularidad del vendedor.
5. Contrastar Alchemy, PublicNode y Etherscan con pasaportes, montos, direcciones, recibos, estados, titulares, comisiones y créditos. Conciliar pasivos y saldo del mercado sin fondos indebidos ni doble retiro. Mantener pruebas de reorganización en fixtures o local.
6. Con autorización de publicación, desde `worker/` usar `npm run sync -- http://127.0.0.1:13007 1 2` sustituyendo los ejemplos por **todos** los IDs públicos reales. Revisar `public.json`, ejecutar `npm run check` y coordinar publicación autorizada de metadatos, SVG, QR, fichas e historiales. Validar ambos QR desde dispositivo y red externos y comprobar altura de la copia. Registrar `docs/evidencias/venta-sepolia.md` y `docs/evidencias/devolucion-sepolia.md`. Revisar CA-01 a CA-17 y CA-20 a CA-23 antes de cerrar. El cierre requiere aceptación humana.

### Fase 9 · Sin iniciar

- **T-026** tras T-025. README, `docs/INSTALLATION.md`, `USER-GUIDE.md`, `CONTRACTS.md` y `DEMO.md` en docs, Mermaid, trazabilidad y evidencias saneadas. Reproducir en instalación limpia con otro integrante, explicar permisos, eventos, ERC-721 y proveedor/firmante de la PARTE 8.
- **T-027** tras T-026. Revisar exclusiones, staging, datos personales, hashes y remoto exacto. Registrar autorización explícita antes de commits y publicación. Conservar entrega local si falta.
- **T-028** tras T-025 y aprobación de MVP y alcance. Zona ficticia y rango en wei, vacíos, limpieza y paginación. Revisar catálogo y rutas existentes antes de implementar. Probar límites y ausencia de omisiones, RF-019 y CA-18.
- **T-029** tras T-025 si se incluye. Reutilizar QR y URL pública para descarga, probar API y escanear en dos dispositivos contra la misma ficha, RF-020 y CA-19.

## 13. ZIP recomendado

Crear después de revisión, desde una lista permitida del árbol actual. `git ls-files --cached --others --exclude-standard` sirve de punto de partida. Revisar manualmente contenido y metadatos. `git archive HEAD` perdería cambios y archivos nuevos. No comprimir la raíz indiscriminadamente.

**Incluir** este documento, `.env.example`, `.gitignore`, `.npmrc` revisado, `hardhat.config.js`, ambos pares package y lock, fuentes de backend, contracts, database/migrations, deployments con ABI y manifiestos, frontend con recursos y tests, scripts, test con fixtures y docs con evidencias saneadas. Del Worker incluir `.gitignore`, README, configuración Wrangler, `src`, `test`, scripts JS y `public.json` revisado. Conservar el manifiesto local solo como referencia.

Al corte previo había 132 archivos sin seguimiento, 125 en `docs/evidencias/rediseno/` y los otros siete en `docs/evidencias/limpieza-interfaz.md`, `docs/evidencias/rediseno.md`, `frontend/assets/andes.webp`, `frontend/assets/costa.webp`, `frontend/css/estate.css`, `frontend/test/commercial-fixtures.mjs` y `frontend/test/navigation.mjs`. Revisar capturas, nombres y vínculos antes de entregar.

**Excluir** `.git/`, todo `.env*` excepto `.env.example`, `*.env`, claves y certificados, semillas, credenciales, tokens, perfiles de navegador, sesiones de Codex, material de firma, `storage/private/`, datadirs, respaldos, volcados, documentos privados, PDF, logs, `.cache/`, `cache/`, `artifacts/`, `types/`, `coverage/`, `node_modules/` a cualquier nivel, `worker/.wrangler/` y `dist/`. No excluir los SQL de migración. Verificar contenido tras extraer en carpeta vacía y comunicar SHA-256 del ZIP por canal separado. No se generó el ZIP.

## 14. Dependencias de la máquina original

- `D:\a UPAO\PREDIO UNICO` aparece como restricción documental en Constitución, especificación, plan y tareas. Acordar el cambio de raíz con el responsable. Los comandos asumen la raíz como directorio actual. El ZIP no incluye historial Git ni acceso a [GitHub](https://github.com/alessandrorr1007-debug/PREDIO-UNICO). Solicitar invitación individual y evitar sobrescribir la copia con un checkout anterior.
- `scripts/start-t020.ps1` requiere Windows, `node.exe`, `storage/private/t020-chain.json`, `.cache/phase6/server.env`, `.cache/phase6/recovered.json` y datadir anterior. `scripts/start-sepolia-mysql.ps1` espera `.cache/mysql-8.4.13/mysql-8.4.13-winx64` y `storage/private/mysql-sepolia/data/mysql.ibd`. Ambos son reinicios de instalaciones existentes.
- Rehacer rutas de manifiesto, almacenamiento y PEM, revisar puertos, PATH y certificados del sistema. `.npmrc` apunta a `./.cache/npm`. Las pruebas importan `.cache/browser/node_modules/playwright-core/index.mjs` y buscan Chrome instalado. No trasladar cachés, certificados de confianza ni credenciales del equipo original.
- La cuenta Workers, la integración con GitHub y las autoridades de firma son dependencias de custodia, independientes del equipo. Confirmar acceso delegado antes de considerar operativa la transferencia pública. El inventario se elaboró por lectura de archivos y Git, sin iniciar servicios, ejecutar pruebas, consultar cuentas ni modificar el estado de las redes.
