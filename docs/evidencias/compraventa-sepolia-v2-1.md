# Compraventa de prueba en Sepolia

Parcela Valle de Moche · 150 m² · NFT 1 · Acuerdo 1

La demostración académica se completó por 0,01 SepoliaETH. El contrato ERC-721 registra al comprador como titular del token. El vendedor retiró el crédito completo. El NFT no acredita la propiedad de un inmueble.

## Comprobantes

Etherscan devolvió estado exitoso para las siete transacciones. Los dos RPC de Sepolia coincidieron con los bloques y recibos de MySQL.

| Operación | Bloque | Eventos | Recibo |
|---|---:|---|---|
| Autorización del validador | 12367238 | ValidatorChanged | [0x8cf5f5e468d388316eed9d114892a3bd9fffcf46f854ab22273c9b38077c7aa7](https://sepolia.etherscan.io/tx/0x8cf5f5e468d388316eed9d114892a3bd9fffcf46f854ab22273c9b38077c7aa7) |
| Aprobación del predio | 12368209 | PropertyApproved | [0xd1fa3d8494a58fa7bea4e77e36f80936b98c34eb18c4d7e45bfc296e43e76ff7](https://sepolia.etherscan.io/tx/0xd1fa3d8494a58fa7bea4e77e36f80936b98c34eb18c4d7e45bfc296e43e76ff7) |
| Emisión al vendedor | 12368216 | Transfer, PropertyMinted | [0xd8fe25ad7f076011f21db36b739de417318e35808ce2c8b7aedc8c405ef111a2](https://sepolia.etherscan.io/tx/0xd8fe25ad7f076011f21db36b739de417318e35808ce2c8b7aedc8c405ef111a2) |
| Aceptación de venta | 12368229 | AgreementAccepted | [0x6ee647c290aabc743feb3cdde3de592abd65a908ac3c5de60b78f58f393b5916](https://sepolia.etherscan.io/tx/0x6ee647c290aabc743feb3cdde3de592abd65a908ac3c5de60b78f58f393b5916) |
| Depósito del comprador | 12368236 | DepositReceived | [0x9fbcdf80c0f0f22cbb8b044c99550bce6d9c6993929d976e63d8c6a5af7507ea](https://sepolia.etherscan.io/tx/0x9fbcdf80c0f0f22cbb8b044c99550bce6d9c6993929d976e63d8c6a5af7507ea) |
| Liquidación y transferencia al comprador | 12368238 | CreditAccrued, Transfer, AgreementSettled | [0x0567957ba5c66f665db82b49c15de9da74a4d95518b808c06c379d3a23317616](https://sepolia.etherscan.io/tx/0x0567957ba5c66f665db82b49c15de9da74a4d95518b808c06c379d3a23317616) |
| Retiro del vendedor | 12368244 | CreditWithdrawn | [0xcb5cf4c5c0d141e2ad91c3ddcdc52c4b5c0be8ed0934ad1114c75cef19469fda](https://sepolia.etherscan.io/tx/0xcb5cf4c5c0d141e2ad91c3ddcdc52c4b5c0be8ed0934ad1114c75cef19469fda) |

## Estado al bloque 12368244

- Titular de NFT 1 según ownerOf(1) — 0x3cc9886051611B730f0a2A7E2A76DC4Bb0C8973c
- Saldo del comprador — 0,444102560470728523 SepoliaETH
- Saldo del vendedor — 0,22030464043934413 SepoliaETH
- Crédito pendiente del vendedor — 0 SepoliaETH
- Estado del acuerdo en MySQL — settled

La devolución por vencimiento requiere un acuerdo distinto que se financie y venza sin liquidarse.
