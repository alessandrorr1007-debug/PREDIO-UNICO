# PredioÚnico

Aplicación académica para registrar expedientes, validar predios y demostrar
compraventas con NFT. Un NFT de prueba carece de efecto registral inmobiliario.
El frontend y la API se sirven juntos en [127.0.0.1:13007](http://127.0.0.1:13007).
El servidor consulta Ethereum Sepolia por HTTPS. Se necesita Internet para la
cadena, MetaMask y [Sepolia Etherscan](https://sepolia.etherscan.io).

## Actualizar y presentar desde otra PC

En Windows, cierra la demo anterior con Ctrl+C. Desde la raíz del repositorio
en `main`, ejecuta en PowerShell

```powershell
git pull origin main
npm.cmd run demo
```

Mantén la terminal abierta. El lanzador instala dependencias con `npm ci` al
primer uso y al cambiar Node o los manifiestos npm. Comprueba MySQL local,
aplica las migraciones pendientes de V2 y abre el navegador. En otra terminal
ejecuta `npm.cmd run demo:check` antes de presentar. Si falla la instalación
o faltan paquetes, ejecuta `npm.cmd ci` y repite el arranque.

### Preparación privada de la PC anfitriona (una vez)

1. Instala Git, Node.js 24 con npm, MySQL 8.4 local en 3306 y MetaMask con
   las cuentas de prueba de Sepolia. Usa Internet y una Wi-Fi de confianza.
2. Git no transfiere datos ni secretos. Prepara por un canal privado los RPC,
   la dirección de administrador y las dos direcciones públicas de firma en
   `.env`, el perfil de ejecución `.env.sepolia-v2` y
   `storage/private/sepolia-v2/migrate.env`. Conserva los archivos existentes.
   El migrador debe coincidir en `DB_HOST`, `DB_PORT`, `DB_NAME` y `DB_USER`
   con V2 y añadir su propio `DB_MIGRATION_USER` y `DB_MIGRATION_PASSWORD`.
   Usa credenciales locales y, si corresponde, la clave pública verificada
   de **ese** servidor MySQL. La demo no requiere la clave de despliegue.
3. Para ver los mismos expedientes restaura en una instancia vacía el respaldo
   de `predio_unico_sepolia_v2` con su tabla `schema_migrations`, prepara las
   cuentas y permisos de aplicación y migración, conserva el mismo
   `PROPERTY_HMAC_SECRET` y recupera `storage/private/sepolia-v2/documents`.
   No importes encima de una base existente. Para un esquema nuevo sin datos
   consulta **Configuración de V2**. La cadena por sí sola no recupera expedientes.
4. El archivo `signers.dpapi` pertenece al usuario y equipo originales. No lo
   copies. Si falta, el arranque solicita al responsable autorizado las dos
   claves originales de prueba, primero aprobación y después aceptación, con
   entrada oculta. Comprueba sus direcciones y las protege en Windows.
   No generes firmantes nuevos ni redespliegues los contratos.

## Comprobar la demostración de Sepolia V2

- `npm run demo:check` consulta el servicio MySQL, la API, el perfil V2 y la sincronización. No arranca servicios ni abre el navegador. Para iniciar la aplicación usa `npm run demo`.
- `npm run demo:devolucion` contrasta el acuerdo 2 de Las Palmeras con MySQL, dos RPC y los recibos de Etherscan. Necesita los perfiles privados de esta instalación. Solo lee datos. El cierre y el retiro requieren operaciones separadas en MetaMask.
- Si falta MySQL, `npm.cmd run demo:devolucion -- --cadena` verifica los recibos de aceptación y depósito, las partes, el plazo, el crédito y el titular en un bloque común de dos RPC. Lee `SEPOLIA_RPC_URL` y `SEPOLIA_RPC_FALLBACK_URL` de `.env` o del archivo indicado en `PREDIO_RPC_PROFILE`. No confirma un retiro ni ejecuta transacciones.

Para devolver el depósito, espera a que la cadena alcance el plazo. Comprueba
las direcciones completas del acuerdo 2 antes de firmar. Solicita autorización
para **Cerrar por vencimiento**. Verifica el recibo, el titular vendedor y el
crédito del comprador de 0,075 SepoliaETH. Solicita una segunda autorización
para **Retirar crédito** desde la dirección compradora. Esa acción retira el
saldo acumulado. Si el total difiere, detente y revisa los otros créditos.
Verifica el evento de retiro, el saldo final, el gas y la sincronización.

### Miniaturas locales sin el expediente

La demo completa ya sirve los metadatos. Solo si está apagada y faltan los
perfiles V2, con dependencias instaladas y los RPC configurados, ejecuta
`npm.cmd run demo:miniaturas`. Valida el titular y la URI en Sepolia para los
NFT 1 y 2 y sirve las portadas ilustrativas del catálogo en el puerto local
13007. Comprueba `/metadata/1` y `/metadata/2` y abre su campo `image`.
Detén el proceso con Ctrl+C antes de iniciar la demo.

En un Android autorizado por USB, exclusivamente con este servidor limitado,
puedes usar `adb reverse --no-rebind tcp:13007 tcp:13007` para probar las
URI locales. Si la conexión se creó correctamente, retírala mediante
`adb reverse --remove tcp:13007` antes de cerrar el servidor. No redirijas
la API completa. Esto permite el acceso directo a los archivos. Una billetera
que consulte los metadatos desde un servidor externo no podrá acceder a
la dirección local de la PC.

### Compartir un pasaporte por Wi-Fi

Con `npm.cmd run demo`, abre el pasaporte y escanea su QR desde un celular en
la misma Wi-Fi. El lanzador muestra la IPv4 elegida. Si la selección es ambigua
el QR queda local. Para elegir otra interfaz, detén la demo, define
`$env:PREDIO_WIFI_IP = '<IPv4 privada de la PC>'` en esa terminal y vuelve
a arrancar. Al cambiar de red quita la selección con
`Remove-Item Env:PREDIO_WIFI_IP -ErrorAction SilentlyContinue`, reinicia y
recarga la ficha. Los QR descargados caducan al cerrar el proceso.

Usa `npm.cmd run demo -- -SinWifi` para mantener todo local. En ese modo,
si quieres compartir únicamente el NFT 2, ejecuta en otra terminal
`npm.cmd run demo:qr -- 2` y abre el enlace que imprime.

Si la API está apagada, con las dependencias instaladas puedes consultar
el titular real sin acceder a MySQL ni a los firmantes mediante
`npm.cmd run demo:qr -- 2 --cadena`. Lee los RPC HTTPS de Sepolia desde
`.env` o desde el archivo indicado en `PREDIO_RPC_PROFILE`. Verifica la red
y consulta `ownerOf` en el contrato V2. La ficha muestra el bloque consultado
y reutiliza la lectura durante 15 segundos. No incluye el expediente ni
el historial. Cierra este proceso antes de arrancar la demo completa.

Los enlaces QR no cambian la URI del NFT. En V2, `tokenURI` apunta a
`http://127.0.0.1:13007/metadata/<id>`. En el teléfono esa dirección pertenece
al propio teléfono. La vista del pasaporte por Wi-Fi funciona por separado
de la carga de miniaturas de la billetera.

Usa una red de confianza. La ficha y su historial público se sirven por HTTP en la dirección elegida, puerto 13011. Cualquier persona con el enlace y acceso a esa red puede leerlos mientras el proceso esté abierto. El acceso depende del firewall y del aislamiento entre clientes de la red. No se cambian reglas de Windows. Ctrl+C cierra el servidor y el enlace caduca.

Con los NFT 1 y 2 emitidos, Chrome y Playwright del laboratorio, `npm run test:qr` verifica las dos fichas sobre la interfaz local sin abrir Wi-Fi.

## Demostrar una devolución sin esperar 24 horas

Para elegir la fecha manualmente, ejecuta `npm run demo:fechas` y abre
[el selector de fechas](http://127.0.0.1:13012). Usa **Probar fecha** con la hora
de Lima. Empieza un segundo antes del vencimiento y luego selecciona una hora
posterior. Puedes volver atrás antes del cierre restaurando el estado financiado.
El rango empieza en el depósito y termina siete días después del vencimiento.
Tras cerrar y retirar, la pantalla compara los saldos y muestra el gas.
Con la demo en su estado inicial, `node frontend/test/fechas.mjs` prueba el recorrido en Chrome.

Para el recorrido guiado, con las dependencias instaladas y los contratos compilados (`npm run compile`),
ejecuta `npm run demo:vencimiento` y abre [la demostración local](http://127.0.0.1:13010).
Mantén la terminal abierta. El proceso crea una cadena Hardhat 31337 en memoria,
emite el NFT local 1 y financia un acuerdo con 0,075 ETH de laboratorio.

1. Pulsa **Ir a un segundo antes**. El contrato rechaza la consulta de cierre anticipado.
2. Pulsa **Avanzar al vencimiento**. La hora del bloque coincide con la fecha límite.
3. Pulsa **Cerrar por vencimiento**. El comprador obtiene crédito y el vendedor conserva el NFT.
4. Pulsa **Retirar crédito**. Se comprueba el saldo recibido descontando el gas.
5. Usa **Repetir demostración** para restaurar el depósito inicial o Ctrl+C para salir.

Los recibos solo existen en esta cadena de laboratorio. El ensayo no usa MetaMask,
MySQL ni Etherscan. El acuerdo 2 de Sepolia conserva su propio vencimiento.

## Instalación

El arranque directo `npm start` usa el [despliegue V2](deployments/sepolia-v2.json)
con `.env.sepolia-v2` y MySQL `predio_unico_sepolia_v2`. Si ya está
aprovisionado, pasa a **Ejecución y MetaMask**. Conserva los firmantes
protegidos en Windows. Generar otras claves impediría validar las firmas
con los contratos actuales.

Usa Node.js 24.14.1, npm 11.11.0, MySQL Server 8.4 y un navegador con MetaMask.
Desde la raíz, en PowerShell, instala las dependencias y crea los perfiles
privados únicamente si faltan.

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path .env.sepolia)) { Copy-Item .env.example .env.sepolia }
```

1. En `.env` define `SEPOLIA_RPC_URL` y `SEPOLIA_RPC_FALLBACK_URL` con dos
   proveedores HTTPS de Sepolia cuyos hosts identifiquen la red. Completa las
   cuatro direcciones públicas `SEPOLIA_{ADMIN,VALIDATOR,SELLER,BUYER}_ADDRESS`
   para la auditoría. Las demás variables de desarrollo se usan en Hardhat.
2. Los pasos 2 a 5 corresponden al perfil histórico V1. Para V2 consulta
   **Configuración de V2**. En `.env.sepolia` sustituye los valores de desarrollo por los de la
   [tabla de integración](docs/INTEGRACION_SEPOLIA.md). Usa MySQL en
   `127.0.0.1:3306`, esquema `predio_unico_sepolia` y origen
   `http://127.0.0.1:13007`. Mantén separados el usuario de aplicación,
   el migrador, el directorio de documentos y el secreto HMAC de cada perfil.
   El arranque toma los dos RPC de `.env`. Usa una terminal sin variables
   heredadas de otros perfiles.
3. En instalaciones nuevas genera contraseñas distintas y un
   `PROPERTY_HMAC_SECRET` aleatorio de al menos 32 bytes con un gestor seguro.
   Conserva el secreto original de un esquema existente. Para autenticación
   MySQL con clave RSA configura `DB_SERVER_PUBLIC_KEY` con la ruta a la
   clave pública verificada del servidor cuando se requiera. Nunca copies
   la clave privada del servidor.
4. Solo para aprovisionamiento inicial configura temporalmente
   `DB_PROVISION_USER`, `DB_PROVISION_PASSWORD`, `DB_MIGRATION_USER`,
   `DB_MIGRATION_PASSWORD`, `DB_USER` y `DB_PASSWORD` en el perfil.
   Ejecuta `node --env-file=.env.sepolia scripts/provision-db.js`. El script
   crea el esquema, las cuentas y los permisos y ejecuta las migraciones.
   Para un esquema ya aprovisionado usa únicamente
   `node --env-file=.env.sepolia scripts/migrate.js` con el migrador.
5. Si aún no existe administrador, sigue el [alta inicial](docs/PERFILES.md)
   con `node --env-file=.env.sepolia scripts/bootstrap-admin.js`. Retira las
   credenciales de aprovisionamiento, migración y alta del entorno de ejecución.
   Conserva las de la aplicación. El alta web no otorga permisos de contrato.

## Ejecución y MetaMask

En Windows con V2 ya configurado, ejecuta `npm.cmd run demo` desde la raíz.
Si el puerto 13007 está ocupado, el lanzador se detiene sin cerrar ese proceso.
Usa `npm.cmd run demo:check` para verificar la red y los dos contratos.
Usa `npm.cmd run demo -- -SinNavegador` para comprobar el arranque sin abrir
una pestaña. La alternativa en primer plano es la siguiente.

```powershell
npm start
# En otra terminal
Invoke-RestMethod http://127.0.0.1:13007/api/v1/health
npm run test:sepolia
```

Comprueba `database=ok`, `chainId=11155111` y `stale=false`. En el primer
arranque espera la sincronización desde el despliegue. La auditoría necesita
las cuatro direcciones vinculadas. Consulta los dos RPC y el cursor MySQL.

En MetaMask activa las redes de prueba y selecciona **Sepolia** (11155111).
Inicia sesión, abre **Mi billetera** y selecciona la cuenta del rol.
Revisa origen, red, dirección y mensaje antes de autorizar la vinculación.
El saldo corresponde a la dirección vinculada en Sepolia. Verifica cada
operación por su hash en Etherscan. Nunca introduzcas claves de usuario en
la aplicación. Mantén vacías las claves de firma del backend mientras no
estén disponibles las autoridades originales del [despliegue](deployments/sepolia.json).
Consulta los [requisitos de venta y devolución](docs/evidencias/T025-preparacion.md).

Los pasaportes, QR e historiales se consultan en el servidor local mediante
`/pasaporte/<id>`, `/api/v1/passports/<id>/qr` y `/api/v1/passports/<id>/history`.
Los metadatos están en `/metadata/<id>`. La URI grabada en el NFT conserva
el host retirado. Un explorador externo no puede acceder a localhost.
La exportación opcional se genera localmente con
`node passport-export/sync.js http://127.0.0.1:13007 <ids separados por espacios>`
y `node passport-export/build.js`. Los datos generados quedan fuera de Git.

## Configuración de V2

Transacciones confirmadas en Sepolia para
[PredioNFT](https://sepolia.etherscan.io/tx/0xf37302e88f43469d2d123b29cfa140ed35006cc78bb0b71bccdb4015191f4518),
[PredioMarketplace](https://sepolia.etherscan.io/tx/0xb3e2b01f43a038a6fa56c2cf09b9f1e9fa8ecba1fdd06fcc2d05629237d6fa14)
y la [vinculación](https://sepolia.etherscan.io/tx/0x76d875da205115b251cbebd80d5c4cbbeea86485db79002d16bea7cdcdb6925e).
Los metadatos se sirven en `http://127.0.0.1:13007/metadata/` en esta PC.
Antes de emitir, el administrador debe comprobar el estado del validador en
**Administración** y, si está inactivo, usar **Autorizar en cadena**.
Verifica la cuenta, la red y el contrato NFT en MetaMask antes de confirmar.

Ejecuta `npm run sepolia:keys` desde la raíz. La comparación se hace sin
conexión, sin firmar y sin imprimir las claves. Compara la dirección Ethereum
completa de cada cuenta de MetaMask con el resultado. Los nombres de las
cuentas solo son etiquetas locales. Para comprobar las autoridades activas
en cadena usa además `npm run test:sepolia`.

El perfil privado `.env.sepolia-v2` usa `SEPOLIA_INITIALIZER_ADDRESS` para la
cuenta que crea ambos contratos y vincula el mercado. Debe corresponder a
`SEPOLIA_DEPLOYER_PRIVATE_KEY` de ese perfil o, si falta, de `.env`.
Para aprobación se comparan `SEPOLIA_ATTESTATION_SIGNER_ADDRESS` y
`APPROVAL_SIGNER_PRIVATE_KEY`. Para aceptación se comparan
`SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS` y `ACCEPTANCE_SIGNER_PRIVATE_KEY`.
Los cuatro roles de usuario proceden de las direcciones públicas de `.env`.
En Windows deja vacías las dos variables de clave de firma en el archivo.
Si ya existe el almacén, usa `npm run sepolia:keys -- --require-v2`.
Para preparar por primera vez dos firmantes independientes del backend,
ejecuta `npm run sepolia:generate-signers`. Solo modifica las dos direcciones
de firma del perfil candidato. Si necesitas conservar dos direcciones de
firma preexistentes en un perfil nuevo, usa en su lugar
`npm run sepolia:protect` desde una terminal interactiva con las cuentas
de prueba de aprobación y aceptación, en ese orden. Nunca uses la frase de recuperación. Windows cifra las
entradas con DPAPI para la cuenta actual. El programa verifica el orden y
las direcciones antes de guardar `storage/private/sepolia-v2/signers.dpapi`.
No reemplaza un archivo existente. El cifrado protege los datos en reposo,
pero los procesos de la misma cuenta pueden descifrarlos.

Mantén separadas las credenciales del migrador y de la aplicación.
Para el alta inicial, `npm run db:provision:v2` solicita la contraseña
del administrador MySQL local de manera oculta, lee las credenciales de
`.env.sepolia-v2` y `storage/private/sepolia-v2/migrate.env` y utiliza el
aprovisionador del proyecto. No cambia contraseñas existentes.
El servidor `npm run start:sepolia-v2` requiere el esquema independiente
`predio_unico_sepolia_v2`, el directorio `storage/private/sepolia-v2/documents`,
el archivo de firmantes y el manifiesto confirmado `deployments/sepolia-v2.json`.
Comparte el puerto 13007 con el perfil anterior. Usa solo un servidor a la vez.
Para consultar V1, detén V2 y ejecuta `npm run start:sepolia`.
Para volver a V2, detén V1 y ejecuta `npm start`.

Con `npm run sepolia:keys -- --require-v2` el proceso devuelve un error si
faltan claves o hay discrepancias. `npm run sepolia:build` comprueba la ABI
y el código de creación contra el manifiesto histórico. Requiere el compilador
nativo solc 0.8.34 del proyecto o su ruta en `SOLC_BIN`. Reproduce el final
de línea del código verificado en memoria. Estas comprobaciones no habilitan
un despliegue ni cambian el esquema MySQL.

Ejecuta `npm run sepolia:plan` para consultar dos RPC, validar el bloque,
el saldo y el nonce del desplegador y calcular las direcciones candidatas.
El proceso termina con código 2 si quedan requisitos pendientes y 1 si
no pudo completar la comprobación. La huella corresponde a dos creaciones
y una vinculación, sin transferencias de valor. Las direcciones dependen
del nonce. Repite el control antes de solicitar autorización. El comando
no transmite transacciones. Mantén el manifiesto y el esquema de datos
anteriores separados del futuro despliegue.

## Desarrollo y pruebas

- `npm test` ejecuta los contratos y la integración de desarrollo en Hardhat.
  `npm run test:unit` verifica API, configuración y exportación local.
- Para pruebas manuales usa `npm run node:local` en 127.0.0.1:8545 (31337)
  y `npm run start:hardhat` en 127.0.0.1:3000 con su propio manifiesto,
  esquema `predio_unico` y almacenamiento. El nodo nuevo pierde el estado
  del anterior. Consulta la [preparación del laboratorio](INVENTARIO_TRANSFERENCIA.md#6-instalación-y-hardhat-independiente).
- Para API y navegador prepara `.cache/mysql-8.4.13/.env.test` con
  `TEST_MYSQL_PORT`, `TEST_MYSQL_USER`, `TEST_MYSQL_PASSWORD` y
  `TEST_MYSQL_PUBLIC_KEY`. Un administrador de MySQL puede crear una cuenta
  temporal limitada a localhost con contraseña aleatoria. La suite necesita
  `CREATE USER` global y permisos de creación, migración, lectura, escritura,
  eliminación y delegación en los esquemas de ensayo con prefijos
  `predio_test_` y `predio_ui_`. Evita guardar la contraseña de root en el
  archivo. Retira la cuenta temporal y borra sus credenciales al terminar.
  Ejecuta `npm run compile`,
  `npm run test:api:isolated` y `node frontend/test/isolated.mjs`.
  El navegador requiere Chrome y Playwright Core instalado mediante
  `npm install --prefix .cache/browser playwright-core`.
- Para Sepolia ejecuta la [prueba de sesión por rol](docs/INTEGRACION_SEPOLIA.md).
  Las pruebas de Hardhat no acreditan operaciones reales en Sepolia.

Trabaja directamente en `main`. Revisa el diff y las pruebas antes de subir
cambios al [repositorio original](https://github.com/alessandrorr1007-debug/PREDIO-UNICO).
Mantén fuera de Git perfiles privados, llaves, documentos, respaldos y sesiones.
