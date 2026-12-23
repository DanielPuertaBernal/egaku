# Egaku: documentación técnica

Egaku (描く) es una aplicación de escritorio local y de un solo usuario para escribir documentos por bloques que mezclan texto, imágenes, diagramas y gráficos de datos, y exportarlos a Markdown, PDF o PNG. Este documento describe su arquitectura, sus módulos y sus contratos internos.

Todos los diagramas de este documento se dibujaron con el propio editor de diagramas de Egaku (capturas del lienzo). Los códigos, rutas, nombres de comandos IPC y claves del formato se mantienen tal como aparecen en el código fuente.

## Contenido

1. [Arquitectura de referencia](#1-arquitectura-de-referencia)
2. [Casos de uso](#2-casos-de-uso)
3. [Flujos principales](#3-flujos-principales)
4. [Componentes y módulos](#4-componentes-y-módulos)
5. [Formato de archivo `.egaku`](#5-formato-de-archivo-egaku)
6. [Comandos IPC](#6-comandos-ipc)
7. [Canalizaciones de exportación](#7-canalizaciones-de-exportación)
8. [Internacionalización y temas](#8-internacionalización-y-temas)
9. [Pruebas](#9-pruebas)
10. [Limitaciones conocidas](#10-limitaciones-conocidas)

## 1. Arquitectura de referencia

![Arquitectura de referencia](img/arquitectura-referencia.png)

Egaku es una aplicación [Tauri 2](https://tauri.app) con dos mitades que se comunican por IPC:

- **Interfaz web** (React + TypeScript, empaquetada con Vite). Se ejecuta en la vista web del sistema. Contiene el editor de documento (TipTap/ProseMirror), el editor de lienzo para diagramas, los bloques de gráfico (ECharts), los exportadores y los almacenes de idioma y tema.
- **Núcleo Rust** (`src-tauri/`). Guarda cada documento abierto en memoria como una *sesión*, lee y escribe el contenedor `.egaku` (un zip), sirve imágenes y vistas previas por el esquema `egaku-asset://` y escribe las exportaciones en disco.

Decisiones de diseño que explican la forma del sistema:

| Decisión | Motivo |
|---|---|
| El documento vive en el núcleo Rust como sesión; la UI solo guarda el JSON de TipTap al pulsar Guardar | Las imágenes y los lienzos grandes no viajan en cada pulsación de tecla, y el guardado es atómico |
| Los bytes (imágenes, PDF, PNG) viajan como cuerpo crudo de la petición, con metadatos en cabeceras (`x-egaku-session`, `x-egaku-path`) | Evita codificar a JSON/base64 archivos grandes |
| Un diagrama se guarda como lienzo JSON más una vista previa SVG | Abrir un documento no obliga a cargar todos los lienzos, y la exportación a Markdown reutiliza el SVG |
| Los diálogos de abrir y guardar son nativos (`tauri-plugin-dialog`) | La interfaz nunca maneja rutas elegidas por la persona sin pasar por el sistema |
| Las exportaciones siempre usan la apariencia clara | El resultado no depende del tema de la pantalla |
| Solo local, sin servidor ni red | Un único usuario; no hay cuentas ni sincronización |

Tecnologías: Tauri 2, Rust (edición 2024; `zip`, `sha2`, `serde`, `jiff`, `tempfile`, `thiserror`), React 19, TipTap 3, ECharts 6, jsPDF + svg2pdf.js, html-to-image, ulid, Vitest.

## 2. Casos de uso

![Casos de uso](img/casos-de-uso.png)

Hay un único actor, el **usuario** (la persona que escribe), y siete funciones principales:

| Caso de uso | Cómo se realiza |
|---|---|
| Escribir y dar formato al texto | Editor de documento; barra con títulos, negrita, cursiva, listas, cita y bloque de código |
| Insertar o pegar imágenes | Botón **Imagen**, pegar desde el portapapeles o arrastrar sobre la página (PNG, JPEG, GIF, WebP) |
| Dibujar un diagrama | Botón **Diagrama** y editor de lienzo propio |
| Crear un gráfico de datos | Botón **Gráfico** y tabla de datos editable |
| Guardar y abrir documentos `.egaku` | Nuevo, Abrir, Guardar (Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+Mayús+S) |
| Exportar a Markdown, PDF o PNG | Menú **Exportar** |
| Cambiar idioma y tema | Menú **Ajustes** |

## 3. Flujos principales

### 3.1 Crear un documento con un diagrama y exportarlo

![Flujo: crear un documento con un diagrama y exportarlo](img/flujo-crear-y-exportar.png)

Detalle técnico del recorrido:

1. Al iniciar, `useDocument` llama a `document_new` y recibe un `OpenedDocument` (`sessionId`, `manifest`, `document`, `readOnly`).
2. **Diagrama** inserta un nodo `diagram` con un id `dgm_<ulid>`. El lienzo aún no existe en el núcleo.
3. Al pulsar **Listo** en el editor de lienzo, la UI llama a `canvas_put` con el lienzo JSON y su vista previa SVG, y marca el documento como modificado.
4. **Exportar** pide la ruta con el diálogo nativo y ejecuta la canalización del formato elegido (véase la sección 7). Si se cancela el diálogo, no se escribe nada.

### 3.2 Editar los datos de un gráfico

![Flujo: editar los datos de un gráfico](img/flujo-editar-grafico.png)

Los datos del gráfico viven dentro del nodo `chart` del documento (atributo `table`), por lo que cada edición forma parte del historial de deshacer del editor. No hay comando IPC específico: el gráfico se guarda con el documento. La tabla acepta celdas pegadas desde Excel, Sheets o LibreOffice (`blocks/chart/clipboard.ts`).

### 3.3 Guardar y abrir

1. **Guardar**: si el documento ya tiene ruta, `saveDocument(sessionId, editor.getJSON())` llama a `document_save` sin ruta; si no, se pide una con el diálogo nativo (`Guardar como`). El núcleo escribe en un archivo temporal de la misma carpeta y lo renombra sobre el original.
2. **Abrir**: se confirma el descarte de cambios sin guardar, se elige un `.egaku` y `document_open` devuelve la sesión. Si el archivo es de una versión de formato más nueva, se abre como solo lectura (`readOnly`) y el guardado queda deshabilitado.
3. Al reemplazar un documento, la UI llama a `document_close` con la sesión anterior.

## 4. Componentes y módulos

### 4.1 Interfaz (`src/`)

| Módulo | Responsabilidad |
|---|---|
| `main.tsx`, `App.tsx` | Arranque (`initTheme`), composición de la barra, el editor y los avisos; carga diferida de los exportadores |
| `app/` | `useDocument` (ciclo de vida: nuevo, abrir, guardar, cambios sin guardar), `Toolbar`, `ExportMenu`, `SettingsMenu`, `Notices`, `session.tsx` (contexto con `sessionId`, `readOnly`, `markDirty`) |
| `editor/` | `DocumentEditor` (TipTap), extensiones, inserción de bloques e imágenes |
| `blocks/image/` | Nodo `image`: imagen del documento con `assetId` |
| `blocks/diagram/` | Nodo `diagram`: vista previa SVG y botón **Editar diagrama** |
| `blocks/chart/` | Nodo `chart`: `ChartView`, `DataEditor`, opciones de ECharts, portapapeles de celdas, render a SVG (`render.ts`) |
| `canvas/` | Editor de lienzo: `CanvasEditor`, `model` (elementos, grupos, conectores), `geometry`, `snap`, `shapes` (bibliotecas), `PropertiesPanel`, `ShapeLibrary`, `scene`/`render` (SVG) |
| `export/` | `markdown.ts`, `raster.ts`, `pdf/` (`layout`, `render`, `media`, `fonts`), `native.ts` (comandos y diálogos) |
| `format/` | `api.ts` (envoltorio tipado de los comandos) y `types.ts` (tipos del documento, lienzo y manifiesto) |
| `i18n/` | Catálogos `es`/`en` por área, traductor tipado, almacén de idioma |
| `theme/` | Almacén de tema claro/oscuro |
| `styles/` | `tokens.css` (variables de diseño), `app.css` |

### 4.2 Núcleo Rust (`src-tauri/src/`)

| Archivo | Responsabilidad |
|---|---|
| `lib.rs` | `run()`, `with_document_api()` (registra sesiones, esquema `egaku-asset` y comandos; lo comparten la app y las pruebas IPC) |
| `commands.rs` | Comandos de documento: `document_new`, `document_open`, `document_save`, `document_close`, `asset_add`, `canvas_get`, `canvas_put` |
| `export.rs` | `export_markdown` y `file_write`; validación de nombres y rutas, escritura atómica |
| `session.rs` | `Sessions`: registro de documentos abiertos, solo lectura, recursos para el esquema `egaku-asset` |
| `format/` | `container.rs` (zip), `package.rs` (modelo en memoria), `assets.rs` (direccionamiento por contenido, SHA-256), `error.rs` |

El esquema `egaku-asset://` responde con `Access-Control-Allow-Origin: *` porque `html-to-image` y la exportación a PDF leen esas URL desde la interfaz.

## 5. Formato de archivo `.egaku`

Un documento es un único archivo `.egaku`: un zip con `manifest.json`, `document.json` (JSON de TipTap), `canvases/dgm_<id>.json`, `previews/dgm_<id>.svg` y `assets/<sha256>.<ext>`.

```
mi-documento.egaku
├── manifest.json
├── document.json
├── canvases/dgm_<id>.json
├── previews/dgm_<id>.svg
└── assets/<sha256>.<ext>
```

Puntos clave:

- `manifest.json` lleva `format: "egaku"`, `version` (entero), `appVersion`, `title`, `createdAt` y `modifiedAt`. Un archivo de versión más nueva se abre en solo lectura; uno más viejo se migra paso a paso en el núcleo.
- `document.json` usa los nodos estándar de TipTap más tres nodos propios: `image` (`assetId`, `alt`, `width`), `diagram` (`id`, `width`) y `chart` (`id`, `kind`, `title`, `table`, `options`). `kind` puede ser `bar`, `line`, `area`, `pie` o `scatter`.
- Cada lienzo contiene `elements` (tipos `shape`, `image`, `text`, `connector`) y `order` (orden de apilado). Un elemento puede llevar `groupId`; las formas usan claves cualificadas por biblioteca (`basic.rect`, `flow.decision`, `uml.class`...; véase [`docs/shapes.md`](../shapes.md)).
- El guardado es atómico (archivo temporal más renombrado). Los lienzos, vistas previas e imágenes que ya no se referencian se descartan al guardar.
- Al abrir, cada entrada se limita a 64 MiB y el total a 1 GiB descomprimido.
- Los lectores conservan los campos desconocidos para no perder datos escritos por una versión más nueva.
- Los identificadores son ULID con prefijo: `dgm_`, `cht_`, `el_`, `grp_`.

La especificación completa está en [`docs/file-format.md`](../file-format.md).

## 6. Comandos IPC

La interfaz usa `invoke` de Tauri. Los envoltorios tipados están en `src/format/api.ts` (documento) y `src/export/native.ts` (exportación).

| Comando | Entrada | Salida | Notas |
|---|---|---|---|
| `document_new` | `title?` | `OpenedDocument` | Crea una sesión vacía |
| `document_open` | `path` | `OpenedDocument` | Lee el `.egaku`; `readOnly` si la versión es más nueva |
| `document_save` | `sessionId`, `document`, `path?` | `Manifest` | Sin `path` reutiliza la última ruta; rechazado en solo lectura |
| `document_close` | `sessionId` | nada | Libera la sesión |
| `asset_add` | bytes crudos + cabecera `x-egaku-session` | `assetId` (cadena) | PNG, JPEG, GIF o WebP; el id es el SHA-256 más la extensión |
| `canvas_get` | `sessionId`, `diagramId` | lienzo o `null` | |
| `canvas_put` | `sessionId`, `diagramId`, `canvas`, `previewSvg` | nada | Guarda lienzo y vista previa |
| `export_markdown` | `payload` (`sessionId`, `path`, `markdown`, `images`, `diagrams`, `charts`) | nada | Escribe el `.md` y `assets/` junto a él; valida todo antes de escribir |
| `file_write` | bytes crudos + cabecera `x-egaku-path` (ruta codificada con porcentaje) | nada | Escritura atómica; se usa para PDF y PNG |

Además se usa el esquema `egaku-asset://<sessionId>/assets/<id>` y `egaku-asset://<sessionId>/previews/<id>.svg` para mostrar imágenes y vistas previas con `<img src>`. Los plugins de Tauri aportan los diálogos de abrir y guardar y el título de la ventana. Los errores del núcleo son `SessionError` serializados con un código y parámetros, que `i18n/errors.ts` traduce.

## 7. Canalizaciones de exportación

![Canalizaciones de exportación](img/canalizaciones-exportacion.png)

| Formato | Pasos |
|---|---|
| Markdown | `documentToMarkdown` (puro, sin DOM ni Tauri) recorre el JSON y devuelve el texto más las listas de imágenes, diagramas y gráficos; los gráficos se convierten a SVG con `renderChartSvg`; `export_markdown` escribe el `.md` en la ruta elegida y la carpeta `assets/` a su lado |
| PDF | `layoutDocument` reparte el contenido en páginas A4 midiendo con jsPDF; `renderPages` dibuja texto seleccionable con fuentes incrustadas (Source Serif 4 e IBM Plex Mono) y SVG como vectores con svg2pdf.js; `file_write` guarda los bytes |
| PNG | `captureSheet` clona la hoja fuera de pantalla a un ancho fijo de 760 px, con tema claro y sin controles de edición; `canvasToPng` la rasteriza (factor de píxel 2, ajustado por `safePixelRatio`); `file_write` guarda los bytes |

Cada exportador pide primero la ruta; si el diálogo se cancela devuelve `null` y la interfaz no muestra aviso de éxito. Los exportadores se cargan de forma diferida (`import("./export")`) la primera vez que se usan.

## 8. Internacionalización y temas

**Idioma.** `i18n/core.ts` define el traductor sin dependencias de React. Cada área (`app`, `canvas`, `chart`, `errors`, `export`, `settings`) declara sus mensajes con `defineMessages({ en, es })`; TypeScript exige que `es` tenga exactamente las claves de `en`. La preferencia (`es`, `en` o `system`) se guarda en `localStorage` bajo `egaku.language`; con `system` se elige el primer idioma del navegador que se soporte y, si ninguno, inglés. `getI18n()` da acceso fuera de React (exportaciones, vistas de nodo, manejo de errores).

**Tema.** `theme/theme.ts` guarda `egaku.theme` (`light`, `dark`, `system`), escribe `data-theme` en `<html>` y refleja la elección en la ventana nativa. `styles/tokens.css` define las variables (`--desk`, `--sheet`, `--ink`, `--ai`, ...); la apariencia oscura mantiene contraste AA. Las figuras (vistas previas de diagrama y gráficos) permanecen sobre fondo blanco en ambos temas (`--figure-bg`), de modo que lo que se ve coincide con lo que se exporta.

## 9. Pruebas

| Capa | Herramienta | Qué cubre | Cómo ejecutarlas |
|---|---|---|---|
| Interfaz | Vitest + jsdom | Modelo y geometría del lienzo, conectores, rotación, ajuste a la cuadrícula, formas, tabla y opciones de gráficos, portapapeles de celdas, Markdown, diseño y medios del PDF, i18n de cada área, menús | `pnpm test` |
| Núcleo | `cargo test` | Formato y contenedor, sesiones y deshacer, exportaciones, contrato IPC (`tests/ipc.rs`) | `cd src-tauri && cargo test` |

Las pruebas de la interfaz están junto al código que prueban (`*.test.ts` y `*.test.tsx`). Las pruebas IPC construyen la aplicación con `with_document_api` y el modo de prueba de Tauri.

## 10. Limitaciones conocidas

Las documenta el README del proyecto: las fuentes del PDF cubren escrituras latinas; las rutas ortogonales solo esquivan las dos formas que conectan; el ajuste no se aplica al redimensionar formas rotadas ni al mover extremos de conectores; las imágenes copiadas de un diagrama a otro documento aparecen como faltantes.
