# Validación por otro integrante · T-026

**Estado pendiente de reproducción independiente.** El [ensayo técnico en la PC anfitriona](evidencias/T026-validacion.md) sirve de referencia. Otro integrante debe seguir la [instalación](INSTALLATION.md) desde una carpeta limpia con la misma revisión y registrar sus propios resultados. El custodio conserva el control de las claves.

| Dato de la sesión | Completar durante la prueba |
|---|---|
| Iniciales del integrante y fecha | Pendiente |
| Revisión de Git o identificador de la entrega local | Pendiente |
| Windows, Node, npm y MySQL | Pendiente |
| Alcance real, laboratorio o V2 con datos autorizados | Pendiente |

## Recorrido de aceptación

Marca cada casilla solo si observaste el resultado. Si algo falla, anota el paso, mensaje saneado, corrección y resultado del segundo intento.

- [ ] Instalar con `npm.cmd ci` sin reutilizar `node_modules`, compilar y ejecutar contratos e integración. Registrar los conteos.
- [ ] Abrir `npm.cmd run demo:fechas` y [el laboratorio](http://127.0.0.1:13012). Probar el rechazo un segundo antes del límite y el cierre al vencer. Retirar, comprobar crédito cero y NFT en poder del vendedor.
- [ ] Preparar V2 con el responsable y ejecutar `npm.cmd run demo:check`. Anotar red, bloque y estado de MySQL. Si faltan perfiles, marcar V2 como bloqueado y conservar los resultados de laboratorio.
- [ ] Usar el [manual](USER-GUIDE.md) para identificar expediente, asignación, aprobación y titular desde las cuatro sesiones. Para revisar la venta concluida, seguir el [guion](DEMO.md) con el NFT 1 y comprobar sus recibos. Evitar repetir transacciones o liquidar el acuerdo 2.
- [ ] Abrir una ficha pública, cotejar su NFT con el historial y comprobar que no se ve el PDF. El usuario ya confirmó el escaneo físico.
- [ ] Explicar con los [diagramas](CONTRACTS.md) quién autoriza al validador, qué identifica un ERC-721 y qué evidencia aporta `Transfer`.
- [ ] Explicar la PARTE 8. Distinguir lectura RPC, permiso del backend, firma de MetaMask, hash recibido y recibo confirmado. Indicar quién recibe el crédito en cada desenlace.
- [ ] Adjuntar un registro saneado a [evidencias](evidencias/T026-validacion.md) con resultados, incidencias y dictamen del integrante. Excluir correos, contraseñas, RPC privados y capturas de perfiles.

**Dictamen del integrante** · Pendiente. Registrar «reproducido», «parcial» o «bloqueado» y justificarlo. La dependencia T-025 se cierra por separado con los comprobantes de Sepolia.
