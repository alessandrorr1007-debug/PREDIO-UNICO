# PredioÚnico · Inventario de transferencia

Corte histórico del 17 de diciembre de 2026. Para la instalación vigente consultar el [README](README.md).

**Actualización del 19 de diciembre de 2026**. Para la demostración en esta PC ejecutar `npm.cmd run demo` y abrir el [pasaporte del NFT 1](http://127.0.0.1:13007/pasaporte/1). El [manifiesto V2](deployments/sepolia-v2.json) corresponde a la [venta de Valle de Moche](docs/evidencias/compraventa-sepolia-v2-1.md). Mantener Hardhat separado y conservar V1 como referencia histórica.

## 1. Estado de las nueve fases

Al 19 de diciembre de 2026 se completaron 27 de 29 tareas (93,1 %). Quedan abiertas T-025 y T-026. RF-019 y RF-020 son complementos del MVP.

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
|T-025 · Demostrar compraventa y devolución en Sepolia|Prioridad obligatoria|Parcial. Venta V2 por 0,01 SepoliaETH confirmada. [Acuerdo 2 financiado](docs/evidencias/devolucion-sepolia-v2.md) por 0,075 SepoliaETH. Faltan cierre por vencimiento y retiro en Sepolia|

### Fase 9 · Documentación y demostración académica

|Tarea|Prioridad|Estado literal|
|---|---|---|
|T-026 · Documentar instalación, uso, contratos y evidencias|Prioridad obligatoria|Documentación preparada. [Pruebas y evidencias](docs/evidencias/T026-validacion.md). Faltan la reproducción independiente y el cierre de T-025|
|T-027 · Preparar entrega y publicación autorizada|Publicación autorizada|Completada. [Entrega revisada en main](https://github.com/alessandrorr1007-debug/PREDIO-UNICO/commit/8c0f9e826e00ac972872473de619a9214cce8734)|
|T-028 · Añadir filtros de catálogo si el MVP está aprobado|Prioridad deseable|Implementada y verificada localmente|
|T-029 · Permitir descarga opcional del QR|Prioridad opcional|Completada. Descarga y lectura verificadas en PC y escaneo de la ficha desde otro dispositivo confirmado por el usuario|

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
|`passport-export/`|Exportación opcional de fichas, metadatos, historial y QR en el equipo local.|
|`docs/`|Gobierno del proyecto, decisiones, evidencias y galería en `evidencias/rediseno/`.|
|`storage/private/`, `.cache/`|Estado sensible local. `cache/`, `artifacts/`, `types/` y `node_modules/` son regenerables.|

La interfaz consume la API local y usa MetaMask para las operaciones personales. Express sirve los pasaportes desde MySQL en el mismo origen.

## 3. Versiones reproducibles

- Node.js **24.14.1**, npm **11.11.0**, módulos ESM. Git, VS Code, PowerShell en Windows, MySQL 8.4 LTS (instalación utilizada 8.4.13 winx64), Chrome y extensión MetaMask para interacción manual. Sin Remix, React, Angular ni Docker.
- Raíz `predio-unico` 0.1.0. Producción `@openzeppelin/contracts` 5.6.1, `ethers` 6.17.0, `express` 5.3.0, `multer` 2.5.0, `mysql2` 3.26.1, `qrcode` 1.5.4. Desarrollo `hardhat` 3.24.0, `@nomicfoundation/hardhat-toolbox-mocha-ethers` 4.0.0, `jsqr` 1.4.0 y `pngjs` 7.0.0.
- Solidity 0.8.34, EVM Prague, optimizador 200 ejecuciones. Exportación con qrcode y validación con jsqr y pngjs.

## 4. Configuración privada

Los 33 nombres de `.env` coinciden con [.env.example](.env.example). No se certifican valores ni vigencia de credenciales. Crear perfiles nuevos en ubicaciones privadas. No pegar secretos en Codex, consola compartida, historial o Git. Conservar los valores públicos de los contratos existentes y generar material independiente para cada entorno nuevo.

|Variable|Finalidad, origen y decisión de transferencia|
|---|---|
|`SEPOLIA_RPC_URL`|HTTPS de una aplicación Ethereum Sepolia en Alchemy. Crear endpoint propio y restringir su uso.|
|`SEPOLIA_RPC_FALLBACK_URL`|Segundo proveedor HTTPS de Sepolia, con host distinto al principal. Configurarlo en privado.|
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
|`PUBLIC_BASE_URL`|Usar http://127.0.0.1:13007 en Sepolia y http://127.0.0.1:3000 en desarrollo.|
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
|Sepolia V2 activa|3306, predio_unico_sepolia_v2. Configuración privada en .env.sepolia-v2.|
|Sepolia V1 histórica|3306, predio_unico_sepolia, predio_sep_app y predio_sep_mig. Configuración privada en .env.sepolia.|
|Ensayos|Usar credenciales de prueba y esquemas temporales con nombres aleatorios. Ver README.|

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
npm install --prefix .cache/browser --no-save playwright-core@1.65.2
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run compile
node scripts/hardhat.js compile --build-profile production
```

Completar el perfil 31337, dejar vacío el material Sepolia, generar los dos firmantes locales, aprovisionar MySQL y usar almacenamiento exclusivo. Para reconstruir solo en un laboratorio local autorizado, abrir una terminal con `npm run node:local`. En otra, comprobar primero la respuesta `0x7a69` del nodo y detenerse ante cualquier diferencia.

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8545 -ContentType application/json -Body '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
npm run hardhat -- run scripts/deploy.js --network localhost --build-profile production
npm run start:hardhat
```

El segundo comando despliega y vincula **solo en localhost**, verifica y reescribe `deployments/localhost.json` y las ABI en la copia. Revisar diferencias de ABI y conservar intacto el manifiesto Sepolia. `npm start` inicia Sepolia V2. Para Hardhat usar `npm run start:hardhat`. Abrir `http://127.0.0.1:3000`. Finalizar API y nodo con Ctrl+C. El nodo aleatorio de 20 cuentas pierde su estado al reiniciar. El manifiesto histórico no restaura una cadena. Regenerar despliegue, esquema y almacenamiento aislados como conjunto. Para probar con cuentas propias de MetaMask usar una billetera exclusiva de laboratorio, financiarla solo en 31337 y comprobar quién posee la administración local. El nodo no exporta automáticamente la cuenta administrativa a MetaMask. Para recorridos reproducibles sin claves originales preferir el ensayo aislado de la sección 10.

## 7. Servicios externos

- MetaMask en perfil de navegador propio. Mostrar redes de prueba y elegir Ethereum Sepolia 11155111 (0xaa36a7), ETH de prueba y [explorador](https://sepolia.etherscan.io/). Para laboratorio añadir RPC local 8545, 31337, ETH. Separar perfiles de navegador por actor. Verificar cuenta, red, origen, destino, método e importe antes de cualquier autorización futura. Desconectar sitios y cerrar sesión al cambiar actor.
- Alchemy y PublicNode deben coincidir en cadena, bloque común, código y recibos. Etherscan V2 usa `chainid=11155111`. Revisar código verificado y eventos. No repetir la verificación de fuentes por cambiar de PC. No ejecutar scripts de generación, planificación o despliegue para comprobar un contrato existente.
- Usar `npm start` para Sepolia en 127.0.0.1:13007 y MySQL local en 3306.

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

## 9. Contratos de Ethereum Sepolia

### V2 activa

Usar `npm run test:sepolia` para consultar los dos RPC. Los siete recibos de la primera operación coinciden con MySQL.

Etherscan confirmó **Pass - Verified** para [PredioNFT V2](https://sepolia.etherscan.io/address/0x08b4A11eF292Ae7EEA62f3316aE7dbcb3f8d21eF#code) y [PredioMarketplace V2](https://sepolia.etherscan.io/address/0x56F0c797D13A97DD714A1104831387f57c58747b#code). La recompilación con Solidity 0.8.34 y los argumentos del manifiesto V2 reprodujo los datos de creación de ambos contratos. Se contrastó también el hash del código desplegado con dos RPC. No se redesplegó ningún contrato.

### V1 histórica

[Manifiesto](deployments/sepolia.json) y [evidencia T-024](docs/evidencias/despliegue-sepolia.md). Ambas fuentes figuran verificadas en Etherscan. Referencia documental, sin consulta nueva.

|Operación|Dirección y bloque|Recibo|
|---|---|---|
|PredioNFT|[0x586542F67952B717B8ADC5F1A618D4A05B8BA68f](https://sepolia.etherscan.io/address/0x586542F67952B717B8ADC5F1A618D4A05B8BA68f#code) · 12351600|[Creación](https://sepolia.etherscan.io/tx/0x91e56a618e5dc6d37d83d2ae9704f49fffabd9ce1d4ebf103a77ccc3ac895893)|
|PredioMarketplace|[0xa375826758F9562debcacEd1EC2521B145Ed166a](https://sepolia.etherscan.io/address/0xa375826758F9562debcacEd1EC2521B145Ed166a#code) · 12351603|[Creación](https://sepolia.etherscan.io/tx/0x3d1440088d416e2594f7b16f9786ea288d4151d728ce33bea9e3c49b1f1f759d)|
|MarketplaceBound|12351606|[Enlace](https://sepolia.etherscan.io/tx/0x5565f491e2c91810c67e34d0302aeaa7f87cbf38b31374fc53e12091018c0cea)|

Para contrastar el despliegue histórico usar `npm run test:sepolia-v1` con el perfil correspondiente.

## 10. Comandos de pruebas

Usar un laboratorio sin credenciales Sepolia. Las suites de contratos, integración, API completa y navegador aislado realizan operaciones **en cadenas locales efímeras**. No ejecutarlas bajo una prohibición de transacciones. La navegación simulada y las unitarias independientes pueden ejecutarse por separado.

```powershell
npm run test:unit
node frontend/test/navigation.mjs
```

Para las pruebas de MySQL preparar el perfil de ensayo del README. Compilar primero. Ejecutar secuencialmente.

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

### Resultados del 19 de diciembre

- Sepolia V2. Acceso y saldos de los cuatro roles. Dos RPC confirmaron los siete recibos y el bloque de MySQL. El comprador conserva el NFT 1 en MetaMask y el vendedor retiró su crédito.
- Laboratorio Hardhat. Los cuatro roles completaron la venta de 0,050 ETH de prueba y la devolución de 0,075 con otro NFT. El reloj se adelantó solo en Hardhat. El comprador retiró el reembolso y el vendedor conservó el segundo NFT.
- Pasaron 40 pruebas Mocha, 14 de API con MySQL, 19 de Node y 120 combinaciones de navegación. El PNG del QR abrió la misma ficha tras decodificarlo. Se comprobó la imagen de los metadatos en el navegador.

### Antecedentes del 17 de diciembre

Según [auditoría del 17 de diciembre](docs/evidencias/limpieza-interfaz.md) y [rediseño](docs/evidencias/rediseno.md), sin repetir pruebas para este inventario.

- Chrome con sesiones simuladas, portada y cuatro roles, 24 entradas × 5 anchos (360, 720, 721, 820 y 1440 px), 120 combinaciones sin errores de consola ni solicitudes inesperadas. Redirección, rutas ajenas, menú y Escape cubiertos.
- 105 imágenes decodificadas de 35 vistas en tres tamaños. Las capturas privadas proceden del ensayo anterior. 63 módulos sin fallos detectados de importación estática.
- 10 unitarias API/Worker aprobadas y 18 comprobaciones de denegación Express. Teclado, foco, red y cuenta incorrectas, firma rechazada y estados simulados.
- Dos RPC de lectura confirmaron T-024 y 456 archivos locales coincidieron por SHA-256 con el respaldo.
- **Cobertura anterior**. 40 pruebas Mocha aprobadas, batería de 14 de API/MySQL y recorridos transaccionales documentados antes del cambio de navegación. No se repitieron íntegramente después. Pendientes de reconfirmación en laboratorio, además de enlaces externos y MetaMask real. El inventario no declara una nueva regresión completa.

## 12. Trabajo futuro sujeto a autorización

### T-025 · Depende de T-024

Estado del 19 de diciembre de 2026 según el [registro del acuerdo 2](docs/evidencias/devolucion-sepolia-v2.md).

- [x] Venta de Valle de Moche por 0,01 SepoliaETH, transferencia del NFT 1 y retiro del vendedor.
- [x] Aprobación de Las Palmeras, emisión del NFT 2, aceptación y depósito de 0,075 SepoliaETH.
- [x] MySQL y dos RPC coinciden en el bloque 12370727. El vendedor conserva el NFT 2 antes del vencimiento y el comprador tiene crédito cero.
- [x] [Ensayo de devolución en Hardhat](docs/evidencias/devolucion-hardhat-3.md).
- [ ] Cuando el bloque alcance el 20 de diciembre de 2026 a las 04:41 de Lima, cerrar por vencimiento y comprobar el crédito de 0,075 SepoliaETH.
- [ ] Retirar el crédito como comprador, verificar crédito cero y confirmar que el vendedor conserva el NFT 2 tras la devolución.
- [ ] Contrastar los recibos finales con MySQL, ambos RPC y Etherscan, registrar evidencias y obtener aceptación humana.
- [ ] Para cumplir literalmente el protocolo, acreditar la venta de 0,050 SepoliaETH o documentar la aceptación de la venta de 0,01 como equivalente.

El [selector de fechas](http://127.0.0.1:13012) se inicia con `npm run demo:fechas`. Permite cambiar la hora del bloque de Hardhat antes del cierre y comprobar el reembolso de 0,075 ETH de prueba menos gas. Los recibos de esta sesión no se registran en MySQL ni Etherscan.

Para exponer el vencimiento en clase, ejecutar `npm run demo:vencimiento` y abrir [el laboratorio local](http://127.0.0.1:13010). Se comprobó el rechazo un segundo antes, la habilitación en el instante límite, el cierre, el retiro y la titularidad del vendedor. Este ensayo de Hardhat en memoria es independiente de la conciliación con MySQL y Etherscan en Sepolia.

Los pasos siguientes conservan el protocolo original. La venta de 0,01 SepoliaETH permite demostrar el flujo. El importe de 0,050 se ensayó solo en Hardhat. El acuerdo 2 de Las Palmeras ya tiene depósito en Sepolia. Continuar en el paso 4 al vencer el 20/12/2026 a las 04:41 de Lima, según la hora de bloque. No liquidar, volver a depositar ni cambiar el plazo global.

1. Obtener aprobación de interfaces y permiso expreso de reanudación y operaciones. Confirmar custodia, origen público, perfiles, red, saldos para importes más gas, permisos, sesiones y estado previo de acuerdos. Ante un fallo parcial cotejar primero hashes, recibos y eventos.
2. Crear solo los usuarios que falten según sección 8. Vincular las cuatro billeteras, confirmar autorización vigente del validador. Usar interfaz y MetaMask, con intervención del titular en cada firma.
3. Venta. Registrar predio ficticio, asignar y validar, emitir NFT al vendedor, publicar, solicitar como comprador y aceptar como vendedor. Comprobar términos y plazo. Depositar exactamente 0,050 SepoliaETH (50000000000000000 wei), liquidar antes del vencimiento, confirmar NFT del comprador, crédito del vendedor y retiro único.
4. Devolución. Repetir con otro predio y NFT hasta la solicitud. Si se autoriza acortar, leer y registrar el plazo vigente (inicial 86400 s). `setDuration` es global, admite de 3600 a 604800 s. Solo cambiarlo si se pueden excluir otras aceptaciones, restaurarlo inmediatamente tras la aceptación o ante fallo y verificar `expiresAt` guardado. Si no se puede aislar, esperar el plazo normal. Depositar 0,075 SepoliaETH (75000000000000000 wei) antes de vencer. Tras alcanzar la hora de bloque ejecutar `expire`, comprobar crédito y retiro íntegro del comprador y titularidad del vendedor.
5. Contrastar Alchemy, PublicNode y Etherscan con pasaportes, montos, direcciones, recibos, estados, titulares, comisiones y créditos. Conciliar pasivos y saldo del mercado sin fondos indebidos ni doble retiro. Mantener pruebas de reorganización en fixtures o local.
6. Contrastar localmente los pasaportes y el historial. Registrar la venta y la devolución según la [guía de T-025](docs/evidencias/T025-preparacion.md). El cierre requiere aceptación humana.

### Fase 9 · En curso

- **T-026** depende del cierre de T-025. Avance del 19 de diciembre de 2026.
  - [x] [Manual de instalación](docs/INSTALLATION.md).
  - [x] [Manual de los cuatro roles](docs/USER-GUIDE.md) y [guion](docs/DEMO.md).
  - [x] [Contratos, permisos, eventos, ERC-721 y PARTE 8](docs/CONTRACTS.md).
  - [x] Diagramas Mermaid de arquitectura, estados y secuencia.
  - [x] [Matriz de trazabilidad](docs/TRACEABILITY.md).
  - [x] [Evidencias consolidadas](docs/evidencias/T026-validacion.md).
  - [ ] [Validación de instalación por otro integrante](docs/VALIDATION.md).
- **T-027**. Entrega por GitHub autorizada el 19 de diciembre de 2026.
  - [x] Revisar los archivos incluidos, las exclusiones de Git y las posibles credenciales. Los perfiles privados, los firmantes y los expedientes permanecieron fuera del commit.
  - [x] Comprobar contratos, integración, pruebas unitarias y QR de los NFT 1 y 2. La demo respondió con MySQL y Sepolia en el bloque 12370810.
  - [x] Publicar en [main del repositorio original](https://github.com/alessandrorr1007-debug/PREDIO-UNICO/tree/main).
  - [x] Verificar con `git ls-remote` que el commit de entrega `8c0f9e826e00ac972872473de619a9214cce8734` coincidía con la referencia remota antes de registrar este cierre.
- **T-028**. Se verificaron zona, rango inclusivo en wei, vacíos, limpieza y paginación sin omisiones, RF-019 y CA-18.
- **T-029**. Completada (RF-020 y CA-19). Se verificaron la descarga, la decodificación en PC y las restricciones de acceso del [modo Wi-Fi temporal](README.md#compartir-un-pasaporte-por-wi-fi). El usuario confirmó el escaneo del QR del terreno desde otro dispositivo y la apertura de la ficha.

## 13. Dependencias de la máquina original

Ejecutar los comandos desde la raíz del repositorio. Las rutas absolutas de evidencias históricas corresponden al equipo de origen. Para otra PC usar el [manual de instalación](docs/INSTALLATION.md).

- `scripts/start-t020.ps1` requiere Windows, `node.exe`, `storage/private/t020-chain.json`, `.cache/phase6/server.env`, `.cache/phase6/recovered.json` y datadir anterior. `scripts/start-sepolia-mysql.ps1` espera `.cache/mysql-8.4.13/mysql-8.4.13-winx64` y `storage/private/mysql-sepolia/data/mysql.ibd`. Ambos son reinicios de instalaciones existentes.
- Rehacer rutas de manifiesto, almacenamiento y PEM, revisar puertos, PATH y certificados del sistema. `.npmrc` apunta a `./.cache/npm`. Las pruebas importan `.cache/browser/node_modules/playwright-core/index.mjs` y buscan Chrome instalado. No trasladar cachés, certificados de confianza ni credenciales del equipo original.
- Coordinar con los custodios de las autoridades existentes.
