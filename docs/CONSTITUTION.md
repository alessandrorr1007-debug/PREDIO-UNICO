# Constitución de PredioÚnico

**Versión 0.2 · 6 de diciembre de 2026 · Aprobada formalmente por el humano el 6 de diciembre de 2026**

## 1. Propósito y alcance

PredioÚnico es un prototipo académico para registrar terrenos, revisar su documentación, emitir NFT ERC-721 y simular compraventas con ETH de Sepolia. La validación institucional es simulada y carece de participación oficial. **La transferencia de un NFT no constituye una transferencia legal de propiedad inmobiliaria.** El historial de Ethereum acredita operaciones del token. La autenticidad documental y la titularidad inmobiliaria quedan fuera del alcance de esa verificación.

## 2. Desarrollo y aprobación

El orden SDD es **Constitución → Especificaciones funcionales → Plan de trabajo → Tareas → Implementación → Validación**. Cada etapa requiere revisión y aprobación humana explícita antes de iniciar la siguiente. Las decisiones aprobadas se vincularán con requisitos, tareas y pruebas. Todo cambio en una decisión aprobada requerirá una nueva revisión de la etapa afectada. Esta etapa se limita a actualizar la Constitución.

Todo el desarrollo se realizará en Visual Studio Code, dentro de `D:\a UPAO\PREDIO UNICO`, y utilizará Git con el [repositorio existente PREDIO-UNICO](https://github.com/alessandrorr1007-debug/PREDIO-UNICO). Se utilizarán Solidity, Hardhat, OpenZeppelin Contracts, Ethereum Sepolia, Ethers.js 6, MetaMask, HTML5, CSS3, JavaScript, Node.js, Express y MySQL Server 8.4 LTS en `127.0.0.1:3306`. Remix IDE, React, Angular y Docker quedan excluidos. Se fijarán versiones compatibles, se versionarán el archivo de bloqueo de npm y las migraciones y se aplicará un formato consistente.

## 3. Identidad, permisos y privacidad

- El registro y el inicio de sesión utilizarán correo electrónico y contraseña. Las contraseñas se almacenarán por medio de un hash adaptativo con sal. La vinculación con MetaMask exigirá que el servidor verifique la firma de un desafío de un solo uso, con caducidad y asociado a la cuenta y al contexto de la aplicación. El usuario conservará la custodia de su billetera.
- El propietario registra expedientes, solicita revisión, publica su predio tokenizado y acepta o rechaza solicitudes. El comprador consulta, solicita y deposita. El validador autorizado revisa expedientes ajenos y aprueba o rechaza. El administrador gestiona cuentas, roles e incidencias con mínimo privilegio y trazabilidad. Ningún administrador podrá apropiarse arbitrariamente de NFT ni de fondos de compradores, incluso mediante cambios de permisos.
- Se utilizarán datos y documentos ficticios. Los datos personales, documentos privados, contraseñas, sus hashes y claves privadas quedan excluidos de blockchain y GitHub. Los expedientes se almacenarán con acceso restringido y fuera de las rutas públicas. Los secretos de MySQL, RPC y despliegue se gestionarán mediante variables de entorno y se excluirán del control de versiones y de los registros. La aplicación jamás solicitará frases de recuperación ni claves privadas.
- El servidor validará entradas, parametrizará las consultas SQL y limitará intentos de acceso. Las cargas tendrán controles de tipo, tamaño y autorización. El acceso y las acciones sensibles quedarán auditados sin registrar contenido privado.

## 4. Registro y compraventa

- Cada predio tendrá una identidad canónica derivada del código registral o catastral normalizado y su ámbito de identificación. Se calculará un hash de esa identidad y se exigirá unicidad en MySQL y en la emisión. La revisión de posibles duplicados contemplará que un mismo terreno figure con códigos registrales y catastrales distintos. El código original será privado y el esquema del hash deberá impedir que identificar el predio exponga datos sensibles.
- `PredioNFT.sol` solo permitirá emitir a validadores autorizados y después de la aprobación del expediente. Cada identidad canónica admitirá como máximo un NFT durante el prototipo, incluso ante solicitudes concurrentes.
- `PredioMarketplace.sol` será la única vía de transferencia entre titulares. La restricción se hará cumplir en el contrato NFT, incluidas las transferencias directas y por operadores. El acuerdo fijará partes, NFT, precio en wei y vencimiento. El plazo será configurable, inicialmente de 24 horas. Los cambios de configuración se aplicarán a acuerdos nuevos.
- La liquidación comprobará el depósito exacto, la titularidad actual, la autorización y la vigencia. La entrega del NFT y la asignación del pago al vendedor ocurrirán en una transición atómica. El contrato definirá expresamente quién puede cancelar, cuándo puede hacerlo y cómo recupera el comprador su depósito. Cada operación terminará una sola vez y cada depósito quedará asociado a su acuerdo. El diseño impedirá reentradas, cobros duplicados y que el rechazo de un pago bloquee la liquidación o devolución.

## 5. Pasaporte y sincronización

- El pasaporte será público y mostrará únicamente información no sensible, la red, el contrato, el identificador NFT y un historial verificable con enlaces a Etherscan de Sepolia. El QR apuntará a la ficha pública. Los metadatos, eventos y enlaces excluirán datos privados y credenciales.
- Alchemy será el RPC principal de Sepolia y habrá un proveedor público de respaldo. La aplicación comprobará la red antes de firmar y mantendrá las credenciales privadas fuera del navegador.
- MySQL conservará expedientes y estado operativo. Los recibos y eventos del contrato esperado en Ethereum acreditarán la emisión, la titularidad y la compraventa. Se usará inicialmente una confirmación, contando el bloque de inclusión como la primera. La confirmación seguirá sujeta a reorganizaciones. Los eventos se aplicarán de forma idempotente, identificados por red, hash de transacción e índice de registro. La reconciliación comprobará el bloque canónico, corregirá efectos de eventos descartados y reprocesará los que vuelvan a incluirse. Un hash comunicado por el cliente no acreditará por sí solo la operación.
- Las pruebas reproducibles en Hardhat precederán a Sepolia y cubrirán permisos, duplicidad, transferencias directas bloqueadas, depósitos, vencimiento, devoluciones, cambios de red, reintentos y reorganizaciones.

## 6. Referencias y coherencia académica

- `000278309_JVL-main` aporta los patrones de permisos, eventos y ERC-721 de OpenZeppelin. BALLENITAWEB, PARTE 8, aporta la separación entre lecturas RPC y escrituras firmadas por MetaMask, la espera del recibo y el historial basado en eventos con enlaces a Etherscan.
- `PredioUnico Proyecto Grupo 02 (2).docx` fundamenta la validación previa, el depósito, la devolución, el pasaporte y la separación de datos privados. La transferencia exclusiva por el marketplace adopta una propuesta del documento. La emisión directa por validadores concreta quién ejecuta la emisión después de la revisión. El código normalizado amplía la unicidad por identificador interno. El plazo de 24 horas, Alchemy y una confirmación son decisiones técnicas del prototipo.

## 7. Estructura propuesta

`docs/` para SDD, `contracts/` para `PredioNFT.sol` y `PredioMarketplace.sol`, `scripts/` para despliegue y verificación, `test/` para pruebas, `frontend/` para la interfaz, `backend/` para Express y `database/migrations/` para el esquema. En la raíz se prevén la configuración de Hardhat, el manifiesto y bloqueo de npm, `.env.example`, `.gitignore` y `README.md`.

## 8. Riesgos y decisiones pendientes

- **Identificación.** Definir ámbito, normalización, prioridad y equivalencia entre códigos, tratamiento de correcciones y un esquema de hash resistente a la enumeración de códigos predecibles.
- **Permisos e interoperabilidad.** Definir alta, revocación y recuperación de validadores, cambio de billetera y autorización del vendedor. La restricción de transferencias limita el uso de mercados externos y la recuperación por traslado directo.
- **Plazos y fondos.** Precisar el evento que inicia las 24 horas, el tratamiento del instante de vencimiento, las condiciones de cancelación, el retiro de reembolsos y la resolución de operaciones concurrentes.
- **Privacidad y disponibilidad.** Fijar campos públicos, URI, retención documental y URL estable del QR. Elegir el RPC público, los límites de consultas y la política de reconciliación cuando una reorganización o un cambio de proveedor altere la vista del historial.
