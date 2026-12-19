# PredioÚnico en Ethereum Sepolia

Usa Node 24 y un perfil privado `.env.sepolia` en la raíz. Ejecuta `npm run start:sepolia` para abrir http://127.0.0.1:13007. El perfil local de desarrollo sigue en http://127.0.0.1:3000 con Hardhat 31337. Las dos sesiones usan cookies distintas.

## Configuración

El arranque de integración lee únicamente `SEPOLIA_RPC_URL` y `SEPOLIA_RPC_FALLBACK_URL` de `.env`. Usa endpoints HTTPS de Ethereum Sepolia. Arranca desde una terminal sin variables de otros perfiles, ya que el proceso puede heredar valores prioritarios. El servidor comprueba el identificador 11155111, génesis, bloque de vinculación, código de ambos contratos, enlace recíproco y firmantes contra [el manifiesto](../deployments/sepolia.json).

En `.env.sepolia` configura estos valores públicos y agrega las credenciales locales de MySQL, la ruta verificada a su clave pública y un secreto HMAC independiente. Guarda el perfil fuera de Git.

```env
APP_CHAIN_ID=11155111
CHAIN_MANIFEST=deployments/sepolia.json
PORT=13007
PUBLIC_BASE_URL=http://127.0.0.1:13007
PRIVATE_STORAGE_DIR=storage/private/sepolia
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=predio_unico_sepolia
DB_USER=predio_sep_app
DB_MIGRATION_USER=predio_sep_mig
APPROVAL_SIGNER_PRIVATE_KEY=
ACCEPTANCE_SIGNER_PRIVATE_KEY=
SEPOLIA_DEPLOYER_PRIVATE_KEY=
```

El esquema necesita las migraciones oficiales. Si ya está aprovisionado, usa `node --env-file=.env.sepolia scripts/migrate.js` únicamente con el migrador del perfil. No reutilices las proyecciones de otra cadena. El servidor sincroniza los bloques desde el despliegue. Revisa `/api/v1/health` y espera a que `stale` sea falso. Si el RPC limita las consultas, comprueba los dos proveedores y conserva la última altura verificada.

## Verificación

En **Mi billetera**, el saldo se lee desde la dirección vinculada de la sesión, incluso sin extensión. El bloque identifica la consulta. El enlace a Etherscan corresponde al recibo de vinculación de los contratos. Las operaciones personales confirmadas por el backend también incluyen su enlace.

La vinculación de identidad y los permisos del contrato son independientes. La interfaz exige la red y cuenta correctas en MetaMask antes de solicitar una operación. Los firmantes del backend permanecen vacíos hasta que se disponga de las autoridades del despliegue. Sin ellos no se generan nuevas autorizaciones de aprobación ni aceptación.

Con el servidor de Sepolia activo, proporciona temporalmente `TEST_EMAIL` y `TEST_PASSWORD` desde un gestor local para una cuenta vinculada y ejecuta `node scripts/sepolia/wallet.mjs` una vez por rol. La prueba consulta RPC y MySQL, contrasta el saldo en el mismo bloque y verifica permisos, historial y, si añades `--check-hardhat` con el servidor de desarrollo activo, la separación de sesiones. Registra un inicio y cierre de sesión en la API. No envía transacciones.

Para revisar la pantalla de Chrome instala Playwright Core como se indica en el
[README](../README.md). Con las mismas credenciales temporales, define además
`TEST_ROLE` como `admin`, `validator`, `seller` o `buyer` y ejecuta
`node scripts/sepolia/browser.mjs`. Comprueba el rol, la dirección de la sesión
y el texto del saldo en Mi billetera. Solo permite solicitudes a la aplicación
local. El servidor lee Sepolia. Esta prueba no acredita una firma de MetaMask.
Retira las variables temporales al terminar.
