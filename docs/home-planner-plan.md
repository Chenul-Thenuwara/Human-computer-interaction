# Prism home planner: build plan

Goal: turn Prism from a room decorator into a home planner. You import or draw your real home, add the garden, wiring and Wi-Fi, light it realistically, and walk through it.

## What already works

- **3,473 built-in 3D models**, 460 of them for outside, searchable by name and category. Admins can add their own on top.
- Photographed surfaces for floors, walls, roofs and paving, plus wall panels, tray ceilings and hidden light strips
- Rectangular rooms on up to 40 floors, with wall thickness, shared walls, stairs, and doors and windows in several styles
- Building parts: balconies, columns, ramps, canopies, pergolas, screens and solid blocks
- Nine roof types with slope, overhang, covering and colour, for each room or the whole house
- Driveways, lawns, decks, pools, fences, gates and garden models that can be moved, turned and resized on the plan
- 3D view from inside, from outside or on foot at any time of day. Lamps light up at night and leaves move in the wind.
- Three example designs to start from: a modern house, an apartment building and six show rooms

The sun follows a typical day, not yet your location or the direction your house faces.

The models take about 815 MB in `public/library`. If that is too much for the hosting plan, move the `models` folder to Firebase Storage and change the address in `src/lib/library.ts`.

## The main decision: replace the room model first

Rooms are still separate rectangles, so L-shaped rooms and angled walls can't be drawn. A roof over the whole house covers a rectangle, not an L shape.

Every feature you asked for depends on real walls:

| Feature | What it needs from a wall |
|---|---|
| Plan import | Position, thickness, doors and windows |
| Walking | Something solid to stop you, and openings to pass through |
| Sun and lamps | Windows that let light in, walls that block it |
| Wiring | A surface to run cable along |
| Wi-Fi | Material and thickness, to work out signal loss |

So stage 1 is a shared building model. Building the other features on rectangles would mean building them twice.

## Stages

Each stage ends with something you can use. Sizes are relative to each other.

### 1. Building model and wall editor (large)
- Walls joined at corners, each with thickness, height and material. Rooms are found automatically from closed walls.
- Doors, windows and openings that belong to a wall.
- Type exact lengths, snap to corners and right angles, undo and redo.
- Existing designs convert automatically, and the originals are kept until the conversion is checked.
- Large homes won't fit in one Firestore document (1 MiB limit), so plan data moves to Firebase Storage.

**Done when:** you can draw an L-shaped, two-floor home, and every old design still opens and looks the same.

### 2. Walk mode (medium)
- First-person view at eye height, with W A S D and mouse, or touch controls on phones.
- Walls and furniture are solid, doors open, stairs work.
- Minecraft-style building: point at a spot to place, move, rotate or remove furniture while walking.

**Done when:** you can walk through every room without passing through a wall, at a steady 60 frames per second on a typical laptop.

### 3. Import your home plan (large)
| Source | Method | Expected result |
|---|---|---|
| DXF (CAD file) | Read the lines directly | As exact as the file |
| PDF made by CAD software | Read the vector lines, then set the scale | Close to the drawing |
| Scan or photo | Straighten, set the scale, detect walls, then you correct | Needs checking |

1. Upload the plan.
2. Mark one known length to set the scale, and a second to check it.
3. The app suggests walls, doors and windows, and highlights those it is unsure about.
4. You correct them on top of the original image.
5. An accuracy report compares the model with any other lengths you enter.

**No tool can promise real accuracy from an image alone.** Paper plans stretch, and homes are often not built exactly as drawn. The report shows the measured error instead of guessing.

**Done when:** on a set of test plans with known sizes, corrected walls are within 1% or 5 cm, whichever is larger.

Manual tracing over an uploaded image ships first, because it works for every plan. Automatic detection comes after. The [CubiCasa5K](https://arxiv.org/abs/1904.01920) research set has 5,000 labelled plans, but its licence must be checked before we use it.

### 4. Sun, bulbs and lampshades (large)
- **Sun:** correct position for your location, compass direction, date and time, with a day slider.
- **Lamps:** brightness in lumens, colour in kelvin, beam angle, on/off switches and dimmers.
- **Lampshades:** material and shape change how much light passes through and its colour.
- **Two quality levels:** fast lighting while you walk, and a "Render photo" button that traces light rays for a realistic still image.

**About RTX:** websites can't use RTX ray-tracing hardware today. It is only [an open proposal](https://www.w3.org/groups/wg/gpu/activity/2026/) for WebGPU. Photo mode gives real ray-traced light using ordinary GPU computing: it takes time per image but works on any modern graphics card. Live RTX while walking would need a separate desktop app, for example in Unreal Engine.

**Done when:** sun angles match a published solar calculator within 1 degree, and photo mode handles sunlight, bulbs and shades.

### 5. Garden (medium)
- Plot boundary, sheds, steps and gentle slopes. Lawn, paving, fences, walls and pools already exist.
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
In the order I'd build them:
1. Shopping list and total cost, using catalogue prices and stock
2. PDF plan with dimensions
3. Clearance warnings, such as doors that hit furniture
4. Plumbing and heating layout
5. Working on a plan together, with comments
6. Export to DXF and IFC for architects
7. VR headset walkthrough

## Full list of features and interface upgrades

In order of impact within each group. Items covered by a stage above say so.

### Editor
1. Undo and redo for every change
2. Autosave, with earlier versions you can go back to
3. 2D plan and 3D view side by side, both live
4. Click furniture in 3D to select, move and turn it
5. Favourites and recently used items in the furniture library
6. Copy, paste, duplicate, group and select several items
7. Measuring tool and typed exact sizes
8. Snap furniture to walls and to other furniture
9. Drag doors, windows and gates along the wall on the plan
10. Zoom and pan on the plan, with a fit-to-screen button
11. Any wall shape (stage 1)

### Materials and realism
1. Skirting boards, cornices and more wallpapers
2. Kitchen and bathroom units that join up along a wall by themselves
3. Real sun position for your address (stage 4)
4. Weather and seasons
5. Photo mode for realistic still images (stage 4)

### Interface
1. One set of buttons, forms, cards and dialogs on every page
2. Loading placeholders in the shape of the content
3. Smooth transitions between pages and between 2D and 3D
4. Quick search to jump to any page, design or tool (Ctrl K)
5. A short guided first design for new users
6. Keyboard shortcut list, opened with ?
7. Thumbnails of each design on the dashboard
8. Light theme as well as dark
9. Touch controls for the plan and 3D view on phones and tablets
10. Helpful empty and error screens everywhere

### Sharing and business
1. Live cost total while designing, and a shopping list
2. PDF with plan, sizes, pictures and prices
3. Comments and approval between customer and designer
4. More example rooms, and saving your own as templates
5. Email notices when a request changes
6. Online payment, once a payment provider is chosen

## Tools

| Need | Choice | Note |
|---|---|---|
| 3D | Three.js and React Three Fiber | Already in the project |
| Collision | `@react-three/rapier` | Works with our React and Three.js versions |
| Photo mode | `three-gpu-pathtracer` (MIT) | Needs Three.js 0.187; we have 0.182, so it needs an upgrade and a 3D recheck |
| Sun position | `suncalc` | Small, no server needed |
| Reading plans | `dxf-parser` (MIT), `pdfjs-dist` (Apache 2.0) | Runs in the browser, so plans stay private |
| Wi-Fi and wiring sums | Our own code | Tested against worked examples |

## Quality rules for every stage
- Calculations are tested against known answers before they reach the screen.
- Estimates are labelled as estimates.
- Every tool works with a keyboard, and viewing works on phones. Detailed drawing is designed for a tablet or larger.
- Home plans are private by default. They show where you live and how to get in.

## Decisions needed from you
1. **Which country?** This sets the electrical rules, voltage, plug types and Wi-Fi channels.
2. **What form is your home plan in?** A CAD file, PDF, scan or photo decides what to build first in stage 3.
3. **Website or desktop app?** I recommend staying on the web, with photo mode for realistic light. Live RTX means a separate desktop app.
4. **Is this still for the coursework?** If a deadline applies, stages 1 and 2 plus manual plan tracing make the strongest demo.
