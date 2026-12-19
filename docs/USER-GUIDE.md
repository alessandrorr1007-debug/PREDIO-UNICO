# Manual de usuario · Los cuatro roles

**Objetivo de la práctica.** Seguir un expediente desde su registro hasta que cambie el titular del NFT o el comprador recupere el depósito. Usa datos y PDF ficticios. El NFT es una representación académica sin efecto registral inmobiliario.

## Antes de iniciar

1. Abre [PredioÚnico](http://127.0.0.1:13007). En MetaMask selecciona Ethereum Sepolia, ID 11155111. Si aparece 31337 estás en el laboratorio local. Si aparece 1, detente.
2. Entra en la cuenta de aplicación del rol. El registro público admite cuentas comerciales. El primer administrador se crea durante la [instalación](INSTALLATION.md) y los validadores se crean desde Administración.
3. Abre **Billetera**, elige la cuenta correcta en MetaMask y compara la dirección completa. Si falta vincularla, firma el mensaje de prueba de control. Esta firma no envía fondos. Para operaciones de contrato revisa también dirección de destino, valor y gas en SepoliaETH.
4. Al cambiar de rol pulsa **Salir**, cambia la cuenta de MetaMask e inicia la sesión correspondiente. Comprueba de nuevo la dirección. La etiqueta de la cuenta de MetaMask no otorga permisos.

## Paso 1 · Vendedor, registrar y enviar

En **Registrar predio** escribe los identificadores ficticios, la zona, el área y la descripción. Guarda el expediente. En **Mis predios** abre el registro, adjunta el PDF privado y pulsa **Enviar a revisión**. Verifica que ya aparezca en la bandeja de asignación. Si el código está ocupado, revisa el registro existente antes de crear otro.

Si hay observaciones, lee el motivo, crea una versión de subsanación, corrige los datos o el PDF y envíala de nuevo. Conserva la referencia del expediente para identificarlo en la revisión.

## Paso 2 · Administrador, asignar

En **Administración** comprueba la cuenta del revisor. Si hace falta un alta, usa **Nuevo validador**. Revisa que esté activo en la aplicación y autorizado en PredioNFT. Si falta el permiso, solo la autoridad correspondiente puede otorgarlo con **Autorizar en cadena**. Para la presentación con usuarios preparados conserva los permisos actuales.

Selecciona el expediente enviado, elige el validador habilitado y confirma la asignación. Verifica el responsable en el expediente y la operación en la auditoría. Suspender una sesión o cuenta web y revocar una autorización de contrato son acciones independientes.

## Paso 3 · Validador, decidir y emitir

1. En **Validación** abre el expediente asignado. Contrasta la versión, los identificadores y el PDF. Justifica la decisión y explica cualquier coincidencia que hayas descartado.
2. Solicita subsanación si falta información o rechaza con motivo si corresponde. Solo continúa con una decisión favorable.
3. Pulsa **Registrar aprobación en cadena**. Revisa Sepolia y PredioNFT en MetaMask. Espera la confirmación del servidor.
4. Pulsa **Emitir NFT** y verifica la dirección del vendedor. Tras la segunda confirmación, comprueba en el pasaporte el identificador del NFT, su titular y el evento de emisión.

## Paso 4 · Vendedor y comprador, acordar el precio

| Quién | Acción | Resultado que debe comprobar |
|---|---|---|
| Vendedor | En **Mis predios**, fija el precio y publica el NFT disponible. | Se ve la oferta en **Explorar**. |
| Comprador | Filtra por zona y precio, abre el pasaporte y solicita la compra. | Queda una solicitud pendiente. Todavía no hay depósito. |
| Vendedor | En **Solicitudes recibidas**, comprueba comprador, NFT e importe y usa **Aceptar con MetaMask**. | Aparece el acuerdo con su plazo. Durante la reserva evita cambiar la oferta o aceptar otra solicitud. |
| Comprador | En **Acuerdos**, revisa partes, red, importe exacto y tiempo restante. Usa **Depositar** solo en un acuerdo sin depósito y vigente. | El evento `DepositReceived` acredita la financiación. Conserva saldo para gas. |

Una solicitud puede retirarse antes de quedar reservada. Si la firma de aceptación se interrumpe, espera a que el servidor compruebe si llegó a la cadena antes de repetirla.

## Paso 5 · Elegir el desenlace

- **Venta.** Con depósito y plazo vigente, comprador o vendedor puede pulsar **Liquidar**. Comprueba el cambio de titular al comprador. El vendedor abre **Créditos**, revisa el total y pulsa **Retirar crédito**. Comprueba el recibo y el saldo neto de gas.
- **Cancelación.** Antes del vencimiento y sin depósito, una de las partes puede cancelar. No hay fondos que devolver.
- **Devolución.** En el ejemplo Las Palmeras, acuerdo 2, evita liquidar o repetir el depósito. Cuando el bloque alcance el vencimiento, usa **Cerrar por vencimiento**. Comprueba el crédito del comprador de 0,075 SepoliaETH y que el vendedor conserve el NFT 2. Desde la cuenta compradora revisa si existen otros créditos antes de **Retirar crédito**. Verifica el evento, el saldo final y el titular tras el retiro. Para ensayar sin esperar utiliza [Hardhat](DEMO.md).

## Comprobación y recuperación

En **Mis operaciones** revisa el estado y abre el enlace de Sepolia Etherscan. Contrasta contrato, evento y bloque con el historial del pasaporte. Un hash pendiente todavía puede fallar. Ante «pendiente de verificación» conserva el hash, actualiza el historial y pide al operador ejecutar `npm.cmd run demo:check`. Si el recibo ya existe, evita reenviar la operación.

En la ficha del terreno abre el pasaporte y descarga el QR. Desde otro dispositivo usa el [modo compartido](../README.md#compartir-un-pasaporte-por-wi-fi) y verifica el mismo NFT sin iniciar sesión. El QR de **Billetera** abre la dirección pública en Etherscan. Si el enlace temporal caducó, vuelve a generarlo. Nunca compartas el PDF privado, perfiles de cuenta ni secretos en el QR.
