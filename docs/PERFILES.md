# Cuentas y permisos de PredioÚnico

## Alta institucional independiente

El registro público solo crea cuentas comerciales. Las cuentas institucionales nuevas no tienen fila en `commercial_profiles`. Se conservan las cuentas históricas, los documentos y sus relaciones. El rol efectivo se obtiene de la sesión y la base de datos en cada solicitud.

| Cuenta | Alta | Permisos |
| --- | --- | --- |
| Administrador | Inicializador interno, una vez por esquema | Crear validadores, suspender o reactivar cuentas, asignar expedientes, auditar y solicitar operaciones de gobierno |
| Validador | Administrador → Administración → Nuevo validador | Revisar solo los expedientes asignados con permiso vigente en cadena |
| Vendedor | Registro público | Registrar, publicar, aceptar solicitudes y retirar créditos propios |
| Comprador | Registro público | Solicitar, depositar, liquidar y retirar devoluciones propias |

### Inicialización

1. Seleccionar el entorno aislado y comprobar el host, puerto, esquema y usuario de aplicación. Sepolia utiliza 127.0.0.1, puerto 33317 y esquema predio_unico_sepolia. No usar la cuenta de migración.
2. Proporcionar al proceso de inicialización `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD` desde un entorno privado efímero. Usar una contraseña aleatoria única de 12 a 128 caracteres. No incluir el secreto en la línea de comandos, registros, archivos versionados o entorno del servidor.
3. Para el perfil Sepolia ejecutar `node --env-file=.env.sepolia scripts/bootstrap-admin.js` sin variables DB heredadas de otro perfil. El procedimiento valida el correo, aplica scrypt con sal aleatoria y usa un bloqueo exclusivo y una transacción con auditoría. Si existe un administrador o el correo ya está registrado, no convierte la cuenta. Descartar las variables de inicialización al terminar.
4. Iniciar sesión, comprobar la red y vincular la cuenta administrativa del manifiesto mediante la firma del reto. Un rol en la aplicación no concede autoridad sobre el contrato.
5. En Administración crear al validador con un correo nuevo y una contraseña única, que debe entregarse en privado. El validador inicia sesión y vincula su propia dirección. El administrador comprueba la dirección y autoriza en cadena con MetaMask. Esperar el permiso vigente antes de asignar expedientes. La suspensión local invalida sesiones, la revocación en cadena requiere una operación independiente.

La API exige sesión administrativa para `POST /api/v1/admin/validators`. Solo admite correo y contraseña. Se retiró el cambio de perfil institucional por PATCH. Las cuentas comerciales y las autorizaciones del contrato se comprueban por separado.

## Perfiles comerciales

Cada cuenta de registro público elige un perfil comercial obligatorio. El formulario no marca una opción por defecto. La API acepta únicamente `buyer` o `seller` en `POST /api/v1/auth/register`. La cuenta y su perfil se crean en una transacción. Los roles institucionales requieren asignación autorizada.

| Función | Comprador | Vendedor |
|---|---|---|
| Resumen | Adquisiciones, solicitudes, acuerdos activos y créditos | Expedientes, solicitudes, publicaciones y créditos |
| Predios | Explorar y consultar propiedades adquiridas | Registrar, corregir, adjuntar documentos y enviar a revisión |
| Publicaciones | Consultar catálogo público | Publicar, editar precio y cerrar ofertas propias |
| Solicitudes | Enviar y retirar las propias | Consultar, rechazar o aceptar las recibidas |
| Acuerdos | Depositar y consultar compras | Consultar ventas y gestionar cobros |
| Liquidación y vencimiento | Según el estado y la participación en el acuerdo | Según el estado y la participación en el acuerdo |
| Billetera | Vincular, cambiar, retirar reembolsos | Vincular, cambiar, retirar créditos |

El menú autenticado abre el resumen del perfil. La navegación pública contiene Inicio, Explorar, Ingresar y Crear cuenta. El catálogo sigue siendo de lectura pública. Una compra liquidada aparece en Propiedades adquiridas al comprobar la titularidad. El comprador no recibe acceso al expediente privado por haber adquirido el NFT.

## Autorización

El servidor determina el rol a partir de la sesión y de MySQL en cada petición. No acepta un rol remitido por el cliente para elevar los permisos de una operación. Las comprobaciones de rol se complementan con las de titularidad, revisión, estado de la cadena y participante. Las solicitudes se filtran por identificador de cuenta y los acuerdos por la billetera de la parte correspondiente.

El administrador gestiona cuentas, validadores y asignaciones. El validador accede a expedientes asignados y a sus acciones de revisión. Los roles institucionales se crean de forma independiente. El registro no permite solicitar esas funciones.

Los contratos siguen aplicando sus reglas por dirección y estado. Los perfiles son permisos de la aplicación y no modifican las funciones públicas de Ethereum. Se conserva el derecho contractual del beneficiario a retirar su saldo.

## Migración

1. Respaldar MySQL y guardar el registro local de Hardhat antes de actualizar una instalación anterior.
2. Aplicar las migraciones pendientes con `npm run db:migrate` y la cuenta de migración. Las instalaciones nuevas usan el aprovisionamiento habitual.
3. En esquemas existentes conceder a la cuenta de la aplicación únicamente SELECT e INSERT sobre `commercial_profiles`. El aprovisionamiento nuevo ya lo incluye.
4. Reiniciar la API y verificar `GET /api/v1/me`, los menús y la sincronización. En este entorno local se utiliza `./scripts/start-t020.ps1`.

La migración 005 identifica como vendedores a quienes solo registraron predios o publicaron ofertas y como compradores a quienes solo solicitaron compras. Las cuentas sin actividad o con ambas clases de actividad quedan sin clasificar hasta elegir perfil una vez mediante `POST /api/v1/auth/profile`. El historial no se borra. En la base local las cuatro cuentas comerciales tenían actividad inequívoca. Se conservaron el administrador y el validador.

## Pruebas reproducibles

- `node frontend/test/isolated.mjs` crea un entorno de ensayo independiente en 13006 y 18546 con esquema MySQL propio. Requiere las credenciales locales de ensayo en `.cache/mysql-8.4.13/.env.test`, los artefactos compilados, Chrome y Playwright Core. Los archivos privados y capturas temporales se guardan en `.cache/ui-*`.
- `node frontend/test/roles.mjs` verifica las dos cuentas locales de T-020, el registro, la navegación, los accesos directos prohibidos y el ancho de las vistas a 360, 390, 768, 1024 y 1366 píxeles.
- `node frontend/test/accessibility.mjs` comprueba teclado y contraste. `node frontend/test/t020-mobile.mjs` comprueba las vistas finales. `node frontend/test/t020-wallet-mobile.mjs` prueba estados de interfaz con respuestas simuladas.

## Capturas

[Registro](evidencias/fase6/registro-roles.png) · [Comprador](evidencias/fase6/comprador-1366.png) · [Vendedor](evidencias/fase6/vendedor-1366.png) · [Comprador móvil](evidencias/fase6/comprador-390.png) · [Vendedor móvil](evidencias/fase6/vendedor-390.png)
Para repetir el recorrido completo a 360 px en PowerShell, ejecutar `$env:PREDIO_MOBILE="1"` y luego `node frontend/test/isolated.mjs`. El ensayo utiliza los puertos locales 13008 y 18548. Para volver al modo de escritorio usar `Remove-Item Env:PREDIO_MOBILE`.
