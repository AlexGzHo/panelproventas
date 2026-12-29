# Panel para varios vendedores — guía de puesta en marcha

Esta versión convierte el panel en un servicio para vendedores independientes:
cada uno tiene su negocio, con su catálogo, costos, cuentas y clientes, y paga
una suscripción. Tú quedas como admin de la plataforma, en una cuenta aparte.

Rama: `mejora/multi-vendedor`.

## Qué trae

- **Negocios separados**: nadie ve los datos de otro. Tus datos actuales pasan a
  tu negocio «PRO VENTAS GC», que no paga.
- **Suscripción**: S/ 30 al mes (se cambia en Configuración). Prueba gratis de
  7 días o 10 ventas, lo que llegue primero. El vendedor sube su captura y el
  número de operación en «Mi suscripción»; tú lo apruebas y se suman 30 días.
  Al vencer: 7 días de solo lectura y luego bloqueo, sin borrar nada.
- **Admin aparte**: Negocios (dar tiempo, suspender, soporte), Pagos por revisar,
  Plataformas comunes (con logo) y Configuración. La admin no ve clientes,
  cuentas, contraseñas ni PIN de nadie.
- **Equipo**: hasta 3 personas por negocio (la admin puede subirlo). El dueño
  invita por enlace como socio (ve todo) o vendedor (solo sus ventas, sin
  costos ni ganancia).
- **Papelera** de 30 días para clientes, cuentas y perfiles.
- **Historial** de cambios y registro de quién vio contraseñas (lo ve el dueño).
- **Soporte**: el vendedor te da acceso por unas horas; solo puedes mirar, sin
  contraseñas, y cada entrada queda anotada para él.
- **Incidencias**: anotar caídas de cuentas y, al resolverlas, dar días extra.
- **Mis avisos**: plantilla con emojis y campos `{cliente} {plataforma} {fecha}
  {dias} {precio} {pago} {vendedor}`, días de aviso (por ejemplo 3, 2, 1 y el
  mismo día) y vista previa.
- **Bot de Telegram**: cada mañana manda al vendedor los avisos del día, uno por
  cliente, listos para reenviar o con botón de WhatsApp. Si el cliente vincula
  su Telegram, le llega directo. Sin duplicados y con reintentos.

## Archivos

| Archivo | Para qué |
|---|---|
| `supabase/migrations/20261220000000_negocios_y_suscripcion.sql` | Fase 1: negocios, suscripción, admin, reglas de acceso |
| `supabase/migrations/20261220000100_papelera_historial_soporte.sql` | Fase 2 |
| `supabase/migrations/20261220000200_incidencias_y_avisos.sql` | Fase 3 |
| `supabase/migrations/20261220000300_archivos_comprobantes_y_logos.sql` | Carpetas de Storage para comprobantes y logos |
| `supabase/migrations/20261229000000_vendido_por.sql` | «Vendido por»: de quién es cada venta |
| `supabase/configurar/1_hacer_admin.sql` | Convierte una cuenta en admin |
| `supabase/configurar/2_programar_avisos_y_papelera.sql` | Programa los avisos diarios y la limpieza de la papelera |
| `supabase/functions/telegram-webhook` | Recibe los mensajes del bot (conectar vendedor o cliente) |
| `supabase/functions/enviar-avisos` | Envía los avisos de cada mañana y la prueba |

---

## Paso 1 — Probar en tu OTRO proyecto de Supabase

Así no tocas tus datos reales hasta ver que todo funciona.

1. Entra a tu otro proyecto en supabase.com → **SQL Editor**.
2. Si está vacío, pega y ejecuta **en este orden**, uno por uno:
   1. `20261111000000_init_proventas.sql`
   2. `20261219000000_cuentas_y_credenciales.sql`
   3. `20261219000100_correcciones_acceso_y_ventas.sql`
   4. `20261220000000_negocios_y_suscripcion.sql`
   5. `20261220000100_papelera_historial_soporte.sql`
   6. `20261220000200_incidencias_y_avisos.sql`
   7. `20261220000300_archivos_comprobantes_y_logos.sql`
   8. `20261229000000_vendido_por.sql`
   9. `20261229000100_equipo_y_roles.sql`
   10. `supabase/seed.sql` (plataformas comunes de ejemplo)
3. **Authentication → Sign In / Providers**: activa «Allow new users to sign up».
   Para la prueba puedes apagar «Confirm email»; así no esperas correos.
4. **Authentication → URL Configuration**: en «Site URL» pon la dirección donde
   pruebas (por ejemplo `http://localhost:5173`).
5. Crea tu cuenta admin: **Authentication → Users → Add user** con un correo
   distinto al de tu cuenta de vendedora. Abre `1_hacer_admin.sql`, cambia el
   correo por ese y ejecútalo.
6. Copia la URL y la clave pública (**Project Settings → API**) para Antigravity.

Si el archivo 7 (Storage) da error de permisos, avísame: los dos buckets se
pueden crear a mano en **Storage**.

## Paso 2 — Crear el bot de Telegram (lo haces tú)

1. En Telegram busca **@BotFather** y escribe `/newbot`.
2. Nombre: por ejemplo `PRO VENTAS GC Avisos`.
3. Usuario: debe terminar en `bot`, por ejemplo `ProVentasAvisosBot`.
4. BotFather te da un **token** (parece `123456:ABC…`). Es una clave: no la
   compartas ni la pegues en el chat.
5. Opcional: `/setuserpic` para ponerle tu logo y `/setdescription` con una
   frase como «Recordatorios de renovación de tus suscripciones».

## Paso 3 — Subir las dos funciones del bot

En **Edge Functions → Secrets** del proyecto agrega:

| Nombre | Valor |
|---|---|
| `TELEGRAM_BOT_TOKEN` | el token de BotFather |
| `TELEGRAM_WEBHOOK_SECRETO` | una clave larga inventada (letras y números, sin espacios) |
| `AVISOS_SECRETO` | otra clave larga inventada, distinta |

Luego Antigravity sube las funciones (te pedirá iniciar sesión en Supabase):

```
npx supabase login
npx supabase functions deploy telegram-webhook --no-verify-jwt --project-ref TU-PROYECTO
npx supabase functions deploy enviar-avisos --no-verify-jwt --project-ref TU-PROYECTO
```

`TU-PROYECTO` es el código que ves en la dirección `https://TU-PROYECTO.supabase.co`.

## Paso 4 — Conectar el bot con Supabase

Abre en tu navegador esta dirección, cambiando las tres partes en mayúsculas:

```
https://api.telegram.org/botTOKEN/setWebhook?url=https://TU-PROYECTO.supabase.co/functions/v1/telegram-webhook&secret_token=TELEGRAM_WEBHOOK_SECRETO
```

Debe responder `{"ok":true,…}`.

## Paso 5 — Programar los avisos de cada mañana

1. **Database → Extensions**: activa `pg_cron` y `pg_net`.
2. Abre `2_programar_avisos_y_papelera.sql`, cambia `TU-PROYECTO` y la clave
   `AVISOS_SECRETO`, y ejecútalo en el SQL Editor.

Los avisos salen entre las 8:00 y las 10:45 de Lima (cada 15 minutos manda lo
pendiente y reintenta lo que falló). La papelera se limpia a las 4:00.

## Paso 6 — Configurar desde el panel (con tu cuenta admin)

1. **Configuración**: escribe cómo te pagan (Yape/Plin y nombre) y el usuario del
   bot sin @. Revisa precio y días de prueba.
2. **Plataformas comunes**: sube los logos (PNG, JPG, WEBP o SVG, hasta 1 MB).

## Paso 7 — Probar como vendedor

1. Entra a `/registro` y crea una cuenta de vendedor de prueba.
2. Verás la franja de «prueba gratis». Crea un producto, un cliente y una venta.
3. En **Mis avisos** pulsa «Conectar Telegram», toca «Iniciar» en el bot y luego
   «Enviar prueba».
4. En **Mi suscripción** sube una captura cualquiera con un número de operación.
5. Con tu cuenta admin, en **Pagos por revisar**, apruébalo: el vendedor pasa a
   «Activo» con 30 días.

## Paso 8 — Pasar a tus datos reales (solo cuando todo funcione)

1. **Haz un respaldo** de tu proyecto real. El plan gratis no guarda copias
   automáticas. Antigravity puede sacarla con `pg_dump` y la cadena de conexión
   de **Project Settings → Database** (o con `npx supabase db dump`, que necesita
   Docker). Si no se puede, exporta cada tabla a CSV desde el Table Editor.
2. En el proyecto real ejecuta solo los archivos 4 a 9 del paso 1 (los
   anteriores ya están aplicados). Tus datos quedan en el negocio «PRO VENTAS GC»
   y tus plataformas pasan a ser comunes.
3. Repite los pasos 1.3 a 1.5 (registro abierto, Site URL
   `https://panelproventas.vercel.app` y tu cuenta admin), 3, 4, 5 y 6.
4. Publica enseguida la nueva versión del panel en Vercel: la anterior no
   funciona bien con el archivo 9 aplicado.

## Notas

- **Correos de confirmación**: Supabase gratis manda muy pocos correos por hora.
  Para muchos registros conviene apagar «Confirm email» o conectar un servicio
  de correo propio más adelante.
- **Respaldo por correo de los avisos**: está listo pero apagado. Necesita una
  cuenta de Resend y un dominio propio (`RESEND_API_KEY` y `RESEND_FROM`).
- **Costos cuando cobres**: Supabase Pro US$25 y Vercel Pro US$20 al mes (el plan
  gratis de Vercel no permite uso comercial; Cloudflare Pages es una opción
  gratis que sí lo permite).
