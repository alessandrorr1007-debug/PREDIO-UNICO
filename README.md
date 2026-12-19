# PredioÚnico

Aplicación académica para registrar expedientes, validar predios y demostrar
compraventas con NFT. Un NFT de prueba carece de efecto registral inmobiliario.
El frontend y la API se sirven juntos en [127.0.0.1:13007](http://127.0.0.1:13007).
El servidor consulta Ethereum Sepolia por HTTPS. Se necesita Internet para la
cadena, MetaMask y [Sepolia Etherscan](https://sepolia.etherscan.io).

## Instalación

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
2. En `.env.sepolia` sustituye los valores de desarrollo por los de la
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
