# PredioÚnico · Guion de exposición

**Duración aproximada de cinco minutos.** Lee los párrafos en voz alta. Las indicaciones en cursiva te dicen qué mostrar en pantalla.

## 0:00–0:40 · ¿Qué problema resolvemos?

¿Cómo podemos saber quién revisó un expediente, qué se pagó y quién recibió el activo digital? PredioÚnico permite seguir esas tres etapas. Para demostrarlo usamos terrenos ficticios y Ethereum Sepolia, una red de pruebas. Cada terreno aprobado puede tener un NFT, un token único con un identificador y un titular verificables. El token representa la ficha del proyecto. Por sí solo no acredita la propiedad legal de un terreno.

## 0:40–1:40 · Del expediente al NFT

*Abre [PredioÚnico](http://127.0.0.1:13007) y muestra el catálogo.*

El vendedor registra la ubicación, el área y la descripción del terreno, adjunta un PDF y envía el expediente. El administrador lo asigna a un validador autorizado. El validador revisa los documentos y puede pedir correcciones, rechazar el expediente o aprobarlo. Si lo aprueba, registra la aprobación en la cadena y después emite el NFT a la billetera del vendedor. Son dos operaciones distintas y cada una deja su propio comprobante.

## 1:40–2:50 · Una venta completada

*Abre el [pasaporte de Valle de Moche](http://127.0.0.1:13007/pasaporte/1). Señala el titular y despliega el historial.*

En este ejemplo, el vendedor publicó una parcela de 150 metros cuadrados. El comprador solicitó comprarla por 0,01 SepoliaETH. Cuando el vendedor aceptó, comenzó el plazo del acuerdo. El comprador depositó los fondos en el contrato. En ese momento, el vendedor todavía tenía el NFT.

Al liquidar la operación, el contrato transfirió el NFT número 1 al comprador y reconoció un crédito al vendedor. Después, el vendedor retiró ese crédito a su billetera. Podemos abrir el comprobante en Etherscan para verificar el resultado fuera de la aplicación.

## 2:50–4:30 · ¿Qué ocurre si vence el plazo?

*Cambia al [laboratorio de fechas](http://127.0.0.1:13012). Prueba un segundo antes del límite y luego la hora exacta.*

Aquí usamos Hardhat, una cadena local donde podemos adelantar el reloj. El comprador ya depositó 0,075 ETH de prueba. Un segundo antes del límite el contrato todavía rechaza el cierre por vencimiento. Al alcanzar la hora indicada, permite cerrar el acuerdo. Al cerrarlo, el depósito se convierte en crédito del comprador y el vendedor conserva el NFT.

*Pulsa «Cerrar por vencimiento» y «Retirar crédito». Compara el saldo inicial, el reembolso, el coste de la operación y el saldo final.*

## 4:30–5:00 · Cierre

Hemos visto dos resultados. En la venta, el comprador recibe el NFT y el vendedor cobra. En la devolución, el vendedor conserva el NFT y el comprador recupera el depósito. La aplicación organiza la revisión de documentos y la cadena permite comprobar el resultado de las operaciones.

---

# Los cuatro roles de PredioÚnico

**El orden de intervención es importante.** El vendedor presenta el expediente antes de que el administrador pueda asignarlo. El comprador interviene después de la publicación.

## 01 · Vendedor

**Su función es presentar el terreno y gestionar la venta.** En «Registrar predio» completa la ficha. En «Mis predios» carga el PDF y selecciona «Enviar a revisión». Si recibe observaciones, crea una versión de subsanación y corrige los datos.

Una vez emitido el NFT, establece el precio y publica el terreno. En «Solicitudes recibidas» puede rechazar una solicitud o usar «Aceptar con MetaMask». Tras la liquidación entra en «Créditos» y pulsa «Retirar crédito» para cobrar.

## 02 · Administrador

**Su función es gestionar los accesos y repartir el trabajo.** En «Administración» crea validadores, supervisa cuentas, asigna expedientes y consulta la auditoría. Para asignar el expediente elige un validador activo con autorización vigente en el contrato.

La cuenta administrativa de la aplicación y los permisos de la billetera son controles distintos. Suspender una cuenta bloquea el acceso a la aplicación. Revocar el permiso del validador en el contrato requiere otra operación.

## 03 · Validador

**Su función es revisar los expedientes asignados.** En «Validación» abre la revisión, consulta el PDF y justifica su decisión. Puede aprobar, solicitar subsanación o rechazar. Si detecta una posible coincidencia, debe explicar por qué corresponde a otro predio antes de aprobar.

Tras la decisión favorable usa «Registrar aprobación en cadena». Cuando el servidor confirma esa operación, selecciona «Emitir NFT». El destinatario es el vendedor. El validador no recibe el precio de venta.

## 04 · Comprador

**Su función es elegir un terreno y financiar la compra.** Consulta el catálogo, filtra por zona y precio, revisa la ficha y solicita la compra. Cuando el vendedor acepta, abre «Acuerdos», comprueba el NFT, el importe y el plazo, y usa «Depositar».

Antes del vencimiento, cualquiera de las dos partes puede liquidar un acuerdo financiado. Si vence sin liquidación, se debe cerrar por vencimiento. El comprador retira después el crédito que le corresponde.

## ¿Qué hace MetaMask?

La sesión identifica al usuario en PredioÚnico. La firma de vinculación demuestra que controla una dirección. Para una operación en blockchain, MetaMask muestra la cuenta, la red y el coste estimado. El servidor espera el recibo y contrasta los eventos antes de actualizar lo que ve el usuario.

---

# Guía rápida para la demostración

**Prepara las pestañas antes de exponer.** Usa el historial de la venta ya completada y reserva el cambio de fecha para el laboratorio local. Puedes mostrar ambos resultados sin enviar una nueva transacción a Sepolia.

## 01 · Prepara el equipo

Ejecuta `npm.cmd run demo:check` desde la carpeta del proyecto. Si la API está apagada, usa `npm.cmd run demo`. En otra terminal ejecuta `npm.cmd run demo:fechas` si el laboratorio aún no está abierto. Mantén abiertas las terminales durante la exposición.

Abre el [catálogo](http://127.0.0.1:13007/#explorar), el [pasaporte del NFT 1](http://127.0.0.1:13007/pasaporte/1) y el [selector de fechas](http://127.0.0.1:13012). Deja los archivos privados fuera de la pantalla compartida.

## 02 · Distingue los ejemplos

**Valle de Moche · Sepolia.** Venta completada por 0,01 SepoliaETH. Muestra la [liquidación y transferencia del NFT](https://sepolia.etherscan.io/tx/0x0567957ba5c66f665db82b49c15de9da74a4d95518b808c06c379d3a23317616) y el [retiro del vendedor](https://sepolia.etherscan.io/tx/0xcb5cf4c5c0d141e2ad91c3ddcdc52c4b5c0be8ed0934ad1114c75cef19469fda). Son comprobantes de dos acciones diferentes.

**Las Palmeras de Laredo · Sepolia.** El [depósito del acuerdo 2](https://sepolia.etherscan.io/tx/0xa84c9987ac9e1d3ec535375f71c0dd91c2f49c39626c740abab52a60a9f54014) fue de 0,075 SepoliaETH. Consulta el estado con `npm.cmd run demo:devolucion`. Para demostrar la devolución, evita la opción «Liquidar» porque completaría la venta.

**Laboratorio · Hardhat.** El NFT 1 local es independiente del NFT 1 de Sepolia. Cambia la hora local, cierra, retira y pulsa «Repetir demostración». Este recorrido solo genera recibos en memoria. No modifica el acuerdo de Las Palmeras, MySQL ni Etherscan.

## 03 · Preguntas frecuentes del jurado

**¿Por qué usar MySQL y blockchain?** MySQL guarda usuarios, expedientes, decisiones y el historial sincronizado. Los PDF quedan en almacenamiento privado. La blockchain registra la emisión, las transferencias y los movimientos del acuerdo. El servidor lee esos eventos y actualiza la aplicación.

**¿Qué hacen los dos contratos?** PredioNFT administra las autorizaciones de validación y los tokens ERC-721. PredioMarketplace gestiona el acuerdo, custodia el depósito y asigna el crédito según se liquide la venta o venza el plazo.

**¿Qué demuestra el QR?** Abre el pasaporte público con la ficha, el contrato, el identificador y el historial. Para otro dispositivo se usa el enlace temporal por Wi-Fi. Los documentos privados quedan fuera de la ficha pública.

**¿Por qué cambia el saldo final?** El comprador puede recuperar el depósito íntegro y aun así pagar una comisión de red, llamada gas, por las transacciones que firma.
