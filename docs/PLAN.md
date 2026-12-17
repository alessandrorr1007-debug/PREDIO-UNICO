# Plan de trabajo de PredioÚnico

**Versión 0.3 · 15 de diciembre de 2026 · Fase 7**

## 1. Base y alcance

La Constitución v0.2 y la Especificación Funcional aprobada gobiernan este plan. El plan se elaboró sobre la Especificación v0.1. La v0.2 incorpora la reserva autorizada en la sección 3.3. El documento académico del Grupo 02 fundamenta la revisión simulada, el depósito, la devolución y el pasaporte. Los ejercicios `000278309_JVL-main` aportan permisos, eventos y OpenZeppelin ERC-721. BALLENITAWEB, PARTE 8, aporta el patrón de lectura RPC, firma con MetaMask, espera de recibo, consulta de eventos y enlaces a Etherscan.

El MVP cubre RF-001 a RF-018. RF-019 y RF-020 se evaluarán después de verificar la venta y la devolución. Se emplearán datos ficticios y ETH de Sepolia. La transferencia del NFT carece de efecto inmobiliario legal. El trabajo se realizará en VS Code dentro de `D:\a UPAO\PREDIO UNICO`, sin Remix IDE, React, Angular ni Docker. Este documento describe la implementación futura. La etapa de TAREAS requiere aprobación humana.

## 2. Arquitectura y despliegue

Una aplicación Express sirve las páginas estáticas y una API REST del mismo origen. MySQL guarda expedientes, sesiones y proyecciones. Un único sincronizador Node, inicialmente en el mismo proceso, procesa la cadena sin bloquear solicitudes HTTP. MetaMask firma y envía transacciones del usuario. El servidor solo emite autorizaciones tipadas limitadas y realiza lecturas por RPC. Esta arquitectura permite reproducir la demostración en Windows con un proceso y el MySQL existente.

```mermaid
flowchart LR
  UI["HTML CSS JS y Ethers 6"] -->|HTTPS REST| API["Express y servicios"]
  UI -->|EIP-1193| MM["MetaMask"]
  UI -->|Enlaces públicos| EX["Etherscan Sepolia"]
  API -->|SQL parametrizado| DB["MySQL"]
  API -->|Lectura autorizada| FILES["PDF privados"]
  API --> SYNC["Sincronizador y verificador"]
  SYNC -->|JSON-RPC lectura| RPC["Alchemy y respaldo PublicNode"]
  RPC --> NET["Ethereum Sepolia"]
  MM -->|Transacciones firmadas| NET
  NET --> MARKET["PredioMarketplace"]
  NET --> NFT["PredioNFT"]
  MARKET -->|Transferencia autorizada| NFT
```

```mermaid
flowchart TB
  subgraph Clients["Dispositivos de prueba"]
    Browser["Navegador y MetaMask"]
  end
  subgraph Host["Windows y carpeta del proyecto"]
    Edge["Entrada HTTPS para demostración remota"]
    App["Node 24 y Express · puerto local configurable"]
    SQL["MySQL 8.4.13 · 127.0.0.1:3306 · inicio manual"]
    Disk["storage/private · permisos del usuario de servicio"]
    HH["Hardhat · red local aislada"]
  end
  subgraph Internet["Servicios públicos de prueba"]
    Alchemy["Alchemy Sepolia"]
    Public["PublicNode Sepolia"]
    Sepolia["Sepolia · contratos verificados"]
    Explorer["Etherscan Sepolia"]
  end
  Browser --> Edge --> App
  App --> SQL
  App --> Disk
  App --> Alchemy --> Sepolia
  App --> Public --> Sepolia
  Browser --> Sepolia
  Browser --> Explorer
  HH -. pruebas locales .-> App
```

En localhost se accede directamente a Express. Para escanear QR desde otro dispositivo se configurará un origen HTTPS accesible mediante infraestructura académica autorizada. Se reservará una URL estable antes de desplegar el NFT, ya que formará parte de sus metadatos. Si no existe un origen apto, la demostración local puede verificar el QR en el equipo y la aceptación multidispositivo seguirá pendiente. MySQL y el almacenamiento privado quedan en loopback o fuera del árbol servido y se mantendrá la configuración existente.

**En cadena.** Direcciones de prueba, referencias opacas, token, aprobaciones y generación del validador, términos de venta, estados, créditos y eventos. La URI apunta a metadatos públicos. **Fuera de cadena.** Cuentas, vínculo cuenta-billetera, códigos, documentos, expedientes, decisiones y auditoría, ofertas y solicitudes previas al acuerdo, sesiones y proyecciones reconciliables. Un acuerdo confirmado en Sepolia prevalece sobre su copia operativa, incluido cuando se recibe por un canal distinto de la interfaz.

### Versiones propuestas

- Node.js **24.14.1 LTS** y npm **11.11.0**, disponibles en el equipo. Hardhat **3.24.0** y toolbox Mocha/Ethers **4.0.0**, cuyo manifiesto admite Hardhat ^3.8 y Ethers ^6.14. Se usarán JavaScript ESM y lockfile. Los pares y transitivos se resolverán y comprobarán en la fase 1, incluidos Mocha 12 y Chai dentro del rango del toolbox. [Node](https://nodejs.org/en/blog/release/v24.14.1) · [Soporte de Node en Hardhat](https://hardhat.org/docs/reference/nodejs-support) · [Toolbox](https://hardhat.org/docs/plugins/hardhat-toolbox-mocha-ethers) · [Manifiesto npm](https://registry.npmjs.org/@nomicfoundation/hardhat-toolbox-mocha-ethers/4.0.0)
- Solidity **0.8.34**, OpenZeppelin Contracts **5.6.1**, Ethers.js **6.17.0**. Se fijará `evmVersion: prague` y optimizador con 200 ejecuciones inicialmente. Se verificará el mismo perfil en despliegue y explorador. [Solidity](https://github.com/argotorg/solidity/releases/tag/v0.8.34) · [OpenZeppelin](https://github.com/OpenZeppelin/openzeppelin-contracts/releases/tag/v5.6.1) · [Ethers](https://docs.ethers.org/v6/)
- Express **5.3.0**, `mysql2` **3.26.1**, Multer **2.5.0** y `qrcode` **1.5.4**. MySQL Server **8.4.13** existente. Scrypt, HMAC, aleatoriedad segura y pruebas de backend usarán bibliotecas estándar de Node. Las versiones declaradas y los requisitos del runtime se contrastaron con npm. La compatibilidad ejecutada queda para fase 1. [Express](https://registry.npmjs.org/express/5.3.0) · [MySQL2](https://registry.npmjs.org/mysql2/3.26.1) · [MySQL 8.4](https://dev.mysql.com/doc/refman/8.4/en/) · [Multer](https://expressjs.com/en/resources/middleware/multer/) · [QR](https://registry.npmjs.org/qrcode/1.5.4)
- HTML, CSS y módulos JavaScript sin framework. MetaMask se integra por detección de proveedor EIP-1193 y Ethers, usando el navegador instalado. [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193) · [Ethers](https://docs.ethers.org/v6/)

### Estructura definitiva prevista

```text
PREDIO UNICO/
  docs/                    Constitución, especificación, plan, tareas y demostración
  contracts/               PredioNFT.sol y PredioMarketplace.sol
  scripts/                 Despliegue, configuración inicial y exportación ABI
  deployments/             Manifiestos públicos por red
  frontend/                pages/, css/, js/, assets/
  backend/                 routes/, controllers/, services/, repositories/, middleware/, chain/
  database/migrations/     SQL numerado e historial de migraciones
  storage/private/         PDF temporales y definitivos, excluidos de Git
  test/                    contracts/, integration/, api/, fixtures/
  hardhat.config.js        package.json, package-lock.json, .env.example, .gitignore, README.md
```

Los ABI y manifiestos públicos incluyen red, direcciones, bloque y hash de despliegue y referencia al perfil de compilación. Se servirán archivos públicos mediante rutas explícitas y se excluirán secretos, cachés, documentos y volcados.

## 3. Contratos inteligentes

### 3.1 PredioNFT

- **Herencia e interfaces:** OpenZeppelin `ERC721`, `AccessControlDefaultAdminRules`, `EIP712` y `ReentrancyGuard`. El marketplace consume `IERC721` y la interfaz estrecha de transferencia del proyecto. Combinar `supportsInterface` de las bases. Sin proxy ni quema en el MVP.
- **Estado:** `nextTokenId` desde 1, `marketplace` enlazado una sola vez, firmante de constancias y origen de metadatos fijados en constructor. `Validator { bool active; uint64 epoch; }` por dirección. `Approval { bytes32 versionRef; address recipient; address validator; uint64 epoch; ApprovalState state; }` por `bytes32 propertyKey`. `ApprovalState { None, Approved, Invalidated, Minted }`. Mappings `tokenByProperty`, `propertyByToken` y `usedAttestations`.
- **Identidad:** `propertyKey` se deriva de la identidad canónica mediante HMAC y se fija en MySQL en la primera aprobación. `versionRef` es una referencia opaca diferente para cada revisión y no cambia la clave permanente. Una versión sustituida jamás habilita un segundo token. El contrato valida unicidad por clave, mientras que el servidor serializa la resolución de alias y emite constancias EIP-712 para impedir que un validador elija claves arbitrarias. La clave de constancias carece de permisos de validar, emitir, vender o retirar.
- **Permisos y modificadores:** administración limitada a alta y revocación de revisores y configuración inicial. `onlyActiveValidator` y `onlyMarketplace`. `nonReentrant` en emisión. Validadores en un registro propio para que el rol base carezca de rutas alternativas que omitan su generación. Cada cambio efectivo de alta o revocación incrementa `epoch`. Una aprobación exige que su autor siga activo con el mismo `epoch`, incluso si la emisión la ejecuta otro validador.
- **Funciones:** `bindMarketplace(address market)` solo una vez por autoridad inicial y con verificación del código y NFT objetivo. `setValidator(address account, bool active)` por gobierno. `approveProperty(bytes32 propertyKey, bytes32 versionRef, address recipient, uint64 epoch, uint64 sigExpiry, bytes32 nonce, bytes signature)` valida firmante, dominio, remitente, generación, plazo y nonce. `invalidateApproval(bytes32 propertyKey, bytes32 versionRef)` por autor activo de la aprobación o gobierno, exclusivamente antes de emitir. `mintProperty(bytes32 propertyKey, bytes32 versionRef, address recipient)` requiere validador activo, constancia vigente y coincidencias exactas. `marketTransfer(address from, address to, uint256 tokenId)` solo marketplace, con titularidad y receptor comprobados. `ownerOf`, `tokenURI`, `getApproval`, `tokenByProperty` y `validatorStatus` son lecturas.
- **Restricción de transferencia:** el gancho `_update` bloquea traslados entre titulares desde cualquier ruta ajena al marketplace. Las vías directas y por operador también fallan en pruebas. La aceptación firmada en el marketplace autoriza esa venta específica, sin aprobaciones globales de operador. El único punto de llamada de `marketTransfer` es la liquidación válida.
- **Eventos:** `MarketplaceBound`, `ValidatorChanged(account,active,epoch)`, `PropertyApproved(propertyKey,versionRef,recipient,validator,epoch)`, `ApprovalInvalidated`, `PropertyMinted(propertyKey,versionRef,tokenId,recipient)` y `Transfer` de ERC-721.
- **Transiciones:** ausente o invalidada a aprobada con nueva constancia. Aprobada a invalidada o emitida. Una revocación invalida lógicamente la generación anterior sin recorrer mappings. El estado emitido es terminal para la identidad. Antes de `_safeMint` se reserva la identidad y se registra el estado. Una reversión del receptor restaura toda la operación.

### 3.2 PredioMarketplace

- **Herencia e interfaces:** `AccessControlDefaultAdminRules`, `EIP712` y `ReentrancyGuard`; interfaz NFT con `ownerOf` y `marketTransfer`. NFT y firmante de permisos de aceptación fijos. Gobierno limitado al plazo para acuerdos futuros. Sin actualización, extracción de saldo general ni rescate administrativo de activos.
- **Estado:** `defaultDuration` de 86 400 segundos, límites propuestos de 1 a 168 horas y `nextAgreementId` desde 1. `Agreement { tokenId, seller, buyer, priceWei, expiresAt, requestRef, state }`. `SaleState { None, AwaitingDeposit, Funded, Settled, Cancelled, Expired }`. Mappings `agreements`, `activeByToken`, `consumedAcceptance` y `claimableWei`.
- **Funciones:** `setDuration(uint64 seconds)` por gobierno dentro del rango. `accept(Acceptance terms, bytes signature)` por la billetera titular, donde `Acceptance` fija token, vendedor, comprador, precio, referencia opaca de solicitud, revisión de oferta, nonce y expiración de cinco minutos. Comprueba firma EIP-712 del servidor, identidad del vendedor, comprador distinto y distinto de cero, precio positivo, nonce y cupo por NFT. `deposit(uint256 agreementId)` payable por comprador, importe exacto y antes del límite. `settle(uint256 agreementId)` por una parte, financiado y vigente. `cancel(uint256 agreementId)` por una parte, vigente y sin depósito. `expire(uint256 agreementId)` por cualquier cuenta al alcanzar el límite. `withdraw(uint256 amountWei)` retira solo el crédito de `msg.sender` hacia esa misma dirección. Lecturas `getAgreement`, `activeByToken`, `claimableWei` y `defaultDuration`.
- **Modificadores y validaciones:** `onlyParty`, `beforeDeadline` y `nonReentrant` en rutas que interactúan con receptores externos. La expiración se valida con tiempo del bloque. Depósito cambia a financiado. Liquidación actualiza estado, libera reserva y acredita antes de la transferencia NFT, con rollback completo si falla. Cancelación cierra sin crédito. Cierre tras vencimiento acredita al comprador si hubo depósito. Retiro reduce el crédito antes de enviar ETH y revierte íntegramente si falla. La asignación se comprueba por eventos y la contabilidad nunca distribuye ETH ajeno ni excedente.
- **Eventos:** `DurationChanged`, `AgreementAccepted`, `DepositReceived`, `AgreementSettled`, `AgreementCancelled`, `AgreementExpired`, `CreditAccrued` y `CreditWithdrawn`. Eventos indexan acuerdo y token o participante según consulta. La venta produce el evento propio más `Transfer` del NFT dentro del mismo recibo.
- **Gas y pruebas:** estimaciones preliminares de planificación, sin medición, de 70–160 mil gas para registrar aprobación o aceptar, 90–220 mil para emitir o liquidar y 35–110 mil para depósito, cierre o retiro. OpenZeppelin, número de escrituras y receptor afectan el valor. Se medirán recibos y `estimateGas` localmente con primer uso y reutilización. Se priorizan tamaño fijo, referencias `bytes32`, eventos para historial y ausencia de listas en cadena. No se usará compresión que dificulte revisar la contabilidad. Verificar permisos y generaciones, llamadas simultáneas, fallos del receptor, créditos y conservación de fondos. [ERC-721 de OpenZeppelin](https://docs.openzeppelin.com/contracts/5.x/api/token/erc721) · [EIP-712](https://eips.ethereum.org/EIPS/eip-712)

### 3.3 Aceptación concurrente y punto que requiere confirmación

Retirar, cambiar precio, cerrar oferta y solicitar permiso de aceptación toman el mismo bloqueo transaccional por oferta. Si retirar o editar gana, el backend no firma la revisión obsoleta. Si el permiso se firma primero, la oferta y la solicitud elegida quedan reservadas durante una ventana de hasta cinco minutos de tiempo de bloque. Se rechazan temporalmente la retirada de esa solicitud y el cambio de precio o cierre de esa oferta, con explicación y vencimiento visible. Se conservan los términos exactos y no se emite otro permiso en la ventana. El contrato consume el nonce y rechaza el permiso vencido, repetido o con términos distintos.

La reserva se resuelve con aceptación canónica o con un bloque canónico cuyo tiempo alcanza el límite del permiso. Se mantiene si el RPC no permite verificarlo. Una reorganización rearma o corrige la reserva según sus eventos y el plazo. Una transacción firmada puede seguir propagándose aunque se cierre el navegador. Por eso un temporizador local o un rechazo informado por el cliente no basta para liberar la reserva.

**Decisión aprobada el 6 de diciembre de 2026.** El humano autorizó expresamente la reserva y sus condiciones de seguridad. SPECIFICATION.md v0.2, RN-007 y RN-014, registra los términos vinculados al permiso, su vencimiento exclusivo, el uso único, la autorización del vendedor en MetaMask y la reconciliación obligatoria previa a liberar una reserva. El plazo del permiso es de hasta 300 segundos desde el tiempo de bloque canónico de referencia. La conformidad se verifica en los criterios CA-08, CA-09 y CA-20 a CA-23.

## 4. Modelo de datos

MySQL InnoDB, UTC, `utf8mb4`. PK internas `BIGINT UNSIGNED`, UUID públicos `BINARY(16)`, direcciones `BINARY(20)`, hashes y uint256 `BINARY(32)` en orden de bytes de red. Los importes se reciben y devuelven como cadenas decimales y se calculan con BigInt. `DECIMAL(65,0)` no cubre toda la amplitud de uint256.

```mermaid
erDiagram
  USUARIOS ||--o{ SESIONES : inicia
  USUARIOS ||--o{ DESAFIOS : firma
  USUARIOS ||--o| COMMERCIAL_PROFILES : perfil
  USUARIOS ||--o{ PREDIOS : presenta
  PREDIOS ||--o{ IDENTIFICADORES : distingue
  PREDIOS ||--o{ EXPEDIENTES : versiona
  EXPEDIENTES ||--o{ DOCUMENTOS : contiene
  EXPEDIENTES ||--o{ REVISIONES : recibe
  PREDIOS ||--o| NFTS : representa
  NFTS ||--o{ OFERTAS : publica
  OFERTAS ||--o{ SOLICITUDES : recibe
  SOLICITUDES ||--o{ PERMISOS_ACEPTACION : autoriza
  SOLICITUDES ||--o| ACUERDOS : origina
  BLOQUES ||--o{ EVENTOS : contiene
  TRANSACCIONES ||--o{ EVENTOS : acredita
  USUARIOS o|--o{ AUDITORIA : ejecuta
```

- **Identidad y acceso.** `usuarios(id PK, email VARCHAR(254) UQ, password_hash VARCHAR(255), wallet BINARY(20) UQ nullable, estado, created_at)`. `commercial_profiles(user_id PK y FK a users.id, profile ENUM buyer o seller)`. `sesiones(id_hash BINARY(32) PK, usuario_id FK, expira DATETIME(6), revocada DATETIME(6))`. `desafios(nonce_hash BINARY(32) PK, usuario_id FK, wallet, propósito, chain_id, expira, consumido)`. Índices de expiración y usuario.
- **Predios y revisión.** `predios(id PK, public_id UUID UQ, solicitante_id FK, property_key BINARY(32) UQ nullable, created_at)`. `identificadores(id PK, predio_id FK, tipo, autoridad, jurisdiccion, codigo_privado VARCHAR(128), lookup_hmac BINARY(32) UQ, es_principal, estado)`. `expedientes(id PK, predio_id FK, version INT, version_ref BINARY(32) UQ, estado, titulo VARCHAR(120), resumen VARCHAR(1000), area DECIMAL(12,2), zona VARCHAR(80), destinatario, validador_id FK nullable, UQ(predio_id,version))`. `documentos(id PK, expediente_id FK, storage_key UUID UQ, bytes INT UNSIGNED, mime VARCHAR(64), estado, created_at)`. `revisiones(id PK, expediente_id FK, actor_id FK, decisión, motivo VARCHAR(1000), fecha)`. Índices por estado, revisor y fecha.
- **Catálogo.** `nfts(id PK, predio_id FK UQ, chain_id BIGINT UNSIGNED, contrato, token_id UINT256, titular, estado, UQ(chain_id,contrato,token_id))`. `ofertas(id PK, nft_id FK, vendedor_id FK, revision INT, precio_wei UINT256, estado, created_at)`. Índices por catálogo y NFT. Una clave única computada anulable controla una oferta abierta por NFT. `solicitudes(id PK, public_ref BINARY(32) UQ, oferta_id FK, revision, comprador_id FK, wallet_comprador, estado, UQ(oferta_id,revision,comprador_id))`. `permisos_aceptacion(nonce BINARY(32) PK, solicitud_id FK, oferta_id FK, expira_epoch BIGINT UNSIGNED, estado)`, con índice por oferta y expiración. Bloqueos de fila y una restricción única para la reserva vigente.
- **Ventas y créditos.** `acuerdos(id PK, chain_id, contrato, acuerdo_externo UINT256, solicitud_id FK nullable UQ, nft_id FK, seller, buyer, price_wei UINT256, expires_epoch, estado, UQ(chain_id,contrato,acuerdo_externo))`. Índices por NFT, vendedor/comprador y estado. `creditos(chain_id, contrato, wallet, saldo_wei UINT256, PK compuesta)` es proyección del saldo por billetera. Un acuerdo canónico sin solicitud local se conserva para diagnóstico y se vincula al NFT; no se inventa un expediente o una solicitud.
- **Cadena.** `bloques(chain_id, hash BINARY(32), altura, parent_hash, canonico, PK(chain_id,hash))`, índice por altura y unicidad computada de altura canónica. `transacciones(chain_id, tx_hash, block_hash nullable, estado, updated_at, PK(chain_id,tx_hash))`. `eventos(chain_id, tx_hash, log_index INT UNSIGNED, block_hash, contrato, tipo, payload JSON, estado, PK(chain_id,tx_hash,log_index))`, FKs a transacción y bloque, índice por bloque y contrato. `cursores(chain_id, conjunto VARCHAR(64), altura, block_hash, PK compuesta)`. Eventos huérfanos se archivan como evidencia de reconciliación antes de sustituir una inclusión. La vista pública consulta solo eventos canónicos.
- **Auditoría y migraciones.** `auditoria(id PK, actor_id FK nullable, accion VARCHAR(64), entidad VARCHAR(64), entidad_ref VARCHAR(100), resultado VARCHAR(32), fecha DATETIME(6), detalle JSON saneado)`. Índices actor/fecha y entidad/fecha. `schema_migrations(version PK, checksum BINARY(32), aplicada DATETIME(6))`. Migraciones numeradas de identidad y sesiones, expedientes, mercado y cadena. Usuario de migración independiente, con DDL del esquema. Usuario `prediounico_app` limitado a operaciones necesarias por tabla, sin DDL, permisos globales ni root. Auditoría solo admite inserción y lectura por los caminos autorizados.
- **Documentos y códigos.** PDF hasta 10 MiB, máximo cinco por versión. Comprobar firma del formato, longitud y acceso, generar nombre aleatorio, entregar como adjunto con `nosniff`. Guardar temporales y definitivos dentro de `storage/private`, marcando `PENDING → READY` tras escritura y renombre; limpiar huérfanos tras fallos. Conservar hasta el cierre del curso más 30 días, sujeto a la política académica. Definir dos autoridades ficticias con códigos `REG-00000000` y `CAT-00000000`, jurisdicción ficticia de un catálogo cerrado. Conservar separadores y ceros, normalizar según RN-005 y respaldar el secreto HMAC antes de emitir. Los códigos se mantienen fuera de logs y rutas públicas.

## 5. API y sincronización

**Capas Express.** Rutas declaran método y validación. Controladores traducen HTTP. Servicios aplican permisos, estados, concurrencia y auditoría. Repositorios administran SQL preparado y transacciones. Servicios `chain` validan contratos, emiten constancias limitadas y sincronizan. Middleware de sesión, rol, titularidad, CSRF y origen, límites de intentos, validación, carga y errores. Sesión opaca con cookie `HttpOnly`, `SameSite=Lax` y `Secure` en HTTPS, token almacenado en hash y rotado al autenticar. Contraseñas con scrypt, sal única y comparación de tiempo constante. Respuesta de error `{ error: { code, message, requestId } }`. Usar 400, 401, 403, 404, 409, 413, 429 y 503 según validación, permisos, conflicto o degradación.

### Contrato REST propuesto

Prefijo `/api/v1`. Las listas usan cursor cuando corresponda. Los cambios confirmados en cadena no se simulan por SQL.

- **Cuenta y wallet.** `POST /auth/register` recibe correo, contraseña y un único campo role con valor buyer o seller. Devuelve 201 con identificador. Una cuenta antigua sin clasificación usa POST /auth/profile una sola vez. `POST /auth/login` devuelve resumen y cookie. `POST /auth/logout` devuelve 204. `GET /me` devuelve sesión, rol efectivo y billetera propia. `POST /wallet/challenges` recibe dirección, red y propósito, y devuelve desafío con expiración. `POST /wallet/link` recibe desafío y firma. `POST /wallet/change` recibe desafíos y firmas de ambas direcciones más reautenticación. Se reevalúan impedimentos antes de consumir ambos nonces y cambiar la dirección.
- **Predios.** `GET /properties/mine` lista expedientes propios y titularidad. `POST /properties` recibe identificadores y ficha y devuelve 201. `GET /properties/:id` devuelve detalle autorizado. `PATCH /properties/:id/draft` actualiza un borrador con versión esperada. `POST /properties/:id/documents` recibe PDF multipart. `GET /documents/:id` descarga autorizada. `POST /properties/:id/submit` valida y devuelve estado de revisión. `POST /properties/:id/revise` habilita subsanación.
- **Validación.** `GET /review/queue` devuelve asignaciones. `POST /review/:id/decision` recibe versión, resultado y motivo. `POST /review/:id/approval-permit` devuelve datos tipados y constancia del servidor para que el validador firme la transacción en MetaMask. La emisión usa la versión aprobada y la dirección verificada. Una sustitución requiere la invalidación canónica previa.
- **Ofertas y solicitudes.** `GET /listings` y `GET /listings/:id` entregan catálogo público. `POST /listings` recibe token y precio. `PATCH /listings/:id` recibe precio y revisión esperada. `DELETE /listings/:id` cierra la oferta disponible. `POST /listings/:id/requests` recibe revisión, 201. `GET /requests/mine` lista compras y solicitudes para vender. `POST /requests/:id/withdraw` y `POST /requests/:id/reject` devuelven estado. `POST /requests/:id/acceptance-permit` devuelve términos exactos, firma y expiración, o 409 con causa y reserva.
- **Acuerdos y cadena.** `GET /agreements/:id` devuelve a las partes términos, crédito y acciones habilitadas. `POST /transactions` recibe hash y contexto esperado, devuelve 202. `GET /transactions/:hash` devuelve estado y referencia verificable para el usuario autorizado. Aceptar, depositar, liquidar, cancelar, cerrar y retirar se envían desde MetaMask al contrato.
- **Pasaporte.** `GET /passports/:id`, `GET /passports/:id/history` y `GET /passports/:id/qr` entregan ficha, historial y QR público. `GET /metadata/:tokenId` entrega metadatos ERC-721 permitidos. Respuestas incluyen aviso de desfase si corresponde. La ficha /pasaporte/:chainId/:contract/:id tiene un acceso breve /pasaporte/:id. El QR usa el origen configurado. La página lee la proyección canónica y vuelve a consultarla cada 15 segundos mientras está visible. Los enlaces a Etherscan requieren chainId 11155111. El escaneo externo se validó en iPhone mediante HTTPS temporal. Se requiere un origen estable antes de fijar la URI pública de Sepolia.
- **Administración.** `GET /admin/users`, `PATCH /admin/users/:id/status`, `POST /admin/reviews/:id/assignment`, `GET /admin/validators`, `POST /admin/validators`, `GET /admin/audit` y `GET /admin/sync`. Alta/revocación de validador y cambio de plazo se firman con MetaMask y se auditan contra los eventos. Los registros sanitizados evitan contraseñas, documentos, URLs con credenciales y firmas.

**Worker.** Sondeo inicial cada 12 segundos, un trabajo a la vez, lotes de hasta 500 bloques con reducción al fallar por límite. Procesar solo red y contratos del manifiesto. Validar recibo, éxito, bloque e identidad de cada evento y ordenar por número de bloque, índice de transacción y log. Tomar bloqueo de cursor y aplicar cursor, eventos y vistas en la misma transacción SQL. Confirmar con la primera inclusión canónica. Casos fallidos y reemplazos se verifican sin acreditar fondos a partir del hash del cliente.

**Reconciliación y proveedores.** Verificar hash del cursor aunque no existan eventos nuevos. Ante divergencia buscar ancestro común, retirar efectos huérfanos y reconstruir proyecciones derivadas a partir de eventos canónicos, hasta el bloque de despliegue si es necesario. Las revisiones y solicitudes conservan su historial local y recalculan efectos de la relación con la cadena. Consultar Alchemy primero y usar `https://ethereum-sepolia-rpc.publicnode.com` como respaldo propuesto por la referencia. Verificar `chainId=11155111`, continuidad y soporte de recibos y logs. Si un respaldo está retrasado o ambos discrepan, no tratar el retraso como reorganización. Suspender acciones nuevas dependientes, conservar la última vista verificada y reintentar con espera progresiva. El respaldo, la capacidad y la recuperación se validarán antes de la demostración. [Alchemy](https://www.alchemy.com/docs/reference/ethereum-api-quickstart) · [PublicNode](https://ethereum.publicnode.com/)

## 6. Diseño conceptual de la aplicación

**Identidad.** PredioÚnico usa verde oscuro `#0C352E` para navegación, verde bosque `#11634C` para acciones, gris claro `#F4F7F4` para el fondo y verde lima `#D4F5BE` para la sección activa y tonos ámbar y rojo acompañados de texto para alertas. Titulares con Georgia y cuerpo con una pila de sistema de buena legibilidad. Fotografías de terrenos ficticios en el catálogo y el inicio, con licencia comprobada y sin coordenadas sensibles. El pasaporte prioriza datos públicos, QR y evidencia. Se probará contraste y foco antes de cerrar la interfaz.

**Componentes.** Cabecera, menú móvil, tarjetas de predio, filtros, ficha de precio y disponibilidad, formularios por secciones, línea de estados, avisos accesibles, confirmación previa a firma, recibo, historial cronológico y enlaces a Etherscan. Las tarjetas y formularios se apilan en móvil. A 360 y 1280 px las acciones principales son visibles y operables con teclado.

- **Inicio y marketplace.** Propuesta inmobiliaria de prueba, enlace a Explorar y acceso. Catálogo con fotografías, zona ficticia, precio de prueba y estado. Vista de ficha con pasaporte y solicitud de compra.
- **Paneles.** El comprador explora, solicita, consulta acuerdos y propiedades adquiridas y gestiona su billetera. El vendedor registra predios, administra expedientes y publicaciones, responde solicitudes y consulta ventas, créditos y billetera. El resumen muestra actividad propia. Inicio y El proyecto se reservan a visitantes. En móvil el menú lateral se convierte en un menú desplegable.
- **Registro, acceso y billetera.** Selección obligatoria de perfil, errores de campo y errores de inicio genéricos. La pantalla de billetera muestra dirección, red configurada y acción para vincular, cambiar o corregir red.
- **Mis predios y registro.** Portafolio con etapas, observaciones y próximos pasos. Formulario de identidad, ficha pública y documentos privados con revisión previa. Gestión de precio, publicación y solicitudes según estado.
- **Mis compras.** Solicitudes y acuerdos con monto, cuenta firmante, vencimiento, depósito, liquidación, cierre y retiro según la acción permitida. La reserva por firma explica el bloqueo y muestra vigencia.
- **Validador y administrador.** Bandeja de revisión y expediente privado según asignación. Panel administrativo separado para cuentas, asignaciones, rol de validador, plazo, auditoría y salud del sincronizador.
- **Pasaporte e historial.** URL pública estable, QR, contrato, token y línea de eventos. Identidad personal y documentos permanecen privados. Estado degradado visible sin borrar evidencias previas.
- **Web3 y mensajes.** Como en la PARTE 8, usar lectura RPC y `BrowserProvider` para conectar mediante `eth_requestAccounts`, obtener firmante y enviar. Verificar cadena y dirección antes de cada firma, atender `accountsChanged` y `chainChanged`, esperar recibo y contrastar con la API. Diferenciar carga, firma rechazada, red incorrecta, transacción enviada, confirmación, fallo y reorganización. Nunca mostrar como éxito solo porque MetaMask devolvió un hash.

## 7. Fases incrementales

1. **Configuración y Hardhat.** Depende de TAREAS aprobadas. Entrega estructura, control de versiones local en la etapa autorizada, dependencias fijadas, perfil local y configuración de entorno documentada. Cierra con verificación de versiones y compilador reproducibles. RNF-005.
2. **PredioNFT.** Depende de 1. Entrega contrato y pruebas de emisión y permisos. Cierra con destinatario exacto, unicidad, generación revocada y rechazo de transferencia directa. RF-003, RF-006, RF-007 · CA-04, CA-05, CA-15.
3. **PredioMarketplace.** Depende de 2. Entrega acuerdos, cancelación, expiración, liquidación y créditos. Cierra con pruebas de tiempo, concurrencia, saldos y retiros. RF-010 a RF-014 · CA-08 a CA-12, CA-17.
4. **Integración blockchain local.** Depende de 2 y 3. Entrega manifiesto local, enlace irreversible y flujos cruzados. Cierra cuando los recorridos venta y devolución se reproducen y los eventos admiten reconciliación. RF-007, RF-011 a RF-014, RF-018 · CA-05, CA-09 a CA-12, CA-16.
5. **Base de datos y backend.** Depende del ABI estable de 4. Entrega esquema, migraciones, usuarios SQL limitados, documentos privados, REST y sincronizador. Cierra con pruebas de acceso, bloqueo de oferta, deduplicación y reconciliación. RF-001 a RF-011, RF-017 y RF-018 · CA-01 a CA-09, CA-15 a CA-17.
6. **Frontend y MetaMask.** Depende de 4 y 5. Entrega navegación por rol y recorrido completo local. Cierra al completar venta y devolución con cuentas distintas en escritorio con MetaMask nativo y verificar adaptación móvil, red incorrecta, cambio de cuenta, rechazo de firma y estados de transacción. La prueba nativa de MetaMask Mobile queda como mejora futura. RF-001 a RF-014 y RF-017 · CA-01 a CA-12, CA-15, CA-17 · RNF-004.
7. **Pasaporte, QR e historial.** Depende de 5 y 6. Entrega ficha, metadatos, QR y referencias verificables. Cierra con acceso anónimo y ausencia de campos privados. RF-015 y RF-016 · CA-13 y CA-14. RF-019 y RF-020 solo tras cerrar el núcleo.
8. **Pruebas integrales y Sepolia.** Depende de 1 a 7 y de contar con cuentas de prueba, RPC, ETH de Sepolia y origen de metadatos. Entrega contratos verificados, manifiesto y evidencias. Cierra con una venta, una devolución, historial y controles negativos comprobados. RF-001 a RF-018 · CA-01 a CA-17 · RNF-001 a RNF-005.
9. **Documentación y demostración.** Depende de 8. Entrega guía de ejecución, datos ficticios, guion, evidencias y trazabilidad. Cierra con reproducción por otro integrante, decisiones pendientes registradas y evidencia para la validación humana. RF-001 a RF-018 y RNF obligatorios.

## 8. Pruebas y trazabilidad

- **NFT unitarias:** constancia expirada o alterada, permisos, identidad y versión, revocación y nueva alta, segundo intento concurrente, destinatario inválido y bloqueo directo u operador. RF-003, RF-006 y RF-007 · CA-04, CA-05, CA-15.
- **Marketplace unitarias e integración:** nonce y firma, doble aceptación, cancelación antes de depósito, importe y remitente incorrectos, depósito y liquidación exactamente en el límite, vencida con y sin fondos, devolución, segundo retiro, receptor que rechaza y protección de reentrada. Comprobar que el contrato admin carece de facultad de apropiación. RF-010 a RF-014, RF-017 · CA-08 a CA-12, CA-15, CA-17.
- **API, MySQL y privacidad:** sesiones, CSRF, desafío único, cambio de wallet con obligaciones, carga PDF, permisos cruzados, transiciones de versiones, HMAC de alias, concurrencia de retirada/precio frente a firma, reinicio y permisos del usuario SQL. RF-001 a RF-011, RF-017 · CA-01 a CA-09, CA-15 · RNF-001 y RNF-002.
- **Worker:** eventos duplicados, recibo de otro contrato, cambios de índice en reorganización, desacuerdo RPC, respaldo retrasado, interrupción tras escribir y reinicio con cursor consistente. Simular bifurcación local o fixtures de RPC y verificar estado, créditos e historial canónico. RF-016 y RF-018 · CA-14, CA-16 · RNF-003 y RNF-005.
- **Interfaz y MetaMask:** MetaMask nativo en escritorio, interfaz adaptable en móvil, teclado, cambio de red y cuenta, firma rechazada, demora, confirmación, fallo y reorganización. Pasaporte anónimo por QR, sin campos privados. RF-001 a RF-017 · CA-01 a CA-15 y CA-17 · RNF-004. Mejoras aprobadas se cubren con CA-18 y CA-19.
- **Demostración Sepolia:** dos acuerdos, uno liquidado con retiro del vendedor y otro vencido con devolución del comprador. Usar el plazo por defecto en la comprobación de configuración. Si se necesita una sesión breve, ajustar temporalmente el plazo para el segundo acuerdo de prueba, preservar el vencimiento de los existentes y volver al valor inicial. Registrar direcciones y hashes públicos de prueba. CA-09 a CA-17.

## 9. Despliegue futuro y dependencias

1. Comprobar runtime, iniciar MySQL manualmente cuando corresponda, provisionar usuarios de aplicación y migración, configurar secretos y verificar que los archivos públicos quedan separados.
2. Compilar con Hardhat, ejecutar pruebas en red simulada y repetir el flujo con un nodo local y dos cuentas de prueba. Usar artefactos del mismo perfil que se desplegará.
3. Confirmar Sepolia, disponer de ETH de prueba, configurar Alchemy y verificar el respaldo con lecturas. Desplegar NFT y marketplace, vincularlos una sola vez, comprobar roles y retener para el gobierno solo sus permisos previstos.
4. Exportar ABI y manifiesto sin secretos. Verificar ambos contratos con el plugin de Hardhat y Etherscan, usando compilador, optimización y argumentos reales. Los enlaces de transacción usarán el explorador de Sepolia y se cotejarán con recibos.
5. Ejecutar migraciones y levantar Express cuando corresponda a las fases autorizadas. Confirmar que frontend y backend usan el mismo manifiesto y que el sincronizador inicia en el bloque de despliegue.
6. Usar el repositorio existente cuando la etapa lo autorice. Antes de publicar, revisar diferencias, exclusiones y secretos. Los secretos de BD, Alchemy, Etherscan, HMAC, constancias y cuenta de despliegue van en variables de entorno separadas. Las claves de usuario permanecen en MetaMask. [Verificación con Hardhat](https://hardhat.org/docs/guides/smart-contract-verification) · [Etherscan](https://docs.etherscan.io/supported-chains) · [Repositorio PREDIO-UNICO](https://github.com/alessandrorr1007-debug/PREDIO-UNICO)

**Riesgos y dependencias principales.** El origen HTTPS estable, el acceso a cuentas financiadas de Sepolia y las cuotas RPC condicionan la demostración. Un secreto HMAC perdido dificulta reconocer aliases históricos. Una clave de constancias comprometida habilita permisos falsos dentro de su alcance, aunque no autoriza la emisión, venta o retiro por sí sola. Si pierde integridad durante el curso, el MVP detiene nuevas constancias y exige revisar el procedimiento de recuperación antes de reanudar. La pérdida de billetera no tiene recuperación custodial. Una confirmación puede revertirse y obliga a reconciliar. El cierre de la etapa depende de aprobar expresamente la ventana de reserva de la sección 3.3.

**Plan aprobado. La etapa de tareas antecede a toda implementación.**
