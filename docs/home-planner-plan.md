# Prism home planner: build plan

Goal: turn Prism from a room decorator into a home planner. You import or draw your real home, add the garden, wiring and Wi-Fi, light it realistically, and walk through it.

## What already works

- **3,473 built-in 3D models**, 460 of them for outside, searchable by name and category. Admins can add their own on top.
- Photographed surfaces for floors, walls, roofs and paving, plus wall panels, tray ceilings and hidden light strips
- Rooms of any shape on up to 40 floors, with wall thickness, shared walls, stairs, and doors and windows in several styles
- Importing a home plan from a CAD drawing, a PDF, or a photo or scan
- Building parts: balconies, columns, ramps, canopies, pergolas, screens and solid blocks
- Nine roof choices with slope, overhang, covering and colour, for each room or the whole house
- Driveways, lawns, decks, pools, fences, gates and garden models that can be moved, turned and resized on the plan
- 3D view from inside, from outside or on foot at any time of day. Lamps light up at night and leaves move in the wind.
- Undo and redo for every change
- A shopping list with prices and a total, and plans to scale that print or save as a PDF
- Messages, change requests, private links, and an email when a design is ready
- Six example homes to start from: a modern house, a villa, a cottage, a cabin, an apartment building and six show rooms

The sun follows a typical day, not yet your location or the direction your house faces.

The library takes about 1.1 GB in `public/library`, with 233 MB of that for sharper copies used on 4K screens. If that is too much for the hosting plan, move the `models` folders to Firebase Storage and change the addresses in `src/lib/library.ts` and `src/lib/fine-models.ts`.

## Progress

| Stage | State |
|---|---|
| 1. Walls of any shape | Done, except saving large homes outside Firestore |
| 2. Walk mode | Walking, stairs and the lift are done. Building while walking is not. |
| 3. Import your home plan | Done |
| 4. Sun, bulbs and lampshades | Time of day and lamps are done. Real sun position and photo mode are not. |
| 5. Garden | Mostly done. Slopes, plant growth and a sunlight map are not. |
| 6. Wi-Fi coverage | Not started |
| 7. Wiring | Not started |
| 8. Finishing features | Shopping list, PDF and comments are done |

## Stages

Each stage ends with something you can use. Sizes are relative to each other.

### 1. Walls of any shape (done)
- Ready-made L, T, U and cut-corner rooms, or a shape drawn corner by corner, with walls at any angle.
- Exact lengths, snapping, and undo and redo.
- Rooms side by side share a wall, whatever their shape. Doors, windows and openings belong to a wall.
- Existing designs open unchanged.
- **Still open:** a very large home may not fit in one Firestore document (1 MiB limit). Its plan data would have to move to Firebase Storage.

### 2. Walk mode (mostly done)
- First-person view at eye height, with W A S D and mouse, or touch controls on phones.
- Walls are solid, doorways can be walked through, and stairs and lifts work.
- **Still open:** Minecraft-style building: point at a spot to place, move, rotate or remove furniture while walking.

**Done when:** you can walk through every room without passing through a wall, at a steady 60 frames per second on a typical laptop.

### 3. Import your home plan (done)
| Source | How it is read | Measured on our test plans |
|---|---|---|
| DXF (CAD file) | The lines, in the file's own units | Exact to the millimetre |
| PDF made by a drawing program | The lines, with the scale you give | Exact: 18 rooms on four plans |
| Scan | The dark walls, with one known length | Within 1 to 2 cm |
| Photo at an angle | Straightened with four corners you mark | Within 2 cm |

1. Choose the file. It is read on the device and never uploaded.
2. Give the scale or one known length, and check a second one.
3. The app finds rooms, doors and windows and shows them on top of the plan.
4. Rename rooms, leave some out, or draw a missing one.
5. Add them as this floor or a new one.

**No tool can promise real accuracy from an image alone.** Paper stretches, and homes are often not built exactly as drawn. The test plans were made for the tests, so a worn or handwritten plan will be less exact.

The readers are our own code in `src/lib/plan-import`, so there is no extra library to keep up to date. DWG files can't be read and need to be saved as DXF.

### 4. Sun, bulbs and lampshades (large)
- **Sun:** correct position for your location, compass direction, date and time, with a day slider.
- **Lamps:** brightness in lumens, colour in kelvin, beam angle, on/off switches and dimmers.
- **Lampshades:** material and shape change how much light passes through and its colour.
- **Two quality levels:** fast lighting while you walk, and a "Render photo" button that traces light rays for a realistic still image.

**About RTX:** websites can't use RTX ray-tracing hardware today. It is only [an open proposal](https://www.w3.org/groups/wg/gpu/activity/2026/) for WebGPU. Photo mode gives real ray-traced light using ordinary GPU computing: it takes time per image but works on any modern graphics card. Live RTX while walking would need a separate desktop app, for example in Unreal Engine.

**Done when:** sun angles match a published solar calculator within 1 degree, and photo mode handles sunlight, bulbs and shades.

### 5. Garden (medium)
- Plot boundary and gentle slopes. Lawn, paving, fences, walls, pools and sheds already exist.
- Plants and trees with adult size, growth over the years and seasons.
- A sunlight map showing hours of sun for each part of the garden, using the stage 4 sun.

**Done when:** you can walk from the house into the garden, and the sunlight map matches the shadows.

### 6. Wi-Fi coverage (medium)
- Place routers, access points and mesh units, and choose Wi-Fi 4, 5, 6, 6E or 7 and the band (2.4, 5 or 6 GHz).
- Signal loss is calculated from distance and from each wall and floor it crosses, using the [ITU-R P.2040](https://www.itu.int/rec/R-REC-P.2040-4-202509-I/en) material data.
- A heat map shows signal strength, likely speed and dead spots. A "best position" button suggests where to put the router.
- **Calibration:** enter readings from your phone in a few rooms and the map adjusts to your real home.

This is an estimate. Furniture, pipes, neighbours' networks and router antennas all change the result.

**Done when:** after calibration, the typical error is measured in at least one real home and shown in the app.

### 7. Wiring (large)
- Place sockets, switches, lights, network points and the consumer unit, and group them into circuits.
- Cable routes run along walls and ceilings, with total lengths and a materials list.
- Warnings for overloaded circuits, long cable runs and unsafe positions, based on one country's rules.
- Switches control the stage 4 lamps, and network cables link the stage 6 access points.

**This is a planning aid.** A qualified electrician must check it before any work is done, and the app will say so on every export.

**Done when:** loads and cable lengths match hand-worked examples, reviewed by an electrician.

### 8. Finishing features
Done: shopping list and total cost, PDF plan with dimensions, comments between customer and designer.

Next, in the order I'd build them:
1. Clearance warnings, such as doors that hit furniture
2. Plumbing and heating layout
3. Several people editing one plan at once
4. Export to DXF and IFC for architects
5. VR headset walkthrough

## Full list of features and interface upgrades

In order of impact within each group. Items covered by a stage above say so.

### Editor
1. Autosave, with earlier versions you can go back to
2. 2D plan and 3D view side by side, both live
3. Click furniture in 3D to select, move and turn it
4. Favourites and recently used items in the furniture library
5. Group and select several items
6. Snap furniture to walls and to other furniture
7. Drag doors, windows and gates along the wall on the plan
8. Zoom and pan on the plan, with a fit-to-screen button

Done: undo and redo, duplicate, walls of any shape, typed exact sizes.

### Materials and realism
1. Skirting boards, cornices and more wallpapers
2. Kitchen and bathroom units that join up along a wall by themselves
3. Real sun position for your address (stage 4)
4. Weather and seasons
5. Photo mode for realistic still images (stage 4)

### Interface
1. Loading placeholders in the shape of the content
2. Smooth transitions between pages and between 2D and 3D
3. Quick search to jump to any page, design or tool (Ctrl K)
4. A short guided first design for new users
5. Keyboard shortcut list, opened with ?
6. Light theme as well as dark

Done: one set of buttons, forms and dialogs on every page, pictures of each design on the dashboard, touch controls, helpful empty and error screens, sharp pictures on 4K screens.

### Sharing and business
1. Live cost total while designing
2. Saving your own designs as templates
3. Email notices for new messages and change requests
4. Online payment, once a payment provider is chosen

Done: shopping list, PDF with plans, sizes and prices, messages and change requests, private links, email when a design is ready, six example homes.

## Tools

| Need | Choice | Note |
|---|---|---|
| 3D | Three.js and React Three Fiber | Already in the project |
| Photo mode | `three-gpu-pathtracer` (MIT) | Needs Three.js 0.187; we have 0.182, so it needs an upgrade and a 3D recheck |
| Sun position | `suncalc` | Small, no server needed |
| Reading plans, collision | Our own code | Done, and covered by tests |
| Wi-Fi and wiring sums | Our own code | Tested against worked examples |

## Quality rules for every stage
- Calculations are tested against known answers before they reach the screen.
- Estimates are labelled as estimates.
- Every tool works with a keyboard, and viewing works on phones. Detailed drawing is designed for a tablet or larger.
- Home plans are private by default. They show where you live and how to get in.

## Decisions needed from you
1. **Which country?** This sets the electrical rules, voltage, plug types and Wi-Fi channels.
2. **Website or desktop app?** I recommend staying on the web, with photo mode for realistic light. Live RTX means a separate desktop app.
3. **Is this still for the coursework?** If a deadline applies, stop adding stages and check the app with a real Firebase project first.
