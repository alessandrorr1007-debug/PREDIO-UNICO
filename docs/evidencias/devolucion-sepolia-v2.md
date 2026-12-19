# T-025 · Prueba de devolución en Sepolia V2

Parcela Las Palmeras de Laredo, 235 m². El vendedor presentó la ficha académica, el administrador la asignó y el validador registró la decisión favorable. El NFT 1 de Valle de Moche queda fuera de esta prueba.

| Operación | Bloque | Recibo |
|---|---:|---|
| Aprobación del predio | 12368721 | [PropertyApproved](https://sepolia.etherscan.io/tx/0x35ec9d76124523de87bf93f1f9cf829835f4d7200ad6d27c6e5ede99f26c4c21) |
| Emisión del NFT 2 al vendedor | 12368728 | [Transfer y PropertyMinted](https://sepolia.etherscan.io/tx/0xf949e7963248a6c8267c29164372220f1ba029c9ef6d9639ef36686d48620326) |
| Aceptación del acuerdo 2 | 12368741 | [AgreementAccepted](https://sepolia.etherscan.io/tx/0x171ff9f52a6f20283880d95b63f296c833c5e00b193be8ae7acbc52f41762ae3) |
| Depósito de 0,075 SepoliaETH | 12368747 | [DepositReceived](https://sepolia.etherscan.io/tx/0xa84c9987ac9e1d3ec535375f71c0dd91c2f49c39626c740abab52a60a9f54014) |

Ambos RPC confirmaron los recibos de MySQL y la titularidad inicial del vendedor mediante `ownerOf(2)`. La publicación y la solicitud de compra se registraron en la aplicación por 75000000000000000 wei.

El [acuerdo 2](http://127.0.0.1:13007/#acuerdo/2) quedó financiado. Ambos RPC confirmaron el importe, las partes y el vencimiento del 20 de diciembre de 2026 a las 04:41:00 de Lima. El saldo del comprador tras el depósito fue de 0,369035240469651403 SepoliaETH, con 0,00006732000107712 de gas.

**No liquidar.** Cuando el bloque alcance el vencimiento, comprobar el estado, ejecutar «Cerrar por vencimiento» y verificar el crédito de 0,075 SepoliaETH antes de «Retirar crédito». Contrastar el retiro, el crédito final y la titularidad del vendedor en ambos RPC, MySQL y Etherscan. El gas se contabiliza aparte.

## Control previo del 19 de diciembre de 2026

En el bloque 12369721 (13:12 UTC), dos RPC de Sepolia devolvieron estado 2,
precio de 75000000000000000 wei, crédito del comprador de 0 wei y el vendedor
como titular de NFT 2. Etherscan confirmó los cuatro recibos de la tabla.
El cierre y el retiro aún no se habían ejecutado. La instalación disponible
no contenía el perfil privado V2 para contrastar MySQL.

Con el servidor de consulta directa reiniciado, un Android en la misma red
descargó el PNG por Wi-Fi. Se decodificó en la PC y se solicitó el enlace
desde el Android. La respuesta HTTP 200 contenía al vendedor y el bloque
12369721. La ruta privada de sesión devolvió 404. No se utilizó la cámara.
El pasaporte completo sin API devolvió 503. Los dos NFT consultados
devuelven URI de metadatos locales al dispositivo que las abre.

## Segundo control del 19 de diciembre de 2026 a las 11:50 de Lima

La consulta de solo lectura `npm run demo:devolucion` confirmó la coincidencia
de MySQL y dos RPC de Sepolia en el bloque 12370727. Se verificaron los
recibos de aceptación y depósito de la tabla. El acuerdo seguía financiado,
el NFT 2 pertenecía al vendedor y el crédito del comprador era de 0 wei.
Quedaban 60648 segundos de tiempo de bloque para el vencimiento.
Este control acredita el estado previo al cierre. Quedan pendientes los
recibos de vencimiento y retiro y la comprobación posterior de titularidad.
