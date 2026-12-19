# T-025 · Preparación de venta y devolución en Sepolia

Registro histórico de V1. Para el estado actual consulta la [venta V2](compraventa-sepolia-v2-1.md) y la [devolución V2](devolucion-sepolia-v2.md).

**Estado al bloque 12 366 171** · Solo lectura. Dos RPC coincidieron con el hash
del cursor MySQL de integración. Los contratos coinciden con el código y los
enlaces del [manifiesto](../../deployments/sepolia.json). Ambos mantienen
`settings.admin`, sin sucesión pendiente. La cuenta administradora propuesta
carece del rol en ambos. El alta del bloque 12 358 010 corresponde a otro
validador, activo en época 1. El propuesto está inactivo en época 0.

## Repetir el control antes de abrir expedientes

Desde la raíz, con Node 24, dependencias instaladas y el sincronizador de
integración actualizado, ejecutar `node scripts/sepolia/authorities.mjs`.
Lee las cuatro direcciones y ambos RPC de `.env`, y el acceso local a
`predio_unico_sepolia` de `.env.sepolia`. Solo usa SELECT y consultas RPC.
Guardar la salida fuera de Git porque relaciona usuarios con direcciones.
Un error interrumpe la comprobación. Una ejecución correcta acredita la
lectura y la concordancia de las fuentes. Revisar además los siguientes requisitos.

1. Confirmar red 11155111 y la cuenta vinculada en MetaMask antes de cada operación.
   Las vinculaciones de MySQL por sí solas no demuestran custodia.
2. Verificar `keys.integration.approval` y `acceptance` en `match`.
   En el corte ambas están ausentes y las claves de desarrollo dan `mismatch`.
   Los getters `attestationSigner()` y `acceptanceSigner()` son inmutables.
   Coordinar con los custodios originales o recuperar respaldos autorizados.
   Una integración de firma remota requeriría desarrollo y revisión independiente.
3. Confirmar `wallets.validator.validator` activo y época actual. Si se autoriza,
   el administrador de PredioNFT puede ejecutar `setValidator(cuenta,true)`.
   Comprobar recibo, `ValidatorChanged`, `validatorStatus` y sincronización.
   Conservar al validador anterior. Otra opción es coordinar su participación
   con su propia cuenta vinculada y autorizada en la aplicación.
4. La asignación web requiere administrador de aplicación. Si también se
   requiere cambiar el control en cadena, obtener autorización independiente.
   En **cada contrato** el titular inicia `beginDefaultAdminTransfer(destino)`.
   Verificar destino y calendario en `pendingDefaultAdmin()`. Esperar a que
   la hora del bloque supere el calendario de cada contrato (demora actual
   de 3600 s). El destino ejecuta `acceptDefaultAdminTransfer()`. Verificar
   `defaultAdmin()`, rol nuevo, cese del anterior y ausencia de sucesión pendiente.
   Antes de aceptar, el titular puede cancelar con `cancelDefaultAdminTransfer()`.
   No se admite un segundo administrador mediante `grantRole`.
5. Comprobar saldo para gas de cada participante. El comprador necesita
   0,125 SepoliaETH más gas para ambos depósitos. En el corte faltaban
   0,070 más gas. Al bloque 12 366 205 se verificó saldo suficiente para ambos depósitos. Registrar saldos, créditos y acuerdos abiertos iniciales.
6. Requerir aprobación de interfaces, reanudación y operaciones del titular.
   Detenerse ante divergencias, firmas caducadas, permisos ausentes o un recibo
   incierto. Buscar el hash y reconciliar antes de repetir cualquier acción.

## Dos expedientes independientes pendientes de ejecución

Usar datos ficticios distintos en cada expediente. Cada operación del usuario
en cadena requiere su confirmación en MetaMask. Mantener el plazo global intacto.

| Paso | Acción y responsable | Evidencia para aprobar |
| --- | --- | --- |
| 1 | Vendedor registra, adjunta documentos y envía | Identificador, versión, titular y auditoría de creación, carga y envío |
| 2 | Administrador asigna a validador vinculado y activo | Asignación y actor registrados en MySQL |
| 3 | Validador revisa y aprueba. Backend autoriza la versión. Validador ejecuta `approveProperty` | `PropertyApproved`, versión, época, destinatario y vigencia coincidentes |
| 4 | Validador ejecuta `mintProperty` | `PropertyMinted`, `Transfer` desde cero y `ownerOf` del vendedor |
| 5 | Vendedor publica, comprador solicita, vendedor acepta con autorización del backend | Publicación, solicitud, reserva, `AgreementAccepted`, partes, token, precio y `expiresAt` de `getAgreement` |
| 6 | Comprador ejecuta `deposit` antes del vencimiento | `DepositReceived` por el importe exacto, comprador y acuerdo correctos |
| A · Venta | Depositar en el paso 6 exactamente 50000000000000000 wei. Una de las partes ejecuta `settle` antes del vencimiento | `AgreementSettled`, `Transfer` al comprador, `ownerOf` actualizado y `CreditAccrued` al vendedor |
| B · Devolución | Con otro NFT depositar en el paso 6 exactamente 75000000000000000 wei. Esperar hasta que el bloque alcance `expiresAt` y ejecutar `expire` | `AgreementExpired`, NFT del vendedor, sin transferencia al comprador y `CreditAccrued` al comprador. Plazo actual de 86400 s |
| 7 | El beneficiario retira una vez el importe acreditado mediante `withdraw(amountWei)` | `CreditWithdrawn`, crédito previo restaurado si no hubo otra actividad y variación de saldo descontando gas |

Por cada operación guardar red, hash, bloque, índice de evento, contrato emisor,
estado del recibo, importe y gas. Abrir `https://sepolia.etherscan.io/tx/<hash>`
y contrastar ambos RPC, `chain_events`, `chain_blocks`, cursor `chain_state`,
auditoría de aplicación y el historial público de cada pasaporte. Revisar los
créditos directamente en el mercado. Conciliar depósitos, retiros, pasivos y
saldo del contrato sin atribuir operaciones de terceros a la prueba.

Registrar resultados reales en `venta-sepolia.md` y `devolucion-sepolia.md`
solo tras ejecutar cada escenario. Quedan pendientes la revisión de criterios
CA-01 a CA-17 y CA-20 a CA-23 y la aceptación humana. Verificar los QR en el equipo local. El origen externo histórico ya no está operativo.
