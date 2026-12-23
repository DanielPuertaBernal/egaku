// Every area's messages. Each area owns its own file.
import { app } from "./app";
import { canvas } from "./canvas";
import { chart } from "./chart";
import { errors } from "./errors";
import { exportMessages } from "./export";
import { settings } from "./settings";
import { shapes } from "./shapes";
import { updates } from "./updates";

export const catalog = { app, canvas, chart, errors, export: exportMessages, settings, shapes, updates };

export type AppCatalog = typeof catalog;
