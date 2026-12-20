# Reglas de diseño — PANEL PROVENTAS

Aprobadas por la dueña el 2026-12-19. Valen para todas las pantallas.

## Cuadrícula y espacios
- Contenido con el ancho máximo de `Main`; márgenes de 16 px en celular y 32 px en escritorio.
- 24 px entre tarjetas (`gap-6`) y 32 px entre secciones (`gap-8`).
- Cuadrículas: 1 columna en celular, 2 desde `md`, 3 desde `2xl` para fichas; 4 para cifras desde `lg`.

## Tarjetas (tres tipos)
- **Cifra** (`MetricCard`): alto fijo de 128 px. Etiqueta, número y una línea de detalle.
- **Panel** (`Panel`): encabezado de 64 px y alto mínimo de 320 px. Los paneles de una fila miden lo mismo.
- **Ficha** (por ejemplo `FichaCuenta`): ocupa todo el alto de su fila (`h-full`), y su pie queda abajo (`mt-auto`), así las fichas de una fila se ven parejas. Lo que puede crecer (perfiles) se abre a pedido.
- Mientras carga, cada tarjeta muestra un `Skeleton` del mismo tamaño.

## Texto
- 4 tamaños: título de pantalla 28 px, sección 16 px, texto 14 px, nota 12 px.
- Títulos y cifras en Plus Jakarta Sans; texto en Inter. Cifras con `tabular-nums`.

## Bordes y color
- 2 radios: 12 px para tarjetas y paneles (`rounded-xl`), 8 px para lo de adentro (`rounded-lg`).
- Un solo acento (índigo). Verde, ámbar, rojo y gris solo para estados, siempre con texto.

## Qué va en cada pantalla
- **Inicio (hoy):** lo que vence hoy o en 3 días con botón para recordar por WhatsApp, cuentas que vencen con el proveedor, ingresos del mes frente al anterior y accesos rápidos.
- **Reportes (análisis):** rango de fechas, ganancia por mes, plataforma y proveedor, mejores clientes, tasa de renovación, perfiles libres y exportar.
