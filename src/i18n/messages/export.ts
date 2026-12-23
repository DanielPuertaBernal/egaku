import { defineMessages } from "../core";

/** UI text of the export area. Keys are camelCase; Spanish mirrors English exactly. */
export const exportMessages = defineMessages({
  en: {
    untitled: "Untitled",
    filterMarkdown: "Markdown",
    filterPdf: "PDF document",
    filterPng: "PNG image",
    diagramAlt: "Diagram",
    chartAlt: "Chart",
    imageUnavailable: "[Image not available]",
    diagramUnavailable: "[Diagram preview not available]",
    chartUnavailable: "[Chart not available]",
    sheetUnavailable: "[Table not available]",
    imageTooLarge: "The document is too large to render as an image",
  },
  es: {
    untitled: "Sin título",
    filterMarkdown: "Markdown",
    filterPdf: "Documento PDF",
    filterPng: "Imagen PNG",
    diagramAlt: "Diagrama",
    chartAlt: "Gráfico",
    imageUnavailable: "[Imagen no disponible]",
    diagramUnavailable: "[Vista previa del diagrama no disponible]",
    chartUnavailable: "[Gráfico no disponible]",
    sheetUnavailable: "[Tabla no disponible]",
    imageTooLarge: "El documento es demasiado grande para convertirlo en imagen",
  },
});
