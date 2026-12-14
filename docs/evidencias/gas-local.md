# Gas de la integración local de PredioÚnico

**9 de diciembre de 2026 · Hardhat 3.24.0 · cadena 31337 · Solidity 0.8.34 · Prague · optimizador 200**

`npm run test:integration` ejecuta dos recorridos de emisión, aceptación, cancelación, venta y devolución. Mide cada operación con `estimateGas` antes de enviarla y con `receipt.gasUsed` después de confirmarla. Los datos de abajo corresponden a una ejecución completa de `npm test` con 40 pruebas aprobadas.

Cada fila muestra **gas estimado / gas del recibo**. La repetición conserva las autoridades y las billeteras y usa un nuevo predio y nuevos nonces. La segunda aceptación de cada recorrido reutiliza el NFT después de cancelar el acuerdo inicial.

- Aprobación de predio · primer uso **124 956 / 124 956** · repetición **124 968 / 124 968**.
- Emisión · **144 980 / 139 530** · **128 168 / 122 430**.
- Aceptación inicial · **259 713 / 254 738** · **259 725 / 254 750**.
- Cancelación sin depósito · **47 721 / 37 705** en las dos vueltas.
- Aceptación tras cancelar · **259 713 / 254 738** · **259 725 / 254 750**.
- Depósito de venta y de devolución · **42 685 / 37 680** en ambos recorridos.
- Liquidación a una billetera · **129 216 / 111 754** · **112 662 / 99 454**.
- Cierre por vencimiento con depósito · **73 908 / 63 920** en ambas vueltas.
- Retiro del vendedor y del comprador · **42 938 / 32 911** por retiro.

El despliegue independiente en el nodo HTTP con perfil `production` usó **3 052 872** para el NFT, **2 498 253** para el marketplace y **51 178** para el enlace. Total **5 602 303 gas**, igual a la suma de las tres estimaciones locales. Los recibos están identificados en [localhost.json](../../deployments/localhost.json).

## Comparación con el plan

PLAN §3.2 estimó 70–160 mil gas para aprobación o aceptación, 90–220 mil para emisión o liquidación y 35–110 mil para depósito, cierre o retiro. Aprobación, emisión, liquidación, depósito y cierre quedaron dentro de sus intervalos. El retiro usó 32 911, por debajo del intervalo preliminar. La aceptación inicial de 254 738 superó el máximo previsto en **94 738 gas (59,2 %)**.

La traza local de la primera llamada a `accept` registró **12 instrucciones SSTORE** con **192 200 gas de coste bruto**. Entre ellas están las escrituras del acuerdo, el nonce consumido, la reserva, el contador y la guarda de reentrada. La llamada también verifica EIP-712 y titularidad y emite el evento con los términos. Parte del coste bruto se ajusta por reembolsos de la EVM. La calldata de firmas y direcciones efímeras puede variar ligeramente entre ejecuciones.

Los recibos demuestran que el flujo sigue siendo ejecutable en el prototipo. El impacto práctico es el saldo de prueba que debe reservar la billetera. El coste en wei de una transacción es el gas usado multiplicado por su precio efectivo en wei por gas. El depósito de **0,05 ETH** de la prueba es independiente de esa comisión. Antes de cada envío autorizado se volverá a estimar gas con los argumentos, el estado y las tarifas vigentes en Sepolia.

El ahorro potencial está en medir cuántas ranuras ocupa `Agreement` y evaluar una distribución más compacta si puede preservar el rango del precio, el ABI público y la legibilidad. No se recomienda eliminar la reserva, el nonce, el registro durable del acuerdo ni la guarda para reducir gas. Cualquier cambio del contrato requiere revisión y pruebas antes del enlace irreversible.
