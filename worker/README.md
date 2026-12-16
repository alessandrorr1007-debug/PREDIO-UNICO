# PredioÚnico · Worker público de Sepolia

Este directorio es un proyecto npm independiente. Solo se publica el módulo de `src/index.js` con sus archivos generados en `dist/`. No tiene RPC, base de datos, cookies de sesión, secretos ni servidor de administración. `public.json` comienza en `null`. Es la publicación vacía, sin NFT de Hardhat ni registros ficticios. La raíz responde 404 por diseño.

## Workers Builds en GitHub

Configurar cuando se autorice la primera publicación. Conectar únicamente `alessandrorr1007-debug/PREDIO-UNICO` en Cloudflare Workers Builds. No activar un build ni guardar un asistente que publique automáticamente durante la preparación.

| Campo | Valor |
| --- | --- |
| Worker | `prediounico-sepolia` |
| Production branch | `main` |
| Root directory | `worker` |
| Build Command | `npm test && npm run build` |
| Deploy Command | `npx wrangler deploy` |
| Preview Command | `npx wrangler versions upload` |

Conservar la instalación automática de dependencias npm, incluidas las de desarrollo. Usar Node 24. La vista previa también sube una versión a Cloudflare. Mantenerla desactivada hasta contar con autorización. No copiar el .env local a Cloudflare. Los permisos de compilación los gestiona la integración de GitHub y Cloudflare.

La dirección prevista es `https://prediounico-sepolia.<subdominio-de-la-cuenta>.workers.dev`. Confirmar la URL de producción real, su HTTPS y el acceso desde otra red antes de fijarla en el perfil Sepolia. Usar el origen sin barra final en `PUBLIC_BASE_URL` y añadir `/metadata/` para `SEPOLIA_METADATA_BASE_URI`. Mantener los dos nombres estables. No usar URL de vista previa. El plan gratuito está sujeto a las [cuotas de Workers](https://developers.cloudflare.com/workers/platform/limits/). [Configuración de compilaciones](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

## Comprobaciones sin publicación

Desde este directorio ejecutar `npm ci`, `npm run check`, `node verify-local.js` y `npx wrangler versions upload --dry-run`. La comprobación local usa un directorio temporal para los datos sintéticos y cierra el emulador. No se requiere iniciar sesión. Wrangler lee `wrangler.jsonc` y enlaza solo `ASSETS`.

## Actualizar los NFT

1. Cuando existan los contratos, verificar `deployments/sepolia.json`, su campo `settings.metadataBaseURI` y las direcciones de ambos contratos. Esperar la sincronización del Express de Sepolia separado, con sus rutas públicas disponibles por loopback. No abrir ese puerto a Internet.
2. Ejecutar desde `worker/`, por ejemplo, `npm run sync -- http://127.0.0.1:13007 1 2`. Sustituir el puerto y la **lista completa** de identificadores públicos por los reales. No ejecutar esta lectura en Cloudflare. El exportador no acepta el puerto local 3000, otras redes ni redirecciones.
3. La copia reemplaza todos los tokens e historiales, sin concatenar versiones antiguas. Si se descarta una emisión, omitir su identificador tras confirmar la reorganización. Para retirar todo, restablecer `public.json` a `null`. Si faltan datos, cambia la altura o hay desfase, la operación falla y se conserva el archivo anterior. Volver a sincronizar después de cada cambio canónico o reorganización.
4. Revisar `git diff -- public.json` y comprobar que título, zona y resumen sean ficticios y estén autorizados. Solo el archivo revisado debe quedar en Git. Ejecutar `npm run check`. Al publicar posteriormente el cambio en main con Workers Builds activo, se generan los nuevos JSON, imágenes SVG, QR PNG y fichas de historial. No hay sincronización en vivo. Cada ficha identifica la altura de la copia. Una retirada no borra los datos de commits anteriores.
5. Verificar el contenido publicado, el QR y los enlaces a Etherscan. Solo se permiten GET y HEAD. Las rutas son `/metadata/<id>`, `/images/<id>`, `/qr/<id>`, `/history/<id>` y `/pasaporte/11155111/<contrato-en-minúsculas>/<id>`. Las direcciones de imagen y QR se generan a partir de la copia, sin adjuntos privados ni URLs arbitrarias.
