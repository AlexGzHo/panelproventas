# CHANGELOG — PANEL PROVENTAS

Registro de cambios y avances por cada fase del proyecto.

---

## [Equipo y roles] — Dueño, Socio y Vendedor; reportes completos (2026-12-29)

### Completado
- Migración `20261229000100_equipo_y_roles.sql`:
  - **Dueño**: todo; solo él invita, quita y paga. **Socio**: ve y cambia todo el negocio, con costos y ganancia. **Vendedor**: solo sus ventas y sus clientes, sin costos, ganancia ni proveedores, y sin cambiar catálogo ni cuentas. Quienes ya compartían un negocio quedan como socios.
  - El costo está protegido en la base (permiso por columna), no solo oculto. Consecuencia: en `suscripciones`, `productos` y `cuentas` no sirven `select('*')`, `count` incrustado ni `.select()` sin columnas, y **una columna nueva necesita su propio `grant select`**. Los costos se leen de `costos_del_negocio()` y `v_suscripciones`.
  - Tope de 3 personas por negocio (dueño + activos + invitaciones pendientes). La admin lo cambia en Negocios → «Cambiar máximo de personas».
  - Invitación por enlace: un correo, un uso, 7 días. Quitar a alguien corta el acceso al instante; sus ventas quedan.
  - `reporte_ventas()`: los totales se suman en la base. Antes se sumaban en el navegador y pasaban a estar mal desde 1000 ventas.
- Pantallas: Equipo y `/invitacion`. Las demás se adaptan al rol. Los CSV de Ventas y Reportes traen todas las filas.
- Probado: permisos por rol, 8 invitaciones a la vez para un solo lugar (entró 1) y 100 000 ventas en PostgreSQL local; recorrido de socia y vendedora, y CSV de 1105 filas, contra el proyecto de prueba.

### Falta
- Aplicar en Supabase real después de `20261229000000_vendido_por.sql`, y publicar enseguida: la versión anterior del panel lee costos directo y dejaría de cargar Cuentas y Catálogo.
- Fuera de alcance por ahora: equipos dentro del negocio, comisiones y permisos a medida.

---

## [Vendido por] — De quién es cada venta (2026-12-29)

### Completado
- Migración `20261229000000_vendido_por.sql`: `suscripciones.vendido_por`, separado de `creado_por` (quién la registró). Las ventas antiguas quedan para quien las registró; una renovación, para el vendedor de la venta anterior. La base rechaza vendedores de otro negocio.
- Nueva venta y renovar: campo «Vendido por». Ventas: filtro, nombre en la lista, «Cambiar vendedor» y columna en el CSV. Reportes: tabla «Por vendedor». Solo aparece si el negocio tiene más de una persona.

### Falta
- Aplicar la migración en Supabase, después de las `20261220*` y antes de publicar esta versión.

---

## [Multi-vendedor] — Negocios separados, suscripción, admin y avisos por Telegram (2026-12-20)

### Completado
- Migraciones `20261220000000` a `20261220000300`: negocios con RLS por negocio, suscripción (prueba de 7 días o 10 ventas, pagos con comprobante, solo lectura y bloqueo), admin sin negocio, plataformas comunes con logo, papelera de 30 días, historial sin secretos, acceso de soporte de solo lectura, incidencias con días extra, plantilla de avisos y registro de avisos enviados sin duplicados.
- Edge Functions `telegram-webhook` y `enviar-avisos` (reintentos, ritmo de 1 mensaje por segundo por chat, aviso de la propia suscripción).
- Pantallas: Mi suscripción, Admin (Negocios, Pagos por revisar, Plataformas comunes, Configuración), Mis avisos, Papelera, Incidencias, Ajustes (historial, contraseñas vistas, soporte) y Registro de vendedores.
- Probado en PostgreSQL 16 local: aislamiento entre negocios, admin sin acceso a clientes ni contraseñas, prueba por ventas, solo lectura y bloqueo, aprobación de pagos, papelera, historial, soporte, incidencias y reclamo de avisos sin duplicados.

### Antes de aplicar en Supabase
- Seguir `docs/GUIA_PANEL_MULTIVENDEDOR.md`: primero en el proyecto de prueba, respaldo antes del real.

---

## [Correcciones] — Revisión del backend (2026-12-19)

### Completado
- Migración `20261219000100_correcciones_acceso_y_ventas.sql`:
  - `perfiles.activo`: un usuario creado en Auth entra inactivo y no ve nada hasta que un admin lo activa. Los perfiles que ya existían quedan activos. `es_miembro()` y `es_admin()` lo exigen.
  - Cambiar el producto de una venta recalcula precio, costo y fecha de fin (salvo lo que se cambie a mano en la misma edición); cambiar la fecha de inicio recalcula la fecha de fin.
- Pantalla `/sin-acceso` y guardia de rutas: con sesión pero sin perfil activo, se explica por qué no ve datos en vez de mostrar pantallas vacías.
- `formatoFecha` ya no muestra un día antes las fechas AAAA-MM-DD.
- Tipo `NuevaVenta` (`src/types/ventas.ts`) para insertar ventas sin precio, costo ni fecha de fin, que completa el trigger.
- Rama de cuentas: el perfil de una venta debe pertenecer a su cuenta; proveedores sin duplicados por mayúsculas o espacios; `seed.sql` trae los datos de acceso de cada plataforma; el registro de lecturas se conserva si se borra un usuario.
- Probado en PostgreSQL 16 local: usuario nuevo sin acceso, usuario existente con acceso, recálculo al cambiar producto o fecha, y las pruebas de cuentas.

### Antes de aplicar en Supabase
- Hacer respaldo. Después de aplicar, revisar en `perfiles` que cada persona del equipo tenga `activo = true`.

---

## [Cuentas] — Cuentas de proveedores con datos de acceso por plataforma (2026-12-19)

### Completado
- Migración `20261219000000_cuentas_y_credenciales.sql`: tablas `proveedores`, `cuentas`, `cuenta_perfiles` y `credenciales_lecturas`; columna `plataformas.campos_acceso`; `suscripciones.cuenta_id` y `cuenta_perfil_id`.
- Contraseñas y PIN cifrados con Supabase Vault. Las tablas guardan solo el id del secreto; el cliente no puede escribirlo (permisos por columna). Funciones: `crear_cuenta`, `cambiar_contrasena_cuenta`, `cambiar_pin_perfil` y `ver_credenciales` (registra cada lectura; el registro lo ve solo admin).
- Pantalla **Cuentas**: ficha que muestra y copia solo los datos que usa la plataforma y que estén llenos («No tiene» en lugar de botones vacíos); «Copiar datos» por perfil o «Copiar todo»; formulario de nueva cuenta con campos según la plataforma, perfiles y proveedor nuevo o existente.
- Probado en PostgreSQL 16 local con un sustituto de Vault: crear, leer, cambiar y borrar secretos; bloqueo a no miembros; rechazo de escritura directa del id del secreto; limpieza del secreto al borrar la cuenta.
- Pruebas unitarias de `campos.ts` y `fechas.ts` (6 de 6, en Node).

### Falta
- Aplicar la migración en Supabase (con respaldo antes) y regenerar `src/types/database.ts` con la CLI.
- Editar y borrar cuentas desde la interfaz; elegir cuenta y perfil al registrar una venta.
- Recordatorios por WhatsApp (primero botón con enlace, luego API oficial).

---

## [Diseño] — Apariencia más ordenada y premium (2026-12-19)

### Completado
- Componentes comunes `PageHeader` y `EmptyState` para que todas las pantallas tengan el mismo encabezado y el mismo estado vacío.
- Inicio: la cifra de ingresos del mes pasa a ser la pieza principal, con ventas, ganancia y cuentas por vencer en una sola franja; en celular ya no son cuatro tarjetas altas apiladas.
- Se quitó el botón «Nueva venta» repetido en cada página y se corrigió el texto «+ + Nueva venta» de la cabecera. Queda un solo acceso global (cabecera en escritorio, barra inferior en celular, tecla N).
- Monograma «PV» en lugar del ícono genérico de escudo; navegación activa con el color de acento.
- Login, recuperar y crear contraseña con panel de marca en escritorio y formulario sin tarjeta.
- Los textos internos tipo «se habilitará en la Fase 3» se reemplazaron por una etiqueta «Próximamente».
- Nuevos tokens `--primary-soft` y `--primary-soft-foreground` (claro y oscuro).
- Sin cambios en lógica, datos, rutas ni Supabase.

---

## [Fase 2] — Supabase, autenticación, tipos y protección de rutas (2026-11-13)

### Completado
- **Tokens de contraste de estado**:
  - Corrección de contraste en `src/styles/theme.css` con tokens dedicados para texto de estado sobre tarjetas:
    - Modo claro sobre `#FFFFFF`: `--estado-vigente-text` (`#047857`, 5.48:1), `--estado-por-vencer-text` (`#B45309`, 5.02:1), `--estado-vencida-text` (`#DC2626`, 4.83:1), `--estado-renovada-text` (`#4B5563`, 7.56:1) (todos superan 4.5:1 WCAG AA).
    - Modo oscuro sobre `#111827`: `--estado-vigente-text` (`#34D399`, 9.23:1), `--estado-por-vencer-text` (`#FBBF24`, 10.63:1), `--estado-vencida-text` (`#F87171`, 6.41:1), `--estado-renovada-text` (`#94A3B8`, 6.92:1) (todos superan 4.5:1 WCAG AA).
- **Integración con Supabase y tipos**:
  - Instalación de `@supabase/supabase-js`.
  - Creación de `src/lib/supabase.ts` con validación estricta de variables de entorno en desarrollo (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
  - Generación de tipos TypeScript desde el esquema real del proyecto Supabase `azjhrehaopigugaypugk` en `src/types/database.ts` (466 líneas tipadas).
- **Flujo de autenticación sin registro público**:
  - Creación de la ruta de inicio de sesión `/login` (`src/routes/(auth)/login.tsx` y `src/features/auth/sign-in/`):
    - Formulario con validación en Zod y React Hook Form.
    - Toggle de visibilidad de contraseña accesible en español.
    - Manejo de errores traducidos en español (`"Correo o contraseña incorrectos"`, `"El correo no ha sido confirmado"`, `"Demasiados intentos fallidos"`).
    - Eliminación de todas las páginas y componentes de registro público (`sign-up`), demos de OTP y botones de redes sociales.
    - Redirección automática de `/sign-in` a `/login` preservando parámetros de búsqueda.
  - Creación de la pantalla de recuperación `/forgot-password` (`src/features/auth/forgot-password/`) utilizando `supabase.auth.resetPasswordForEmail` y confirmación visual.
  - Creación de la pantalla de definición de nueva contraseña `/reset-password` (`src/features/auth/reset-password/`) con confirmación de clave y llamada a `supabase.auth.updateUser`.
- **Protección de rutas y sesión**:
  - Hook de ruta `/_authenticated` (`src/routes/_authenticated/route.tsx`) con `beforeLoad`:
    - Verifica sesión activa en memoria o consulta a Supabase.
    - Redirige usuarios no autenticados a `/login?redirect=<ruta_destino>`.
    - Sincroniza sesión y perfil en Zustand `useAuthStore`.
  - Integración de perfil real:
    - Componentes `NavUser` (barra lateral) y `ProfileDropdown` (cabecera) leen datos reales de la tabla `public.perfiles` (`nombre` y `rol`).
    - Presentación del rol del usuario (`Administrador(a)` u `Operador(a)`).
    - Diálogo de confirmación "Cerrar sesión" operativo ejecutando `supabase.auth.signOut()` y redirección inmediata a `/login`.
- **Configuración de TanStack Query**:
  - `staleTime` configurado en 2 minutos para consultas en caché.
  - Reintentos desactivados para errores de autenticación o permisos (401, 403 y código Postgres `42501`).
  - `handleServerError` configurado para capturar errores de PostgREST, Auth y red, emitiendo Sonner toasts en español.
- **Validación de calidad y pruebas**:
  - Pruebas E2E en navegador con Playwright cubriendo:
    1. Acceso no autenticado a `/ventas` redirigido a `/login?redirect=%2Fventas`.
    2. Inicio de sesión con contraseña incorrecta mostrando alerta en español.
    3. Inicio de sesión exitoso con usuario operador redireccionando al destino.
    4. Comprobación del nombre y rol "Operador(a)" en el menú de usuario.
    5. Cierre de sesión y retorno a `/login`.
  - `tsc -b` (typecheck) sin errores.
  - `eslint .` (lint) sin errores.
  - `vitest run --browser.headless` con 88 de 88 pruebas unitarias aprobadas.
  - `vite build` exitoso.

---

## [Fase 1] — Base del proyecto, navegación, identidad visual y formato (2026-11-11)

### Completado
- **Limpieza de base y dependencias**:
  - Eliminación total de dependencias y código de demostración de Clerk (`@clerk/*`), removiendo su exclusión en `pnpm-workspace.yaml`.
  - Depuración de rutas de ejemplo (`tasks`, `apps`, `chats`, `users`, `/settings`).
- **Navegación e interfaz de usuario**:
  - Creación de rutas y pantallas principales de acuerdo con `docs/PRD.md`:
    - `Inicio` (`/`) con 4 tarjetas KPI en estado inicial, estado vacío orientado a la acción y secciones de vencimientos y tendencia.
    - `Ventas` (`/ventas`) con estado vacío y preparación para filtros del lado del servidor.
    - `Clientes` (`/clientes`) con estado vacío y buscador.
    - `Catálogo` (`/catalogo`) con pestañas para Productos y Plataformas.
    - `Reportes` (`/reportes`) con estado vacío para comparativas mensuales y distribución por plataforma.
  - Implementación del botón primario **"+ Nueva venta"** en cabecera de escritorio con atajo de teclado global <kbd>N</kbd> que abre el Sheet lateral.
  - Barra de navegación inferior móvil (`BottomNav`) fija con 4 accesos rápidos y botón central elevado para registro rápido de ventas.
- **Estructura y formateadores**:
  - Creación de `src/lib/formato.ts` con `formatoMoneda` (`es-PE`, `PEN`, `S/`) y `formatoFecha` (`dd/mm/aaaa`, zona horaria `America/Lima`).
  - Suite de pruebas unitarias en `src/lib/formato.test.ts` con 8 casos cubiertos al 100%.
- **Identidad visual (skill frontend-design)**:
  - Adopción de la **Opción A refinada**:
    - Tipografía: `Plus Jakarta Sans` para encabezados y cifras tabulares; `Inter` para texto de cuerpo.
    - Color de acento: Índigo profundo (`#3730A3` en modo claro con contraste 9.49:1 vs fondo, `#818CF8` en modo oscuro con contraste 6.43:1 vs fondo).
    - Colores semánticos reservados estrictamente para estados y variaciones (verde = Vigente / ▲, ámbar = Por vencer, rojo = Vencida / ▼, gris = Renovada / Anulada), acompañados siempre de texto o ícono.
    - Interfaz neutra: fondos y tarjetas en grises fríos slate (`#F8FAFC` claro, `#0B0F17` oscuro), esquinas estructuradas con radio de 8 px (`rounded-lg`).
    - Cifras formateadas con `font-variant-numeric: tabular-nums` nativo en `Plus Jakarta Sans`.
- **Accesibilidad e idioma**:
  - Interfaz 100 % en español (Perú).
  - Componentes de tablas, diálogos de confirmación, menús y errores completamente traducidos.
  - Verificación de contraste WCAG 2.2 AA superada ampliamente en modo claro y modo oscuro.
- **Validación de calidad**:
  - `npm run typecheck` (`tsc -b`) sin errores.
  - `npm run lint` (`eslint .`) sin errores.
  - `npm run test` (Vitest Playwright) con 94 pruebas unitarias aprobadas en 15 suites.
  - `npm run build` exitoso generando bundles optimizados.
