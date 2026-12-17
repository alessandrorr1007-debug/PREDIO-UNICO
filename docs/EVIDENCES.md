# Evidencias de PredioÚnico

**15 de diciembre de 2026.** [Fase 8 en curso](#fase-8-en-curso) · [Fase 7 cerrada](#cierre-de-la-fase-7) · [Fase 6 aprobada](#cierre-de-la-fase-6). Los registros anteriores son históricos.

**6 de diciembre de 2026 · Configuración local · T-001 a T-003**

## T-001 Git, estructura y archivos ignorados

- `git init --initial-branch=main` inicializó el repositorio vacío en `D:\a UPAO\PREDIO UNICO`. `git rev-parse --show-toplevel` devolvió esa carpeta.
- `git remote add origin https://github.com/alessandrorr1007-debug/PREDIO-UNICO.git` y `git remote -v` verificaron el remoto de lectura y publicación. `git ls-remote origin` terminó con código 0 y ninguna referencia. El estado final reportó `No commits yet on main`.
- Se crearon `contracts/`, `scripts/`, `deployments/`, `frontend/{pages,css,js,assets}/`, `backend/{routes,controllers,services,repositories,middleware,chain}/`, `database/migrations/`, `storage/private/` y `test/{contracts,integration,api,fixtures}/`. Las carpetas vacías existen en disco.
- `git check-ignore --no-index` reconoció `.env`, `.env.local`, `.env.test`, `.key/test.pem`, `storage/private/prueba.pdf`, `backups/prueba.sql`, `node_modules/demo`, `artifacts/demo` y `.cache/npm/test`. En una consulta separada, `.env.example` devolvió código 1, esperado para un archivo que Git debe poder incluir. La inspección de la plantilla confirmó que las variables sensibles están vacías.

## T-002 Runtime y dependencias

- `node --version` devolvió `v24.14.1`, `npm --version` devolvió `11.11.0` y `git --version` devolvió `2.54.0.windows.1`.
- `npm install` generó `package-lock.json`. `npm ci` reinstaló 289 paquetes y terminó con código 0. Se fijó la caché para ambas ejecuciones con `$env:npm_config_cache = Join-Path (Get-Location) '.cache/npm'`. La variable de entorno de la máquina tenía precedencia sobre la configuración de proyecto de npm antes de fijar el valor de sesión.
- `npm ls --depth=0` confirmó Hardhat 3.24.0, toolbox Mocha/Ethers 4.0.0, OpenZeppelin Contracts 5.6.1, Ethers 6.17.0, Express 5.3.0, Multer 2.5.0, MySQL2 3.26.1 y QRCode 1.5.4. La consulta de pares confirmó Mocha 12.0.3 y Chai 6.3.0. `npm run hardhat -- --version` devolvió `3.24.0`.
- La instalación informó obsolescencia de `inflight@1.0.6` y `glob@7.1.7`. La auditoría del árbol completo informó 21 hallazgos, 5 moderados y 16 altos. `npm audit --omit=dev --json` devolvió código 1 con dos entradas altas, `ethers` y `ws`. Se conservaron las versiones aprobadas. La mitigación y cualquier sustitución de versión se revisarán antes de exponer la aplicación.

## T-003 Compilador, Hardhat y RPC

- `npm run compile` descargó Solidity 0.8.34 y compiló una fuente temporal que importaba OpenZeppelin ERC-721. `npm run hardhat -- compile --build-profile production` también compiló con 0.8.34. La inspección de Build Info confirmó `prague`, optimizador habilitado y 200 ejecuciones.
- `npm run test:contracts` ejecutó una prueba Mocha temporal con Ethers, dos cuentas distintas, cadena 31337 y saldo simulado positivo. Resultado de una prueba aprobada. El aviso de obsolescencia de `network.connect()` se atendió cambiando la prueba a `network.create()`. `npm test` volvió a ejecutar la prueba y reportó `1 passing (1 mocha)`.
- `npm run node:local` inició JSON-RPC por HTTP y WebSocket. El sistema confirmó escucha en `127.0.0.1:8545`. Las consultas `eth_chainId`, `eth_accounts`, `eth_getBalance` y `eth_blockNumber` devolvieron cadena `0x7a69` (31337), 20 cuentas distintas, 10 000 ETH simulados en la primera y bloque génesis `0x0`. Hardhat mostró direcciones públicas y omitió las claves. Las cuentas son efímeras y cambian al reiniciar.
- La primera comprobación auxiliar de Build Info falló porque PowerShell no admite ciertas claves vacías con `ConvertFrom-Json` sin opciones. Se repitió con `-AsHashtable` y se verificaron los valores. La política de ejecución rechazó un comando combinado de arranque y sondeo. Se comprobó el nodo con una sesión normal de `npm run node:local` y peticiones RPC separadas.
- Se detuvo el nodo, se retiraron la fuente y la prueba temporales, y se ejecutó `npm run hardhat -- clean`. La compilación final terminó correctamente con `No contracts to compile`. La configuración de Sepolia quedó preparada sin conectarse ni enviar transacciones. Las huellas SHA-256 de Constitución, especificación y plan coinciden con las iniciales.

## Avance medido

**Fase 1 completada, 3 de 3 tareas, 100 %.** El avance por recuento simple de tareas es 3 de 29, aproximadamente 10,3 %. Las otras 26 tareas siguen pendientes.

## Fase 2 PredioNFT

El humano aprobó el cierre de la Fase 1 y autorizó T-004, T-005 y T-006. Se crearon `contracts/PredioNFT.sol`, `contracts/test/PredioNFTMocks.sol` y `test/contracts/predio-nft.test.js`. Se actualizaron `docs/TASKS.md` y estas evidencias. Las pruebas usaron Hardhat local simulado. Sin despliegue en Sepolia, contratos de compraventa, migraciones ni publicación.

- **T-004.** Los casos de despliegue y gobierno verificaron ERC-165, ERC-721, metadatos y control de acceso, evento de alta y revocación, generaciones monotónicas, validadores separados de la autoridad de constancias y enlace inicial único. El desplegador inicial y el gobierno deben ser distintos para vincular el marketplace, incluso tras una sucesión administrativa. Cubre RF-003, la base de RF-007 y RF-015, y RNF-005.
- **T-005.** Los casos de aprobación y emisión verificaron firma EIP-712, dominio y remitente, nonce y vigencia, identidad permanente, beneficiario, versión, ausencia de aprobación, invalidación, reemplazo, duplicados y revocación seguida de nueva alta. También se comprobó el rollback ante un receptor incompatible y el bloqueo de emisión reentrante. Cubre las garantías de contrato de RF-005 a RF-008, RNF-002 y RNF-005, y la parte de emisión y revocación de CA-05 y CA-15. La detección de alias físicos de CA-04 y Mis predios en CA-06 requieren los componentes posteriores.
- **T-006.** Se verificó la URI por token, inexistencia, transferencias directas y por operador bloqueadas, y una transferencia autorizada mediante el auxiliar. También se probó un propietario incorrecto y receptores inválidos. Cubre restricciones de RF-007 y RF-013, la base de RF-015 y RF-016, y la parte de transferencia y metadatos de CA-11 y CA-13. El depósito, la liquidación, el pasaporte y Etherscan quedan para sus fases.

### Referencias del curso

Se revisaron 26 y 28 para la emisión segura, 29 y 30 para las estructuras asociadas al token y la consulta de metadatos, 7 para eventos, 9 y 10 para validaciones y modificadores, y 15 y 16 para structs y mappings. La autoridad única de los ejemplos se adapta a gobierno, validadores y firmante de constancias con responsabilidades distintas. Los documentos privados permanecen fuera del contrato.

### Ejecución y correcciones

- `npm run compile`: la primera ejecución falló con HHE910 porque el struct `Approval` coincidía con el evento homónimo de ERC-721. Se renombró a `PropertyApproval`. Se conservaron campos y firmas de funciones. La compilación final terminó con código 0 y compiló dos fuentes del proyecto con Solidity 0.8.34 para `prague`.
- `npm run test:contracts`: código 0, **21 pruebas aprobadas, 0 fallidas** en la versión final.
- `npm test`: código 0, **21 pruebas aprobadas, 0 fallidas** en la versión final. Es la misma suite Mocha, por lo que no se suman ambas ejecuciones.

### Auditoría de dependencias

- `npm audit --json` volvió a informar 21 entradas, 16 altas y 5 moderadas. `npm audit --omit=dev --json` informó dos entradas altas y código 1. `npm ls ethers ws --omit=dev --all` confirmó la ruta de producción `predio-unico → ethers@6.17.0 → ws@8.21.0`. La entrada de ethers hereda el hallazgo de ws. En esta ruta se trata de un aviso subyacente, no de dos fallas independientes.
- GHSA-37g9-w4hg-h9qr y CVE-2026-140009, CVSS 7.5. Afecta a ws 8.x antes de 8.23.0. El riesgo es pérdida de disponibilidad por consumo de memoria cuando el proceso usa la dependencia vulnerable en una conexión WebSocket expuesta a un par malicioso y mantiene las respuestas automáticas. No se reprodujo el ataque. La suite de esta fase usa una red en proceso. [Aviso y versiones corregidas](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
- Antes de exponer la aplicación, verificar que las lecturas usen JSON-RPC por HTTPS de proveedores previstos y que los procesos públicos carezcan de rutas de WebSocket que activen la dependencia afectada. Si se necesita WebSocket, aprobar y probar una versión compatible de Ethers 6 con una resolución corregida de ws, o un override dirigido a ws 8.23.0 o posterior en la misma rama mayor. Mantener las herramientas de desarrollo fuera del entorno público y repetir auditoría y pruebas de integración. La autoridad de constancias del NFT es fija, por lo que su custodia debe acordarse antes del despliegue. La sugerencia automática de npm para esta ruta era cambiar a Ethers 5.8.0. Las versiones aprobadas y el lockfile se conservaron.

### Límites y avance

El enlace comprueba que el destino tiene código y declara este NFT. La fase de integración debe comprobar además que se está enlazando el bytecode del marketplace previsto, ya que esa declaración por sí sola no prueba su lógica. El rol de administrador no puede sustituir el enlace. La validación de códigos, la generación de referencias, el contenido permitido de la URI y la prueba del marketplace definitivo corresponden a etapas posteriores.

**Fase 2 completada, 3 de 3 tareas.** Avance acumulado por recuento simple de **6 de 29 tareas (20,7 %)**. Quedan 23 pendientes. El humano aprobó el cierre de la Fase 2 y autorizó el inicio de la Fase 3.

## Fase 3 PredioMarketplace

**9 de diciembre de 2026 · T-007 a T-009 verificadas en Hardhat · Cierre humano pendiente**

El humano aprobó el cierre de la Fase 2 y autorizó la Fase 3. El documento académico `PredioUnico Proyecto Grupo 02.docx` se consultó en `D:/Descargas`, fuera del repositorio, como referencia funcional. Sus secciones 1.7, 1.8, 2 y 4.3 describen la compraventa simulada, la autorización con billetera y la devolución. RN-007 a RN-010 y RN-014 concretan el permiso EIP-712 del servidor, la aceptación a través de la transacción del titular y el crédito retirable por separado. No se requirió cambiar Constitución, Especificación ni Plan.

### Código entregado

- [PredioMarketplace.sol](../contracts/PredioMarketplace.sol) contiene el código íntegro de producción.
- [predio-marketplace.test.js](../test/contracts/predio-marketplace.test.js) contiene los 16 casos nuevos.
- [PredioMarketplaceMocks.sol](../contracts/test/PredioMarketplaceMocks.sol) simula un receptor ERC-721 y de ETH, capaz de rechazar la entrega o comprobar la guarda durante una llamada externa.
- [TASKS.md](TASKS.md) y este archivo registran los estados y la evidencia de la fase.

### Comportamiento y responsabilidades

- `accept` exige el enlace del NFT, la transacción de su titular comprobado con `ownerOf` y un permiso EIP-712 del firmante fijo. El tipo `Acceptance` vincula token, partes, precio, referencia opaca, revisión, nonce y caducidad. El dominio `PredioMarketplace`, versión `1`, vincula cadena y contrato verificador. El contrato limita el tiempo restante del permiso a 300 segundos y lo rechaza desde el límite inclusive. El backend debe fijar ese límite a partir del bloque canónico de referencia y mantener la reserva MySQL. Si acepta, el contrato consume el nonce y reserva el NFT para un acuerdo activo.
- `setDuration` ajusta por gobierno el plazo de acuerdos futuros entre 1 y 168 horas. El acuerdo guarda su vencimiento al aceptar, inicialmente tiempo del bloque más 86 400 segundos.
- `deposit` recibe una sola vez el importe exacto del comprador antes del vencimiento. `settle` admite a cualquiera de las partes antes del límite con depósito y titularidad vigentes. Libera la reserva, acredita al vendedor y ejecuta `marketTransfer` en la misma transacción. Si el receptor NFT falla, se revierten el estado, el crédito y la reserva.
- `cancel` permite a una parte cerrar un acuerdo vigente sin depósito. `expire` permite a cualquier cuenta cerrar desde el límite inclusive y acredita al comprador si existía depósito. `withdraw` resta crédito propio antes de enviar ETH a la misma dirección. Un envío fallido revierte el retiro y conserva el crédito. No hay ruta administrativa sobre créditos ajenos ni sobre excedentes.
- Las lecturas y eventos permiten reconciliar términos, depósito, cierre, créditos y retiros. La transferencia ERC-721 y la liquidación se observan en el mismo recibo. La plataforma genera referencias opacas y conserva los documentos en almacenamiento privado. El backend gestiona publicaciones, solicitudes, reserva y reconciliación. La interfaz gestiona visualización, conexión de billetera y envío de transacciones.

### Flujo de compraventa

```mermaid
flowchart TD
    A["Predio aprobado y NFT emitido"] --> B["Publicación y solicitud de compra en la plataforma"]
    B --> C["Backend reserva la oferta y firma el permiso"]
    C --> D["Vendedor titular envía accept"]
    D --> E["Comprador deposita el precio exacto"]
    E --> F{"¿Una parte liquida antes del vencimiento?"}
    F -->|Sí| G["marketTransfer entrega el NFT y se acredita al vendedor"]
    G --> H["Vendedor retira su crédito"]
    F -->|Vence| I["Cualquier cuenta cierra el acuerdo y acredita al comprador"]
    I --> J["Comprador retira su devolución"]
    D --> K["Una parte cancela antes de depositar o se cierra al vencer"]
```

### Estados del contrato

```mermaid
stateDiagram-v2
    [*] --> AwaitingDeposit: accept
    AwaitingDeposit --> Funded: deposit por comprador antes del límite
    AwaitingDeposit --> Cancelled: cancel por una parte antes del límite
    AwaitingDeposit --> Expired: expire desde el límite
    Funded --> Settled: settle antes del límite y crédito al vendedor
    Funded --> Expired: expire desde el límite y crédito al comprador
    Cancelled --> [*]
    Settled --> [*]
    Expired --> [*]
```

Los retiros actúan sobre el crédito agregado de la cuenta y no cambian el estado terminal de un acuerdo.

### Trazabilidad y criterios verificados

- **T-007, depende de T-006.** Propuesta §§1.7, 2.1, 2.2 y 4.3. RF-010, RF-011, RF-017, RN-007, RN-014, RNF-003 y RNF-005. La parte contractual de CA-09, CA-20 y CA-23 se comprueba con `accept`, `activeByToken` y `consumedAcceptance`. Casos de vinculación, mutación de cada campo, firmante inválido, otro dominio, titularidad, autocompra, nonce repetido, límites de la firma y dos aceptaciones concurrentes.
- **T-008, depende de T-007.** Propuesta §§1.7, 1.8.2, 2.2 y 5.2. RF-012, RF-013, RF-017, RN-008 y RN-009, RNF-005. La parte contractual de CA-10, CA-11 y CA-17 se comprueba con `setDuration`, `deposit` y `settle`. Casos de plazo de 24 horas desde el bloque de aceptación, ajuste solo para acuerdos nuevos, importe y remitente incorrectos, depósito duplicado y en el límite, liquidación en el último segundo, transferencia y crédito en el mismo recibo, liquidación duplicada y reversión si el comprador rechaza el NFT.
- **T-009, depende de T-008.** Propuesta §§1.7, 2.2, 3.1 y 5.2. RF-013, RF-014, RN-009, RN-010 y RNF-005. La parte contractual de CA-11, CA-12, CA-15 y CA-23 se comprueba con `cancel`, `expire` y `withdraw`. Casos de cancelación antes y después de financiar, cierre antes y al alcanzar el límite, cierre concurrente, devolución única, retiro propio y parcial, retiro ajeno, envío de ETH rechazado, guardas durante callbacks y conservación de saldos entre acuerdos. La prueba añade un wei al saldo simulado para verificar que no se incorpora a créditos.
- **Validación integral pendiente.** La reserva persistente, publicación y solicitudes corresponden a T-016, la reconciliación a T-017 y la interfaz y MetaMask a fases posteriores. CA-08, CA-21 y CA-22 requieren esos componentes. CA-09, CA-10, CA-11, CA-15, CA-17 y CA-20 solo tienen aquí la evidencia de contrato aplicable. La prueba de dominio firma con otro chain ID y verifica el rechazo en Hardhat. El resultado se limita a la cadena simulada 31337.

### Ejecución real

- `npm run compile` terminó con código 0 y recompiló dos fuentes modificadas. `npm run hardhat -- compile --build-profile production` compiló las cuatro fuentes Solidity del proyecto con solc 0.8.34 para Prague y terminó con código 0.
- La ejecución inicial de regresión dio 21 aprobadas. La primera ejecución de la suite ampliada dio 34 aprobadas y 3 fallidas por dos usos con firma antigua del matcher de balances y un matcher de reversión obsoleto. Se corrigieron las aserciones para Hardhat 3.
- `npm run test:contracts` y `npm test` terminaron con código 0 cada uno, **37 aprobadas y 0 fallidas** por ejecución. Son las mismas 21 regresiones y 16 pruebas nuevas.
- En la ejecución final de `npm test`, `accept` estimó 259 713 y usó 254 738 unidades de gas tanto en el primer acuerdo como tras volver a ofrecer el mismo token. Se midieron 37 705 en `cancel`, 37 680 en `deposit`, 116 554 en `settle` hacia una billetera y 32 911 en `withdraw`. La aceptación superó la estimación preliminar de 70–160 mil del Plan. Las firmas y direcciones efímeras explican pequeñas diferencias de gas de calldata entre corridas.

### Revisión de Fase 2 y decisiones pendientes

- **Emisión por otro validador.** PLAN §3.1 permite emitir a un segundo validador activo mientras siga vigente la aprobación del autor. RN-006 y CA-05 exigen validador autorizado y aprobación vigente. La preparación de las pruebas nuevas emite dos NFT desde ese segundo validador.
- **Revocación.** La generación anterior pierde vigencia desde la revocación. El alta posterior tampoco la restaura. `getApproval` devuelve el estado almacenado, que puede seguir en `Approved` aunque la aprobación esté vencida por generación. Para reemplazarla, el gobierno debe invalidar la anterior y un validador registrar una nueva. El consumidor debe evaluar actividad y generación además del estado almacenado. Las regresiones verifican revocación y nueva alta.
- **Enlace irreversible.** El enlace exige al inicializador, separado del gobierno, y verifica código y `nft()`. Ese getter no autentica el bytecode. Un enlace equivocado no tiene ruta de recuperación. Para T-010, verificar código de ejecución y configuración del marketplace, red, NFT y firmantes antes de vincular, y confirmar `MarketplaceBound` y ambas referencias tras el enlace.
- **Autoridades inmutables.** La pérdida de disponibilidad de una clave detiene nuevas autorizaciones en su ámbito. Un compromiso afecta las constancias o permisos que emite esa clave. El contrato además exige una cuenta de validador activa para las constancias y al vendedor titular para una venta. Antes de desplegar, acordar custodia separada y respuesta ante incidentes. Una sustitución de contratos, si hiciera falta, requeriría un diseño y aprobación específicos por el enlace irreversible y los activos existentes.
- **Dependencias.** `npm ls ethers ws --omit=dev --all` confirmó `ethers@6.17.0 → ws@8.21.0`. `npm audit --omit=dev --json` devolvió código 1 con dos entradas altas y un aviso subyacente, CVE-2026-140009. El aviso identifica un riesgo de disponibilidad en conexiones WebSocket y la corrección en `ws@8.23.0`. Mantener RPC por HTTPS al integrar y someter a aprobación una resolución compatible de `ws` antes de usar WebSocket en procesos expuestos. Cambiar a Ethers 5, como sugiere automáticamente npm, afectaría las API y pruebas de Ethers 6. [Aviso de seguridad](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
- **Límites operativos.** Un receptor NFT incompatible obliga a esperar la expiración si ya existe depósito. Un receptor ETH que rechaza permanentemente el envío mantiene su crédito pendiente, dado que los retiros deben ir a la propia dirección. La validación corresponde al prototipo académico de transferencia digital. El NFT carece de efectos sobre la propiedad legal del predio.

**Avance acumulado: 9 de 29 tareas (31,0 %), 20 pendientes.** La Fase 3 tiene 3 de 3 tareas verificadas y queda pendiente del cierre formal del humano. Para la Fase 4, T-010 debe verificar el enlace local y exportar ABI. T-011 debe comprobar el flujo completo de integración y registrar sus mediciones de gas. La Fase 3 usó exclusivamente ETH simulado de Hardhat. No se inició la Fase 4 ni se realizaron despliegues externos, commits o push.

## Fase 4 Integración blockchain local

**9 de diciembre de 2026 · T-010 y T-011 verificadas · Cierre formal pendiente**

El humano aprobó el cierre de la Fase 3 y autorizó la integración local. Se revisitó la propuesta original en `D:/Descargas`, especialmente §§1.7, 1.8, 2, 3 y 5, y el SDD aprobado. T-010 depende de T-003, T-006 y T-009, todas completadas. T-011 depende de T-010. PLAN §7 asigna ambos criterios a Hardhat local y deja el despliegue de Sepolia para la Fase 8.

### Verificaciones previas y compatibilidad

- Antes de desplegar, `npm run compile` y `npm run hardhat -- compile --build-profile production` compilaron cuatro fuentes con solc 0.8.34, objetivo Prague y optimizador de 200 ejecuciones. `npm test` volvió a aprobar las **37 pruebas existentes**. Node 24.14.1, npm 11.11.0, Hardhat 3.24.0, OpenZeppelin 5.6.1 y Ethers 6.17.0 coinciden con las versiones instaladas.
- El bytecode de creación y ejecución midió respectivamente 14 705 y 12 682 bytes para el NFT, y 12 202 y 10 557 bytes para el marketplace. Los cuatro tamaños se mantienen dentro de los límites de creación y ejecución de Ethereum. Hardhat ejecutó Prague y la actualización Pectra está activa en Sepolia. La ejecución real de los constructores en Sepolia queda pendiente. [Activación de Pectra en Sepolia](https://blog.ethereum.org/2025/03/05/sepolia-pectra-incident)
- El despliegue local verificó cuatro cuentas distintas para inicializador, gobierno y autoridades de constancias y permisos. El gobierno de ambos contratos y su demora administrativa coincidieron con el manifiesto. Se comprobó el prefijo HTTPS ficticio `https://predios.example/metadata/` en el constructor y `tokenURI` de cada NFT emitido. El origen definitivo de Sepolia debe verificarse antes de emitir.
- No se encontró un `.env` local ni variables de credenciales de Sepolia configuradas. `git check-ignore --no-index` confirmó que `.env`, `.env.local`, `credentials.json`, `secrets.json` y una ruta de prueba `.pem` quedan excluidos. `.env.example` permanece publicable con variables de secretos vacías. Una búsqueda acotada de patrones de claves privadas, URL credencial de Alchemy y asignaciones de claves en archivos fuente y configuración no devolvió coincidencias.
- El análisis de Fase 3 confirmó la transacción del vendedor titular y la firma EIP-712 de la autoridad del servidor, con token, vendedor, comprador, precio, solicitud, revisión, nonce y límite firmados. La inclusión admite hasta 300 segundos restantes del permiso. El acuerdo nace con el tiempo de su bloque de aceptación y dura por defecto 86 400 segundos. Ambos límites se aplican de forma independiente. El crédito sale únicamente a su beneficiario y el acuerdo vencido sin depósito cierra sin crédito. La garantía de hasta 300 segundos desde el bloque canónico de referencia y la reserva durable dependen de la expedición en T-016 y la reconciliación en T-017. No se identificó una diferencia contractual que requiriera editar los requisitos ni los contratos previos.

### Arquitectura de despliegue

```mermaid
flowchart LR
    A["Solidity 0.8.34 · artefactos y perfil production"] --> B["Script de despliegue y verificación"]
    B -->|"HTTP 127.0.0.1:8545 · 31337"| C["Hardhat local · transacciones de prueba"]
    C --> D["PredioNFT"]
    C --> E["PredioMarketplace"]
    C --> F["Manifiesto y ABI públicos"]
    G["Comprobación de Sepolia"] -->|"HTTPS · solo lecturas"| H["Alchemy y PublicNode · 11155111"]
    I["MetaMask · fase autorizada futura"] -.-> H
```

### Vinculación de los contratos

```mermaid
sequenceDiagram
    participant I as Inicializador local
    participant N as PredioNFT
    participant M as PredioMarketplace
    participant E as Exportador
    I->>N: Desplegar con gobierno, firmante y URI
    I->>M: Desplegar con NFT, gobierno y firmante
    I->>I: Verificar red, recibos, bytecode y configuración
    I->>N: Simular y enviar bindMarketplace
    N->>M: Verificar nft()
    N-->>I: MarketplaceBound
    E->>N: Verificar marketplace() y recibo
    E->>M: Verificar nft(), gobierno y firmante
    E->>E: Exportar manifiesto y ABI
```

### T-010 Verificación del despliegue y de los ABI

1. `npm run node:local` abrió el nodo en `127.0.0.1:8545`. En una segunda terminal, `npm run hardhat -- run scripts/deploy.js --network localhost --build-profile production` creó los contratos en los bloques 1 y 2. El script cotejó los datos de creación con los artefactos y argumentos y reejecutó cada constructor con `eth_call` sobre el bloque padre. Comparó byte por byte el resultado y el runtime real, incluidos los inmutables. Este método de ensayo requiere una transacción por bloque y se restringe al nodo local autominado.
2. El script verificó el Chain ID, el contrato NFT referenciado por el marketplace, el otro extremo aún vacío, los dominios, el gobierno, los firmantes y la ausencia de roles administrativos para los firmantes y el inicializador. Simuló el enlace y confirmó la transacción en el bloque 3.
3. `npm run hardhat -- run scripts/export-contracts.js --network localhost --build-profile production` terminó con código 0. Verificó génesis y recibos, código, evento `MarketplaceBound`, ambas referencias y concordancia exacta de los ABI con sus artefactos. La integración confirmó que un segundo enlace y el intento de transferencia por el gobierno revierten.
4. El [manifiesto del ensayo](../deployments/localhost.json) conserva las direcciones, bloques, hashes, argumentos públicos, perfil y gas. Los ABI se exportaron a [PredioNFT.json](../deployments/abi/PredioNFT.json) y [PredioMarketplace.json](../deployments/abi/PredioMarketplace.json). Un reinicio del nodo local requiere desplegar y exportar de nuevo porque los contratos simulados son efímeros.

**Recuperación local.** Si falla la creación o una comprobación previa al enlace, detener el proceso y conservar las direcciones y recibos que mostró. Comprobar `marketplace()` y los recibos desde el mismo nodo. Si queda un NFT sin enlace, puede quedar abandonado y repetirse el procedimiento con una pareja nueva. Si el enlace válido ya se confirmó y solo falló la exportación, no volver a enlazar esa pareja. Reconstruir y comprobar el manifiesto con sus recibos y los artefactos del mismo perfil, o repetir el ensayo local entero. Un enlace erróneo confirmado exige sustituir la pareja de contratos en el ensayo. Un caso equivalente con tokens emitidos en Sepolia requeriría una estrategia específica aprobada.

### T-011 Recorridos y gas

`npm run test:integration` aprobó **3 de 3 pruebas**. El ensayo emitió con una cuenta validadora, vendió y reembolsó con cuentas distintas, y cruzó los eventos con titularidad, crédito y balances. La prueba de operación fallida comprobó que el rechazo del NFT conserva el titular, la reserva y el saldo, y que el comprador puede recuperar su depósito al vencimiento. `npm test` aprobó la suite completa de **40 pruebas, 0 fallidas**. Los resultados y el perfil de costes de aceptación se detallan en [gas-local.md](evidencias/gas-local.md).

### Trazabilidad actualizada

- **T-010 · Propuesta §§1.7, 1.8.1 y 3.2.** RF-007, RF-013, RF-018, RNF-002 y RNF-005. CA-05 y CA-11 en su alcance local. `deploy.js`, `deployment-checks.js` y `export-contracts.js` verifican creación, enlace, referencias y ABI. La prueba de integración verifica la exclusividad de `marketTransfer` y el intento de segundo enlace.
- **T-011 · Propuesta §§1.7, 1.8.2 y 5.2.** RF-007, RF-011 a RF-014, RF-018 y RNF-005. CA-05 y CA-09 a CA-12 en su alcance local. `blockchain.test.js` verifica emisión, aceptación, depósito, venta atómica, vencimiento, retiro y rollback. Para CA-16 se comprobaron recibos y eventos suficientes para proyectar los recorridos. La reconciliación ante reorganizaciones y fallos de RPC corresponde al sincronizador de T-017.
- **Sepolia y aplicación · Propuesta §§1.7, 3.2, 3.3 y 5.5.** La conformidad integral de CA-05, CA-09 a CA-12 y CA-16 sigue pendiente en las fases asignadas. Los datos reales de prueba pública, MetaMask, reserva MySQL y reconciliación aún no forman parte de esta evidencia.

### Auditoría de dependencias

`npm audit --json` informó 21 entradas, 16 altas y 5 moderadas. `npm audit --omit=dev --json` terminó con código 1, con dos entradas altas correspondientes al aviso de `ws` y su propagación a `ethers`. `npm ls ethers ws --all` mostró `ethers@6.17.0 → ws@8.21.0` y una copia separada `hardhat@3.24.0 → ws@8.23.1`. El hallazgo de disponibilidad afecta a la copia de Ethers si se usa en una conexión WebSocket con un par no confiable. Los scripts y pruebas de esta fase solo usan HTTP local, HTTPS o la red simulada en proceso. El nodo Hardhat anuncia WebSocket por loopback y usa su copia ya corregida. No hay backend activo con transporte WebSocket.

Mantener HTTPS JSON-RPC evita esa exposición en el flujo preparado. Si WebSocket se vuelve necesario, una actualización compatible de Ethers 6 o una resolución controlada de `ws` a 8.23.0 o posterior debe validarse en una rama de prueba con reinstalación limpia, auditoría, compilación, las 40 pruebas, un despliegue local nuevo y comprobaciones de transporte. La propuesta automática de npm de Ethers 5.8.0 implica una migración de API y del toolbox y no se aplicó. El archivo de bloqueo y las versiones aprobadas se conservaron. [CVE-2026-140009 y versiones corregidas](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)

### Sepolia Preparación y autorización

- `node scripts/check-sepolia.js` consulta solo por HTTPS y omite URLs y credenciales en sus salidas. PublicNode respondió con Chain ID **11155111**, bloque **12302734** y hash `0x70f51e23fc8c5bdc8be50245b115b5df122af5b80763baf19e8af99dfd7617d3`. La tarifa máxima orientativa de esa lectura fue 51 002 wei/gas. El presupuesto de despliegue y enlace, usando gas de recibos locales más 20 %, fue de **0,000000342874409528 ETH de prueba** a esa tarifa. Es una referencia transitoria, sin incluir las operaciones de la demostración ni el depósito.
- Alchemy, los saldos por rol, las cuentas de MetaMask y el origen público definitivo siguen pendientes por falta de configuración. Completar las variables públicas descritas en `.env.example` y guardar la URL con credencial solo en `.env` o el entorno. Verificar saldo del inicializador para despliegue y enlace, saldo del gobierno y validador para sus transacciones, y saldos del vendedor y comprador para sus operaciones. El comprador requiere además el precio simulado. Verificar control y separación de cada billetera, cadena 11155111 en MetaMask y respuestas concordantes de Alchemy y PublicNode para el mismo bloque reciente.
- Antes de una transacción autorizada, congelar artefactos, parámetros y direcciones. Cotizar `estimateGas` y las tarifas vigentes para la operación, confirmar la cadena y presentar el importe al firmante. La creación del marketplace se estima después de que exista el NFT, ya que su constructor comprueba el código de esa dirección.
- Para la fase aprobada de despliegue público, confirmar cada recibo exitoso en su bloque, cotejar direcciones, código, argumentos y configuración, y verificar ambas fuentes en Etherscan Sepolia con el perfil y argumentos reales. Presentar la pareja, los recibos y la simulación del enlace antes de solicitar autorización expresa para vincular. Confirmar `MarketplaceBound` y las dos referencias después del enlace. El script que escribe en cadena de esta fase está limitado a localhost y el verificador de Sepolia solo lee.
- Requieren aprobación humana el cierre de la Fase 4, cualquier inicio de Fase 5, cualquier transacción de Sepolia y, antes de vincular allí, la revisión y autorización específica de ese enlace irreversible. No se realizaron commits ni push.

**Avance acumulado: 11 de 29 tareas (37,9 %), 18 pendientes.** T-010 y T-011 completadas y verificadas en su alcance local.

## Fase 5 Base de datos y backend

**9 de diciembre de 2026 · T-012 a T-017 verificadas localmente · 17 de 29 tareas (58,6 %)**

El humano aprobó el cierre de la Fase 4 e inició la Fase 5. El backend sigue el flujo académico de la propuesta del Grupo 02. Se conservan los contratos ERC-721 y de compraventa y las versiones de dependencias.

- **T-012.** Cuatro migraciones MySQL con checksums, bloqueo de instalación y recuperación idempotente tras una interrupción. Aprovisionamiento con cuenta de migración separada y permisos de aplicación por tabla. Se verificaron rollback y rechazo de DDL y de lecturas administrativas desde la cuenta de aplicación.
- **T-013 y T-014.** Registro, sesión revocable, roles y suspensión, contraseñas con scrypt, cookie HTTP-only, control de origen, límites y auditoría. Vinculación con desafío firmado de un solo uso. El cambio de billetera exige reautenticación, ambas firmas y ausencia de obligaciones. Se probó rechazo de firmas ajenas, desafíos vencidos, repetición y consumo concurrente.
- **T-015.** Expedientes, subsanaciones versionadas, duplicados normalizados con HMAC, revisión motivada, asignación, PDF privados y constancia EIP-712 compatible con PredioNFT. En Hardhat se emitió un NFT usando la constancia de la API. Se comprobaron permisos de archivos y revocación del validador.
- **T-016.** Catálogo, edición y cierre de ofertas, solicitudes y reserva guardada antes de devolver la firma. Se bloquearon solicitudes obsoletas, autocompra, duplicados y acciones incompatibles. Se comprobó la recuperación del mismo permiso tras perder la respuesta.
- **T-017.** Cursor y proyección MySQL de recibos, titulares, acuerdos y créditos. Se verificó inclusión observada después del vencimiento, ausencia comprobada, rechazo de recibos incompletos, recuperación con respaldo y reversión de aceptaciones y liquidaciones huérfanas. Los avisos de hash del cliente no alteran saldos.

### Verificación y arranque

- `npm test` conservó **40 aprobadas y 0 fallidas**. La suite de API dio **9 aprobadas y 0 fallidas** contra **MySQL Community Server 8.4.13** en loopback y Hardhat 31337. Usó un esquema desechable y un nodo de pruebas aislado en el puerto 18545.
- Un ensayo separado ejecutó `scripts/provision-db.js`, `scripts/migrate.js`, el despliegue local con las dos autoridades de firma de la API y `backend/server.js`. `GET /api/v1/health` devolvió HTTP 200, MySQL operativo y altura reconciliada. Se restauró el manifiesto del ensayo de Fase 4 y se descartó el esquema desechable.
- Se resolvió la autenticación inicial `caching_sha2_password` fijando la clave pública del servidor local en `DB_SERVER_PUBLIC_KEY`. La reserva también se recalcula tras una reorganización a partir de recibos completos y anclas verificadas, de modo que una republicación no borra la evidencia de la oferta anterior.
- Para reproducir, utiliza `.env.example` como plantilla privada, mantén MySQL en loopback y configura contraseñas independientes, un secreto HMAC y dos claves de firma de desarrollo distintas. Ejecuta `npm run db:provision` con credenciales privilegiadas solo en ese proceso y `npm run db:migrate` con la cuenta de migración. Inicia `npm run node:local`, despliega en localhost con las claves de firma de desarrollo configuradas y ejecuta `npm start`. Usa el [alta institucional independiente](PERFILES.md#alta-institucional-independiente) con un correo nuevo. Al reiniciar Hardhat, vuelve a desplegar y usa un esquema nuevo para ese manifiesto. Las mutaciones HTTP requieren `X-Predio-Request: 1`; las rutas usan `/api/v1`.
- `npm run test:api` requiere `TEST_MYSQL_PASSWORD`, un MySQL local de pruebas con permisos de aprovisionamiento, su clave pública confiable por `TEST_MYSQL_PUBLIC_KEY` si la autenticación la requiere y `TEST_LOCAL_RPC` para un nodo Hardhat exclusivo del ensayo. Usa el entorno privado para esos valores. La suite crea y elimina únicamente esquemas y cuentas de prueba con nombres aleatorios.

Quedan 12 tareas. MetaMask en la interfaz, pasaporte, QR e historial público siguen en sus fases previstas. El ensayo usó datos ficticios y ETH simulado. La operación en Sepolia sigue pendiente de configuración y autorización. Los PDF están sujetos a controles de tamaño, firma del formato y acceso, con descarga como adjunto. Conviene preservar el secreto HMAC y respaldar MySQL y los archivos privados antes de conservar expedientes de un ensayo a otro.

## Fase 6 Frontend y validación local

**12 de diciembre de 2026 · T-018 y T-019 verificadas · T-020 parcialmente verificada**

La revisión siguió los criterios de TASKS y PLAN §7–8. El ensayo usó Express en `127.0.0.1:3000`, MySQL 8.4.13 y Hardhat 31337 con identidades y ETH de prueba. Los contratos, CONSTITUTION, SPECIFICATION y PLAN se conservaron.

- **T-018.** Chrome y Playwright comprobaron inicio, registro, acceso, búsqueda, catálogo y ficha. La suite recorrió por teclado acceso y ficha a 1280 y 360 px, comprobó foco visible y ausencia de desborde horizontal y obtuvo contrastes de 13,83:1 y 7,62:1 para los pares principales. El filtro sin resultados mostró su estado vacío.
- **T-019.** El recorrido creó cuatro cuentas, bloqueó el panel administrativo al comprador, verificó el PDF privado para propietario y validador asignado y rechazó el acceso ajeno. El validador observó la primera versión, el propietario la subsanó y el administrador reasignó la segunda. Se verificó la aprobación, emisión, publicación, solicitud y mensaje de reserva tras el rechazo de firma.
- **T-020, alcance local probado.** Chrome usó un proveedor de prueba EIP-1193. Las firmas y transacciones se ejecutaron contra los contratos reales de Hardhat con actores distintos. El recorrido rechazó cuenta y red incorrectas, conservó la reserva tras rechazo de firma, esperó la comprobación del servidor y ejecutó aceptación, depósito, liquidación y retiros. El arranque aislado de la extensión nativa agotó el tiempo de espera de su service worker, por lo que falta el recorrido con MetaMask nativo en escritorio y móvil. La vista móvil quedó verificada a 360 px, incluida la consulta del acuerdo tras la devolución. T-020 permanece pendiente de validación completa.
- **Consistencia.** El acuerdo 1 se liquidó por 0,05 ETH simulados. El NFT 1 pasó al comprador y el vendedor retiró su crédito. El acuerdo 2 venció tras un depósito de 0,075 ETH simulados. El comprador retiró el reembolso y el NFT 2 permaneció con el vendedor. La interfaz y API confirmaron ambos estados. Se contrastaron titularidad, estado y créditos con MySQL y los contratos y se verificaron diez recibos exitosos contra el RPC de Hardhat. [Recibos y comprobaciones](evidencias/fase6/recibos-locales.json)
- **Resultados.** `npm test` dio 40 aprobadas y 0 fallidas. La regresión de API dio 9 aprobadas y 0 fallidas. `node frontend/test/browser.mjs` completó el recorrido integral con código 0 y `node frontend/test/accessibility.mjs` pasó en ambos anchos. El intento de arrancar MetaMask nativo quedó inconcluso.
- **Correcciones.** Se separó el archivo HTML de la hoja CSS, se hizo que el recorrido recargara los datos al volver a la misma vista administrativa y se corrigió el selector de decisión. Se alinearon la paleta y tipografía con el plan y se corrigió la visibilidad del menú móvil en escritorio. El historial conserva la confirmación previa durante una pérdida de verificación y puede reenviar un hash cuyo registro faltaba.

**Capturas de la ejecución** · [Inicio de escritorio](evidencias/fase6/inicio-escritorio.png) · [Inicio móvil](evidencias/fase6/inicio-movil.png) · [Catálogo](evidencias/fase6/catalogo.png) · [Validación](evidencias/fase6/validacion.png) · [Administración](evidencias/fase6/administracion.png) · [Venta liquidada](evidencias/fase6/venta-liquidada.png) · [Crédito por vencimiento](evidencias/fase6/devolucion-vencimiento.png) · [Devolución retirada en vista móvil](evidencias/fase6/devolucion-retirada-movil.png).

**Avance comprobado: 19 de 29 tareas (65,5 %) y 10 pendientes.** La Fase 7 queda a la espera del cierre de T-020 y de la aprobación humana. Sin transacciones en Sepolia ni Mainnet.


### T-020 · Verificación con el perfil Paul

- Se verificó el perfil Paul en la ventana de Google Chrome existente y se abrió la extensión MetaMask instalada. La extensión mostró su pantalla de desbloqueo. Se solicitó al usuario que desbloquee la billetera directamente en MetaMask.
- Express respondió en `http://127.0.0.1:3000/api/v1/health` con MySQL operativo, Hardhat 31337 y proyección al día. Se repitieron las 49 regresiones, con 40 de contratos e integración y 9 de API aprobadas, 0 fallidas.
- En esta sesión aún faltan las firmas y las transacciones nativas de escritorio y móvil. T-020 conserva su estado parcialmente verificado y el avance permanece en 19 de 29 tareas (65,5 %).

- Se comprobó el Chain ID 31337 y se fondearon con 5 ETH simulados cada una las dos direcciones públicas elegidas para vendedor y comprador. Ambos balances se verificaron por RPC. La API respondió HTTP 200 y la consulta de usuarios confirmó que las dos direcciones aún requieren vinculación mediante desafíos firmados en MetaMask.

- MySQL confirmó la billetera del vendedor `0x858B…21E5` en la cuenta activa `vendedor.t020@predio.example`, con un desafío de vinculación de Chain ID 31337 consumido y un evento de auditoría `wallet.link` a las 09:09:05, hora registrada por el servidor. El operador informó que confirmó la firma en MetaMask nativo del perfil Paul. Se verificaron 5 ETH simulados en Hardhat.
- Al preparar la primera publicación, una constancia de prueba venció porque la punta de Hardhat llevaba tiempo sin avanzar. Se minó un bloque local y se esperó la proyección actualizada antes de volver a pedir la constancia. La preparación usó el validador de pruebas, sin solicitar una firma a la billetera nativa del vendedor.
- Se publicaron dos predios ficticios mediante la API tras comprobar la titularidad del vendedor en Hardhat. **Compraventa** usa el NFT 4 y la oferta f4bc7f84-264c-4287-bd0a-8ab6fcc2e237 por 0,05 ETH simulados. **Vencimiento** usa el NFT 5 y la oferta edc15c0b-44c0-4639-8503-7f1c11f9091b por 0,075 ETH simulados. Ambas ofertas quedaron listas para recibir solicitudes.
- Se verificó en MySQL la vinculación de la billetera compradora `0x2D95…12a2`: cuenta activa, desafío de Chain ID 31337 consumido y registro `wallet.link` a las 09:12:04, hora del servidor. La verificación conjunta confirmó la dirección esperada y un desafío consumido para cada parte. El operador informó que utilizó MetaMask nativo en el perfil Paul para ambas vinculaciones.
- Se crearon por la API las solicitudes de prueba `9c04e371-2dbe-4eeb-9a3f-83e37b0e17e3` (compraventa) y `8fcff0b9-1fc2-4f21-8d44-838ff06d0bc6` (vencimiento) con la sesión del comprador. Esta preparación no generó transacciones de compraventa.

### T-020 · Recuperación local del 13 de diciembre de 2026

Se restauró el volcado consistente previo de MySQL en predio_t020_restore. La aplicación usa ese esquema. Se conservó predio_ui_ef336c5297 como referencia y se replicaron los permisos de la cuenta de aplicación sobre 16 tablas. CHECKSUM TABLE coincidió antes y después para users (2351627297) y purchase_requests (2386340868). También coincidieron las sesiones al cambiar de esquema.

- En .cache/t020-control/ se conservan original.sql (SHA-256 57466631CC067C0ABCA39DC09F125736BF4BA6CFA887950FA9A17B6D2DCFB29B), reconciled.sql (SHA-256 1976EEDFBB4C9D2170323BAA08A378273164C6935975D25524212561A7EEDFC9), la configuración anterior y verified-chain.json. Son privados y quedan fuera de Git.
- Hardhat EDR 31337 reconstruido con nuevos contratos y hashes. PredioNFT 0xc8b41d08a0ce8121a0f5e49c42d55c73b4dee34f y PredioMarketplace 0x908598c3e01d008a9d9042e7b7cf950fe3635000. Vinculación 0xfc8a8678b87320ec545066cccee25526b2bde76182b2e7c7bd66139596c50fb2. La sincronización verificó código, autoridades y referencias cruzadas.
- Se reprodujeron 27 eventos con cuentas de ensayo. Se cotejó la proyección completa con la del bloque 26 anterior, incluidos los cinco titulares y referencias, el acuerdo liquidado y el vencido. Se actualizaron anclajes de ofertas, dos permisos históricos y 11 referencias de transacción en la copia. Se comprobó el remitente de cada referencia. Los hashes reconstruidos corresponden solo al nuevo entorno local.
- Se asignaron 5 ETH simulados iniciales a las seis cuentas. Las cuatro de ensayo consumieron gas o participaron en la recreación. Las dos billeteras nativas conservan 5 ETH simulados cada una. ownerOf y tokenByProperty coincidieron en los cinco NFT.
- GET /api/v1/requests/mine autenticado por ambas partes devolvió las solicitudes 9c04e371-2dbe-4eeb-9a3f-83e37b0e17e3 y 8fcff0b9-1fc2-4f21-8d44-838ff06d0bc6 pendientes. Las ofertas de NFT 4 y 5 están disponibles por 0,05 y 0,075 ETH simulados. Faltan las operaciones nativas en escritorio y móvil.
- Se minó un bloque de prueba y se reprodujo el registro en un proceso independiente. El hash del bloque 30 coincidió con MySQL, 0x557fda3d201b00e162682217417e62aacc3099ed3345340179bb7c940d5e5932, fresh=1. La API informó stale=false. Se probó el lanzador con servicios activos.

#### Arranque local de T-020

Desde PowerShell en la raíz ejecutar `./scripts/start-t020.ps1`. Usa MySQL 33316, el nodo 8545 y la aplicación 3000. Evitar el nodo efímero de Hardhat en este puerto. El lanzador verifica la vinculación y la salud de la API. Para ensayar la reproducción en memoria sin abrir puertos ejecutar `node scripts/t020-node.js --check`.

El nodo guarda saldos iniciales, transacciones firmadas, tiempos y hashes en storage/private/t020-chain.json mediante reemplazo atómico. Verifica cada bloque al arrancar. Acepta transacciones firmadas por la billetera y mina bloques de mantenimiento para mantener vigentes los plazos. Conservar en privado ese archivo, la versión instalada de Hardhat, .cache/phase6 (server.env y recovered.json), los documentos y MySQL. Si falla la validación, preservar los archivos y revisar la copia antes de iniciar otra cadena. El arranque es manual.

### T-020 · Aceptaciones nativas y simulación de depósitos · 13/12/2026

El operador informó que firmó ambas aceptaciones en MetaMask nativo. En Hardhat 31337 se cotejaron los recibos con los bloques canónicos, el remitente vendedor, el marketplace y todos los campos de AgreementAccepted proyectados en MySQL.

| Acuerdo | NFT | ETH de prueba | Bloque | Estado del recibo | Gas usado | Transacción |
|---|---|---|---|---|---|---|
| 3 | 4 | 0,05 | 34 | 1 | 254738 | 0xfdbf717d954a751fd0f57325ceffdfe66af283960f4efa251ab6a3a0f3f15d4b |
| 4 | 5 | 0,075 | 35 | 1 | 254774 | 0x30866a823b8f9470b99b1d64b15545c1f16d3b8cdf946243a0e35870ea2ffa70 |

La reproducción independiente confirmó el bloque 35 con hash 0x8bdf1b463d132e30bc823cc5dfb221f5d36869f888c69edd56e4399f6e9e08d5. La API autenticada del comprador habilitó deposit en ambos acuerdos con stale=false. Saldo inicial de 5 ETH simulados. Las dos llamadas de simulación con el comprador y los importes exactos tuvieron éxito, con estimación individual de 42 685 unidades de gas. No se transmitieron depósitos. Vencimientos en Lima el 14/12/2026 a las 17:30:08 y 17:31:04 respectivamente. Pendientes las firmas del comprador y la verificación de DepositReceived. Reservar el NFT 5 para la prueba de vencimiento.

### T-020 · Depósitos nativos del comprador · 13/12/2026

El operador confirmó el uso de MetaMask nativo. Se verificaron en Hardhat 31337 el remitente comprador, el contrato destinatario, el valor, la llamada deposit, el estado 1 de cada recibo y la coincidencia de los hashes de bloque y argumentos de DepositReceived con MySQL.

| Acuerdo | NFT | ETH simulados | Bloque | Gas usado | Transacción |
|---|---|---|---|---|---|
| 3 | 4 | 0,05 | 44 | 37 680 | 0xc1654354e122c9a5373abf5c3510681fa399257e99ddbe624685ca994171eacb |
| 4 | 5 | 0,075 | 42 | 37 680 | 0xab681a26e387459981412d02dfca9edbb959aa2594a9e054e9ef341a56d4aadd |

getAgreement confirmó Funded en ambos casos. MySQL conservó ambos acuerdos activos en estado funded y ownerOf confirmó al vendedor como titular de ambos NFT. El marketplace tenía 0,125 ETH simulados y el comprador 4,87492438626058152 ETH. La API informó stale=false. La reproducción independiente verificó el bloque 44 con hash 0x546837706405e25e964486ca0357cf1ee62c0e0de563eea80e2c7c6ea673641a.

La simulación de settle(3) desde la cuenta compradora terminó correctamente con estimación de 127 572 unidades de gas. Queda pendiente la firma de la liquidación del NFT 4. El acuerdo 4 del NFT 5 se conserva financiado para probar el cierre por vencimiento y el retiro del crédito del comprador.

### T-020 · Liquidación del acuerdo 3 y ensayo aislado del acuerdo 4 · 13/12/2026

El operador informó confirmación en MetaMask. Hardhat 31337 confirmó la transacción 0x45681f3ac310c44fd100557b2d0597693f7e2609c7e642a8a94a63bd81d6cb70 enviada por el comprador al marketplace, recibo exitoso, 114 191 unidades de gas, bloque 47 con hash 0xc52b076f4c207be18e16952679b93f00e4a8331e319257612a5bdb810577fcc5. Se cotejaron CreditAccrued, Transfer y AgreementSettled con MySQL por bloque, contrato, índice y argumentos.

- ownerOf(4) confirmó al comprador 0x2D95…12a2. El acuerdo 3 quedó liquidado. claimableWei del vendedor 0x858B…21E5 y la proyección de MySQL coincidieron en 50 000 000 000 000 000 wei. La simulación de retiro completo tuvo éxito con estimación de 42 938 unidades de gas. Falta la firma nativa del vendedor.
- El marketplace conservaba 0,125 ETH de prueba. El acuerdo 4 seguía financiado por 0,075 ETH y el NFT 5 seguía a nombre del vendedor.
- En una reproducción independiente en memoria, expire(4) devolvió DeadlinePending en 1797287463. En 1797287464 (14/12/2026 a las 17:31:04 de Lima) una cuenta de ensayo ejecutó el cierre. Se comprobó Expired, titularidad del vendedor, crédito de 0,075 ETH para el comprador, conservación del crédito del vendedor y simulación satisfactoria del retiro del comprador. No se adelantó la cadena activa. Quedan pendientes en ella el cierre nativo y el retiro del comprador.

### T-020 · Retiro del vendedor y avance de Hardhat hasta el vencimiento

El recibo exitoso 0x497487322d604b0621f69a5986269868e501b3dfd8ee198dfa6f1785ca6d0990 corresponde a withdraw(50000000000000000) en el bloque 53, hash 0x63d56171ae533196935dfb2b62d488944404a2453df1b51244d5bd9ac3816327. CreditWithdrawn coincidió con MySQL en beneficiario e importe. El crédito quedó en cero en ambas fuentes. El saldo pasó de 4,999485196284274474 a 5,049452252235179918 ETH simulados. Se consumieron 32 911 unidades de gas por 0,000032944049094556 ETH. Quedaron 0,075 ETH en el marketplace.

Con autorización del operador se respaldó el historial y se añadió un bloque vacío al registro local sin modificar los 55 bloques anteriores. El único acuerdo activo era el 4. Se reinició el nodo y se verificó por reproducción independiente el bloque 56, hash 0xe5ad14bd387427688f070943d720cfa7825cbf6b0ace79d87feb7203a0e2dfd8, tiempo 1797287464 (14/12/2026 17:31:04 de Lima en la cadena). La API confirmó altura 56 y stale=false. La consulta autenticada del comprador devolvió funded, crédito cero y únicamente expire. La simulación de expire(4) tuvo éxito y estimó 73 908 unidades de gas. Quedan pendientes las firmas nativas de cierre y de retiro del comprador.

### T-020 · Cierre de escritorio y pruebas móviles del 13/12/2026

El operador confirmó el uso de MetaMask nativo en escritorio. Se cotejaron los recibos de Hardhat 31337 con el hash canónico, la llamada, remitente, contrato, índice de log y argumentos en MySQL. Ambos recibos tuvieron estado 1 y fueron enviados por el comprador.

| Bloque | Operación | Gas usado | Hash de transacción |
|---|---|---|---|
| 57 | expire(4), CreditAccrued y AgreementExpired | 63 920 | 0x5bf4153f6069ab085b3c8953942ac4bd1e3dd2b70234e963a00175b653ace926 |
| 58 | withdraw de 0,075 ETH, CreditWithdrawn | 32 935 | 0xc0b12dd0a82de82165b1b4b9248b3f1300dd6d18051b4e4a0c5100265d28e9bb |

El crédito del comprador pasó de 0,075 ETH en el bloque 57 a cero en el 58. El saldo pasó de 4,874809971814259113 antes del cierre a 4,874746018886254633 tras el cierre y a 4,949713069036225418 ETH después del retiro. Las comisiones fueron 0,000063952928004480 y 0,000032949850029215 ETH. El vendedor conservó 5,049452252235179918 ETH. Los saldos son simulados y se consultaron en Hardhat.

- Acuerdo 3 liquidado, NFT 4 del comprador 0x2D95…12a2. Acuerdo 4 vencido, NFT 5 del vendedor 0x858B…21E5. ownerOf, getAgreement, activeByToken y claimableWei coincidieron con la proyección. Ambos créditos y el saldo del marketplace quedaron en cero. Sin reservas activas en los dos NFT.
- MySQL conserva seis vinculaciones activas y cuatro solicitudes. API sincronizada y reproducción independiente del bloque 58, hash 0x253afe8a919189225ef4c6fe4143dbada8510eea112cd73119dfb2789c1692fc. Respaldos privados desktop-complete.sql y desktop-complete.json en .cache/t020-control/.
- Regresión con 40 pruebas de contratos e integración y 9 de API aprobadas. API sobre nodo aislado 18545 y esquema temporal. Teclado, foco, contraste y ancho verificados en acceso y detalle a 360 y 1280 px.
- Chrome con emulación táctil en 360, 390 y 412 px, dos usuarios, dos acuerdos y doce combinaciones. Se comprobó navegación, estados finales, crédito cero, ausencia de acciones repetibles y de desborde horizontal. [Acuerdo 3](evidencias/fase6/t020-final-3.png) y [Acuerdo 4](evidencias/fase6/t020-final-4.png). Repetir con node frontend/test/t020-mobile.mjs en este entorno privado.
- node frontend/test/t020-wallet-mobile.mjs comprobó con proveedor simulado la ausencia de extensión, el rechazo de firma, cambio de cuenta y de red, desconexión y estados pendiente, confirmado, reorganizado y fallido con respuestas simuladas. No se enviaron transacciones adicionales.
- Pendiente MetaMask Mobile nativo. ADB no detectó teléfonos conectados. La validación táctil de Chrome no acredita firmas nativas móviles. T-020 sigue abierta.

**Recorrido móvil aislado.** Con un esquema de ensayo independiente, Hardhat en 18546 y la aplicación en 13006, se adaptó frontend/test/browser.mjs para usar Chrome táctil a 390 × 844 px en todos los roles autenticados. Se completaron vinculación, rechazo de firma, cambio de cuenta y red, emisión, aceptación, depósito, liquidación, retiro del vendedor, vencimiento y retiro del comprador. Los contratos ejecutaron las transacciones en la red aislada con firmantes de prueba EIP-1193. [Crédito por vencimiento en el entorno aislado](evidencias/fase6/t020-movil-aislado.png). El emulador Android disponible carecía de MetaMask y la revisión automática bloqueó la apertura de WebView. Queda pendiente la comprobación con MetaMask Mobile. El plan exige el recorrido móvil sin especificar un teléfono físico.


## Cierre de la Fase 6

**14 de diciembre de 2026 · T-018, T-019 y T-020 completadas · 20/29 tareas (69,0 %).** Se mantiene pendiente la autorización de la Fase 7. La decisión del usuario traslada el recorrido nativo de MetaMask Mobile a mejoras futuras y conserva la adaptación móvil como requisito.

### Criterios verificados

| Comprobación | Resultado |
|---|---|
| MetaMask de escritorio con dos titulares | Las confirmaciones del operador y los recibos de los bloques 34, 35, 42, 44, 47, 53, 57 y 58 documentan las dos operaciones completas. |
| Titularidad y custodia | Se volvió a cotejar Hardhat con MySQL. NFT 4 del comprador, NFT 5 del vendedor, ambos créditos y custodia del contrato en cero. Se reprodujo el bloque 58 con el mismo hash. |
| Reserva | Tras rechazar la firma, se cerró el contexto del vendedor y se inició una sesión nueva. La solicitud conservó su identificador, estado en firma y vencimiento exacto. |
| Errores y estados | Proveedor de prueba con cambio de cuenta y red, desconexión y rechazo. Se verificaron estados pendiente, confirmado, reorganizado y fallido mediante respuestas controladas. La API rearmó la reserva en la reorganización y evitó contabilizar dos veces el reembolso. |
| Accesibilidad y diseño | Teclado y foco a 360 y 1280 px. Contraste principal de 13,15 y 7,21 a 1. Se comprobó el ancho de los paneles a 360, 390, 768, 1024 y 1366 px. |
| Regresión | 40 pruebas de contratos e integración y 11 de API aprobadas, sin fallos finales. Los ensayos adicionales de navegador se contabilizan aparte. |

Las dos ejecuciones finales de navegador utilizaron entornos separados, cuentas ficticias, firmas del proveedor EIP-1193 de prueba, contratos de Hardhat y MySQL. A 1280 y 360 px pasaron registro, vinculación, autorización del validador, revisión, emisión, catálogo, reserva, venta, vencimiento, retiro del vendedor y reembolso del comprador. Una ejecución anterior agotó el tiempo de espera para la segunda aceptación. Las dos repeticiones con diagnóstico y espera ampliada concluyeron correctamente. No se atribuye ese tiempo de espera a una causa sin verificar.

**Android opcional.** Antes del cambio de alcance se verificó el APK oficial 8.23.0, se inició WebView después del arranque de Android y se añadió PredioLocal. Se comprobó la página dentro del navegador de MetaMask. No se completaron firmas nativas móviles. [WebView](evidencias/fase6/t020-android-webview.png) · [Red añadida](evidencias/fase6/t020-metamask-red.png) · [Aplicación en MetaMask](evidencias/fase6/t020-metamask-conectado.png).

### Perfiles y paneles

Se respaldó MySQL antes de aplicar la migración 005. La base activa conservó seis cuentas vinculadas, dos compradores, dos vendedores, un administrador y un validador. El control del servidor rechaza perfiles ausentes, privilegios institucionales en el registro y acciones del otro perfil. También se probó la elección única para cuentas antiguas sin clasificar. El frontend oculta la navegación pública al iniciar sesión y bloquea rutas incompatibles. Los contratos inteligentes permanecen sin cambios.

[Registro y capturas por perfil](PERFILES.md) · [Panel del comprador](evidencias/fase6/comprador-1366.png) · [Panel del vendedor](evidencias/fase6/vendedor-1366.png)
## Fase 7 local

15 de diciembre de 2026 · T-021 y T-022 · 21/29 (72,4 %). Cierre aprobado de Fase 6 conservado en Git en 539992b. Fase 8 sin iniciar.

- **T-021.** En Chrome sin sesión, `node frontend/test/passports.mjs` decodificó con jsQR el PNG servido por la API dentro del navegador y abrió su dirección exacta. [NFT 4 a 360 px](evidencias/fase7/nft-4.png) y [NFT 5 a 1280 px](evidencias/fase7/nft-5.png). Sin cookies ni desborde horizontal, hash desplegable y respuesta 404 para 999999. Se verificó el acceso anónimo a los metadatos y la lista de campos permitidos.
- **Límite de T-021.** El QR apunta al equipo local. La revisión automática bloqueó el lanzamiento de WebView por ADB. Falta escanear desde otro dispositivo con un origen HTTPS académico autorizado y comprobar la misma ficha sin sesión. No se cambió el tokenURI de los contratos existentes.
- **T-022.** Red 31337, contrato NFT `0xc8b41d08a0ce8121a0f5e49c42d55c73b4dee34f`. Cinco eventos para el NFT 4 liquidado y cuatro para el NFT 5 vencido. Historial ordenado por bloque e índice. Los depósitos se enlazan mediante la aceptación canónica. Los retiros agregados se excluyen. La API local respondió con MySQL operativo, altura 65 y stale=false.
- **Regresión.** `node scripts/test-api.js` (npm run test:api:isolated) pasó 14/14 con MySQL de ensayo y Hardhat en 18545, incluidos permisos, reorganización, desfase y recuperación del RPC. `node scripts/hardhat.js test mocha` pasó 40/40 de contratos e integración. Los dos casos unitarios de API también detectados por Hardhat se cuentan una sola vez. El enlace de Etherscan se probó con una transacción de ensayo para 11155111. Sin despliegue en Sepolia.
- **Interfaz.** Pasaron roles.mjs con capturas redirigidas al directorio temporal para preservar la Fase 6, accessibility.mjs a 360 y 1280 px y t020-wallet-mobile.mjs con proveedor simulado.
- **Flujo completo.** `node frontend/test/isolated.mjs` terminó con código 0 en el puerto 13006. Se comprobaron la reserva tras cambiar de sesión, la transferencia y el retiro del vendedor, y la devolución por vencimiento con el NFT en poder del vendedor. Se utilizó una billetera de prueba simulada.

## Cierre de la Fase 7

15 de diciembre de 2026 · T-021 y T-022 verificadas · 22 de 29 tareas (75,9 %). Fase 8 sin iniciar.

El usuario confirmó el escaneo real del QR en iPhone y la validación multidispositivo de los pasaportes e historiales de los NFT 4 y 5. Esta prueba completa la aceptación pendiente de T-021. Las capturas de Chrome del registro anterior corresponden a la prueba local.

| Evidencia pública | Resultado en Hardhat 31337 |
| --- | --- |
| [NFT 4 · Metadatos e historial](evidencias/fase7/nft-4.json) | Cinco eventos desde la emisión hasta la transferencia y liquidación |
| [NFT 5 · Metadatos e historial](evidencias/fase7/nft-5.json) | Cuatro eventos desde la emisión hasta el vencimiento |

Se compararon las dos rutas de metadatos de cada token con su ficha anónima. Coincidieron nombre, descripción, enlace, área, zona, red, contrato y token. Para los nueve eventos se comprobó el recibo exitoso, el bloque canónico, el índice del evento y el contrato emisor. Los JSON conservan las direcciones locales de la aplicación. La lectura directa de tokenURI en Hardhat devolvió https://predios.example/metadata/4 y https://predios.example/metadata/5, referencias de ensayo. No se modificaron los contratos ni se fijó una dirección temporal en cadena.

La prueba HTTPS sirvió una copia temporal de los campos públicos de ambos NFT. Se decodificaron ambos QR y se comprobó que external_url abría la ficha correspondiente y que los hashes del historial aparecían en ella. Las rutas de sesión, configuración, RPC, almacenamiento, salud y otros NFT probadas devolvieron 404. El túnel solo apuntaba al servidor temporal de loopback en el puerto 18421. Tras el cierre se verificó la ausencia de escucha y del proceso de reenvío, y la URL externa de metadatos devolvió HTTP 502.

### Capturas móviles de T-021

El 15 de diciembre de 2026 se incorporaron las seis capturas originales aportadas por el usuario. Se comprobó por SHA-256 que las copias son idénticas a los adjuntos. Los nueve eventos visibles coinciden con los registros JSON anteriores en tipo, bloque e índice.

| Predio | Capturas | Resultado |
| --- | --- | --- |
| NFT 4 · Moche | [Ficha](evidencias/fase7/movil-4-ficha.png) · [QR y primeros eventos](evidencias/fase7/movil-4-qr.png) · [Liquidación](evidencias/fase7/movil-4-liquidacion.png) | Transferencia y liquidación en el bloque 47, eventos 1 y 2. |
| NFT 5 · Laredo | [Ficha](evidencias/fase7/movil-5-ficha.png) · [Historial](evidencias/fase7/movil-5-historial.png) · [Vencimiento](evidencias/fase7/movil-5-vencimiento.png) | Acuerdo vencido en el bloque 57, evento 1. |

Las imágenes muestran el enlace a los metadatos ERC-721. Su contenido se verificó por separado mediante la API. El QR pertenece a la demostración temporal ya cerrada.

## Fase 8 en curso

16 de diciembre de 2026. T-024 completada en Sepolia (11155111). [Manifiesto](../deployments/sepolia.json) y [recibos y fuentes verificadas](evidencias/despliegue-sepolia.md#despliegue-confirmado). Avance 24/29 (82,8 %). T-025 y Fase 9 sin iniciar.

### Historial de preparación del 15 de diciembre de 2026

- T-023 verificada. [Regresión local, incidencia y repetición](evidencias/regresion-local.md). Pasaron los contratos, API, integración, perfiles, accesibilidad y ambos recorridos de compraventa.
- T-024 en preparación. [Comprobación de PublicNode y guía de configuración](evidencias/despliegue-sepolia.md). Al inicio de la fase estaban pendientes las credenciales, el despliegue, la vinculación y la verificación en Etherscan.
- T-025 depende de T-024. No se han enviado transacciones en Sepolia. Fase 9 sin iniciar.

### T-024 · Financiación y preparación del control

15 de diciembre de 2026. [Lecturas de los dos proveedores y procedimiento de comprobación](evidencias/despliegue-sepolia.md#financiación-verificada--15-de-diciembre-de-2026). Alchemy y PublicNode coincidieron en 0,4275 SepoliaETH en el bloque 12346813. Todas las cuentas cubren el escenario previsto. El [control manual en MetaMask](evidencias/despliegue-sepolia.md#control-manual-verificado) se completó en orden, 4/4. Quedan pendientes el origen permanente, el esquema aislado y el despliegue verificado. Sin transferencias ni despliegues. Avance sin cambio, 23/29.

### T-024 · Preparación de Cloudflare Workers

16 de diciembre de 2026. [Configuración y actualización de prediounico-sepolia](../worker/README.md). Se ejecutaron npm ci y npm run check desde worker. Pasaron 5/5 pruebas de exportación, reorganización, validación, rutas, contenido y QR. Pasaron además 3/3 pruebas de configuración y control de cuentas. npm audit informó cero vulnerabilidades.

Wrangler 4.173.1 validó deploy y versions upload con --dry-run. Solo se enlazó ASSETS y el paquete inicial contiene 404.html sin tokens. Con node verify-local.js el emulador sirvió cinco rutas públicas de ensayo con 200 y rechazó con 404 un token inexistente, /.env, /api/v1/admin y /public.json. Se cerró el emulador. Los datos sintéticos quedaron fuera del paquete. La revisión con Gitleaks no detectó secretos.

Quedan pendientes conectar Workers Builds y autorizar la primera publicación. No se creó un origen HTTPS ni una versión remota. No se desplegaron contratos. T-024 continúa abierta.

### T-024 · Worker de producción y MySQL independiente

16 de diciembre de 2026. [Evidencias de HTTPS, rutas y esquema](evidencias/despliegue-sepolia.md#origen-https-de-producción). Se confirmó el origen del Worker comunicado por el usuario, con catálogo aún vacío. Las rutas privadas ensayadas respondieron 404 sin contenido. El perfil Sepolia está separado de Hardhat. MySQL 8.4.13 en 127.0.0.1:33317 superó las cinco migraciones, el reinicio y la revisión de permisos. No se desplegaron contratos ni se inició la Fase 9. T-024 en curso, 23/29 tareas cerradas.

### T-024 · Simulación validada en dos RPC

[Auditoría de gas y vinculación](evidencias/despliegue-sepolia.md#auditoría-de-gas-y-vinculación). Las tres operaciones consumieron 38 425 112 gas en simulación. Fondos suficientes, recorrido local completado y servicios temporales inactivos. Pendiente autorización de despliegue. Fase 8, 23/29.

## Revisión de interfaces previa a T-025

16 de diciembre de 2026. [Informe y pruebas](evidencias/rediseno.md) · [Galería actual de 35 vistas](evidencias/rediseno/index.html). Registro público comercial, alta institucional independiente y pruebas aisladas. Transacciones en pausa hasta la aprobación del usuario. Fase 8 abierta, 24/29.

17 de diciembre de 2026. [Limpieza de la interfaz y comprobaciones sin transacciones](evidencias/limpieza-interfaz.md).
