# Shape libraries and relationship ends

Objective: a much more complete UML and infrastructure catalog (network, firewall, cloud) and relationship end markers including crow's foot (many-to-many). Branch `feat/shape-libraries` (worktree `../egaku-worktrees/connector-flow`, based on `feat/connector-flow`). Delivery: local work-unit commits, fast-forward to master after the usability agent finishes. Runner: `pnpm test` (vitest), `npx tsc --noEmit -p .`.

## Specs

- S1. "siento que estamos muy cortos de figuras uml y de infraestructura podemos ir agregando mas cosas" — the UML library gains the common figures for class, use case, activity, state, sequence, component and deployment diagrams.
- S2. "el tipo de terminación para las relaciones no tenemos forma de agregar la punta de muchos a muchos" — connector ends gain entity-relationship crow's foot markers (one, only one, zero or one, many, one or many, zero or many) and the UML ends (hollow triangle, filled diamond, hollow diamond). Assumption: an entity-relationship library (entity, weak entity, relationship, attribute, ...) belongs here too, since crow's foot ends are used with it.
- S3. "en el de infraestructura falta agregar cosas como firewall conceptos de redes, cloud de modo que este muy completo" — infrastructure gains more devices, and new Network and Cloud libraries cover firewall, router, switch, load balancer, VPN, DNS, subnets and zones, VMs, containers, functions, storage, queues, CDN, API gateway, identity, monitoring, and so on. Generic drawings only: no vendor logos or brand names.
- S4. Every new shape and end has English and Spanish labels and descriptions, is searchable, renders in exports, and is documented in docs/shapes.md and docs/file-format.md.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S4 | inline (prep: one file per library, shape messages area) | done | 4b0b658, fd51bee |
| T2 | S2 | delegated writer A (parallel) | done | see log |
| T3 | S1, S2 (ER library), S4 | delegated writer B (parallel) | done | see log |
| T4 | S3, S4 | delegated writer C (parallel) | done | see log |
| T5 | S4 | inline (docs/shapes.md sections, seam check, screenshots) | done | see log |

Route evidence: T2-T4 are independent units with disjoint files after T1, each several hundred lines, launched together.

## Log

- L1 (2026-12-22, user): "otra cosas siento qeu estamos muy cortos de figurtas uml y de infrastrucuctra pdomaos ir agreagasmo asm coasas admas el tipod e terminaciona para las resacioenbs no tneosmos foram de agregar la punta de muchos a muchos de muchso amuchaos, en el de infrastrucutra falta agregas cosas como firewall consepts de redes, cloud de modo que este muy completo,"
- L2: Writers A, B, C done. A: 10 ends (UML triangleOpen, diamond, diamondOpen; crow's foot one, onlyOne, zeroOrOne, many, oneOrMany, zeroOrMany), RED observed. B: 19 UML + 10 ER shapes. C: 14 infra + 19 network + 26 cloud shapes. Previews reviewed by the parent.
- L3: Parent added `container` shapes (zones, swimlane, fragment, system boundary): no default fill and border-only hit; generic shape tests cover every shape. Seam check: `pnpm test` 1020 passed, `tsc` clean.
- L4 (2026-12-22, user): "con el repo publicado los nuevos cambios los integras como prs de develop a main"
