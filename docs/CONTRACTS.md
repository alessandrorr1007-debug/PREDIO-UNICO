# Contratos V2 y arquitectura de PredioÚnico

La identidad del NFT combina red, contrato e identificador. En Sepolia (11155111), [el manifiesto V2](../deployments/sepolia-v2.json) fija las direcciones y el compilador Solidity 0.8.34, EVM Prague y optimizador de 200 ejecuciones. El número de acuerdo pertenece al mercado y es independiente del número del NFT.

| Contrato | Dirección en Sepolia Etherscan | Implementación |
|---|---|---|
| PredioNFT | [0x08b4A11eF292Ae7EEA62f3316aE7dbcb3f8d21eF](https://sepolia.etherscan.io/address/0x08b4A11eF292Ae7EEA62f3316aE7dbcb3f8d21eF) | [PredioNFT.sol](../contracts/PredioNFT.sol) |
| PredioMarketplace | [0x56F0c797D13A97DD714A1104831387f57c58747b](https://sepolia.etherscan.io/address/0x56F0c797D13A97DD714A1104831387f57c58747b) | [PredioMarketplace.sol](../contracts/PredioMarketplace.sol) |

## Arquitectura y límites de acceso

```mermaid
flowchart LR
    U[Usuario] --> UI[Navegador]
    UI -->|Sesión y expediente| API[API local 13007]
    API -->|Cuentas, auditoría y eventos| DB[(MySQL V2)]
    API -->|PDF| F[Almacenamiento privado]
    API -->|Permisos EIP-712| S[Firmantes protegidos en Windows]
    UI -->|Solicita firma| W[MetaMask]
    W -->|Transacción autorizada| C[Sepolia]
    API -->|Lectura y contraste| R[Dos proveedores RPC]
    R --> C
    C --> M[PredioMarketplace]
    M -->|marketTransfer| N[PredioNFT]
    C --> N
    UI -->|Consulta de hash| E[Sepolia Etherscan]
    Q[Celular con QR] --> P[Pasaporte compartido]
    P -->|Ficha pública| API
```

La aplicación conserva la relación entre personas, expedientes, versiones y firmas. La cadena registra referencias, direcciones, eventos, importes y titularidad. El PDF y el secreto HMAC permanecen en el equipo. El modo de consulta directa por RPC puede mostrar titularidad sin API, con menos información. La URI de metadatos local de V2 limita la carga de imágenes desde servicios externos.

## PredioNFT y ERC-721

ERC-721 permite distinguir cada token, consultar `ownerOf(tokenId)` y localizar sus metadatos con `tokenURI`. Al emitir, el evento `Transfer` nace en la dirección cero. El contrato restringe las transferencias posteriores al mercado vinculado. Para una venta se usa el acuerdo de PredioÚnico. El botón Send de la billetera no sustituye este flujo.

| Acción | Autoridad y condiciones | Evento |
|---|---|---|
| `bindMarketplace` | Inicializador, una sola vez, con referencia recíproca válida | `MarketplaceBound` |
| `setValidator` | Administrador del NFT. Un cambio de estado actualiza la época del validador | `ValidatorChanged` |
| `approveProperty` | Validador activo con autorización firmada para el predio, versión, destinatario, validador y época. Caducidad y nonce impiden reutilización | `PropertyApproved` |
| `invalidateApproval` | Administrador o validador de la aprobación vigente, antes de emitir | `ApprovalInvalidated` |
| `mintProperty` | Validador activo, aprobación vigente, versión y destinatario correctos. Emisión única por clave de predio | `PropertyMinted` y `Transfer` |
| `marketTransfer` | Mercado vinculado al liquidar | `Transfer` |

## PredioMarketplace y custodia

```mermaid
stateDiagram-v2
    [*] --> AwaitingDeposit: accept
    AwaitingDeposit --> Cancelled: cancel antes del plazo
    AwaitingDeposit --> Expired: expire sin depósito
    AwaitingDeposit --> Funded: deposit exacto
    Funded --> Settled: settle antes del plazo
    Funded --> Expired: expire al vencer
    Settled --> [*]
    Expired --> [*]
    Cancelled --> [*]
```

| Método | Quién y cuándo | Efecto verificable |
|---|---|---|
| `setDuration` | Administrador del mercado, de 3600 a 604800 segundos | `DurationChanged`. Cada acuerdo conserva su propio `expiresAt`. |
| `accept` | Vendedor titular con permiso exacto, nonce libre y vigencia restante de hasta 300 segundos | `AgreementAccepted`. Reserva el NFT para un acuerdo activo. |
| `deposit` | Solo comprador designado antes del límite, una vez y por el precio exacto en wei | `DepositReceived`. El mercado custodia el importe. |
| `cancel` | Una parte, antes del límite y sin depósito | `AgreementCancelled`. Libera el NFT. |
| `settle` | Una parte, con depósito y antes del límite | `AgreementSettled`, `Transfer` al comprador y `CreditAccrued` al vendedor en la misma transacción. |
| `expire` | Cualquier cuenta desde `block.timestamp >= expiresAt` en un acuerdo abierto | `AgreementExpired`. Si había depósito, `CreditAccrued` al comprador. El NFT sigue con el vendedor. |
| `withdraw` | Beneficiario con crédito suficiente | `CreditWithdrawn`. Envía a quien llama y reduce su `claimableWei`. |

El precio de 0,075 SepoliaETH equivale a 75 000 000 000 000 000 wei. El gas se paga aparte. El cierre genera crédito, el retiro mueve los fondos a la billetera. El reloj de la computadora no modifica el plazo de Sepolia.

## Del proveedor al firmante · PARTE 8

Los ejemplos de ERC-721 y permisos del curso se aplican mediante OpenZeppelin. El patrón de BALLENITAWEB separa la consulta RPC de la autorización de una escritura. El proveedor lee red, bloque, estado, eventos y recibos. El firmante de MetaMask autoriza la operación desde la cuenta seleccionada. Un mensaje de vinculación acredita control de una dirección.

El backend tiene dos firmantes independientes. `attestationSigner` certifica la aprobación y `acceptanceSigner` autoriza los términos de aceptación. Ambos son inmutables en estos contratos. Los dominios EIP-712 usan el nombre de cada contrato, versión `1`, red y dirección verificadora. El administrador web no puede reemplazar estas firmas, aceptar por el vendedor ni retirar crédito ajeno.

```mermaid
sequenceDiagram
    actor V as Vendedor
    participant A as API local
    participant W as MetaMask
    participant M as Mercado en Sepolia
    participant D as MySQL
    V->>A: Aceptar solicitud
    A->>D: Reservar términos de la oferta
    A-->>V: Permiso de aceptación firmado
    V->>W: Revisar red, cuenta y términos
    W->>M: accept con permiso
    W-->>V: Hash de transacción
    V->>A: Comunicar hash
    A->>M: Consultar recibo y evento por RPC
    alt Bloque y evento válidos
        A->>D: Registrar evento y proyectar acuerdo
        A-->>V: Acuerdo confirmado
    else Sin confirmación suficiente
        A-->>V: Verificación pendiente o fallo
    end
```

El [sincronizador](../backend/chain/sync.js) contrasta red, contrato emisor, resultado del recibo, bloque y parámetros. Identifica registros por red, hash e índice de evento y conserva el hash del bloque para detectar reorganizaciones. Ante discrepancias se debe esperar la conciliación antes de repetir una operación. En [las evidencias](TRACEABILITY.md) se distingue el ensayo local de los recibos públicos.
