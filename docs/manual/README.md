# Egaku: manual de usuario

Egaku (描く) es una aplicación de escritorio para escribir documentos por bloques. En un mismo documento puedes combinar texto, imágenes, diagramas y gráficos de datos, y luego exportarlo a Markdown, PDF o a una imagen PNG. Funciona en tu equipo, sin conexión y para una sola persona.

En las capturas de este manual los recuadros rojos con número señalan lo que se explica en cada paso.

## Contenido

1. [Primeros pasos](#1-primeros-pasos)
2. [Escribir](#2-escribir)
3. [Imágenes](#3-imágenes)
4. [Diagramas](#4-diagramas)
5. [Gráficos y tablas](#5-gráficos)
6. [Guardar y abrir](#6-guardar-y-abrir)
7. [Exportar](#7-exportar)
8. [Ajustes: idioma y tema](#8-ajustes-idioma-y-tema)
9. [Atajos de teclado](#9-atajos-de-teclado)

## 1. Primeros pasos

Al abrir Egaku aparece una hoja en blanco lista para escribir.

![Pantalla inicial con la barra de herramientas numerada](img/01-inicio.png)

1. **Sello y nombre del documento.** El nombre es «Sin título» hasta que guardas. El sello se muestra relleno cuando todo está guardado y con solo el contorno cuando hay cambios sin guardar.
2. **Nuevo, Abrir y Guardar.**
3. **Deshacer y rehacer.**
4. **Formato de texto:** títulos (H1, H2), negrita, cursiva, subrayado, tachado y código en línea.
5. **Listas, cita y bloque de código.**
6. **Bloques:** **Imagen**, **Diagrama** y **Gráfico**.
7. **Exportar** y **Ajustes**.

Haz clic en la hoja y empieza a escribir. Si la ventana es estrecha, la barra pasa a dos filas.

## 2. Escribir

![Texto con título, negrita, lista y bloque de código](img/02-escribir.png)

1. **Títulos.** Escribe una línea y pulsa **H1** o **H2** para convertirla en título.
2. **Estilos.** Selecciona texto y usa **B**, **I**, **U**, **S** o **<>** (código en línea). También funcionan Ctrl+B, Ctrl+I y Ctrl+U.
3. **Listas, cita y código.** **•** crea una lista con viñetas, **1.** una numerada, **“** una cita y **{}** un bloque de código. Pulsa Enter dos veces para salir de una lista.

Para volver atrás un cambio usa **Deshacer** (Ctrl+Z); para repetirlo, **Rehacer** (Ctrl+Mayús+Z).

## 3. Imágenes

Hay tres maneras de añadir una imagen (PNG, JPEG, GIF o WebP):

- **Pegarla** (Ctrl+V) desde el portapapeles, por ejemplo una captura de pantalla.
- **Arrastrarla** sobre la página.
- Pulsar **Imagen** en la barra y elegir un archivo.

![Imagen pegada en el documento](img/03-imagen.png)

La imagen se guarda dentro del archivo `.egaku`, así que el documento se puede mover sin perder nada. Si ocurre un error (por ejemplo un formato no admitido), aparece un aviso rojo en la parte inferior con el botón **Cerrar**.

## 4. Diagramas

### 4.1 Insertar un diagrama

1. Pulsa **Diagrama** en la barra. Aparece un bloque con el texto «Diagrama vacío».
2. Haz **doble clic** en el bloque, o pulsa **Editar diagrama**, para abrir el editor.

![Bloque de diagrama vacío](img/04-diagrama-vacio.png)

### 4.2 El editor de diagramas

El editor ocupa toda la ventana.

![Editor de diagramas](img/05-editor-diagrama.png)

1. **Herramientas:** seleccionar (V), rectángulo (R), elipse (O), rombo (D), texto (T), línea (L), biblioteca de formas e imagen.
2. **Biblioteca de formas:** Básicas, Diagrama de flujo, UML e Infraestructura, con buscador.
3. **Lienzo:** la zona de dibujo con cuadrícula.
4. **Panel de propiedades:** cambia según lo que esté seleccionado.
5. **Cancelar:** descarta los cambios (pide confirmación).
6. **Listo:** guarda el diagrama y vuelve al documento.
7. **Zoom:** acercar, alejar y ajustar al contenido. Con Ctrl y la rueda también se acerca; con la rueda o con Espacio y arrastrar te desplazas.

### 4.3 Formas

- **Añadir una forma:** arrástrala desde la biblioteca hasta el lienzo, o haz clic en ella para colocarla.
- **Buscar:** escribe en el cuadro «Buscar formas…» (por ejemplo «serv» muestra el servidor).

![Buscar formas en la biblioteca](img/08-buscar-formas.png)

- **Escribir dentro de una forma:** haz **doble clic** en la forma, escribe y haz clic fuera para confirmar. Con Ctrl+Enter también se confirma. **Atención:** la tecla Escape cancela la edición y el texto se pierde.
- **Mover, redimensionar y girar:** arrastra la forma, sus tiradores cuadrados o el tirador redondo de arriba (con Mayús gira de 15 en 15 grados). Mantén Alt para mover sin ajustarse a la cuadrícula.

Al seleccionar una forma, el panel de la derecha permite cambiar el estilo:

![Forma seleccionada y panel de propiedades](img/06-forma-seleccionada.png)

1. **Rotación, ancho y alto**, en números.
2. **Relleno** (o «Sin relleno») y color del **contorno**; además, grosor, tamaño de fuente y alineación del texto.
3. **Agrupar** y **Desagrupar** (visibles cuando hay varios elementos).
4. **Ordenar:** traer al frente, enviar al fondo y **Eliminar** (también con la tecla Supr).

### 4.4 Conectores

1. Elige la herramienta **Línea** (tecla L).
2. Arrastra desde una forma hasta otra. Los extremos se pegan a las formas y siguen sus movimientos.
3. Selecciona la línea para cambiar sus propiedades:

![Conector seleccionado](img/07-conector.png)

- **Trazado:** *Recto* u *Ortogonal* (con ángulos rectos). Arrastra los tiradores de la línea para doblarla y usa **Restablecer ruta** para volver al trazado automático.
- **Punta inicial** y **Punta final:** ninguna, flecha, triángulo o círculo.
- La herramienta Línea se usa una vez por línea; para dibujar otra, vuelve a pulsar L.

### 4.5 Grupos

Para mover varias formas juntas, selecciónalas arrastrando un recuadro sobre ellas y pulsa **Agrupar** (Ctrl+G). El panel pasa a decir «N elementos» y habilita **Desagrupar** (Ctrl+Mayús+G). Al hacer clic en un elemento de un grupo se selecciona todo el grupo.

![Selección agrupada](img/09-agrupar.png)

### 4.6 Terminar

Pulsa **Listo**. El diagrama aparece en el documento como una vista previa; para editarlo de nuevo, haz doble clic sobre él.

## 5. Gráficos

1. Pulsa **Gráfico**. Se inserta un gráfico de barras de ejemplo.
2. Pulsa **Editar datos**. Debajo del gráfico se abre el editor.

![Editor de datos de un gráfico](img/10-grafico-datos.png)

1. **Tipo de gráfico:** barras, líneas, área, circular o dispersión.
2. **Título** del gráfico, y las casillas **Apilado** y **Leyenda**.
3. **Tabla de datos:** la primera columna son las categorías y cada columna siguiente es una serie. Edita las celdas directamente. Puedes **pegar celdas copiadas desde Excel, Hojas de cálculo de Google o LibreOffice** en cualquier celda.
4. **Añadir fila** y **Añadir columna**. La **×** de cada fila o columna la elimina.
5. **Listo** cierra el editor. El gráfico se actualiza mientras escribes.

### Tablas de datos

Una tabla funciona como una hoja de cálculo pequeña dentro del documento.

1. Pulsa **Tabla** en la barra. Se inserta una tabla vacía.
2. Haz clic en una celda y escribe. **Tab** pasa a la celda de la derecha y **Enter** baja a la siguiente fila, a la columna donde empezaste. Al llegar al final, la tabla añade una fila.
3. Para calcular, escribe una fórmula que empiece por `=`, por ejemplo `=B2*C2` o `=SUMA(B2:B4)`. Las funciones se aceptan en español o en inglés (SUMA o SUM, PROMEDIO o AVERAGE, SI o IF...). El botón **Σ** suma la columna de arriba.
4. Arrastra el **cuadrito de la esquina** de la selección para autocompletar: continúa series (1, 2, 3, meses, días) y copia fórmulas ajustando sus referencias.
5. La barra de la tabla inserta o borra filas y columnas, ordena (A→Z, Z→A) y da formato a los números (número, entero, porcentaje, moneda, fecha), la negrita y la alineación. También funciona el clic derecho.
6. Para hacer un gráfico, selecciona un rango y pulsa **Crear gráfico**. El gráfico queda **vinculado**: si cambias la tabla, se actualiza solo.

![Tabla con totales y su gráfico vinculado](img/16-tabla.png)

Puedes copiar y pegar celdas con Excel o con Hojas de cálculo de Google. Al exportar, las tablas salen como tabla en Markdown, como tabla vectorial en PDF y tal cual en PNG.

## 6. Guardar y abrir

- **Guardar** (Ctrl+S): la primera vez pide dónde guardar un archivo `.egaku`; después guarda sobre el mismo archivo. **Guardar como** es Ctrl+Mayús+S.
- **Abrir** (Ctrl+O) y **Nuevo** (Ctrl+N): si hay cambios sin guardar, Egaku pregunta antes de descartarlos.
- Si abres un archivo creado con una versión más nueva de Egaku, se abre en **solo lectura** y aparece un aviso.

Después de guardar, el nombre de la barra pasa a ser el del archivo y el sello se muestra relleno:

| Antes de guardar | Después de guardar |
|---|---|
| ![Sello con contorno](img/11a-sin-guardar.png) | ![Sello relleno y nombre del archivo](img/11b-guardado.png) |

1. El **sello** relleno significa que no hay cambios pendientes.
2. **Guardar** no muestra un aviso: confirma el cambio de nombre y de sello.

## 7. Exportar

Pulsa **Exportar** y elige un formato:

![Menú Exportar](img/12-exportar.png)

1. **Markdown:** un archivo `.md` y una carpeta `assets/` con las imágenes, los diagramas y los gráficos (en SVG).
2. **PDF:** todo el documento en páginas A4, con texto seleccionable.
3. **Imagen (PNG):** todo el documento como una sola imagen larga.

Se abre el diálogo del sistema para elegir el nombre y la carpeta. Si lo cancelas, no se crea nada. Al terminar aparece un aviso con la ruta:

![Aviso de exportación](img/13-aviso-exportado.png)

1. El aviso se cierra con **Cerrar**.

Las exportaciones siempre usan la apariencia clara, aunque estés en modo oscuro.

## 8. Ajustes: idioma y tema

Pulsa **Ajustes**:

![Menú Ajustes](img/14-ajustes.png)

1. **Idioma:** Idioma del sistema, Español o English.
2. **Apariencia:** Igual que el sistema, Claro u Oscuro.

La elección se recuerda la próxima vez que abras Egaku. Con «del sistema» o «igual que el sistema» Egaku sigue la configuración de tu equipo.

![Egaku con el tema oscuro](img/15-tema-oscuro.png)

En el tema oscuro, los diagramas y los gráficos siguen sobre fondo blanco para que se vean igual que en las exportaciones.

## 9. Atajos de teclado

| Acción | Atajo |
|---|---|
| Nuevo, Abrir, Guardar, Guardar como | Ctrl+N, Ctrl+O, Ctrl+S, Ctrl+Mayús+S |
| Deshacer, rehacer | Ctrl+Z, Ctrl+Mayús+Z |
| Negrita, cursiva, subrayado | Ctrl+B, Ctrl+I, Ctrl+U |
| Herramientas del diagrama | V, R, O, D, T, L |
| Agrupar, desagrupar | Ctrl+G, Ctrl+Mayús+G |
| Copiar, cortar, pegar, duplicar | Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D |
| Eliminar | Supr |
| Mover la selección | Flechas (con Mayús, 10 px) |
| Zoom, desplazamiento | Ctrl+rueda, rueda o Espacio y arrastrar |
