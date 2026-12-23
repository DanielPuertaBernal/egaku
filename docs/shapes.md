# Shape libraries

Every shape element stores a library-qualified key in `shape`, such as `flow.decision`. The editor's library panel lists these shapes; click one to place it at the center of the view, or drag it onto the canvas. Press V, R, O, D, T, or L to pick the select, rectangle, ellipse, diamond, text, or line tool.

Editing shortcuts in the diagram editor: Ctrl+G groups the selection and Ctrl+Shift+G ungroups it (clicking a group member selects the whole group; double-click or Ctrl+click reaches one member). Ctrl+C, Ctrl+X, Ctrl+V and Ctrl+D copy, cut, paste and duplicate. A shape, text, or image shows a rotation handle above its box (hold Shift to snap to 15 degrees) and a Rotation field in the properties panel. Moving, resizing and drawing snap to an 8 px grid (toggle it in the top bar) and to the edges and centers of other elements; hold Alt to work without snapping.

A key the app does not know (for example one from a newer version) is drawn as a dashed box labeled with the key. The element and its text are kept, and saved again unchanged.

Icons and figures (the actor, interface, and infrastructure shapes) keep a label strip along the bottom of their box. Their drawing fills the rest.

## Basic

General-purpose shapes. The first three are the original v1 shapes and render exactly as before.

| Key | Name | Description |
|---|---|---|
| `basic.rect` | Rectangle | A plain box. |
| `basic.roundRect` | Rounded rectangle | A box with rounded corners. |
| `basic.ellipse` | Ellipse | An ellipse, or a circle when width and height match. |
| `basic.diamond` | Diamond | A rhombus with its corners on the sides. |
| `basic.triangle` | Triangle | A triangle pointing up. |
| `basic.hexagon` | Hexagon | A six-sided shape with pointed left and right ends. |
| `basic.parallelogram` | Parallelogram | A box slanted to the right. |
| `basic.cylinder` | Cylinder | A can with an elliptical top. |
| `basic.cloud` | Cloud | A cloud outline. |

## Flowchart

Flowchart symbols.

| Key | Name | Description |
|---|---|---|
| `flow.process` | Process | A step or action. |
| `flow.decision` | Decision | A question with two or more ways out. |
| `flow.terminator` | Terminator | The start or end of a flow. |
| `flow.data` | Data | Input or output, drawn as a slanted box. |
| `flow.document` | Document | A document with a wavy bottom edge. |
| `flow.predefined` | Predefined process | A step defined elsewhere, with double side bars. |
| `flow.manualInput` | Manual input | Data typed in by a person, with a sloped top. |
| `flow.database` | Database | Stored data, drawn as a can. |
| `flow.connector` | Connector | A small circle that joins parts of a flow. |
| `flow.offPage` | Off-page connector | A link to the flow on another page. |

## UML

UML class, use-case and component diagrams.

| Key | Name | Description |
|---|---|---|
| `uml.class` | Class | A class box with name, attributes and methods compartments. |
| `uml.actor` | Actor | A person or system that uses the system, drawn as a stick figure. |
| `uml.note` | Note | A comment with a folded corner. |
| `uml.package` | Package | A folder-shaped group of elements. |
| `uml.component` | Component | A software component, marked with a small plug icon. |
| `uml.useCase` | Use case | One goal a user can reach, drawn as an ellipse. |
| `uml.interface` | Interface | A provided interface, drawn as a ball with a label. |

## Infrastructure

Simple infrastructure icons drawn for Egaku in one line style. They are not copies of any vendor's icons.

| Key | Name | Description |
|---|---|---|
| `infra.server` | Server | A rack server with status lights. |
| `infra.database` | Database | A database, drawn as a can with a ring. |
| `infra.cloud` | Cloud | A cloud service or the internet. |
| `infra.user` | User | A person, drawn as head and shoulders. |
| `infra.laptop` | Laptop | A laptop computer. |
| `infra.mobile` | Mobile | A phone or tablet. |
| `infra.globe` | Globe | The web, drawn as a globe with meridians. |
| `infra.queue` | Queue | A message queue, drawn as cells with an arrow. |
| `infra.lock` | Lock | A padlock for security and secrets. |

## The `uml.class` compartments

The text of a `uml.class` shape is split into compartments by lines that contain only `---`. The first compartment is the class name, centered. The next ones are the attributes and the methods, left-aligned. A divider is drawn between compartments.

```text
Account
---
- id: string
- balance: number
---
+ deposit(amount: number): void
+ close(): void
```

A line such as `a --- b` is ordinary text: only a line that is exactly `---` (spaces around it are ignored) splits. With no `---` line the shape is a plain box with centered text. A new class starts with three compartments.

## Connectors

A connector end is either free (`{ "point": [x, y] }`) or attached (`{ "elementId", "anchor" }`). The anchors are `top`, `right`, `bottom`, `left` (the middle of that side) and `auto` (the side that faces the other end). Anchors turn with the element's rotation, and attached ends follow their element when it moves or resizes. If the element is deleted, the end becomes a free point where it was.

With `"routing": "orthogonal"` the line leaves and enters attached sides at right angles. `waypoints` replace the automatic route: they are the bends of the elbow line, and the editor adds them when a segment is dragged. Clearing `waypoints` makes the route automatic again.

