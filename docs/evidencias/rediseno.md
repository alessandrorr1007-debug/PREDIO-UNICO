# PredioÚnico · Revisión de interfaces antes de T-025

16 de diciembre de 2026 · Fase 8 abierta · Revisión visual pendiente del usuario.

[Abrir la galería local](rediseno/index.html) · [Guía de cuentas](../PERFILES.md) · [Manifiesto de Sepolia](../../deployments/sepolia.json)

[Auditoría del 17 de diciembre y menú actualizado](limpieza-interfaz.md)

## Recorrido visual

La galería actual contiene 35 vistas en tres tamaños. Los cinco accesos superiores abren la portada y los cuatro paneles. El selector permite revisar también el registro público, los formularios, la billetera con y sin extensión, las operaciones, la ficha, la confirmación de suspensión y el historial. Pulsar una captura abre su tamaño original. Los predios son ficticios y las imágenes son ilustrativas. Las cuentas y las direcciones de las capturas se generaron para pruebas. Los QR de la galería pertenecen al servidor de ensayo ya detenido.

| Vista | Escritorio | Tableta | Móvil |
| --- | --- | --- | --- |
| Portada | [1440 px](rediseno/guest-inicio-1440.webp) | [820 px](rediseno/guest-inicio-820.webp) | [360 px](rediseno/guest-inicio-360.webp) |
| Administrador | [1440 px](rediseno/admin-panel-1440.webp) | [820 px](rediseno/admin-panel-820.webp) | [360 px](rediseno/admin-panel-360.webp) |
| Cuentas y permisos | [1440 px](rediseno/admin-admin-1440.webp) | [820 px](rediseno/admin-admin-820.webp) | [360 px](rediseno/admin-admin-360.webp) |
| Validador | [1440 px](rediseno/validator-panel-1440.webp) | [820 px](rediseno/validator-panel-820.webp) | [360 px](rediseno/validator-panel-360.webp) |
| Revisión | [1440 px](rediseno/revision-1440.webp) | [820 px](rediseno/revision-820.webp) | [360 px](rediseno/revision-360.webp) |
| Vendedor | [1440 px](rediseno/seller-panel-1440.webp) | [820 px](rediseno/seller-panel-820.webp) | [360 px](rediseno/seller-panel-360.webp) |
| Comprador | [1440 px](rediseno/buyer-panel-1440.webp) | [820 px](rediseno/buyer-panel-820.webp) | [360 px](rediseno/buyer-panel-360.webp) |
| Catálogo | [1440 px](rediseno/guest-explorar-1440.webp) | [820 px](rediseno/guest-explorar-820.webp) | [360 px](rediseno/guest-explorar-360.webp) |
| Predio | [1440 px](rediseno/detalle-1440.webp) | [820 px](rediseno/detalle-820.webp) | [360 px](rediseno/detalle-360.webp) |
| Pasaporte e historial | [1440 px](rediseno/passport-1440.webp) | [820 px](rediseno/passport-820.webp) | [360 px](rediseno/passport-360.webp) |

## Comprobaciones de la versión local

- Contratos e integración local con artefactos existentes. 40 pruebas de Mocha aprobadas. El entorno efímero de prueba no utiliza el nodo persistente ni las claves de Sepolia.
- API y MySQL de ensayo en 33318. 14 pruebas aprobadas, incluidas las de inicialización, permisos, autenticación, revocación, PDF privado, recibos incompletos y reorganizaciones. La segunda ejecución después del ajuste de lectura también pasó.
- Pruebas unitarias de API y configuración. 5 aprobadas, con casos compartidos con las suites anteriores. Worker local. 5 aprobadas. Los recuentos no se suman porque hay pruebas que se ejecutan en más de una suite.
- Chrome con proveedor de billetera de ensayo. Se completaron los recorridos de escritorio y móvil con registro, asignación, observaciones, emisión de prueba, reserva, rechazo de firma, cambio de cuenta y red, compra, vencimiento, devolución y retiros. No se usaron la extensión real ni fondos de Sepolia.
- Se comprobó la navegación comercial y el bloqueo de rutas ajenas a 360, 390, 768, 1024 y 1366 px. Pruebas de teclado y foco en acceso y ficha a 360, 820 y 1440 px. En la versión anterior se revisaron las 108 capturas y se comprobó en Chrome la carga de las 108 imágenes de la galería sin desbordamiento horizontal. Es una revisión en navegador con tamaños emulados, sin certificación integral de accesibilidad ni prueba en un teléfono externo.
- Se cotejaron por SHA-256 452 archivos de MySQL local, el estado t020-chain, el perfil del servidor y los manifiestos recovered y localhost. Los 456 coincidieron con la copia en frío anterior a Sepolia. El MySQL de ensayo cerró con apagado normal.
- Las lecturas independientes de Alchemy y PublicNode confirmaron la red 11155111, los tres recibos de T-024, el bytecode de ambos contratos, sus referencias, los dos firmantes, el administrador y el evento MarketplaceBound. Etherscan V2 devolvió las dos fuentes verificadas. Ninguna de las siete direcciones tenía permiso de validador activo en esa comprobación. No se modificaron el manifiesto, los contratos ni las siete billeteras.

## Cómo reproducir sin usar Sepolia

Usar MySQL de pruebas independiente y los parámetros privados TEST_MYSQL_PORT, TEST_MYSQL_PASSWORD y TEST_MYSQL_PUBLIC_KEY. Utilizar artefactos ya compilados. No cargar perfiles reales en la instancia de prueba.

1. Ejecutar `node scripts/hardhat.js test mocha --no-compile` y `node --test test/api/*.test.js`.
2. Ejecutar `node scripts/test-api.js` con las variables de MySQL de ensayo y `npm --prefix worker test`.
3. Ejecutar `node frontend/test/isolated.mjs` con PREDIO_VISUAL=1 para revisar las pantallas, las rutas de cada perfil, el teclado y los QR. Repetir en un proceso independiente con PREDIO_MOBILE=1 para comprobar el flujo táctil. Los dos procesos generan sus propias cuentas temporales.
4. No publicar los directorios privados de pruebas, los correos reales, las contraseñas, los PDF, las firmas o los secretos RPC.

## Estado del entorno independiente

El 16 de diciembre a las 20:24:35 de Lima, la API local devolvió `database=ok`, `chainId=11155111`, `height=12353019` y `stale=false` después de recuperar el intervalo desde el bloque 12351667. Se observaron respuestas 429 de Alchemy durante la recuperación. La comprobación posterior de los dos proveedores devolvió la misma altura en el bloque 12353016. El endpoint de configuración coincidió con las dos direcciones de T-024. Las consultas anónimas de usuarios administrativos, cola de revisión, sesión, billetera, predios propios y acuerdos devolvieron 401. Las rutas /.env y /storage/private/ devolvieron 404.

La base independiente no tiene usuarios de aplicación. No se creó ninguna cuenta con el procedimiento anterior. Ninguna firma de MetaMask ni transacción de Sepolia fue necesaria para esta revisión. La validación de la galería y el ensayo aislado no acreditan la ejecución de T-025.

## Preparación de MetaMask

Hasta que el usuario apruebe el diseño, revisar solo las capturas. No se requiere conectar ni firmar nada para revisar. El entorno de Sepolia utiliza exclusivamente el servicio de aplicación en 127.0.0.1:13007 y MySQL en 127.0.0.1:33317. El origen HTTPS del Worker se reserva para los datos públicos. La interfaz y los retos de firma utilizan el origen local. La API contrasta hashes y aplica los eventos en orden. La lectura de Sepolia prepara hasta seis bloques en paralelo y cambia al proveedor de respaldo si falla el lote. El avance se guarda únicamente cuando se verifica el tramo completo.

Después de aprobar la interfaz y cuando la API marque stale=false, proceder al alta interna del administrador. No registrarlo como comprador. Crear el validador desde el panel de administración y registrar únicamente al vendedor y al comprador en el formulario público. Al cambiar de rol, cerrar sesión y elegir la cuenta correspondiente en MetaMask. En Billetera seleccionar Conectar MetaMask y después Firmar y vincular. Leer el origen, la dirección, la red, el propósito link, el nonce y el vencimiento antes de firmar el mensaje de control. Una solicitud de envío de ETH o autorización de activos no corresponde a este paso.

La primera operación en cadena será setValidator en PredioNFT desde la cuenta administradora. Requiere autorización separada. Una cuenta creada por el administrador no puede validar expedientes sin la autorización vigente y la asignación correspondiente. La suspensión local y la revocación en cadena son acciones distintas. Las dos operaciones de T-025, la publicación real en el Worker y la prueba externa de QR siguen pendientes.
