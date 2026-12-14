# Especificación funcional de PredioÚnico

**Versión 0.3 · 13 de diciembre de 2026 · Perfiles comerciales exclusivos y alcance de la Fase 6**

**Decisión del 13 de diciembre.** Se requiere un perfil comercial para registrarse. El recorrido nativo obligatorio de MetaMask se comprueba en escritorio. La adaptación móvil continúa siendo obligatoria. MetaMask Mobile nativo queda como mejora futura.

**Registro de decisiones.** La v0.1 fue aprobada formalmente el 6 de diciembre de 2026. Ese mismo día, la aprobación del Plan v0.1, sección 3.3, autorizó la reserva temporal y las condiciones de seguridad documentadas en esta v0.2. El cambio actualiza RF-009 a RF-011, RN-007, RNF-003, HU-04/CU-04, CA-08 y CA-09, e incorpora RN-014 y CA-20 a CA-23. Las demás decisiones aprobadas se conservan.

## 1. Objetivos, alcance y fuentes

**Objetivo general.** Demostrar el ciclo completo de un predio ficticio, desde su expediente y validación simulada hasta su representación ERC-721 y transferencia por compraventa con ETH de Sepolia, con trazabilidad pública y custodia privada de los documentos.

**Objetivos específicos.** Autenticar cuentas y verificar el control de sus billeteras. Identificar predios y detectar duplicados antes de emitir. Liquidar o devolver fondos conforme a reglas verificables. Presentar un pasaporte público con QR e historial contrastable. Mantener coherencia entre el estado operativo de MySQL y Ethereum ante reintentos, reorganizaciones y caídas del RPC.

**Alcance.** Demostración universitaria con datos ficticios, validación institucional simulada, un NFT por predio, un acuerdo activo por NFT y pagos de prueba. La transferencia del NFT no constituye una transferencia legal de propiedad inmobiliaria. Quedan fuera los registros oficiales, pagos reales, recuperación custodial, mercados externos y automatización de la revisión documental.

**Restricciones.** Rige la Constitución v0.2 aprobada. Todo el desarrollo se realizará en Visual Studio Code dentro de `D:\a UPAO\PREDIO UNICO`, con Solidity, Hardhat, OpenZeppelin, Ethers.js 6, MetaMask, HTML, CSS, JavaScript, Node.js, Express y MySQL 8.4 LTS. El despliegue público se limita a Sepolia. Remix IDE, React, Angular y Docker quedan excluidos. Esta etapa autoriza documentación. Dependencias, contratos, interfaz, API, base de datos, commits y publicaciones quedan fuera de esta entrega.

**Referencias aplicadas.** La Constitución v0.2 fija alcance, exclusividad del marketplace y privacidad. `PredioUnico Proyecto Grupo 02 (2).docx` aporta validación previa, expediente privado, depósito, devolución y pasaporte. `000278309_JVL-main` aporta permisos, eventos y emisión ERC-721 con OpenZeppelin. BALLENITAWEB, PARTE 8, aporta lecturas RPC, escrituras firmadas en MetaMask, espera de recibos, consulta de eventos y enlaces a Etherscan. Se adapta ese patrón al NFT y a los estados de PredioÚnico.

## 2. Actores y matriz de permisos

Cada cuenta comercial opera como comprador o vendedor. La titularidad del NFT se comprueba en la cadena y no concede permisos de publicación en la aplicación por sí sola. Validador y administrador son funciones institucionales de asignación explícita. Durante esa asignación se aplica exclusivamente el acceso institucional, con prohibición de revisar un expediente propio.

- **Público** · Consultar catálogo, pasaporte e historial público.
- **Cuenta activa** · Gestionar su sesión y billetera. El registro exige elegir un único perfil, sin opción preseleccionada.
- **Vendedor** · Crear y corregir sus expedientes, consultar sus documentos, gestionar sus publicaciones, decidir solicitudes y autorizar la venta de su NFT. Puede liquidar su acuerdo financiado y retirar sus créditos como vendedor.
- **Comprador** · Solicitar compras de terceros, retirar solicitudes sin aceptar, depositar en su acuerdo, liquidarlo si está financiado y retirar sus reembolsos.
- **Validador** · Leer expedientes ajenos asignados, decidir la revisión y registrar la aprobación y emisión en cadena con una billetera autorizada. Carece de acceso a fondos de terceros.
- **Administrador** · Gestionar estado de cuentas, asignaciones, roles, plazo para acuerdos nuevos e incidencias auditadas. Puede autorizar o revocar validadores con su rol de gobierno. El rol administrativo carece por sí mismo de permiso de emisión, traslado de NFT, retiro de fondos y lectura general de documentos.
- **Cualquier cuenta de Sepolia** · Puede cerrar como vencido un acuerdo al alcanzar el límite. El crédito resultante pertenece exclusivamente al comprador original.
- **Sistema** · Verificar sesiones, permisos, recibos y eventos. Proyectar el historial en MySQL y reconciliarlo con Ethereum.

## 3. Requisitos funcionales y prioridad

**Obligatorio** integra la demostración. **Deseable** mejora su uso sin condicionar la aceptación del núcleo. **Opcional** se incorpora si hay capacidad y aprobación.

- **RF-001 · Obligatorio.** Registrar cuenta con correo ficticio único, contraseña y elección obligatoria de comprador o vendedor. Rechazar valores omitidos e intentos de asignar privilegios institucionales. Permitir iniciar y cerrar sesión y rechazar intentos inválidos.
- **RF-002 · Obligatorio.** Conectar MetaMask en Sepolia, probar el control de la billetera y gestionar su vinculación o cambio.
- **RF-003 · Obligatorio.** Aplicar la matriz de permisos en servidor y contratos. Gestionar activación, suspensión, alta y revocación de validadores.
- **RF-004 · Obligatorio.** Crear un expediente con identificadores, descripción, área, zona pública ficticia y al menos un PDF privado. Guardar borradores y presentar expedientes completos.
- **RF-005 · Obligatorio.** Asignar expediente a un validador, mostrar evidencia privada autorizada y registrar observaciones, rechazo o aprobación motivada.
- **RF-006 · Obligatorio.** Normalizar códigos, bloquear duplicados exactos y resolver coincidencias entre identificadores antes de aprobación.
- **RF-007 · Obligatorio.** Registrar aprobación en cadena y emitir un ERC-721 único a la billetera aprobada mediante un validador autorizado.
- **RF-008 · Obligatorio.** Mostrar en Mis predios expedientes propios, validaciones, NFT de titularidad actual, publicaciones y acuerdos. Permitir editar en los estados habilitados.
- **RF-009 · Obligatorio.** Publicar, cambiar el precio o retirar una oferta cuando su estado lo permita. Bloquear cambios de precio y cierre durante la reserva temporal de aceptación. Mostrar precio de prueba, estado y acceso al pasaporte.
- **RF-010 · Obligatorio.** Permitir solicitar compra con billetera vinculada y retirar una solicitud pendiente fuera de una reserva propia. Impedir solicitudes duplicadas del mismo comprador para la misma publicación.
- **RF-011 · Obligatorio.** Aceptar una sola solicitud por NFT con permiso verificable de un solo uso y transacción del vendedor titular firmada con MetaMask. Permitir rechazar solicitudes pendientes que aún no entraron en reserva.
- **RF-012 · Obligatorio.** Recibir un único depósito exacto en ETH de Sepolia del comprador acordado, antes del vencimiento.
- **RF-013 · Obligatorio.** Liquidar el acuerdo financiado, transferir el NFT por el marketplace y habilitar al vendedor el retiro de su crédito.
- **RF-014 · Obligatorio.** Cancelar según estado y plazo, cerrar acuerdos vencidos y acreditar y retirar devoluciones cuando exista depósito.
- **RF-015 · Obligatorio.** Consultar un pasaporte público para cada NFT con QR hacia su URL estable y solo campos permitidos.
- **RF-016 · Obligatorio.** Mostrar historial de operaciones verificadas, estado de transacciones propias y enlaces a Etherscan de Sepolia.
- **RF-017 · Obligatorio.** Ofrecer un panel administrativo de cuentas, revisores, plazo, incidencias y auditoría con acceso restringido.
- **RF-018 · Obligatorio.** Proyectar recibos y eventos de Sepolia en MySQL, deduplicar, usar respaldo RPC y corregir reorganizaciones.
- **RF-019 · Deseable.** Filtrar catálogo por zona ficticia y rango de precio sin afectar el acceso a fichas.
- **RF-020 · Opcional.** Descargar el QR como imagen con la misma URL pública.

## 4. Reglas de negocio y decisiones

- **RN-001 · Cuenta.** Comparar correos tras quitar espacios exteriores y convertir a minúsculas. Una cuenta activa inicia sesión con su contraseña. La suspensión invalida sesiones y acciones nuevas en la plataforma. Las obligaciones en cadena y los retiros legítimos subsisten.
- **RN-002 · Billetera.** Una dirección vinculada por cuenta y una cuenta por dirección. El desafío incluye dominio, cuenta, dirección, red, propósito, nonce y vencimiento de cinco minutos. Validar firma y consumir el nonce en una sola operación. Un cambio exige sesión reautenticada y firmas de ambas direcciones. Se bloquea con revisión en curso, aprobación vigente, NFT, solicitud abierta, acuerdo activo, crédito o transacción pendiente. La pérdida de la billetera queda fuera del flujo automático. MetaMask conserva la custodia.
- **RN-003 · Validadores.** El administrador audita el alta y la revocación. Solo habilita revisión y firma cuando se han verificado la cuenta activa, su billetera y el permiso confirmado en Sepolia. Una revocación bloquea de inmediato nuevas acciones en la plataforma y surte efecto en el contrato al incluirse su transacción. El nuevo validador revisa expedientes abiertos reasignados. Una aprobación aún sin emisión de un validador revocado exige revalidación. Los NFT emitidos permanecen intactos.
- **RN-004 · Expediente.** El solicitante y el validador asignado tienen acceso a los documentos. La aprobación vincula una versión, identidad y billetera destinataria. Los documentos se entregan mediante acceso autenticado. La subsanación conserva el historial y abre una nueva versión. Se registra auditoría sin copiar documentos ni secretos.
- **RN-005 · Identidad y duplicidad.** El identificador incluye clase registral o catastral, autoridad emisora, jurisdicción y código. Se aplica Unicode NFKC, recorte y mayúsculas. Se conservan ceros iniciales y signos internos salvo que una regla de la autoridad los defina como separadores sin valor. Se usa el código registral verificado como principal cuando ambos están disponibles en la primera aprobación. Se reservan ambos códigos como alias únicos. MySQL conserva los códigos con acceso restringido y utiliza HMAC-SHA-256 con secreto del servidor, dominios separados y serialización inequívoca para buscar coincidencias y derivar un identificador opaco de emisión. Sepolia solo recibe la referencia opaca de emisión. El secreto se preserva y respalda fuera de Git. La autoridad, zona y área orientan la revisión de posibles duplicados, pero la coincidencia aproximada solo bloquea la aprobación hasta una decisión motivada. El identificador emitido permanece estable. Las correcciones posteriores se tramitan como alias auditados, sin reemisión. Estas reglas evitan exponer códigos enumerables y conservan unicidad entre identificadores alternativos.
- **RN-006 · Aprobación y emisión.** Tras aprobar el expediente en la aplicación, el validador autorizado registra en Sepolia la aprobación, vinculada a la versión mediante una referencia opaca, y el destinatario. La emisión posterior exige aprobación vigente, destinatario exacto, validador autorizado y referencia inédita. Sustituir una aprobación sin emitir exige invalidarla en cadena y registrar la nueva. El validador acredita la revisión académica. Ethereum verifica permisos y referencias, mientras que MySQL conserva la evidencia. La confirmación de emisión habilita publicar.
- **RN-007 · Publicación y concurrencia.** La oferta fija el precio en wei. Editar precio genera una revisión e invalida las solicitudes pendientes de la anterior. Se serializan por oferta la expedición del permiso, el retiro o rechazo de la solicitud elegida y el cambio de precio o cierre. Si la retirada, el rechazo o la edición ganan, los términos obsoletos carecen de permiso. Si gana la expedición, la oferta y la solicitud elegida quedan en reserva temporal conforme a RN-014. Durante la reserva se bloquean el retiro o rechazo de la solicitud elegida y el cambio de precio o cierre de la oferta. El vendedor completa la aceptación firmando los términos exactos con MetaMask desde la billetera titular. La aceptación canónica reserva el NFT para ese acuerdo, cierra las demás solicitudes y prevalece sobre la proyección de MySQL. Solo el marketplace puede transferir entre titulares.
- **RN-008 · Tiempo y depósito.** El plazo comienza con la marca de tiempo del bloque que incluye la aceptación. Inicialmente dura 86 400 segundos. Solo la cuenta autorizada puede cambiar la duración para acuerdos nuevos. A partir del vencimiento inclusive se bloquean depósito y liquidación. Se acepta exactamente un depósito por el monto pactado y desde el comprador del acuerdo. Un monto o remitente incorrecto revierte la operación.
- **RN-009 · Liquidación.** Comprador o vendedor pueden liquidar con depósito exacto, titularidad y autorización vigentes y antes del vencimiento. El marketplace transfiere el NFT y acredita el precio al vendedor de forma atómica. El vendedor retira su crédito por separado a su propia dirección. Una transferencia rechazada revierte la liquidación completa. Un retiro fallido conserva el crédito. Se verificará ausencia de reentrada y retiro duplicado.
- **RN-010 · Cancelación y devolución.** Antes del depósito, cualquiera de las partes puede cancelar sin movimiento de fondos. Con depósito se espera el vencimiento si la venta no se liquida. Al vencer, cualquier cuenta puede cerrar el acuerdo y, si hay depósito, acreditar íntegramente el importe al comprador. El comprador retira a su propia dirección. Las comisiones de red no forman parte del depósito. El contrato permite una única transición terminal. La publicación queda cerrada tras cancelar o vencer y el titular puede republicar. Separar retiro y cierre evita que un pago rechazado inmovilice el proceso.
- **RN-011 · Pasaporte.** Lista pública permitida: identificador de ficha, nombre y resumen ficticios revisados, área, zona general ficticia, red, contrato, token e historial público. La ficha se mantiene al cambiar de titular. Correo, códigos originales, coordenadas exactas, expedientes y vínculos cuenta-billetera son privados. La cadena expone direcciones de prueba y transacciones por su naturaleza pública. El pasaporte excluye la identidad personal asociada a ellas. QR y URI usan la ficha o sus metadatos públicos.
- **RN-012 · Recibos y reconciliación.** El navegador comunica el hash como pista. El servidor coteja red, contrato emisor esperado, resultado del recibo, bloque y campos del evento. El primer bloque de inclusión cuenta como una confirmación. La proyección transaccional identifica eventos por red, hash de transacción e índice de registro y guarda también número y hash de bloque. Ante reorganización elimina efectos huérfanos, retrocede al último bloque común y reaplica eventos canónicos en orden. Un evento reincorporado con otro índice se procesa solo tras retirar su efecto anterior. Alchemy es primario. El RPC público de la PARTE 8 se propone como respaldo inicial, sujeto a validar su disponibilidad en el plan. Se verifica la red y la continuidad del cursor al cambiar. Si ambas fuentes fallan o discrepan sobre el bloque relevante, se mantiene la última vista con aviso de desfase, se suspenden nuevas acciones dependientes de esa vista en la interfaz y se reanuda desde el último punto verificable. Los retiros y cierres autorizados por el contrato permanecen posibles en cadena.
- **RN-013 · Administración.** Registrar actor, acción, fecha, entidad y resultado para altas, revocaciones, asignaciones, suspensiones y ajustes de plazo. Ningún privilegio da acceso arbitrario a NFT, depósitos o créditos. Los roles de aplicación y de contrato se comprueban en sus respectivas capas.
- **RN-014 · Permiso y liberación de reserva.** La autoridad de la aplicación firma un permiso verificable por el contrato. El mensaje vincula NFT, vendedor, comprador, precio en wei, identificador opaco de solicitud, versión de publicación, nonce y vencimiento. El dominio de firma vincula la red y la dirección del marketplace, cuyo NFT autorizado es fijo. Se toma el tiempo del bloque canónico de referencia y se fija un vencimiento máximo de 300 segundos después de ese tiempo. El contrato acepta únicamente si el tiempo del bloque de inclusión es anterior al vencimiento. Comprueba firma, coincidencia de términos, nonce sin consumir y remitente igual al vendedor titular. La aceptación exitosa consume el nonce de forma atómica y el permiso carece de facultades para transferir NFT o retirar fondos por sí solo. La reserva se registra de forma durable antes de entregar el permiso y nunca se libera por un aviso del navegador, una firma rechazada o un reloj cliente mientras el permiso siga vigente. Una aceptación canónica válida convierte la reserva temporal en acuerdo. Para liberar por vencimiento, el sincronizador debe verificar un bloque canónico cuyo tiempo alcance el vencimiento y reconciliar el intervalo hasta ese bloque, incluidos los recibos de aceptaciones incluidas dentro del plazo. Si el RPC está desfasado, hay discrepancia o falta evidencia, la reserva permanece bloqueada. Una reorganización obliga a reconciliar de nuevo la reserva y el acuerdo con la cadena canónica.

## 5. Estados y transiciones

**Expediente y representación.** `Borrador → En revisión` al enviar datos completos. `En revisión → Observado | Rechazado | Aprobado` por validador asignado. `Observado → Borrador` al subsanar. `Rechazado` cierra esa versión y conserva el antecedente. `Aprobado → Aprobación en cadena → Tokenizado` con recibos y eventos canónicos correspondientes. Una aprobación inválida o revocada devuelve un expediente sin emitir a revisión. Un intento fallido de emisión conserva la aprobación vigente y permite reintento. Una reorganización restaura la última proyección canónica y suspende acciones dependientes mientras se verifica. Tras liquidar, cambia la titularidad digital y el expediente original permanece privado bajo sus permisos.

**Publicación y solicitud.** Una publicación de un NFT tokenizado pasa de `Sin publicar → Disponible → Reserva temporal → Reservada por acuerdo → Cerrada`. Una publicación disponible puede cerrarse directamente. La reserva temporal vuelve a disponible tras comprobar el vencimiento y la ausencia de aceptación canónica. Durante la reserva, la solicitud elegida pasa de `Pendiente` a `En firma`; luego pasa a `Aceptada` al confirmarse el acuerdo o vuelve a `Pendiente` cuando la reserva vence y se reconcilia sin acuerdo. Una solicitud pendiente puede terminar `Retirada`, `Rechazada` o `Cerrada por otra aceptación o cambio de oferta`. La reserva temporal y la solicitud son operativas en MySQL. La aceptación depende de la cadena.

**Compraventa.** `Esperando depósito → Financiada → Liquidada`. Desde `Esperando depósito` se permite `Cancelada` por una parte durante la vigencia. Desde `Esperando depósito` o `Financiada` se permite `Vencida` a partir del límite. El vencimiento es efectivo para bloquear acciones aunque todavía falte la transacción de cierre. Los estados terminales son `Liquidada`, `Cancelada` y `Vencida`. Los créditos independientes pasan de `Disponible → Retirado` al confirmarse su retiro.

**Transacción.** `Pendiente` tras el envío. `Confirmada` con recibo exitoso, evento esperado y un bloque de inclusión canónico. `Fallida` si el recibo canónico indica ejecución revertida. `Revertida por reorganización` si desaparece una inclusión previamente observada. Si reaparece la transacción, se vuelve a evaluar. Un rechazo de firma no crea transacción. Una espera prolongada conserva el estado pendiente con aviso.

## 6. Historias, casos de uso y criterios de aceptación

### HU-01 y CU-01 · Cuenta y billetera

Como participante quiero iniciar sesión y demostrar control de mi billetera para operar con mi cuenta. **Principal:** registro, inicio de sesión, conexión en Sepolia, firma y verificación. **Alternativos:** correo repetido, firma vencida o reutilizada, cambio de cuenta o red y cambio de billetera bloqueado por obligaciones.

- **CA-01.** **Given** un correo ficticio disponible y un perfil comercial válido, **When** registro la cuenta e ingreso con la contraseña correcta, **Then** se crea una sesión y esta deja de autorizar al cerrar sesión. La navegación y la API restringen las operaciones al perfil y a los recursos propios. Una URL directa no amplía permisos.
- **CA-02.** **Given** un desafío consumido o una dirección diferente, **When** presento la firma, **Then** la vinculación se rechaza. Con una firma válida en el contexto esperado se vincula una sola vez. Con un crédito pendiente se bloquea el cambio de dirección.

### HU-02 y CU-02 · Expediente y revisión

Como propietario quiero presentar mi predio y conocer el resultado. Como validador quiero revisar evidencia privada y detectar coincidencias. **Principal:** guardar borrador, adjuntar PDF, enviar, asignar y decidir. **Alternativos:** falta documentación, el código ya existe, aparece un alias probable o se requieren correcciones.

- **CA-03.** **Given** un expediente completo, **When** el dueño lo envía y el revisor asignado lo observa, **Then** recibe el motivo y puede enviar una nueva versión. Un tercero carece de acceso al PDF.
- **CA-04.** **Given** un código reservado, **When** se registra su variante normalizada, **Then** se bloquea el duplicado exacto. Un posible alias bloquea la aprobación hasta una resolución auditada.

### HU-03 y CU-03 · Emisión y mis predios

Como propietario quiero consultar mi NFT una vez validado. **Principal:** el validador registra aprobación, emite y el sistema confirma el NFT en Mis predios. **Alternativos:** rol revocado, destinatario distinto, doble emisión o recibo fallido.

- **CA-05.** **Given** una aprobación vigente, **When** un validador autorizado emite al destinatario exacto, **Then** existe un solo NFT y se muestra al titular tras verificar los eventos. Se rechazan el emisor revocado, el destinatario alternativo y el reintento de emisión duplicado.
- **CA-06.** **Given** un NFT emitido, **When** su titular abre Mis predios, **Then** ve su ficha y sus acciones habilitadas. Tras una venta confirmada, el comprador ve el NFT y el vendedor conserva el historial de venta.

### HU-04 y CU-04 · Publicación y negociación

Como comprador quiero consultar ofertas y solicitar una compra. Como vendedor quiero decidir con quién operar. **Principal:** publicar, solicitar, obtener un permiso con reserva temporal, firmar con MetaMask y confirmar el acuerdo. **Alternativos:** retirar o rechazar antes de reservar, cambiar el precio, competir por la reserva, firmar con una dirección no titular, abandonar la firma, dejar vencer el permiso o reconciliar una inclusión tardíamente observada.

- **CA-07.** **Given** un NFT tokenizado y sin acuerdo activo, **When** su titular publica una oferta válida, **Then** aparece en catálogo. Retirarla elimina la oferta y conserva el pasaporte.
- **CA-08.** **Given** una solicitud pendiente, **When** su comprador la retira antes de que se emita un permiso, **Then** deja de ser aceptable. **Given** que la solicitud está en firma, **When** se intenta retirar mientras la reserva sigue vigente, **Then** se bloquea la acción y se informa su vencimiento. Una solicitud duplicada o una autocompra se rechaza.
- **CA-09.** **Given** dos solicitudes pendientes del mismo NFT, **When** se intenta aceptar ambas de forma concurrente, **Then** se emite un solo permiso vigente por oferta y queda como máximo un acuerdo canónico activo con sus términos y vencimiento propios. Una solicitud rechazada antes de reservar se cierra sin acuerdo.
- **CA-20.** **Given** un permiso firmado para términos exactos, **When** el titular lo usa antes del límite, **Then** el contrato acepta y consume su nonce. Cambiar cualquier término, red o contrato, usar un firmante de aplicación distinto, enviar desde otra billetera, reutilizar el nonce o incluirlo en o después del vencimiento provoca rechazo.
- **CA-21.** **Given** una reserva firmada que sigue vigente, **When** se cierra MetaMask, falla el navegador o se intenta cambiar precio, cerrar la oferta o retirar la solicitud elegida, **Then** el permiso sigue protegido por la reserva y las mutaciones incompatibles se bloquean.
- **CA-22.** **Given** un permiso vencido, **When** el sincronizador llega a un bloque canónico en o después del límite y reconcilia el intervalo, **Then** registra como acuerdo una aceptación incluida a tiempo, aunque se haya observado tarde, o libera la reserva si comprueba que no existe. Ante RPC caído, desfasado o discrepante mantiene el bloqueo. Una reorganización recalcula el resultado canónico.
- **CA-23.** **Given** un permiso válido y una cuenta administrativa ajena al acuerdo, **When** esa cuenta intenta aceptarlo en lugar del vendedor, transferir el NFT o retirar un crédito del comprador, **Then** ninguna operación queda autorizada por el permiso ni por el rol administrativo.

### HU-05 y CU-05 · Depósito, liquidación y devolución

Como parte de una compra quiero que el NFT y los fondos se asignen según el acuerdo firmado. **Principal:** el comprador deposita, una parte liquida y el vendedor retira. **Alternativos:** monto, red o remitente incorrectos, cancelación sin depósito, vencimiento con o sin depósito, intento de transferencia directa y retiro fallido.

- **CA-10.** **Given** un acuerdo de 24 horas vigente, **When** el comprador deposita el monto exacto en Sepolia, **Then** pasa a financiado una sola vez. Se rechazan remitente o monto incorrectos y el depósito a partir del límite.
- **CA-11.** **Given** un acuerdo financiado y vigente, **When** una parte liquida, **Then** el comprador recibe el NFT y se acredita al vendedor en la misma transacción. Un retiro fallido conserva el crédito y un retiro exitoso impide cobrar de nuevo. Una transferencia directa del NFT se rechaza.
- **CA-12.** **Given** un acuerdo vigente sin depósito, **When** una parte cancela, **Then** queda cerrado sin crédito. **Given** un acuerdo financiado sin liquidar, **When** alcanza el vencimiento, **Then** se bloquea liquidar y el primer cierre acredita exactamente el depósito al comprador, que puede retirarlo una vez. Un acuerdo vencido sin depósito cierra sin crédito.

### HU-06 y CU-06 · Pasaporte e historial

Como visitante quiero comprobar qué representa el NFT y revisar sus operaciones. **Principal:** abrir ficha o escanear QR, consultar token e historial y abrir el explorador. **Alternativo:** ficha inexistente o verificación temporalmente desfasada.

- **CA-13.** **Given** un NFT confirmado, **When** escaneo su QR sin sesión, **Then** accedo a la ficha pública con red, contrato y token, sin códigos originales ni documentos privados.
- **CA-14.** **Given** una emisión y una venta canónicas, **When** abro el historial, **Then** aparecen ordenadas con enlaces de Sepolia al hash correspondiente. Una inclusión descartada pierde su condición de confirmada.

### HU-07 y CU-07 · Gobierno y recuperación

Como administrador quiero gestionar permisos e incidencias sin tomar control de activos. Como operador quiero recuperar una proyección verificable. **Principal:** autorizar y revocar revisores, auditar cambios y reconciliar eventos. **Alternativos:** RPC caído, doble entrega del mismo evento, divergencia y reorganización.

- **CA-15.** **Given** un validador habilitado, **When** el administrador lo revoca y la revocación entra en cadena, **Then** se bloquean nuevas emisiones y la acción queda auditada. El administrador no puede reclamar un crédito ajeno ni transferir un NFT arbitrariamente.
- **CA-16.** **Given** un evento ya aplicado, **When** se recibe por segunda vez o llega por el RPC de respaldo, **Then** conserva un único efecto. Si el bloque se descarta, se deshace ese efecto y se aplica solo la versión canónica. Si ambos RPC fallan, la vista indica desfase y permite recuperar el cursor al restablecer el servicio.
- **CA-17.** **Given** un acuerdo existente y otro por aceptar, **When** el administrador autorizado cambia el plazo, **Then** queda auditado, el primero conserva su vencimiento y el segundo usa el nuevo plazo.

### HU-08 y CU-08 · Mejoras del catálogo

Como visitante quiero localizar una ficha y compartirla. **Principal:** filtrar catálogo y descargar QR si la mejora está habilitada. **Alternativo:** búsqueda sin coincidencias.

- **CA-18.** **Given** ofertas de distintas zonas y precios, **When** aplico filtros, **Then** solo aparecen coincidencias o un estado vacío con opción de limpiar filtros.
- **CA-19.** **Given** un pasaporte público, **When** descargo su QR, **Then** un escáner abre la misma URL que el QR en pantalla.

## 7. Requisitos no funcionales

- **RNF-001 · Obligatorio · Seguridad.** Hash adaptativo con sal, sesión revocable, limitación de intentos, SQL parametrizado, validación de entradas y autorización en servidor y contrato. **Verificación:** pruebas de acceso cruzado, límite de intentos, cierre de sesión y repetición de desafío.
- **RNF-002 · Obligatorio · Privacidad.** Solo datos ficticios. Secretos por variables de entorno, documentación privada fuera de las rutas públicas y exclusión de GitHub y Sepolia. **Verificación:** contrastar archivos versionables, respuestas, eventos, URI y QR con la lista permitida.
- **RNF-003 · Obligatorio · Consistencia.** Actualización idempotente y recuperable tras reinicio, interrupción RPC y reorganización. **Verificación:** repetir la misma secuencia y comprobar el mismo estado final, saldo y reserva temporal, incluido un evento huérfano o una aceptación detectada tarde.
- **RNF-004 · Obligatorio · Accesibilidad y adaptación.** Flujos principales operables con teclado y a 360 y 1280 px, con foco visible, etiquetas y estados distinguibles mediante texto. **Verificación:** ejecutar registro, consulta y compra en ambos anchos sin desplazamiento horizontal de la página.
- **RNF-005 · Obligatorio · Integridad y trazabilidad.** Comprobar red, recibo, evento y parámetros antes de conciliar. Probar rutas de éxito y fallo en Hardhat antes de la demostración en Sepolia. **Verificación:** probar hashes ajenos, eventos incorrectos, fondos y transferencias no autorizadas.
- **RNF-006 · Deseable · Capacidad.** Paginar el catálogo y el historial para limitar respuestas y consultas. **Verificación:** cargar 100 registros ficticios y comprobar navegación sin omisiones ni duplicados.

## 8. Experiencia de usuario

- **Público:** navegación a Explorar y Acceder. El catálogo prioriza terreno, zona general, precio de prueba y disponibilidad. La ficha integra resumen, QR, identidad del NFT e historial cronológico verificable. Estado vacío con retorno al catálogo.
- **Cuenta:** Registro, Acceso, Billetera, Mis predios y Mis compras. Billetera muestra cuenta vinculada, red y acción para conectar o corregir la red. Los formularios de expediente separan identificación, ubicación general y documentos privados, con revisión antes de enviar. Mis predios muestra etapas y motivos de observación.
- **Compraventa:** el detalle presenta importe, partes por dirección abreviada, estado y plazo con fecha de vencimiento. Destaca la siguiente acción permitida. Antes de una firma resume NFT, importe y red. En móvil los controles y el resumen se apilan y el catálogo conserva legibilidad.
- **Validador y administrador:** bandejas de revisión o gestión con accesos por rol, estado, contexto y acciones específicas. Una decisión de revisión exige motivo. Los cambios de rol o plazo muestran su efecto antes de confirmar.
- **Mensajes:** «Firma rechazada. Puedes volver a intentarlo», «Cambia MetaMask a Sepolia», «Transacción enviada. Esperando confirmación», «Depósito confirmado», «La transacción falló en Sepolia», «La confirmación cambió. Verificando el historial» y «Conexión temporalmente interrumpida. Mostramos el último estado verificado». La interfaz conserva el contexto y enlaza a Etherscan cuando existe hash. Los mensajes de inicio de sesión evitan revelar si el correo existe.

## 9. Matriz de trazabilidad

Cada fila agrupa requisitos, reglas, historias y criterios verificables.

- **RF-001 y RF-002** → RN-001 y RN-002 → HU-01 → CA-01 y CA-02.
- **RF-003** → RN-001, RN-003 y RN-013 → HU-07 → CA-15.
- **RF-004 a RF-006** → RN-004 y RN-005 → HU-02 → CA-03 y CA-04.
- **RF-007 y RF-008** → RN-004 a RN-006 y RN-012 → HU-03 → CA-05 y CA-06.
- **RF-009 a RF-011** → RN-007 y RN-014 → HU-04 → CA-07 a CA-09 y CA-20 a CA-23.
- **RF-012 a RF-014** → RN-007 a RN-010 → HU-05 → CA-10 a CA-12.
- **RF-015 y RF-016** → RN-011 y RN-012 → HU-06 → CA-13 y CA-14.
- **RF-017** → RN-003, RN-008 y RN-013 → HU-07 → CA-15 y CA-17.
- **RF-018** → RN-012 y RN-014 → HU-04 y HU-07 → CA-16 y CA-22.
- **RF-019 y RF-020** → RN-007 y RN-011 → HU-08 → CA-18 y CA-19.
- **RNF-001 y RNF-002** → RN-001 a RN-005, RN-011 y RN-013 → HU-01, HU-02, HU-06 y HU-07 → CA-01 a CA-04, CA-13 y CA-15.
- **RNF-003 y RNF-005** → RN-006 a RN-010, RN-012 y RN-014 → HU-03, HU-04, HU-05 y HU-07 → CA-05, CA-09 a CA-12, CA-16 y CA-20 a CA-23.
- **RNF-004 y RNF-006** → RN-001, RN-007, RN-008 y RN-011 → HU-01, HU-04 a HU-06 y HU-08 → CA-01, CA-07, CA-10, CA-13, CA-14 y CA-18, más sus verificaciones específicas de interfaz y capacidad.

## 10. Coherencia y asuntos pendientes

No se identificó una contradicción con la Constitución aprobada ni con el alcance del Grupo 02. El caso académico ilustra la autorización del vendedor durante el intercambio. Esta especificación la fija al aceptar y permite a cualquiera de las partes liquidar después del depósito. El pago al vendedor y el reembolso se asignan en cadena al concluir el acuerdo y se retiran en una transacción separada. El bloqueo de transferencias directas concreta la propuesta académica y limita la recuperación cuando se pierde la billetera.

Quedan para el plan, previa aprobación, los formatos exactos de las autoridades ficticias, las versiones compatibles, el límite de carga y la retención documental, los límites configurables del plazo, la URL pública del prototipo y las comprobaciones de capacidad del RPC de respaldo. Una confirmación permite una demostración ágil y exige mantener la reconciliación. El modelo presupone validadores de prueba confiables para acreditar la revisión y resolver alias. La evidencia de Ethereum no valida la identidad física del terreno.

**Etapa de especificaciones aprobada. La reserva temporal queda incorporada según la autorización expresa de la sección 3.3 del Plan v0.1.**
