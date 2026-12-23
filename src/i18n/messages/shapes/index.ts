// Shape names, descriptions and library names, one file per library.
// Keys follow the stored shape key: `shape_flow_decision`, `shapeHint_flow_decision`.
import { defineMessages } from "../../core";
import { basic } from "./basic";
import { cloud } from "./cloud";
import { er } from "./er";
import { flow } from "./flow";
import { infra } from "./infra";
import { network } from "./network";
import { uml } from "./uml";

export const shapes = defineMessages({
  en: { ...basic.en, ...flow.en, ...uml.en, ...er.en, ...infra.en, ...network.en, ...cloud.en },
  es: { ...basic.es, ...flow.es, ...uml.es, ...er.es, ...infra.es, ...network.es, ...cloud.es },
});
