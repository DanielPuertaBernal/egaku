# Shape libraries

Every shape element stores a library-qualified key in `shape`, such as `flow.decision`. The editor's library panel lists these shapes; click one to place it at the center of the view, or drag it onto the canvas. Press V, R, O, D, T, or L to pick the select, rectangle, ellipse, diamond, text, or line tool.

Editing shortcuts in the diagram editor: Ctrl+G groups the selection and Ctrl+Shift+G ungroups it (clicking a group member selects the whole group; double-click or Ctrl+click reaches one member). Ctrl+C, Ctrl+X, Ctrl+V and Ctrl+D copy, cut, paste and duplicate. A shape, text, or image shows a rotation handle above its box (hold Shift to snap to 15 degrees) and a Rotation field in the properties panel. Moving, resizing and drawing snap to an 8 px grid (toggle it in the top bar) and to the edges and centers of other elements; hold Alt to work without snapping.

A key the app does not know (for example one from a newer version) is drawn as a dashed box labeled with the key. The element and its text are kept, and saved again unchanged.

Icons and figures (the actor, interface, infrastructure, network and cloud icons) keep a label strip along the bottom of their box. Their drawing fills the rest.

Containers (zones such as `network.subnet` or `cloud.vpc`, and the UML swimlane, fragment and system boundary) hold other shapes. They are placed without fill, and only their border and header band take clicks, so the shapes inside stay selectable.

Shapes and connectors can be solid, dashed, or dotted (`style.dash`). The line tool stays on after each line, so several shapes can be connected in a row; Esc ends it.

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

Figures for class, use case, activity, state, sequence, component and deployment diagrams. Text with `---` lines splits into compartments in the class-like boxes; filled looks (initial and final nodes, fork bar) are drawn with fine nested strokes.

| Key | Name | Description |
|---|---|---|
| `uml.class` | Class | A class box with name, attributes and methods compartments. |
| `uml.actor` | Actor | A person or system that uses the system, drawn as a stick figure. |
| `uml.note` | Note | A comment with a folded corner. |
| `uml.package` | Package | A folder-shaped group of elements. |
| `uml.component` | Component | A software component, marked with a small plug icon. |
| `uml.useCase` | Use case | One goal a user can reach, drawn as an ellipse. |
| `uml.interface` | Interface | A provided interface, drawn as a ball with a label. |
| `uml.interfaceClass` | Interface class | A class box marked «interface», with name and operations compartments. |
| `uml.enumeration` | Enumeration | A class box marked «enumeration», with one literal per line. |
| `uml.abstractClass` | Abstract class | A class box whose name is followed by {abstract}; italics are not available. |
| `uml.object` | Object | An instance box with a name: Class header and attribute values; underlining is not available. |
| `uml.initial` | Initial node | The start of an activity: a solid dot, drawn with nested rings. |
| `uml.final` | Final node | The end of an activity: a ring around a solid dot, drawn with nested rings. |
| `uml.action` | Action | One step of an activity, drawn as a rounded rectangle. |
| `uml.decision` | Decision | A branch or merge point of an activity, drawn as a small diamond. |
| `uml.forkJoin` | Fork or join | A thick bar that splits or joins parallel flows; rotate it for vertical flows. It looks solid because it is filled with fine strokes. |
| `uml.swimlane` | Swimlane | A lane that groups activities by who does them, with a header band for the name. |
| `uml.sendSignal` | Send signal | An action that sends a signal, drawn as a box with a pointed right end. |
| `uml.receiveSignal` | Receive signal | An action that waits for a signal, drawn as a box with a notch on the left. |
| `uml.state` | State | A state of an object, drawn as a rounded box with a name and an activities compartment. |
| `uml.lifeline` | Lifeline | A participant of a sequence diagram: a head box and a dashed vertical line below it. |
| `uml.activation` | Activation | A thin bar on a lifeline that shows when a participant is busy. |
| `uml.fragment` | Combined fragment | A frame around part of a sequence, with a pentagon tag for its operator such as alt, loop or opt. |
| `uml.systemBoundary` | System boundary | A large box that holds the use cases of one system, with its title at the top. |
| `uml.node` | Node | A machine or runtime environment, drawn as a 3D box. |
| `uml.artifact` | Artifact | A file or build output that is deployed, drawn as a page with a folded corner and a stereotype line. |

## Entity-relationship

Entities, relationships and attributes for data models; pair them with the crow's foot connector ends.

| Key | Name | Description |
|---|---|---|
| `er.entity` | Entity | A thing the model stores, drawn as a table with a header band and attribute rows. |
| `er.weakEntity` | Weak entity | An entity that depends on another one to be identified, drawn with a double border. |
| `er.relationship` | Relationship | How entities relate, drawn as a diamond. |
| `er.identifyingRelationship` | Identifying relationship | The relationship that identifies a weak entity, drawn as a double diamond. |
| `er.attribute` | Attribute | A property of an entity, drawn as an ellipse. |
| `er.keyAttribute` | Key attribute | An attribute that identifies the entity, drawn as an ellipse with a rule under the label (matched to the default 16 px text; text underline is not available). |
| `er.multivaluedAttribute` | Multivalued attribute | An attribute that can hold several values, drawn as a double ellipse. |
| `er.derivedAttribute` | Derived attribute | An attribute computed from others, drawn as an ellipse with a dashed inner ring (a dashed outline is not available per shape). |
| `er.table` | Table | A database table: a header band with the table name, then one row per column; mark keys with PK and FK. |
| `er.view` | View | A database view, drawn as a table with rounded corners and a view stereotype. |

## Infrastructure

Devices, data center equipment, people, places and services. Each icon keeps a label strip along the bottom of its box.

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
| `infra.desktop` | Desktop | A desktop computer with a monitor and stand. |
| `infra.tablet` | Tablet | A tablet held in landscape. |
| `infra.printer` | Printer | A printer with paper going in and out. |
| `infra.iotDevice` | IoT device | A small connected device, drawn as a chip with pins. |
| `infra.rack` | Rack | A server cabinet with stacked units. |
| `infra.dataCenter` | Data center | A building that houses rows of server racks. |
| `infra.storageArray` | Storage array | A NAS or SAN, drawn as stacked drive enclosures. |
| `infra.backup` | Backup | An archive box with a down arrow, for backups and archives. |
| `infra.users` | Users | A group of people. |
| `infra.office` | Office | An office building with rows of windows. |
| `infra.mail` | Mail | An email message or mail server, drawn as an envelope. |
| `infra.webBrowser` | Web browser | A browser window with an address bar. |
| `infra.application` | Application | An application window with a sidebar and content. |
| `infra.api` | API | An API, drawn as curly braces inside a box. |

## Network

Security appliances, routing and switching gear, edge services, links and network zones. The zones are containers: a label in the top band, and only the border and the top band are clickable, so shapes placed inside stay selectable.

| Key | Name | Description |
|---|---|---|
| `network.firewall` | Firewall | A firewall, drawn as a brick wall. |
| `network.waf` | Web application firewall | A shield with bricks that filters web traffic. |
| `network.idsIps` | IDS/IPS | Intrusion detection or prevention, drawn as a shield with an eye. |
| `network.router` | Router | A router, drawn as a circle with crossing arrows. |
| `network.switch` | Switch | A network switch, drawn as a box with opposed arrows. |
| `network.hub` | Hub | A hub, drawn as a center with spokes to its devices. |
| `network.loadBalancer` | Load balancer | One entry spreading traffic across several targets. |
| `network.wirelessAccessPoint` | Wireless access point | An access point radiating Wi-Fi waves. |
| `network.modem` | Modem | A modem with antennas and status lights. |
| `network.vpnGateway` | VPN gateway | A tunnel with a padlock, for encrypted links. |
| `network.proxy` | Proxy | A proxy standing between a client and a server. |
| `network.dns` | DNS | Name resolution, drawn as a directory that maps names to addresses. |
| `network.internet` | Internet | The internet, drawn as a cloud with a globe. |
| `network.cellTower` | Cell tower | A cellular tower radiating signal. |
| `network.satellite` | Satellite | A satellite with solar panels and signal. |
| `network.patchPanel` | Patch panel | A patch panel with two rows of ports and cables. |
| `network.subnet` | Subnet | A zone box for a subnet; the label sits in the top band. |
| `network.dmz` | DMZ | A zone box for a demilitarized zone between networks. |
| `network.vlan` | VLAN | A zone box for a virtual LAN. |

## Cloud

Generic cloud building blocks with no vendor logos: zones, compute, storage, data, integration, security and operations. The zones are containers: a label in the top band, and only the border and the top band are clickable, so shapes placed inside stay selectable.

| Key | Name | Description |
|---|---|---|
| `cloud.region` | Region | A zone box for a cloud region. |
| `cloud.availabilityZone` | Availability zone | A zone box for an isolated availability zone inside a region. |
| `cloud.vpc` | Virtual private cloud | A zone box for a virtual private network in the cloud. |
| `cloud.virtualMachine` | Virtual machine | A virtual machine, drawn as a cube in a box. |
| `cloud.container` | Container | A container, drawn as a corrugated shipping box. |
| `cloud.containerCluster` | Container cluster | An orchestrated cluster, drawn as a hexagon wheel. |
| `cloud.function` | Function | Serverless code, drawn with a lambda symbol. |
| `cloud.autoScaling` | Auto scaling | A group that grows and shrinks on demand, with arrows pointing out. |
| `cloud.objectStorage` | Object storage | Object storage, drawn as a bucket. |
| `cloud.blockStorage` | Block storage | Block storage, drawn as a disk drive. |
| `cloud.fileStorage` | File storage | A shared file system, drawn as a folder. |
| `cloud.managedDatabase` | Managed database | A database run by the provider, drawn as a can with a gear. |
| `cloud.cache` | Cache | An in-memory cache, drawn with a lightning bolt. |
| `cloud.dataWarehouse` | Data warehouse | Analytical storage, drawn as stacked discs. |
| `cloud.messageQueue` | Message queue | A queue of messages in transit, drawn as a pipe with an arrow. |
| `cloud.eventBus` | Event bus | A bus that connects event publishers and subscribers. |
| `cloud.stream` | Data stream | A continuous stream of records, drawn as flowing waves. |
| `cloud.apiGateway` | API gateway | A gateway where several calls enter and leave through one door. |
| `cloud.cdn` | CDN | A content delivery network, drawn as a globe with edge nodes. |
| `cloud.identity` | Identity and access | Identity and access management, drawn as a badge. |
| `cloud.secrets` | Secrets vault | A vault for keys and secrets, drawn as a safe with a dial. |
| `cloud.monitoring` | Monitoring | Metrics and dashboards, drawn as a chart. |
| `cloud.logs` | Logs | Log files, drawn as a page of lines. |
| `cloud.cicd` | CI/CD pipeline | A build and deploy pipeline, drawn as linked stages. |
| `cloud.containerRegistry` | Container registry | A store of container images, drawn as stacked boxes. |
| `cloud.notification` | Notifications | Alerts and messages sent to people, drawn as a bell. |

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

## Connector ends

Each end of a connector (`startArrow` and `endArrow`) takes one of these values. Pick them in the Properties panel, under "Start arrowhead" and "End arrowhead". The ends are grouped there as General, UML and Entity-relationship.

| Value | Name | Meaning |
|---|---|---|
| `none` | None | Plain line end. |
| `arrow` | Arrow | Open arrowhead; a generic direction or flow. |
| `triangle` | Triangle | Filled triangle; a generic direction or flow. |
| `circle` | Circle | Filled dot. |
| `triangleOpen` | Hollow triangle | UML inheritance (generalization) and realization. |
| `diamond` | Filled diamond | UML composition. |
| `diamondOpen` | Hollow diamond | UML aggregation. |
| `one` | One | Crow's foot: a single bar, one. |
| `onlyOne` | Only one | Crow's foot: two bars, one and only one. |
| `zeroOrOne` | Zero or one | Crow's foot: a circle and a bar. |
| `many` | Many | Crow's foot: three prongs, many. |
| `oneOrMany` | One or many | Crow's foot: a bar and three prongs. |
| `zeroOrMany` | Zero or many | Crow's foot: a circle and three prongs. |

Markers point along the last segment of the connector, also on orthogonal routes, and scale with the line width. They are always solid, even when the line is dashed or dotted. Hollow markers are filled with white. A value this version does not know is drawn as `none`.
