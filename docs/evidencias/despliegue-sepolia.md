# T-024 · Preparación de Sepolia sin despliegue

15 de diciembre de 2026. La configuración está incompleta. El despliegue, la vinculación y la verificación pública siguen pendientes. No hay manifiesto Sepolia. El script de despliegue actual está limitado a localhost.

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

Solicita a la universidad un subdominio HTTPS persistente bajo su control. Si se administra mediante Cloudflare, el responsable del dominio puede crear un [túnel con nombre y hostname fijo](https://developers.cloudflare.com/tunnel/get-started/). Primero reserva el nombre. No abras el túnel en este paso. Un túnel temporal del ensayo anterior no es adecuado.

Una vez asignado, escribe PUBLIC_BASE_URL con el origen HTTPS sin barra final y SEPOLIA_METADATA_BASE_URI con ese mismo origen seguido de /metadata/ con barra final. Ejemplo ilustrativo que hay que reemplazar:

    PUBLIC_BASE_URL=https://predio.example.com
    SEPOLIA_METADATA_BASE_URI=https://predio.example.com/metadata/

Antes de fijar la URI se debe comprobar DNS, certificado, persistencia y acceso anónimo desde fuera. El servicio público debe limitarse a pasaportes, QR, historial, metadatos y estilos permitidos. Todo lo demás debe denegarse. No apuntar al servidor local completo, MySQL, RPC, archivos privados o paneles internos. Si no hay dominio, dejar ambos campos vacíos y detenerse.

## 6. Comprobar sin firmar

    node scripts/sepolia-config.js
    node scripts/check-sepolia.js

El primer comando revisa formato, separación de roles, pares de claves y exclusión de Git sin conectarse a Internet. El segundo consulta RPC, cabecera, tarifas y saldos públicos. Puede terminar con éxito con un solo proveedor disponible. Para avanzar hacen falta ambos proveedores, control de las cuentas, fondos suficientes, una prueba real de la clave de Etherscan y del origen HTTPS y un esquema MySQL separado para Sepolia. No se debe usar el resultado de formato como autorización de despliegue.

## Lectura previa

PublicNode respondió en la red 11155111, bloque 12345385, hash 0xd264b8702fc8e3d855bf6ead5fdb9d8cb07fcc4aef0d07bd0a7fcd90183aa941. Alchemy y los saldos quedaron sin validar. El archivo .env se comprobó ignorado y sin seguimiento. Las dos pruebas de configuración con datos efímeros pasaron mediante node --test test/api/sepolia-config.test.js.
