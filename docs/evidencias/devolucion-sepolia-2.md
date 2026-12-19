# Acuerdo 2 · Las Palmeras

El 19 de diciembre de 2026, MySQL y dos RPC de Sepolia coincidieron en el bloque 12371123.
La consulta independiente sin MySQL confirmó el estado en el bloque 12371124.
Etherscan confirmó ambos recibos.

| Operación | Bloque | Evento |
| --- | --- | --- |
| [Aceptación](https://sepolia.etherscan.io/tx/0x171ff9f52a6f20283880d95b63f296c833c5e00b193be8ae7acbc52f41762ae3) | 12368741 | AgreementAccepted |
| [Depósito](https://sepolia.etherscan.io/tx/0xa84c9987ac9e1d3ec535375f71c0dd91c2f49c39626c740abab52a60a9f54014) | 12368747 | DepositReceived |

El vendedor conserva el NFT 2. El depósito es de 0,075 SepoliaETH y el crédito disponible del comprador es cero.
El acuerdo vence el 20 de diciembre de 2026 a las 09:41 UTC (04:41 en Lima).
No se enviaron transacciones durante esta comprobación.

Antes de firmar, ejecutar `npm run demo:devolucion` y `npm run demo:devolucion -- --cadena`.
Esperar a que el bloque alcance el plazo. El cierre debe emitir `AgreementExpired` y `CreditAccrued`
para el comprador por 75000000000000000 wei. Verificar ese crédito y el titular antes de solicitar
el retiro. Quedan pendientes los recibos de cierre y retiro, el evento `CreditWithdrawn` y la
conciliación del saldo del comprador descontando el gas.
