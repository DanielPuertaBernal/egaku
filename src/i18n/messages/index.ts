// Every area's messages. Each area owns its own file.
import { app } from "./app";
import { canvas } from "./canvas";
import { chart } from "./chart";
import { errors } from "./errors";
import { exportMessages } from "./export";
import { settings } from "./settings";

export const catalog = { app, canvas, chart, errors, export: exportMessages, settings };

export type AppCatalog = typeof catalog;
