# NetPort Doku – Manual

NetPort Doku records the network connections of a plant: which devices there are, which addresses they have and who talks to whom on which port. From this it creates an overview drawing, a firewall rule list and documentation to print or save as PDF.

The program is **a single HTML file** (`netport-doku.html`). It runs in the browser with a double-click, without installation and without internet. No data is sent anywhere; everything stays on your computer.

> Chrome or Edge are recommended. Firefox works too, but always saves as a download (see “Saving and opening”).

## Quick start

1. Open `netport-doku.html` with a double-click.
2. Enter **Plant**, **Customer**, **Editor** and **Date** at the top.
3. In the **Device library** on the left, click a type (e.g. “Server”) or drag it onto the sheet. The device appears on the sheet and in the device list.
4. Double-click the device and enter IP address, subnet mask and zone.
5. Drag from the **circle on the right of the device** to another device, tick the ports in the dialog and enter a **purpose** (e.g. “Remote access”).
6. **Arrange** → “Data flow left → right” tidies everything up.
7. **Check** shows duplicate addresses and missing details.
8. **Save** (Ctrl+S) stores the plant as a file `*.netport.json`.
9. **Export** creates an Excel workbook, CSV, PNG or the print views.

## The user interface

- **Header:** fields for plant, customer, editor and date; next to them the buttons New, Open (with ▾ for recently opened files), Save, Save as …, Import, Library, Arrange, Check and Export, then ↶/↷ (undo/redo), ◐ (light/dark), DE/EN (language) and **?** (this manual). On the far right are the file name of the plant and the program version.
- **Sidebar:** at the top the **Device library** (the device types), below it the **Devices** of the plant. ⇤ hides the sidebar and gives the room to the sheet; a narrow strip remains at the edge and opens the sidebar when you point at it. 📌 pins it again.
- **Sheet:** the drawing with devices and arrows. At the bottom left is the legend of purposes, at the bottom right the zoom bar.
- **Tables below the sheet:** the tabs **Connections** (one row per connection), **Devices** (all devices for direct editing) and **Networks**.
- **Messages** appear briefly at the bottom centre: blue for information, red for errors.

### Language

The **DE/EN** button switches between German and English. “Automatic” follows the language of the browser. The change applies to the user interface, Excel, CSV, print and this manual; the page reloads briefly and your work is kept. The plant file has no language: colleagues can open the same file in German or English. Your own texts (names, purposes, comments, device types) are not translated.

## Devices

### Creating

- **Click** a type in the device library: the device is created and selected. A second device of the same type is automatically called “Server 2”.
- **Drag** a type onto the sheet: the device lands where you drop it.
- In the **Devices** tab below: choose a type and click “Add device”.

A new device takes over the ports and the symbol of its type.

### Editing

Double-click the device (sheet or list) or click ✎ to open the **device dialog**:

- **Name** and **Type**.
- **Host name:** the name of the device in the network, e.g. `srv01` or `srv01.company.local`. It appears on the sheet, in the exports and in the printed rule list.
- **IP**, **Subnet mask** and **Gateway**. The mask may be entered as `/24`, `24` or `255.255.255.0`; the other notation and the network address are shown below. If the gateway is not in the network, a warning appears.
- **IP via DHCP:** tick this if the device gets its address from the DHCP server. The sheet and the lists then show “DHCP”. If the server always hands out the same address (reservation), enter it as well: “192.168.1.50/24 (DHCP)”. Without a fixed address, enter a host name so that the firewall rule has a target.
- **Zone** (e.g. “Office LAN”, “Machine network”). Zones already in use are suggested.
- **Symbol:** one of the 22 built-in symbols (among others server, PLC / controller, operator panel, machine, router, switch, firewall, remote access / VPN, camera, industrial robot, NAS, UPS, printer, Wi-Fi access point, barcode/RFID reader, drive / inverter) or an **own image** (PNG/JPG is reduced to 64 px, SVG up to 100 KB). Own images are added to the library and can then be chosen for every device.
- **Inbound ports:** ports other devices access (e.g. 3389 RDP, 102 S7). If you leave the label empty, the program fills in well-known services.
- **Outbound ports:** connections the device opens itself (e.g. 443 to an update server). They are suggested as well when you connect devices.
- **Comment:** free text; on request also shown in the box on the sheet (see “Appearance”).
- **Save as device type** adds ports and symbol to the device library as a type. If the type already exists, you are asked first.

In the device list on the left: **double-click the name** to rename directly (Enter accepts, Esc cancels), ⧉ duplicates, × deletes.

### Several interfaces

If a device has several network interfaces (e.g. X1 = office LAN, X2 = robot network, X3 = fieldbus), **+ Interface** in the device dialog adds a block for each one: name, IP, DHCP, mask, gateway, zone as well as inbound and outbound ports. The host name applies to the whole device.

- On the sheet the box shows a line per interface, e.g. “X2 192.168.125.2/24”. Arrows attach to the line of their interface.
- If an interface is removed, its connections move to a remaining one; the dialog tells you beforehand which.
- Device types can have several interfaces too (with ports, without IP).

### Device table

The **Devices** tab below the sheet shows all devices as a table. Name, type, host name, IP, DHCP, zone and comment can be changed directly; Tab moves to the next field. Fields with a small arrow (type, zone, port, purpose) open a list of all existing values when clicked, even if the field is already filled in. While you type, matching values move to the top; ↑ ↓ and Enter select without the mouse. Free text is always possible; a new value can then be selected in the other fields as well. Click a column header to sort. Each row has ✎, ⧉ and ×. Devices with several interfaces are edited in the device dialog.

## Networks

The **Networks** tab below the sheet manages the networks of the plant, e.g. server, production and a local Profinet for each machine. Networks are optional: without them the program works with the details at each interface.

### Creating and assigning networks

- **+ Network:** enter name and range (e.g. `10.10.20.0/24`), then gateway, VLAN and zone if you like.
- **Suggest from existing addresses …** detects networks from IP, subnet mask and zone of the devices. In the dialog you can tick them, rename them and mark them as local.
- **Assigning:** choose the **Network** field for each interface in the device dialog; for devices with one interface also in the device table.

The network takes precedence: mask and zone come from it and are only displayed at the interface. If the network has no zone, the zone can be entered at the interface. The gateway is filled in and may differ. If the gateway of the network changes, all interfaces that still had the old one change too. When a network is deleted, mask, gateway and zone stay at the interfaces.

### Local machine networks and NAT

The **Local** tick marks a network inside a machine. Several local networks may have the same range and the same IPs. **Behind** names the regular network from which the machine can be reached via **1:1 NAT**, e.g. for remote access.

**NAT addresses** lists every interface in such a network. Enter the **External IP** under which it can be reached. It also appears on the sheet and in the device dialog. An empty field means: not reachable from outside.

Example: the PLC has X1 `10.10.20.11` in the network “Prod” and X2 `192.168.0.1` in the local network “Machine 1” with external IP `10.10.20.150`. The control computer talks to X1, remote access to X2. For remote access, the rule list shows `10.10.20.150` as destination.

NAT only applies to access from outside to the machine. Port forwarding (one external IP for several devices) is not covered.

### Duplicating a machine

Select all devices of a local network, including the NAT router, and press **Ctrl+D**. The copy gets a local network of its own (“Machine 2”) and keeps the internal IPs. Addresses in the regular network and external IPs that are already in use stay empty; enter them afterwards under “NAT addresses” and at the device. If only part of the machine is selected, the copy stays in the same network and its IPs already in use are empty.

> Versions older than 0.15 open a plant with networks but do not know them. If they save the file, networks and external IPs are lost.

## Connections

### Creating

- **On the sheet:** drag from the **circle on the right of the source device** to the destination. A dashed preview line appears, then the dialog “Source → Destination”. It lists the inbound ports of the destination and the outbound ports of the source to tick; further ports can be entered below.
- **In the table:** in the **Connections** tab enter source, destination, port, protocol, purpose and comment and click “Add”. The port field suggests matching ports.

If a device has several interfaces, the dialog also selects the interface: the strip where you released the mouse, otherwise a suggestion based on port and network.

A connection that already exists is not created twice; the program tells you.

### Purposes and colours

Every connection can have a **purpose** (e.g. “Remote access”, “Backup”, “Production”). Purposes already in use are suggested; free text is always possible.

Each purpose gets its own colour. The legend at the bottom left of the sheet shows them; click a colour field to change it. If an arrow has ports with different purposes, the line is grey and each port number has its own colour.

### Editing and moving

- Double-click an arrow to open the connection dialog.
- If an arrow has several ports, clicking a **port number** selects exactly that connection; double-clicking it opens its dialog.
- Point at a port number to see service, direction, purpose and comment.
- A selected arrow shows a **handle** at its tip. Drag it to another device (or one of its interfaces) to move all connections of the arrow there.

### Connection table

In the **Connections** tab all fields can be changed directly. Click a column header to sort (▲/▼). A changed row only jumps to its new place when you leave the field, so the cursor is not lost. Clicking a row marks the matching arrow on the sheet and vice versa.

## Checking the plant

The **Check** button searches the plant for mistakes that would otherwise go unnoticed into the firewall rule list. Click an entry to jump to the device or connection.

| Group | What is reported |
|---|---|
| Errors | IP assigned more than once, invalid IP, network or broadcast address used as IP, gateway outside the network, duplicate device or host names, invalid host name; with networks: IP or external IP not in the network, external IP used twice, regular networks overlap |
| Warnings | connection without purpose, connected device without IP, DHCP without host name, destination in another network but source has no gateway; with networks: access from outside without external IP, connection to the outside from a local interface |
| Notes | device without connection, missing subnet mask, same IP in different zones, “DHCP” written in the IP field, IP equal to the gateway |

The same IP in different zones is only a note, because identical machine cells behind NAT often use the same addresses. If the machine networks are set up as local networks (see “Networks”), the note disappears as well. The check changes nothing.

## Selecting, copying, undo

- **Select:** click a device, arrow or table row. Click an empty area to clear the selection.
- **Several devices:** Ctrl+click (sheet or list), Shift+drag on an empty area (frame) or Ctrl+A for all. Selected devices can be moved and deleted together.
- **Delete:** Del deletes the selection; the connections of deleted devices disappear too.
- **Copy and paste:** Ctrl+C copies the selected devices with their connections, Ctrl+V pastes them – in the same plant, in another plant and even in another browser window or browser (via the clipboard of the computer).
- **Duplicate:** Ctrl+D or ⧉ doubles the selection in one step.

When pasting:

- Connections between the copied devices always come along.
- Connections to other devices attach to the same device in the same plant, or to a device of the same name in another plant. If there is none, they are left out; the message states how many.
- Names already in use are numbered (“Robot 2”); IP addresses and host names already in use are left empty.
- Pasted into Excel, the copy becomes a table with name, type, host name, interface, IP, zone and comment.

**Undo/redo:** Ctrl+Z and Ctrl+Y (or ↶/↷). This works for almost everything: devices, connections, moving, arranging, importing, colours and the header fields.

## Arranging and appearance

### Arrange

The **Arrange** menu places all devices automatically. Ctrl+Z restores the previous arrangement.

| Arrangement | Effect |
|---|---|
| Data flow left → right | sources on the left, destinations on the right; good for most plants |
| Data flow top → bottom | the same from top to bottom |
| Columns per group | one column per zone or purpose |
| Grid (by type) | regular grid, sorted by device type |
| Circle | all devices in a circle |

With **Groups by zone** or **Groups by purpose**, related devices stand together. A device belongs to the purpose most of its connections have. **No groups** switches this off.

**Group settings …** defines:

- the order of the groups (top to bottom in the dialog = top to bottom or left to right on the sheet),
- the distance between groups and the distance device – frame,
- whether a labelled **frame around each group** is drawn (also in PNG and print).

Grouping and order are saved with the plant.

### Connection lines

**Arrange → Connection lines …** contains everything about the arrows. The sheet shows every change at once; Cancel restores the previous state.

- **Line style:** straight, right-angled (avoids other devices), right-angled with rounded corners (radius 2–40 px) or curved.
- **Distance of the bend from the device:** how far a line runs straight before it bends (12–80 px, default 24).
- **Fan out arrows sharing a lane:** parallel right-angled lines run next to each other instead of on top of each other.
- **Arrows in on the left, out on the right:** for all devices.
- **Line width:** thin, normal or bold.

### Appearance

**Arrange → Appearance …** sets the width of the device frames and shows the **comment** of each device in its box (at most three lines, the rest as a tooltip). The boxes become taller; it is best to arrange again afterwards.

All settings for lines and appearance apply to the plant, are saved with it and also affect PNG and print.

### View, zoom, light/dark

- The **mouse wheel** zooms at the pointer; **dragging an empty area** moves the sheet.
- The **zoom bar** at the bottom right: −, percentage (click = back to 100 %), +, fit.
- **Arrange → Fit view** shows all devices.
- **◐** switches between light, dark and “Like the system”. Print and PNG are always light.

### Using your fingers

On tablets and touch laptops: drag as with the mouse, two fingers zoom, double tap edits. Device types are created with a tap (dragging from the library does not work with a finger).

## Saving and opening

A plant is saved as a file `Name.netport.json`. Older files `*.netzplan.json` can still be opened.

- **Save** (Ctrl+S) and **Save as …** (Ctrl+Shift+S).
- In **Chrome and Edge**, “Save as …” opens the file dialog of the system. After that, and after “Open”, “Save” writes directly to the same file again.
- In **Firefox**, or if the page is opened in Chrome/Edge via `http://` instead of locally or via `https://`, saving is a **download**. “Save as …” then only asks for the file name.
- **Recently opened:** the **▾** next to “Open” lists the last five files. The browser remembers only where the file is, not its content, so you always get the current version from the disk. The browser may ask for permission first. If the file was moved or deleted, the entry disappears. This works in Chrome and Edge, locally or via `https://`. “Clear list” removes all entries.
- The file name is shown at the top right.
- If the program knows the folder of the plant, import, export, templates and library open their dialog there too; otherwise exports go to the download folder.
- **New** starts an empty plant, **Open** loads a file. If there are unsaved changes, the program asks first.
- **Emergency copy:** unsaved work stays in the browser and is offered for recovery at the next start. Every tab has its own copy. If the browser storage is full or blocked, a message appears; then save regularly.

> Plant files contain addresses and names of real plants. They do not belong in public places.

## Import

**Import → Import from Excel (.xlsx) or CSV …** reads a **firewall rule list** and/or a **device list**.

### With the Excel template: device data only once

The easiest way is **Import → Template: Excel workbook with both lists**:

1. In the first sheet **Devices**, enter each device once: name, type, host name, interface, IP, DHCP, subnet mask, gateway, zone, ports. A device with several interfaces gets one row per interface with the same name.
2. In the sheet **Rules**, choose only **Source** and **Destination** from the drop-down list for each connection (it shows the names of the device list), plus port, protocol and purpose. Enter the interface only if the device has several; empty means the first one.
3. Read the workbook with **Import**.

If a workbook contains a device list, it **takes precedence**: IP, DHCP, mask, gateway, zone, type and host name come only from it. The corresponding columns in the sheet “Rules” are ignored. A name that is not in the device list is still allowed (Excel only warns); the device is then created without further data.

### General

- An Excel workbook may contain both lists on separate sheets; other sheets are ignored.
- For CSV, the separator (`;` `,` tab) and the character set (UTF-8 or Windows) are recognised automatically.
- The lists are recognised by their column headers, in **German or English**, regardless of the language of the program.
- In the **DHCP** column, “yes” means DHCP and “no” a fixed address. “DHCP” in the IP column works too.
- Devices are matched by **name**. New devices appear below the existing ones; “Arrange” helps afterwards.
- Rows with the same device name and different **interfaces** become one device with several interfaces.
- A sheet **Networks** (from the Excel export) is read as well; devices find their network by name. The sheet “NAT list” is ignored; the external IP comes from the device list.
- Duplicate connections are skipped, faulty rows are reported with sheet and row number.
- Ctrl+Z undoes the whole import in one step.

Empty **templates** are in the same menu: an Excel workbook with both lists or one CSV each.

## Export and print

| Menu item | Result |
|---|---|
| Excel workbook (.xlsx) | sheets “Rules” and “Devices”; in the rules, formulas take type, host name, IP, DHCP, mask, gateway and zone from the device list, source and destination are drop-down lists; with networks also “Networks” and “NAT list” |
| Firewall rule list as CSV | one row per connection with source and destination (type, host name, interface, IP, DHCP, mask, gateway, zone), port, protocol, service, purpose, comment |
| Device list as CSV | one row per interface with all details; also devices without a connection |
| NAT list as CSV | only with local networks: one row per external IP with machine, device, interface, external and internal IP, for setting up the NAT routers |
| Drawing as PNG | the sheet as an image, with the legend of purposes |
| Print/PDF: overview | the drawing on one page |
| Print/PDF: firewall rule list | the table, compact for A4 landscape; the host name is next to the IP |
| Print/PDF: documentation | drawing and table together |

If the plant has networks, the firewall rule list starts with **Network path** (“Server → Prod”; “internal” normally does not pass the firewall) and **Destination IP for rule**. This is the address that belongs in the firewall, so with NAT the external IP. The columns Source IP and Destination IP still show the address at the device. “NAT IP missing” means that the external IP has not been entered yet.

The Excel workbook can be edited in Excel and imported again. An IP is changed only in the **device list**; the rules show the new address at once.

In English, CSV files use a comma as separator, in German a semicolon. If Excel puts everything into one column, use the Excel workbook instead.

For a **PDF**, choose “Save as PDF” or “Microsoft Print to PDF” in the print dialog. The header and footer of the browser are switched off, and the plant name is suggested as the file name.

> If an export file is still open in Excel, it cannot be overwritten. The program tells you; close Excel and export again.

## Library

The **Library** contains the device types and your own images. It is stored in the browser and applies to all plants.

- **Save library …** writes it to a file, as a backup, for another computer or for colleagues.
- **Merge library …** combines such a file with your own. Identical entries are skipped; a different type with the same name is then called “Name (2)”.
- **Replace library …** exchanges your own library for the file. This also works with an `AutoRules.json` from PortCheck.
- **Add images from this plant** takes the own images of an open plant into the library.
- **Manage images …** renames and deletes images. Devices using a deleted image keep it.
- **Restore default device types** resets the types to the built-in default. Own images stay, existing devices keep their ports.

In the device library itself: **+ Type** creates a type, ✎ edits, ⧉ copies (“Name (copy)”), × deletes. Point at a type to see its ports.

> “Restore default device types” replaces your own types. Save the library first. If the browser storage runs low, the program tells you; then save the library as a file.

The built-in default contains general types: server, PLC, PLC with web server, router, operator panel, webcam, database, PC / operator and external/Internet. Types already stored in your library keep their names when you change the language.

## Keyboard shortcuts

| Key | Effect |
|---|---|
| Ctrl+S | Save |
| Ctrl+Shift+S | Save as … |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Ctrl+A | select all devices |
| Ctrl+click | add a device to the selection or remove it |
| Shift+drag | draw a frame around several devices |
| Ctrl+C / Ctrl+V | copy / paste devices with connections |
| Ctrl+D | duplicate selection |
| Del | delete selection |
| Double-click | edit device or connection |
| F1 | this manual |
| Esc | close dialog |

Ctrl+Z, Ctrl+A, Ctrl+D and Del have no effect while the cursor is in an input field; the normal text keys apply there.

## Questions and problems

**“Save as …” does not show a folder dialog.**
The system dialog exists only in Chrome and Edge, and only if the file is opened locally (double-click) or via `https://`. Otherwise it is saved as a download.

**The ▾ next to “Open” shows no files.**
The list starts empty and fills when you open or save files. In Firefox and via `http://` it is not available.

**Connections are missing after pasting.**
Connections to devices outside the copy need a device with exactly the same name in the target plant. If it is missing, the connection is left out; the message states how many.

**Pasted devices have no IP address.**
The address was already used in the plant and was left empty so that no duplicates arise. The same applies to host names.

**An export cannot be written.**
Usually the file is still open in Excel. Close Excel and export again.

**The library is empty on another computer.**
The library is stored in the browser. Use “Save library …” on the old computer and “Merge library …” on the new one.

**Which version do I have?**
At the top right of the header; point at it to see commit and date as well.
