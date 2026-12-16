# T-024 · Contratos verificados en Sepolia

## Despliegue confirmado

16 de diciembre de 2026. Red 11155111. [Manifiesto definitivo](../../deployments/sepolia.json). Se ejecutó scripts/deploy-sepolia.js con el perfil production y autorización específica para el plan `0xd647be412e7358a5ac4aa0b46ecbc30e3f87e6d24af9e855a3c39785b2797395`. Control previo en el bloque 12351598. Nonce inicial 0, final 3. No repetir el despliegue.

| Operación | Bloque | Gas | Precio efectivo (wei/gas) | Recibo |
| --- | ---: | ---: | ---: | --- |
| [PredioNFT](https://sepolia.etherscan.io/address/0x586542F67952B717B8ADC5F1A618D4A05B8BA68f#code) | 12351600 | 21067351 | 438041 | [0x91e56a618e5dc6d37d83d2ae9704f49fffabd9ce1d4ebf103a77ccc3ac895893](https://sepolia.etherscan.io/tx/0x91e56a618e5dc6d37d83d2ae9704f49fffabd9ce1d4ebf103a77ccc3ac895893) |
| [PredioMarketplace](https://sepolia.etherscan.io/address/0xa375826758F9562debcacEd1EC2521B145Ed166a#code) | 12351603 | 17224063 | 427556 | [0x3d1440088d416e2594f7b16f9786ea288d4151d728ce33bea9e3c49b1f1f759d](https://sepolia.etherscan.io/tx/0x3d1440088d416e2594f7b16f9786ea288d4151d728ce33bea9e3c49b1f1f759d) |
| MarketplaceBound | 12351606 | 133698 | 424776 | [0x5565f491e2c91810c67e34d0302aeaa7f87cbf38b31374fc53e12091018c0cea](https://sepolia.etherscan.io/tx/0x5565f491e2c91810c67e34d0302aeaa7f87cbf38b31374fc53e12091018c0cea) |

Los tres recibos tienen estado 1 y al menos tres confirmaciones. Alchemy y PublicNode coincidieron en bloques, código, permisos y gastos. Consumo de 38 425 112 gas. Coste de 0,000016649406681067 SepoliaETH frente al máximo autorizado de 0,005125. El saldo del inicializador pasó de 0,05 a 0,049983350593318933.

El NFT emitió un único MarketplaceBound con PredioMarketplace. Las referencias son recíprocas. Una segunda vinculación por llamada estática revirtió con MarketplaceAlreadyBound. Se ajustaron las pruebas para cotejar los datos ABI exactos del error de Hardhat. Solo el administrador de las siete cuentas tiene DEFAULT_ADMIN_ROLE en ambos contratos. Ninguna tiene validador activo. Se comprobaron firmantes, dominios EIP-712, demora de 3600 s y duración de 86400 s.

Etherscan V2 verificó las dos fuentes. getsourcecode devolvió Solidity v0.8.34+commit.80d5c536 y argumentos idénticos a los codificados en el manifiesto, incluida la URI de metadatos. Los hashes del código en cadena coinciden con la simulación. No se emitieron NFT ni se probó un token real. MySQL Sepolia cerró correctamente a las 20:16:40 UTC. T-025 y la Fase 9 siguen sin iniciar.

## Historial anterior al despliegue

15 de diciembre de 2026. Las siete cuentas están configuradas y los saldos comprobados. Los pasos de alta sirven para reproducir la configuración en un entorno nuevo. No regenerar las cuentas existentes. El despliegue, la vinculación y la verificación pública siguen pendientes. No hay manifiesto Sepolia. El script de despliegue actual está limitado a localhost.

## 1. Archivo privado

En VS Code abre el archivo .env de la raíz, ya creado a partir de [.env.example](../../.env.example). Si vuelves a abrir el proyecto, conserva los valores que hayas guardado. Desde la terminal PowerShell de la raíz ejecuta:

    git check-ignore -v .env
    git ls-files -- .env

El primero debe señalar la regla .env y el segundo no debe devolver archivos. Nunca uses git add -f con datos privados. No compartas capturas del editor, claves, frases de recuperación, tokens de túnel ni URL con credenciales. Conserva el archivo y sus copias en almacenamiento privado. No uses cuentas con fondos reales.

## 2. Alchemy y Etherscan

1. En el [panel de Alchemy](https://dashboard.alchemy.com/) inicia sesión y abre Apps. Elige la aplicación predeterminada o crea PredioUnico-Sepolia. Habilita Ethereum y busca Ethereum Sepolia entre los endpoints. Copia la URL HTTPS completa en SEPOLIA_RPC_URL. Su prefijo es https://eth-sepolia.g.alchemy.com/v2/ y el sufijo es secreto. Conserva SEPOLIA_RPC_FALLBACK_URL tal como está. [Guía de Alchemy](https://www.alchemy.com/docs/create-an-api-key).
2. Entra en [Etherscan](https://etherscan.io/myapikey), verifica tu correo y abre API Keys. Crea una clave para PredioUnico y guárdala en ETHERSCAN_API_KEY. [Guía de Etherscan](https://info.etherscan.com/api-keys/).
3. Guarda los cambios en el editor. Mantén APP_CHAIN_ID=31337. No cambies la base de datos, el almacenamiento, la configuración activa de T-020 ni el manifiesto local.

## 3. Tres cuentas técnicas

Con el editor guardado y sin cambios pendientes, ejecuta una sola vez:

    node scripts/sepolia-config.js --generar

Esta opción genera tres pares aleatorios independientes localmente y escribe únicamente en los seis campos vacíos de .env. Si alguno ya está ocupado, se detiene. Reabre .env después. Guarda una copia cifrada antes de solicitar fondos. No se requiere enviar claves por chat ni importar estas cuentas a MetaMask.

| Dirección pública | Clave privada local | Uso |
| --- | --- | --- |
| SEPOLIA_INITIALIZER_ADDRESS | SEPOLIA_DEPLOYER_PRIVATE_KEY | Despliegue y enlace único |
| SEPOLIA_ATTESTATION_SIGNER_ADDRESS | APPROVAL_SIGNER_PRIVATE_KEY | Firma de constancias |
| SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS | ACCEPTANCE_SIGNER_PRIVATE_KEY | Firma de permisos de aceptación |

## 4. Cuatro cuentas de usuario

En un perfil de navegador dedicado a ensayos, usa una billetera MetaMask de prueba. En el selector de redes activa [Mostrar redes de prueba](https://support.metamask.io/configure/networks/how-to-view-testnets-in-metamask/) y elige Ethereum Sepolia, red 11155111. En el selector de cuentas usa Agregar cuenta hasta tener cuatro distintas. Nómbralas Admin, Validador, Vendedor y Comprador. Copia únicamente la dirección pública Ethereum de cada una en SEPOLIA_ADMIN_ADDRESS, SEPOLIA_VALIDATOR_ADDRESS, SEPOLIA_SELLER_ADDRESS y SEPOLIA_BUYER_ADDRESS, respectivamente. Mantén SEPOLIA_ADMIN_DELAY=3600.

Solicita ETH de prueba en un [faucet de Ethereum Sepolia](https://ethereum.org/developers/docs/networks/#sepolia) para el inicializador y las cuatro cuentas de usuario. El comprador necesita cubrir depósitos y gas. Las dos autoridades de firma no necesitan gas para las firmas fuera de cadena. No pagues por ETH de prueba ni introduzcas una clave privada en un faucet.

## 5. HTTPS estable

El origen elegido es Cloudflare Workers. Consultar la [configuración del Worker](../../worker/README.md). No usar túneles de sesión ni direcciones de vista previa en el contrato. El [perfil Sepolia](#origen-https-de-producción) utiliza el dominio de producción del Worker. El perfil local permanece separado.

## 6. Comprobar sin firmar

    node scripts/sepolia-config.js
    node scripts/check-sepolia.js

El primer comando revisa formato, separación de roles, pares de claves y exclusión de Git sin conectarse a Internet. El segundo consulta RPC, cabecera, tarifas y saldos públicos. Puede terminar con éxito con un solo proveedor disponible. Para avanzar hacen falta ambos proveedores, control de las cuentas, fondos suficientes, una prueba real de la clave de Etherscan y del origen HTTPS y un esquema MySQL separado para Sepolia. No se debe usar el resultado de formato como autorización de despliegue.

## Lectura inicial anterior a la financiación

PublicNode respondió en la red 11155111, bloque 12345385, hash 0xd264b8702fc8e3d855bf6ead5fdb9d8cb07fcc4aef0d07bd0a7fcd90183aa941. Alchemy y los saldos quedaron sin validar. El archivo .env se comprobó ignorado y sin seguimiento. Las dos pruebas de configuración con datos efímeros pasaron mediante node --test test/api/sepolia-config.test.js.

## Financiación verificada · 15 de diciembre de 2026

Lectura con `node scripts/sepolia-balances.js` en Ethereum Sepolia 11155111. Alchemy y PublicNode devolvieron el mismo hash antes y después de consultar los siete saldos por número de bloque. [Bloque 12346813](https://sepolia.etherscan.io/block/12346813), 21:35:36 de Lima (16 de diciembre a las 02:35:36 UTC), hash `0x1f6d27d92f39f7a95790958f2d9f2afac946ab77c98e4bdbf032320995191171`. Se omiten vínculos entre direcciones y perfiles en esta evidencia. Los importes son SepoliaETH.

| Rol | Esperado | Alchemy | PublicNode | Gas presupuestado en unidades antes del margen | Capital y gas con margen |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inicializador | 0,050 | 0,050 | 0,050 | 5 602 303 | 0,000012617586 |
| Administrador | 0,055 | 0,055 | 0,055 | 200 000 | 0,000000450443 |
| Validador | 0,103 | 0,1025 | 0,1025 | 539 896 | 0,000001215962 |
| Vendedor | 0,050 | 0,050 | 0,050 | 691 604 | 0,000001557641 |
| Comprador | 0,170 | 0,170 | 0,170 | 202 216 | 0,125000455434 |
| Firmante de constancias | 0 | 0 | 0 | 0 | 0 |
| Firmante de aceptaciones | 0 | 0 | 0 | 0 | 0 |
| Total | 0,428 | 0,4275 | 0,4275 | | |

Se comparó en wei sin redondear. La diferencia de 0,0005 corresponde al validador. El código de salida 2 indica una diferencia respecto al objetivo o saldo insuficiente. En esta ejecución solo difirió el objetivo del validador. La última columna redondea hacia arriba.

Ambos RPC cotizaron 1 876 845 wei por unidad de gas. Se aplicó un margen del 20 % sobre el gas de [ensayos locales](gas-local.md) y una provisión estimada de 200 000 unidades para habilitar al validador y cambiar y restaurar el plazo. Se contemplan dos aprobaciones y emisiones, dos aceptaciones, liquidación y retiro por el vendedor, dos depósitos de 0,050 y 0,075, cierre del vencimiento y retiro por el comprador. Se reserva el capital íntegro antes de la devolución. Los dos firmantes operan fuera de cadena. Cada cuenta cubre su parte incluso con una tarifa hipotética de 1 gwei y el mismo margen. Recalcular antes de firmar. La lectura de saldos por sí sola no acredita control ni origen de los fondos.

## Control local de las cuentas

1. Ejecutar `node scripts/sepolia-control.js` desde la raíz y abrir http://127.0.0.1:18324 en el navegador que tiene MetaMask. No publicar este servicio.
2. Elegir Ethereum Sepolia y conectar la dirección del rol correspondiente. Seleccionar Administrador, Validador, Vendedor y Comprador por turnos. Revisar en MetaMask el texto T-024, el origen local, la dirección, el rol, 11155111, el reto aleatorio y su vencimiento a cinco minutos. Solo se pide personal_sign. Rechazar solicitudes de transacción o aprobación de activos.
3. Confirmar las cuatro firmas válidas en la misma ejecución. El servidor recupera el firmante, consume el reto y muestra hora UTC, rol, dirección pública y contador. No guarda firmas. Anotar solo la hora y el resultado por rol. Cerrar con Ctrl+C. La red se comprueba en el navegador y figura en el mensaje. La firma acredita control de la dirección, no una operación en cadena.

Pruebas realizadas con claves efímeras mediante `node --test test/api/sepolia-control.test.js test/api/sepolia-config.test.js`. Tres pruebas aprobadas, incluidas repetición, sustitución, vencimiento y firmante incorrecto. Comprobación HTTP local de cuatro botones, reto de origen propio 200 y origen ajeno 400. Las firmas manuales se completaron en la sesión descrita a continuación.

### Control manual verificado

15 de diciembre de 2026 en Lima. El sitio local detectó inicialmente Hardhat (31337). Tras cambiar el sitio a Ethereum Sepolia (11155111), el usuario confirmó en MetaMask cuatro mensajes personal_sign. El servidor recuperó y cotejó cada dirección con la configurada para su rol en una misma sesión.

| Orden | Rol | Hora de Lima | Resultado del servidor |
| --- | --- | --- | --- |
| 1 | Administrador | 21:43:38.609 | Válida · 1/4 |
| 2 | Validador | 21:44:39.717 | Válida · 2/4 |
| 3 | Vendedor | 21:45:13.746 | Válida · 3/4 |
| 4 | Comprador | 21:45:31.008 | Válida · 4/4 |

Los mensajes acreditan control de las cuatro direcciones en ese momento. No otorgan permisos en los contratos. Sin transacciones, gas ni almacenamiento de firmas o claves en el registro.

## Origen HTTPS de producción

El usuario comunicó el despliegue de [prediounico-sepolia](https://prediounico-sepolia.alessandrorr1007.workers.dev). Comprobación externa del 16 de diciembre de 2026 a las 10:03:17 de Lima (15:03:17 UTC). Se validó el certificado con el almacén de confianza del sistema, sin desactivar TLS. curl informó ssl_verify_result=0. Se consultaron directamente las rutas de producción sin seguir redirecciones.

| Comprobación | Resultado |
| --- | --- |
| GET /, /metadata/1, /images/1, /qr/1, /history/1 | 404, sin cuerpo |
| GET /pasaporte/11155111/0x1111111111111111111111111111111111111111/1 y los alias /api/v1/passports/1/qr e /history | 404, sin cuerpo |
| GET /.env, /.env.sepolia, /public.json, /wrangler.jsonc, /backend/server.js | 404, sin cuerpo |
| GET /api/v1/admin, /api/v1/auth, /api/v1/documents, /api/v1/health, /storage/private/ | 404, sin cuerpo |
| HEAD y POST vacío a /metadata/1 | 404 y 405 respectivamente |

Las 18 lecturas GET devolvieron Server cloudflare, Cache-Control no-store y X-Content-Type-Options nosniff. El estado corresponde a la copia vacía de worker/public.json. No se ha probado un NFT real con respuesta 200 en producción. Los resultados positivos con un token sintético corresponden al emulador anterior. Repetir en producción después de emitir y actualizar la [copia pública](../../worker/README.md). El Worker no da acceso a Express, MySQL ni RPC en las rutas ensayadas.

Configuración exclusiva de .env.sepolia, ignorado por Git:

- PUBLIC_BASE_URL=https://prediounico-sepolia.alessandrorr1007.workers.dev
- SEPOLIA_METADATA_BASE_URI=https://prediounico-sepolia.alessandrorr1007.workers.dev/metadata/
- APP_CHAIN_ID=11155111, PORT=13007, CHAIN_MANIFEST=deployments/sepolia.json

El validador local lee .env y después aplica .env.sepolia. El perfil del servidor de Sepolia debe cargar .env.sepolia antes de los valores predeterminados de .env. El manifiesto público está pendiente. No se arrancó la API de Sepolia ni se modificó la aplicación local.

## MySQL independiente verificado

Antes de la preparación, los servicios locales de T-020 estaban detenidos. Se conservó un respaldo privado en frío de MySQL y de los archivos de persistencia, configuración y manifiestos locales. Tras la preparación se cotejaron por SHA-256 los 452 archivos de datos locales, t020-chain.json, server.env, recovered.json y localhost.json con el respaldo. Todos coincidieron. MySQL Sepolia usa una instancia independiente de MySQL 8.4.13, otro directorio de datos, solo loopback 127.0.0.1:33317, MySQL X desactivado, esquema predio_unico_sepolia. No se importaron usuarios, documentos, NFT ni proyecciones de Hardhat.

- Se verificó que la instancia inicial solo contenía esquemas de sistema y que no existían los usuarios nuevos. Se separaron las cuentas predio_sep_app y predio_sep_mig y sus credenciales de la de aprovisionamiento. Los secretos y el almacenamiento privado permanecen fuera de Git.
- Se aplicaron 001_identity, 002_properties, 003_market, 004_chain y 005_commercial_profiles. La segunda ejecución comprobó los checksums. Las 17 tablas de aplicación quedaron vacías, además de la tabla de control de migraciones. Los 43 permisos de tabla de la aplicación coinciden con appPermissions. El único esquema de negocio visible para esa cuenta es predio_unico_sepolia.
- Se comprobó el arranque repetido y el reinicio de la instancia de Sepolia mediante scripts/start-sepolia-mysql.ps1. La comprobación de migraciones también pasó tras el reinicio. El perfil de ejecución no incluye las contraseñas de migración ni de aprovisionamiento.
- Para volver a iniciar solo esta instancia desde la raíz en PowerShell, ejecutar ./scripts/start-sepolia-mysql.ps1. No sustituir el arranque de Hardhat. Antes de ejecutar el backend de Sepolia se deberá comprobar el manifiesto autorizado y la identidad de cadena.

T-024 sigue abierta. Pendientes la autorización y ejecución del despliegue de contratos, el enlace único, la verificación de ambos en Etherscan y la validación del manifiesto, roles y metadatos publicados.

## Auditoría de gas y vinculación

16 de diciembre de 2026, 20:08:48 UTC. Ejecutar `node --use-system-ca scripts/audit-sepolia.js` con artefactos de producción y perfiles privados. Alchemy y PublicNode coincidieron en el bloque 12351578 de Sepolia, hash `0xb5607f34c8d7e31d6c39bee40e62d17de0dcf51124cf48b71549e7af90cfab55`. Etherscan V2 indicó la misma altura.

| Operación | eth_estimateGas | eth_simulateV1 validado | Tope propuesto |
| --- | ---: | ---: | ---: |
| PredioNFT | 21 235 719 | 21 067 351 | 28 000 000 |
| PredioMarketplace | 17 361 929 | 17 224 063 | 23 000 000 |
| bindMarketplace | 134 811 | 133 698 | 250 000 |
| Total | 38 732 459 | 38 425 112 | 51 250 000 |

Para estimar por separado se inyectó en memoria el código de los contratos precedentes y se avanzó el nonce del inicializador. Sin avanzar ese nonce, la segunda creación intenta reutilizar la primera dirección. La simulación secuencial independiente conservó el estado de los constructores, con validation=true y los tres topes propuestos.

El ensayo local de unos 5,6 millones usa otra tarifa de estado. Con [EIP-8037](https://eips.ethereum.org/EIPS/eip-8037), depositar 12 682 + 10 557 bytes pasa de 200 a 1530 gas por byte. Solo ese cambio explica 30 907 870 gas adicionales. También cambian la creación de cuentas, las escrituras de almacenamiento y la ejecución. El objetivo Prague del compilador no determina la tarifa de la red. Los 16 777 216 de [EIP-7825](https://eips.ethereum.org/EIPS/eip-7825) limitan la ejecución bajo estas reglas. El límite total por transacción es 4 294 967 295, sujeto al presupuesto del bloque (200 000 000 observado). Ambos nodos validaron la secuencia. La inclusión en un bloque futuro sigue dependiendo de su capacidad y tarifa.

Solidity 0.8.34, Prague, optimizador 200. ABI y código de ejecución cotejados con los artefactos, normalizando los campos inmutables para comparar la plantilla. Hashes Keccak-256 completos de creación y ejecución simulada, respectivamente.

- PredioNFT en `0x586542F67952B717B8ADC5F1A618D4A05B8BA68f` (nonce 0). `0x24693654fc4c9cd98ceb34f3d8a56b4d8978be1bb7077c691458902d93608a44` y `0x3189be08e9f28dadcee78ca4266db9f78ec88037eb66c2fd7fc7d6feb2899e20`.
- PredioMarketplace en `0xa375826758F9562debcacEd1EC2521B145Ed166a` (nonce 1). `0xf9780390c346dd5c05d60f884248c9c213029c77ad05ad1dcdc7092d1267ef69` y `0x739fe162ec3e02addbb830a9ff435fcb81eaecf3b4f86b4aa2676583d2decafb`.

Direcciones libres, condicionadas al orden y nonce del inicializador. Se codificó la URI HTTPS indicada arriba. Se leyeron administrador, demora de 3600 s, firmantes correspondientes, dominios EIP-712 de cadena 11155111 y duración de 86400 s. El NFT emitió exactamente un MarketplaceBound con la dirección prevista en la tercera operación. marketplace() y nft() confirmaron el enlace recíproco simulado.

A 380 328 wei por gas, el consumo simulado equivale a 0,000014614145996736 SepoliaETH. A 0,1 gwei con todos los topes, el máximo es 0,005125 sobre 0,05 disponibles. Saldos y reservas respectivas de administrador 0,055 / 0,00025, validador 0,1025 / 0,00065, vendedor 0,05 / 0,00085 y comprador 0,17 / 0,12525 (incluye capital). Los dos firmantes sin saldo firman fuera de cadena. Las reservas posteriores son presupuestos, no mediciones.

Se recuperaron los resultados satisfactorios de regression.log, api2.log y browser2.log en la caché privada. API 14/14. El segundo recorrido terminó con código 0 tras probar cuentas, PDF privado, validación, emisión local, catálogo a 360 y 1280 px, rechazo de firma, cambio de cuenta/red, reserva en sesión nueva, venta, retiros y devolución por vencimiento. Al retomar, MySQL y los servicios temporales ya estaban detenidos. Sin escuchas en 33317, 33318, 13006, 8545 y 18545.

Viable en simulación. Antes de emitir se requiere autorización explícita, revalidar el plan, saldos, tarifas y nonces y comprobar el aislamiento al reiniciar MySQL. No se ejecutó el camino de emisión. Pendientes recibos reales, verificación de fuentes, manifiesto y metadatos de un token real. T-024 abierta, Fase 9 sin iniciar.
