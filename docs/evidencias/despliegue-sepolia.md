# T-024 · Preparación de Sepolia sin despliegue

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

El origen elegido es Cloudflare Workers. Consultar la [configuración del Worker](../../worker/README.md). No usar túneles de sesión ni direcciones de vista previa en el contrato. Conservar los valores locales actuales hasta que se autorice la publicación y se compruebe el dominio definitivo.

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

## Worker de Sepolia en preparación

16 de diciembre de 2026. El directorio [worker](../../worker/README.md) se compila de forma independiente para prediounico-sepolia. El módulo permite únicamente lecturas públicas. El archivo public.json comienza vacío (null) porque no se han desplegado los contratos. Los ensayos se generan fuera del directorio publicable. La compilación inicial responde 404 hasta que exista una copia con datos públicos.

La actualización requiere ejecutar el exportador local con la API Sepolia sincronizada, validar la copia completa y revisar los textos antes del commit. Solo después de autorizar y activar Workers Builds se publicarán actualizaciones desde main. El Worker no se conecta a MySQL ni a la aplicación de gestión. Comprobar el dominio de producción, la ruta /metadata/ y la lectura desde otra red antes de fijar la URI en el contrato. La conexión de GitHub y el despliegue siguen pendientes.

## Aislamiento de MySQL pendiente

1. Respaldar y comprobar el entorno local. Comprobar en MySQL 8.4 que no existen previamente el esquema y los dos usuarios elegidos. Usar un perfil privado independiente, por ejemplo .env.sepolia, con DB_HOST=127.0.0.1 y el puerto comprobado de la instancia. No cambiar el arranque de T-020.
2. Usar DB_NAME=predio_unico_sepolia, DB_USER=predio_sep_app y DB_MIGRATION_USER=predio_sep_mig con contraseñas distintas. Separar PROPERTY_HMAC_SECRET, PRIVATE_STORAGE_DIR y los puertos de la aplicación. Configurar DB_SERVER_PUBLIC_KEY si se requiere. Reservar la cuenta de aprovisionamiento para la instalación.
3. Revisar las variables efectivas antes de ejecutar scripts/provision-db.js con el perfil separado. El proceso puede heredar variables y cargar .env. El aprovisionador crea el esquema y usuarios, aplica las cinco migraciones y concede permisos por tabla. Comprobar checksums, idempotencia y privilegios mínimos. No copiar usuarios, sesiones, permisos, bloques ni proyecciones de Hardhat.
4. Solo después de contar con un manifiesto validado, arrancar la API independiente con APP_CHAIN_ID=11155111 y CHAIN_MANIFEST=deployments/sepolia.json. Verificar la identidad de chain_state, que el administrador inicial sea de prueba y que ambos entornos sigan separados. No se ejecutaron cambios en MySQL.
