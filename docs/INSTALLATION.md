# Instalación de PredioÚnico V2 en Windows

Elige el recorrido según lo que quieras demostrar. Ejecuta los comandos en PowerShell desde la raíz, en una terminal sin variables de otros perfiles.

| Objetivo | Requisitos | Punto de entrada |
|---|---|---|
| Repetir el vencimiento con dinero de laboratorio | Node, npm y acceso inicial a dependencias | Apartado 1 |
| Presentar los expedientes existentes | Equipo V2 preparado y acceso a Sepolia | Apartado 4 |
| Preparar otra PC para V2 | MySQL, perfiles privados y custodios de las firmas | Apartados 1 a 4 |

## 1. Instalar y comprobar el código

Usa la entrega revisada que incluya estos documentos. Si usas Git, comprueba que el commit recibido contiene los mismos cambios que la demo. Los archivos locales pendientes de publicación no viajan al clonar.

```powershell
git --version
node --version
npm.cmd --version
npm.cmd ci
npm.cmd run test:contracts
npm.cmd run test:integration
npm.cmd run test:unit
```

Versiones de referencia del proyecto según `package.json`, Node 24.14.1 y npm 11.11.0. Usa una carpeta nueva porque `npm ci` sustituye las dependencias instaladas. La primera compilación descarga Solidity 0.8.34. Espera salida 0 de cada comando. La integración se solapa con la suite de contratos.

Para ensayar sin perfiles de Sepolia, ejecuta `npm.cmd run demo:fechas` y abre [el laboratorio](http://127.0.0.1:13012). Sigue el [guion](DEMO.md). Cambia la hora únicamente en Hardhat, red 31337. Detén el laboratorio con Ctrl+C. Este ensayo en memoria no escribe en MySQL ni genera recibos en Etherscan.

## 2. Preparar la PC anfitriona

Para proteger firmantes se necesita una copia Git con las exclusiones del proyecto. Comprueba que `git check-ignore .env .env.sepolia-v2 storage/private/sepolia-v2/signers.dpapi` enumera los tres nombres antes de introducir secretos.

Instala MySQL Server 8.4 en Windows y MetaMask en el navegador. Workbench es opcional. Comprueba el servicio y la conexión TCP.

```powershell
Get-Service -Name '*mysql*'
Test-NetConnection 127.0.0.1 -Port 3306
if (!(Test-Path .env)) { Copy-Item .env.example .env }
New-Item -ItemType Directory -Force storage/private/config, storage/private/sepolia-v2/documents | Out-Null
```

Espera `Running` y `TcpTestSucceeded = True`. Usa una copia verificada de la clave **pública** RSA del servidor en `storage/private/config/public_key.pem`. El [aprovisionador V2](../scripts/sepolia/provision-v2.mjs) exige esa ruta. Mantén los siguientes archivos fuera de Git y de la entrega.

- **`.env`**. Configura `SEPOLIA_RPC_URL` y `SEPOLIA_RPC_FALLBACK_URL` con dos proveedores HTTPS distintos de Sepolia. Completa `SEPOLIA_ADMIN_ADDRESS`, `SEPOLIA_VALIDATOR_ADDRESS`, `SEPOLIA_SELLER_ADDRESS` y `SEPOLIA_BUYER_ADDRESS` con las direcciones públicas completas. Comprueba el administrador y los firmantes contra [settings del manifiesto](../deployments/sepolia-v2.json). Conserva separados los valores locales de Hardhat.
- **`.env.sepolia-v2`**. Crea el perfil con los dos bloques siguientes. Sustituye los campos vacíos en privado. Usa una contraseña exclusiva y un `PROPERTY_HMAC_SECRET` aleatorio de al menos 32 bytes en un esquema nuevo. Conserva el secreto original si restauras datos.
- **`storage/private/sepolia-v2/migrate.env`**. Copia únicamente el primer bloque y agrega `DB_MIGRATION_USER=predio_v2_mig` y `DB_MIGRATION_PASSWORD` con otra contraseña.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=predio_unico_sepolia_v2
DB_USER=predio_v2_app
DB_SERVER_PUBLIC_KEY=storage/private/config/public_key.pem
```

```dotenv
DB_PASSWORD=
PROPERTY_HMAC_SECRET=
APP_CHAIN_ID=11155111
PORT=13007
PUBLIC_BASE_URL=http://127.0.0.1:13007
CHAIN_MANIFEST=deployments/sepolia-v2.json
PRIVATE_STORAGE_DIR=storage/private/sepolia-v2/documents
SEPOLIA_INITIALIZER_ADDRESS=
SEPOLIA_ATTESTATION_SIGNER_ADDRESS=
SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS=
```

Usa `initializer`, `attestationSigner` y `acceptanceSigner` del manifiesto para los tres últimos campos. Replica las dos direcciones de firma en `.env`. No se necesita la clave del desplegador. En la PC nueva, el custodio ejecuta `npm.cmd run sepolia:protect` e introduce en privado los dos firmantes originales de prueba, primero aprobación y luego aceptación. El archivo DPAPI pertenece a ese usuario de Windows en ese equipo. Evita copiarlo o generar sustitutos. Si faltan los custodios, limita la prueba al laboratorio.

## 3. Elegir una sola ruta de datos

**Base nueva y sin cuentas V2.** Ejecuta `npm.cmd run db:provision:v2`. El diálogo solicita la contraseña de root local. Verifica el mensaje de migraciones y lectura correctas. Si detecta cuentas o esquema existentes, detente y revisa el estado. Para crear el primer administrador, el responsable debe proporcionar `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD` mediante un entorno privado temporal, ejecutar el comando siguiente y cerrar esa terminal.

```powershell
node --env-file=.env.sepolia-v2 scripts/bootstrap-admin.js
```

Usa una contraseña única de 12 a 128 caracteres. Sigue el [manual por roles](USER-GUIDE.md) para las demás altas. Una base nueva carece de los expedientes históricos.

**Restauración de la demo.** Solicita al responsable una restauración en un destino vacío con permisos de aplicación y migración, `schema_migrations`, documentos privados y el mismo secreto HMAC. Comprueba que coinciden los identificadores con la copia original. Si V2 ya funciona, omite esta sección. Nunca importes sobre una base en uso.

## 4. Arrancar y comprobar

```powershell
npm.cmd run demo -- -SinWifi
```

Mantén abierta la terminal. El lanzador comprueba migraciones. Desde otra terminal ejecuta los controles siguientes.

```powershell
npm.cmd run demo:check
Invoke-RestMethod http://127.0.0.1:13007/api/v1/health
npm.cmd run test:sepolia
```

En [la aplicación](http://127.0.0.1:13007) verifica MySQL operativo, red 11155111, contratos V2 y sincronización al día (`stale=false`). Para la copia con Las Palmeras añade `npm.cmd run demo:devolucion`. No uses ese acuerdo como requisito en una instalación vacía. Para mostrar el QR en otro equipo consulta [las opciones de red](../README.md#compartir-un-pasaporte-por-wi-fi). Cierra con Ctrl+C solo los procesos que iniciaste.

| Síntoma | Acción |
|---|---|
| Puerto 13007 ocupado | Ejecuta primero `demo:check`. Si ya responde V2, reutilízalo. |
| Perfil incompatible o error de firma | Revisa rutas, administrador, manifiesto, usuario de Windows y correspondencia de firmantes. |
| Acceso denegado en MySQL | Comprueba el usuario de cada perfil y la clave pública de este servidor. Evita usar root en la aplicación. |
| Vista desactualizada | Espera la sincronización, revisa ambos RPC y vuelve a consultar antes de firmar. |

## 5. Prueba de API y entrega al compañero

La prueba automática del QR utiliza Chrome, la API V2 con los NFT 1 y 2 y el puerto 13011 libre en 127.0.0.1. Desde la raíz ejecuta

```powershell
npm.cmd install --prefix .cache/browser playwright-core@1.65.2
npm.cmd run test:qr
```

Espera un resultado correcto por NFT. Esta prueba decodifica el PNG y comprueba el historial y el aislamiento de rutas.

Para ejecutar la suite de API con MySQL usa las [instrucciones de prueba aislada](../README.md#desarrollo-y-pruebas). Con la cuenta temporal configurada ejecuta `npm.cmd run compile` y `npm.cmd run test:api:isolated`. Esta variante de `test:api` levanta su propio RPC y usa credenciales de ensayo. Nunca apuntes la suite al esquema de la demo. Registra los resultados en la [hoja de validación](VALIDATION.md).

## 6. Verificar las sesiones de Sepolia

Con V2 en el puerto 13007, comprueba en **Billetera** que la dirección coincida con la cuenta vinculada. El permiso del contrato se consulta por separado con `npm.cmd run test:sepolia`.

Con el servidor de Sepolia activo, proporciona temporalmente `TEST_EMAIL` y `TEST_PASSWORD` desde un gestor local para una cuenta vinculada y ejecuta `node scripts/sepolia/wallet.mjs` una vez por rol. La prueba consulta RPC y MySQL, contrasta el saldo en el mismo bloque y verifica permisos, historial y, si añades `--check-hardhat` con el servidor de desarrollo activo, la separación de sesiones. Registra un inicio y cierre de sesión en la API. No envía transacciones.

Para revisar la pantalla de Chrome instala Playwright Core como se indica en el
[README](../README.md). Con las mismas credenciales temporales, define además
`TEST_ROLE` como `admin`, `validator`, `seller` o `buyer` y ejecuta
`node scripts/sepolia/browser.mjs`. Comprueba el rol, la dirección de la sesión
y el texto del saldo en Mi billetera. Solo permite solicitudes a la aplicación
local. El servidor lee Sepolia. Esta prueba no acredita una firma de MetaMask.
Retira las variables temporales al terminar.

### Referencia histórica de V1

Solo para consultar el despliegue anterior, detén V2 antes de usar `npm.cmd run start:sepolia`. V1 comparte el puerto 13007 y usa [otro manifiesto](../deployments/sepolia.json), `.env.sepolia`, esquema `predio_unico_sepolia` y almacenamiento `storage/private/sepolia`. La comprobación del perfil antiguo usa `npm.cmd run test:sepolia-v1` y `node scripts/sepolia/wallet.mjs --v1`. Mantén separados los datos, los secretos y los cursores. Para volver a V2 detén V1 y ejecuta `npm.cmd run demo`.
