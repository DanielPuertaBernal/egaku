import { defineMessages } from "../core";

/** Messages for the error codes sent by the Rust core (src-tauri/src/session.rs). */
export const errors = defineMessages({
  en: {
    io: "The file could not be read or written: {detail}",
    zip: "The file is damaged or is not an Egaku document.",
    json: "Part of the document ({entry}) is damaged.",
    not_egaku: "This file is not an Egaku document.",
    missing_entry: "The document is incomplete: {entry} is missing.",
    unsupported_version: "This document uses format version {version}, which this version of Egaku cannot open.",
    unsupported_image: "This image type is not supported. Use PNG, JPEG, GIF, or WebP.",
    invalid_id: "The document contains an invalid name: {id}",
    too_large: "{entry} is too large to open. The file may be damaged.",
    unknown_session: "This document is no longer open. Open it again.",
    read_only: "This document was made with a newer version of Egaku and is read-only.",
    no_path: "Choose where to save the document.",
    invalid_request: "The request could not be completed: {detail}",
  },
  es: {
    io: "No se pudo leer o escribir el archivo: {detail}",
    zip: "El archivo está dañado o no es un documento de Egaku.",
    json: "Una parte del documento ({entry}) está dañada.",
    not_egaku: "Este archivo no es un documento de Egaku.",
    missing_entry: "El documento está incompleto: falta {entry}.",
    unsupported_version: "Este documento usa la versión {version} del formato, que esta versión de Egaku no puede abrir.",
    unsupported_image: "Este tipo de imagen no es compatible. Usa PNG, JPEG, GIF o WebP.",
    invalid_id: "El documento contiene un nombre no válido: {id}",
    too_large: "{entry} es demasiado grande para abrirlo. Puede que el archivo esté dañado.",
    unknown_session: "Este documento ya no está abierto. Ábrelo de nuevo.",
    read_only: "Este documento se hizo con una versión más reciente de Egaku y es de solo lectura.",
    no_path: "Elige dónde guardar el documento.",
    invalid_request: "No se pudo completar la solicitud: {detail}",
  },
});
