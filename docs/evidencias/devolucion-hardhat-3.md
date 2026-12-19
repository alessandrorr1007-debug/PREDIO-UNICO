# Prueba de devolución · Hardhat local

19 de diciembre de 2026 · Red 31337 · RPC en 127.0.0.1:8545 · API en 127.0.0.1:3000

Se volvió a publicar el NFT local 2 y se creó el acuerdo 3 por 0,075 ETH de laboratorio con dos cuentas de prueba. Se comprobó que no había otros acuerdos activos antes de adelantar el reloj del nodo. El primer permiso de aceptación había caducado por la inactividad del nodo. Se minó un bloque local y la API renovó el permiso para la misma solicitud.

| Bloque | Resultado | Hash local |
|---|---|---|
| 26 | Aceptación | `0x131c3e06d6962179e232313c1ade0d002e6aef358419330d92fda8b70d4ecfe4` |
| 27 | Depósito | `0x2937cf0df98cabe98b79b59948303bd3fb0e13e3ec6cc79b2238e5d6c9ebfa3a` |
| 28 | Un segundo antes, el contrato rechazó la consulta de cierre con DeadlinePending | Sin transacción |
| 29 | En el segundo exacto, la API habilitó el cierre y dejó de ofrecer la liquidación | Sin transacción |
| 30 | Acuerdo vencido y crédito de 0,075 ETH al comprador | `0x16c3d358dd6bb08a7c73f425bc7767424b59bb4aaac5120e48d8680ade755906` |
| 31 | Retiro del comprador | `0x857c74fdef56bcc42cffdc68993b26b63efb2bae0d98156d374f2cd01d4ae174` |

El saldo del comprador pasó de 1,874712163715271705 a 1,949678684781231405 ETH. La diferencia más 0,0000334789340403 ETH de gas corresponde al depósito completo. El mercado y el crédito quedaron en cero. El contrato rechazó un segundo retiro en una consulta de solo lectura.

MySQL registró los cinco eventos de las cuatro transacciones. El titular del NFT 2 coincide en MySQL y en el contrato con el vendedor 0xafec…63e5. Las billeteras de laboratorio firmaron desde la consola. Estos recibos dependen del nodo local y no aparecen en Etherscan. El acuerdo 2 de Sepolia es independiente.
