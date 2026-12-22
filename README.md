<div align="center">

# Prism

**Design a home, furnish it, and walk through it before anything is built or bought.**

A home and interior design app that runs in the browser. Draw rooms on a 2D plan, choose from 3,473 built-in 3D models, and see the result from inside, from outside or on foot, at any time of day.

[![CI](https://github.com/Chenul-Thenuwara/Human-computer-interaction/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Chenul-Thenuwara/Human-computer-interaction/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![React 19](https://img.shields.io/badge/React-19-149eca)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178c6)
![Three.js](https://img.shields.io/badge/Three.js-0.182-black)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%C2%B7%20Firestore%20%C2%B7%20Storage-ffa000)

<img src="docs/screenshots/house-midday.webp" alt="A two-storey modern house with a garage, balcony, garden and street, shown at midday" width="100%">

</div>

> **About the pictures.** Every picture is a real screenshot of this app. The people, prices, requests and contact details in them are sample data, listed under [Sample data](#sample-data). The site photos are renders made in the app.

## Contents

- [About the project](#about-the-project)
- [Highlights](#highlights)
- [Screenshots](#screenshots)
- [Features in detail](#features-in-detail)
- [How to design a home](#how-to-design-a-home)
- [Built-in model library](#built-in-model-library)
- [Who can do what](#who-can-do-what)
- [Technology](#technology)
- [Architecture](#architecture)
- [Data model](#data-model)
- [Getting started](#getting-started)
- [Pages and API](#pages-and-api)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Security and privacy](#security-and-privacy)
- [User research](#user-research)
- [Limits and next steps](#limits-and-next-steps)
- [Troubleshooting](#troubleshooting)
- [Team](#team)
- [Credits and licences](#credits-and-licences)
- [Sample data](#sample-data)

## About the project

Prism began as a group project for **PUSL 3122: HCI, Computer Graphics and Visualization**, a University of Plymouth module. The brief was a tool for furniture shops: designers lay out a customer's room, and the customer sees it in 3D before buying.

**The problem.** Buying furniture is a guess. People measure a room, look at a product photo and hope the two fit together. In our survey of 76 people, 55.3% said they couldn't picture how furniture would look in their space.

**The answer.** Prism shows the room at its real size, with real furniture in it.

- **Customers** plan their own rooms, or send their room sizes to a designer.
- **Designers** receive requests, furnish the rooms and send back a 3D design.
- **Admins** manage the shop's furniture, the users and the text and photos on the site.

It has since grown from a room planner into a home designer, with several floors, roofs, gardens, outdoor models, and light that follows the time of day.

## Highlights

| | |
|---|---|
| **3,473 built-in 3D models** | 3,013 for inside and 460 for outside, in 73 categories, with search |
| **50 photographed surfaces** | Wood, tile, stone, brick, plaster, carpet, roofing, paving and grass |
| **2D plan and 3D view** | Edit on the plan, then look around in 3D |
| **Three ways to look** | Inside from above, outside, or walking at eye height |
| **Any time of day** | Sunrise, midday, sunset and starry night, with lamps that light up after dark |
| **Whole buildings** | Up to 40 floors, with stairs, balconies, columns and canopies |
| **Eight roof shapes** | Slope, overhang, covering, colour and edge railing, or no roof at all |
| **Gardens** | Driveways, lawns, pools, decks, ten kinds of fence, three kinds of gate, trees that move in the wind |
| **Shop workflow** | Requests, designer dashboard, stock, prices and alternatives for sold-out items |
| **Phone and desktop** | The same app on both, with touch controls |

## Screenshots

### Light through the day

The same house at four times of day. A slider covers every quarter of an hour in between.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/house-morning.webp" alt="The house in the morning" width="100%"><br><sub>Morning, 07:00</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/house-midday.webp" alt="The house at midday" width="100%"><br><sub>Midday, 12:00</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/house-evening.webp" alt="The house at sunset" width="100%"><br><sub>Evening, 17:45</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/house-night.webp" alt="The house at night with its lamps on" width="100%"><br><sub>Night, 22:00</sub></td>
</tr>
</table>

### Three ways to look

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screenshots/inside-ground-floor.webp" alt="Ground floor seen from above without its roof" width="100%"><br><sub>Inside: one floor from above</sub></td>
<td width="33%" valign="top"><img src="docs/screenshots/walk-kitchen.webp" alt="Kitchen and dining room at eye height" width="100%"><br><sub>Walk: at eye height</sub></td>
<td width="33%" valign="top"><img src="docs/screenshots/house-above.webp" alt="House and garden from outside" width="100%"><br><sub>Outside: the whole plot</sub></td>
</tr>
</table>

### Garden

<table>
<tr>
<td width="100%" valign="top"><img src="docs/screenshots/garden-evening.webp" alt="Back garden at sunset with a pool, hot tub, greenhouse and gazebo" width="100%"><br><sub>Pool, hot tub, greenhouse, gazebo and trees, mostly from the outdoor library</sub></td>
</tr>
</table>

### Rooms

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/room-bathroom.webp" alt="Spa bathroom with a slatted oak wall" width="100%"><br><sub>Spa bathroom</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/room-bedroom.webp" alt="Bedroom with padded wall panels and an open wardrobe" width="100%"><br><sub>Bedroom</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/room-restaurant.webp" alt="Restaurant with a bar and ring lights" width="100%"><br><sub>Restaurant</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/room-kitchen.webp" alt="White kitchen with a marble island" width="100%"><br><sub>Kitchen</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/room-office.webp" alt="Home office with dark slatted walls" width="100%"><br><sub>Home office</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/walk-living-room.webp" alt="Living room seen while walking, with a lit tray ceiling" width="100%"><br><sub>Living room in Walk mode, with a tray ceiling and hidden light</sub></td>
</tr>
</table>

### Tall buildings

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/apartment-midday.webp" alt="Eight-level apartment building at midday" width="100%"><br><sub>Apartment building at midday</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/apartment-evening.webp" alt="The apartment building at sunset" width="100%"><br><sub>The same building at sunset</sub></td>
</tr>
</table>

### The design editor

**2D plan.** The furniture library is on the left, the plan in the middle, and the settings for the selected item and room on the right.

<img src="docs/screenshots/editor-plan.webp" alt="Design editor showing the floor plan, furniture library and room settings" width="100%">

**Structure and garden.** Fences, ground, building parts and outdoor models are placed on the same plan.

<img src="docs/screenshots/editor-garden.webp" alt="Garden mode with the outdoor model library beside the plan" width="100%">

**3D view.** Switch between Inside, Walk and Outside, and drag the slider to change the time.

<img src="docs/screenshots/editor-3d.webp" alt="3D view of the house and street with the time of day control" width="100%">

**Room settings.** Walls, doors and windows, roof, and ceiling.

<table>
<tr>
<td width="25%" valign="top"><img src="docs/screenshots/panel-walls.webp" alt="Wall settings with surfaces and thickness" width="100%"><br><sub>Walls</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/panel-doors.webp" alt="Door and window settings" width="100%"><br><sub>Doors and windows</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/panel-roof.webp" alt="Roof shapes and coverings" width="100%"><br><sub>Roof</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/panel-ceiling.webp" alt="Ceiling settings" width="100%"><br><sub>Ceiling</sub></td>
</tr>
</table>

**Floors.** Copy a floor upwards, add an empty one or delete one.

<img src="docs/screenshots/editor-floors.webp" alt="Floors window with options to copy, add or delete a floor" width="100%">

### Public pages

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/home.webp" alt="Home page" width="100%"><br><sub>Home</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/gallery.webp" alt="Furniture gallery with categories, prices and stock" width="100%"><br><sub>Furniture gallery</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/showcase.webp" alt="Designs shared by designers" width="100%"><br><sub>Shared room designs</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/showcase-design.webp" alt="A shared design open in 3D" width="100%"><br><sub>A shared design, open to everyone in 3D</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/about.webp" alt="About page" width="100%"><br><sub>About</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/contact.webp" alt="Contact page with a form and address" width="100%"><br><sub>Contact</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/sign-in.webp" alt="Sign-in page" width="100%"><br><sub>Sign in</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/sign-up.webp" alt="Page to create an account" width="100%"><br><sub>Create an account</sub></td>
</tr>
</table>

### Customer

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/dashboard-customer.webp" alt="Customer dashboard with requests, designs and examples" width="100%"><br><sub>Requests, saved designs and examples to start from</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/request-form.webp" alt="Form for requesting a design, with a room plan" width="100%"><br><sub>Requesting a design: draw the rooms and choose a designer</sub></td>
</tr>
</table>

### Designer

<img src="docs/screenshots/dashboard-designer.webp" alt="Designer dashboard with customer requests, tasks and a calendar" width="100%">

### Admin

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/admin-users.webp" alt="User list with roles and status" width="100%"><br><sub>Users: roles, access and removal</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/admin-furniture.webp" alt="Shop furniture list" width="100%"><br><sub>Furniture: the shop catalogue</sub></td>
</tr>
</table>
<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/admin-form.webp" alt="Form for editing a sofa" width="100%"><br><sub>Editing an item, with photo and 3D model upload</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/admin-content.webp" alt="Site content settings" width="100%"><br><sub>Site content: categories, colours, prices, photos and text</sub></td>
</tr>
</table>

### On a phone

<table>
<tr>
<td width="20%" valign="top"><img src="docs/screenshots/phone-home.webp" alt="Home page on a phone" width="100%"><br><sub>Home</sub></td>
<td width="20%" valign="top"><img src="docs/screenshots/phone-gallery.webp" alt="Gallery on a phone" width="100%"><br><sub>Gallery</sub></td>
<td width="20%" valign="top"><img src="docs/screenshots/phone-dashboard.webp" alt="Dashboard on a phone" width="100%"><br><sub>Dashboard</sub></td>
<td width="20%" valign="top"><img src="docs/screenshots/phone-plan.webp" alt="2D plan on a phone" width="100%"><br><sub>2D plan</sub></td>
<td width="20%" valign="top"><img src="docs/screenshots/phone-3d.webp" alt="3D view on a phone" width="100%"><br><sub>3D view</sub></td>
</tr>
</table>

## Features in detail

<details open>
<summary><b>Rooms and walls</b></summary>

- Rooms from 1 to 30 m wide and long, and 2 to 8 m high
- Rooms placed side by side share a wall
- Wall thickness from 5 to 50 cm, for all walls or each one
- A surface and colour for all walls, for each wall, and for the outside
- Flat or tray ceilings, with an optional hidden strip of light
- A shade slider that darkens or lightens a whole room
</details>

<details open>
<summary><b>Doors, windows and openings</b></summary>

| Kind | Styles |
|---|---|
| Doors | Panel, plain, glass, sliding glass, garage |
| Windows | Opening, large pane, small panes, slatted shutter |
| Openings | Open passage between rooms |

Each one has its own position, width, height and colour. Windows can also be raised above the floor.
</details>

<details open>
<summary><b>Roofs</b></summary>

- **Shapes:** gable, hip, shed, gambrel, mansard, saltbox, butterfly, flat, or no roof
- **Coverings:** clay tiles, slate, shingles, metal sheets, thatch, smooth concrete
- **Flat roof edges:** plain, raised wall, glass railing, metal railing
- One roof over the whole house, or a different one for each room
</details>

<details open>
<summary><b>Furniture</b></summary>

- Drag an item onto the plan, or press **+** to add it to the middle of the room
- Items snap every 0.5 m. Hold Shift to place them freely.
- Pictures and wall lamps attach to the nearest wall, and small items stand on tables
- Items on a table move with it
- Change an item's colour, shade and height above the floor
- Items that are sold out show similar ones in stock, which you can swap in
</details>

<details open>
<summary><b>Outside</b></summary>

- **Ground:** driveway, patio, path, lawn, deck, gravel, pool, flower bed
- **Surfaces:** grass, paving, brick, cobbles, gravel, concrete, asphalt, decking, water, soil
- **Fences and walls:** picket, wood panel, post and rail, metal, wire mesh, slatted, glass, plastered wall, brick wall, hedge
- **Gates:** single, double, sliding
- **Building parts:** balcony, stairs, front steps, ramp, canopy or raised floor, column, pergola, solid block, slatted screen
- **Models:** 460 outdoor models that can be moved, turned and resized
- One button puts a fence and gate around the whole plot
</details>

<details open>
<summary><b>Light and realism</b></summary>

- Photographed skies for morning, day and evening, and a starry night sky
- The sun moves and changes colour, with shadows to match
- Ceiling lights, lamps, street lamps and lanterns light up after dark, and can be switched off
- Leaves and branches sway in a light breeze, and stay still if the device asks for reduced motion
- Photographed surfaces with their own bumps and shine
</details>

<details open>
<summary><b>Saving and sharing</b></summary>

- Designs are saved to the user's account
- Unsaved work survives a page refresh, and the app warns before leaving
- Designs can be shared in the public gallery. Customer names and notes are never included.
- Three complete examples to start from: a modern house, an apartment building and six show rooms
</details>

## How to design a home

1. **Start.** On the dashboard, choose **New design** or one of the examples.
2. **Set the room size.** Open **Room size** on the right and move the sliders.
3. **Add rooms.** Press **+** beside the room names, then drag rooms into place.
4. **Add doors and windows.** Open **Doors and windows** and choose a wall, style and size.
5. **Choose surfaces.** Pick wall, floor and ceiling surfaces.
6. **Furnish.** Search the library on the left and drag items in.
7. **Go up.** Use the floors button to copy the floor or add an empty one, then add stairs.
8. **Design outside.** Open **Structure and garden** for fences, ground, trees and models.
9. **Look around.** Open **3D view** and choose **Inside**, **Walk** or **Outside**.
10. **Save.** You can then share the design in the gallery.

### Controls

| Where | Control | What it does |
|---|---|---|
| 2D plan | Drag | Move an item or a room |
| | Shift + drag | Move without snapping |
| | Arrow keys | Move the selected item |
| | R | Turn it 90° |
| | Delete or Backspace | Remove it |
| | Escape | Clear the selection |
| 3D, Inside and Outside | Drag | Turn the view |
| | Scroll or pinch | Zoom |
| | Right-drag | Move sideways |
| 3D, Walk | W A S D | Walk |
| | ↑ ↓ | Walk forwards and backwards |
| | ← → | Turn |
| | Drag | Look around |
| | On-screen arrows | Walk and turn by touch |

## Built-in model library

The library comes with the app, so it works without adding anything to the shop catalogue. All sizes are in metres.

| Source | Models | Licence |
|---|--:|---|
| [Amazon Berkeley Objects](https://amazon-berkeley-objects.s3.amazonaws.com/index.html) | 2,334 | CC BY 4.0 |
| [Objaverse](https://objaverse.allenai.org/), 508 makers | 714 | CC BY 4.0 or CC0 |
| [Poly Haven](https://polyhaven.com) | 351 | CC0 |
| Made for this app | 74 | Part of this project |
| **Total** | **3,473** | |

<details>
<summary><b>Outdoor categories (18 categories, 460 models)</b></summary>

| Category | Models | Category | Models | Category | Models |
|---|--:|---|--:|---|--:|
| Street lamps and street furniture | 51 | Bicycles | 26 | Cars | 20 |
| Garden furniture | 41 | Outdoor equipment | 25 | Flowers and planters | 17 |
| Statues and ornaments | 37 | Shrubs, hedges and grasses | 24 | Play equipment | 16 |
| Garden tools | 35 | Motorbikes and scooters | 24 | Bins | 16 |
| Trees and palms | 30 | Fences and gates | 21 | Barbecues and fire pits | 14 |
| Rocks, logs and stumps | 29 | Sheds, greenhouses and gazebos | 20 | Fountains, wells and ponds | 14 |
</details>

<details>
<summary><b>Indoor categories (55 categories, 3,013 models)</b></summary>

| Category | Models | Category | Models | Category | Models |
|---|--:|---|--:|---|--:|
| Sofas | 219 | Floor lamps | 60 | Wardrobes | 22 |
| Armchairs | 190 | Drawers | 60 | Fireplaces and radiators | 22 |
| Wall art | 162 | Plant pots | 59 | Toys and children | 22 |
| Rugs | 149 | Vases | 54 | Workshop | 22 |
| Beds | 140 | Wall lights | 46 | Benches | 20 |
| Dining chairs | 107 | TV units | 45 | Fans | 17 |
| Table lamps | 104 | Kitchen units | 43 | Clothes and shoes | 15 |
| Shelves and bookcases | 104 | Bedside tables | 41 | Games and pool tables | 14 |
| Ceiling lights | 102 | Office chairs | 40 | Wall panels | 10 |
| Mirrors | 83 | Appliances | 39 | Clocks | 9 |
| Decorations | 79 | Food | 39 | Laundry and cleaning | 9 |
| Pillows | 78 | Music | 38 | Curtains and blinds | 6 |
| Coffee tables | 78 | Kitchenware | 37 | Office equipment | 6 |
| Ottomans | 76 | Bathroom | 36 | Televisions | 4 |
| Side tables | 73 | Plants | 35 | Animals | 4 |
| Desks | 69 | Gym | 34 | Headboards | 1 |
| Bar stools | 68 | Computers and screens | 33 | Christmas | 1 |
| Dining tables | 68 | Stools | 32 |  |  |
| Cabinets | 64 | Console tables | 25 |  |  |
</details>

Admins can add the shop's own furniture as `.glb` files of up to 20 MB, with a photo of up to 5 MB. It appears first in the editor and in the public gallery, with its price and stock.

## Who can do what

| | Visitor | Customer | Designer | Admin |
|---|:-:|:-:|:-:|:-:|
| See the gallery and shared designs | ✓ | ✓ | ✓ | ✓ |
| Send a contact message | ✓ | ✓ | ✓ | ✓ |
| Create and save designs | | ✓ | ✓ | |
| Share a design in the gallery | | ✓ | ✓ | |
| Request a design from a designer | | ✓ | | |
| Receive and complete requests | | | ✓ | |
| Keep a task calendar | | | ✓ | |
| Manage furniture, users and site content | | | | ✓ |

New accounts are always customers. An admin can change the role later.

### How a request works

```mermaid
sequenceDiagram
    actor C as Customer
    participant P as Prism
    actor D as Designer
    C->>P: Draws the rooms, adds notes, chooses a designer
    P-->>D: Request appears on the dashboard (Waiting)
    D->>P: Accepts and starts (Being designed)
    D->>P: Furnishes the rooms, then Save and complete
    P-->>C: Request shows Ready
    C->>P: Opens the design in 3D
```

## Technology

| Area | Used for it |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router), [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org) |
| 3D | [Three.js](https://threejs.org), [React Three Fiber](https://r3f.docs.pmnd.rs), [Drei](https://github.com/pmndrs/drei) |
| 2D plan | HTML canvas, [React DnD](https://react-dnd.github.io/react-dnd/) |
| Styling | [Tailwind CSS 4](https://tailwindcss.com), [Radix UI](https://www.radix-ui.com), [Lucide](https://lucide.dev) icons, [Motion](https://motion.dev) (`framer-motion`) |
| Accounts and data | [Firebase](https://firebase.google.com) Authentication, Firestore, Storage, Admin SDK |
| Email | [Nodemailer](https://nodemailer.com) |
| Quality | [Vitest](https://vitest.dev), ESLint, GitHub Actions |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[Pages and dashboards]
        ED[Design editor]
        V3[3D view]
        ED --> V3
    end
    subgraph Server[Next.js server]
        API1["/api/admin/users"]
        API2["/api/contact"]
        LIB[("Built-in library<br>models, surfaces, skies")]
    end
    subgraph Firebase
        AU[Authentication]
        FS[(Firestore)]
        ST[(Storage)]
    end
    UI --> AU
    UI --> FS
    ED --> FS
    ED --> LIB
    V3 --> LIB
    V3 --> ST
    UI --> API1 --> AU
    API1 --> FS
    UI --> API2 --> MAIL[Email server]
```

- **One design, two views.** The 2D plan and the 3D view draw the same data, so they always match.
- **Logic kept apart from drawing.** Walls, roofs, floors, placement, daylight and walking are plain functions in `src/lib`, which the tests cover.
- **The browser talks to Firebase directly.** The rules in `firestore.rules` and `storage.rules` decide who may read or change what.
- **The server does only what needs a secret.** That is turning accounts off, deleting them, and sending email.
- **Models load when needed.** Opening a design downloads only the models it uses.

## Data model

```mermaid
erDiagram
    USERS ||--o{ DESIGNS : saves
    USERS ||--o{ DESIGN_REQUESTS : "sends or receives"
    USERS ||--o{ TODOS : plans
    DESIGN_REQUESTS |o--o| DESIGNS : "is answered by"
    DESIGNS ||--o| SHOWCASE : "is shared as"
    USERS {
        string displayName
        string email
        string role "user, designer or admin"
        string status "active or inactive"
    }
    DESIGNS {
        string userId
        string name
        string customerName
        array rooms "size, walls, floor, furniture"
        map roof
        array outdoor
        string updatedAt
    }
    DESIGN_REQUESTS {
        string userId
        string designerId
        array rooms
        string specialNotes
        string status "pending, in_progress or completed"
        string designId
    }
    SHOWCASE {
        string title
        string designerName
        array rooms
        string sharedAt
    }
    FURNITURE {
        string name
        string type
        number width
        string price
        boolean inStock
        string modelUrl
    }
    TODOS {
        string userId
        string date
        string text
        boolean completed
    }
```

Two more things are stored: `settings/site` holds everything edited under **Site content**, and `furniture` is the shop's own catalogue.

## Getting started

### What you need

- [Node.js](https://nodejs.org) 22 or later
- [Git](https://git-scm.com), and about 2 GB of free space. The built-in models make the download about 800 MB.
- A free [Firebase](https://console.firebase.google.com) project

### 1. Download and install

```bash
git clone --depth 1 https://github.com/Chenul-Thenuwara/Human-computer-interaction.git
cd Human-computer-interaction
npm install
```

`--depth 1` skips the older history, which makes the download smaller.

### 2. Set up Firebase

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a **web app**.
2. Under **Authentication**, turn on **Email/Password** and **Google**.
3. Create a **Firestore** database and a **Storage** bucket.
4. Publish the security rules. [FIRESTORE_RULES.md](FIRESTORE_RULES.md) explains both ways, or run:

   ```bash
   firebase deploy --only firestore:rules,storage --project <your-project-id>
   ```

### 3. Add your settings

```bash
cp .env.example .env.local
```

| Setting | Needed for | Where to find it |
|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Everything | Firebase: Project settings, Your apps |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Signing in | Same place |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Everything | Same place |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Uploads | Same place |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase setup | Same place |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase setup | Same place |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Optional | Same place |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Turning off and deleting users | Project settings, Service accounts. Paste the JSON on one line. |
| `SMTP_HOST`, `SMTP_PORT` | Contact form | Your email provider. The default is Gmail on port 587. |
| `SMTP_USER`, `SMTP_PASS` | Contact form | Your email account. Gmail needs an app password. |
| `CONTACT_EMAIL` | Contact form | Where messages go. Leave empty to use `SMTP_USER`. |

> [!WARNING]
> Never commit `.env.local`. The service account key gives full access to your Firebase project.

### 4. Run it

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Make the first admin

1. Create an account in the app.
2. In the Firebase console, open **Firestore**, then `users`, then your document.
3. Change `role` to `admin`, then sign in again.
4. Go to **Site content**, choose **Add starter lists** and save. This fills the categories and colours.
5. Add the shop's furniture under **Furniture**.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build` | Builds it for production |
| `npm run start` | Runs the production build |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code style |

## Pages and API

| Address | What it is | Who |
|---|---|---|
| `/` | Home | Everyone |
| `/gallery` | The shop's furniture | Everyone |
| `/showcase`, `/showcase/[id]` | Shared designs | Everyone |
| `/about`, `/contact`, `/credits` | Information | Everyone |
| `/login`, `/signup`, `/forgot-password` | Accounts | Everyone |
| `/designer/login`, `/admin/login` | Sign-in for staff | Everyone |
| `/dashboard`, `/dashboard/settings` | Personal dashboard and account | Signed in |
| `/design/new` | Design editor | Signed in |
| `/design/view?id=…` | 3D view of a saved design | Owner, admin, or the customer it was made for |
| `/admin/users` | Users | Admin |
| `/admin/furniture` | Shop catalogue | Admin |
| `/admin/content` | Site content | Admin |
| `/admin/settings` | The admin's own account | Admin |

| API | What it does | Protection |
|---|---|---|
| `PATCH /api/admin/users/[uid]` | Turns an account on or off | Signed-in, active admin. Not your own account. |
| `DELETE /api/admin/users/[uid]` | Deletes an account | Same |
| `POST /api/contact` | Emails a contact message | Checked input, five messages per ten minutes |

## Project structure

```text
├── .github/workflows/ci.yml     Lint, test and build on every push to main and dev
├── docs/
│   ├── home-planner-plan.md     What comes next, in stages
│   └── screenshots/             Pictures in this README
├── public/library/              Built-in library (about 815 MB)
│   ├── catalog.json             Names, sizes and categories
│   ├── models/                  3D models (.glb)
│   ├── thumbs/                  Small pictures of each model
│   ├── materials/               Photographed surfaces
│   ├── sky/                     Photographed skies
│   └── examples/                The three example designs
├── src/
│   ├── app/                     Pages and API routes
│   ├── components/
│   │   ├── design/              Plan, 3D view, library and settings panels
│   │   ├── dashboard/           Customer and designer dashboards
│   │   ├── admin/               Admin pages
│   │   ├── auth/, account/      Sign-in and settings
│   │   └── ui/                  Buttons, fields and windows
│   ├── lib/                     Logic: walls, roofs, floors, light, placement, data
│   └── types/
├── tests/                       Unit tests
├── firestore.rules              Who can read and change data
└── storage.rules                Who can upload files
```

## Testing

```bash
npm test
```

There are 86 automated tests:

| File | Tests | What it checks |
|---|--:|---|
| `outdoor` | 11 | Ground, fences, gates, models and lamps outside |
| `contact` | 10 | Contact form rules and safe email text |
| `geometry` | 10 | Moving, turning and keeping items inside rooms |
| `catalog` | 9 | Categories, stock, alternatives and upload limits |
| `examples` | 9 | The three examples use only models that exist |
| `admin-users` | 8 | Only active admins can change accounts |
| `walls` | 7 | Shared walls, thickness, doors and windows |
| `levels` | 5 | Adding, copying and removing floors |
| `site-content` | 5 | Site text, colours and prices |
| `daylight` | 4 | Sun, sky and lamps through the day |
| `roofs` | 4 | Roof shapes |
| `placement` | 3 | Wall and table items, and a complete library |
| `walk` | 1 | Walls stop you and doors let you through |

GitHub runs linting, these tests and a production build on every push and pull request to `main` and `dev`.

<details>
<summary><b>Manual tests from the coursework report (March 2026)</b></summary>

These were run by the team on the version submitted then, not on the current one.

| ID | What was tested | Result |
|---|---|---|
| TC01 | Sign in with a correct email and password | Pass |
| TC02 | Sign in with wrong details shows an error | Pass |
| TC03 | Create a new design | Pass |
| TC04 | Drag furniture onto the plan | Pass |
| TC05 | Save a design | Pass |
| TC06 | Open a saved design | Pass |
| TC07 | Show the plan in 3D | Pass |
| TC08 | Add furniture as an admin | Pass |
| TC09 | Delete furniture as an admin | Pass |
| TC10 | Show several models smoothly in 3D | Pass |
</details>

**Not tested yet:** the current version has been checked with a stand-in for Firebase. Signing in, saving, uploads and the security rules still need a check with a real project.

## Security and privacy

- New accounts can't give themselves a role. Only an admin can change roles.
- The server checks the caller's sign-in and admin role before changing any account.
- A deactivated user is signed out, and can't read or change designs, requests or tasks.
- A design can be read only by its owner, admins, and the customer whose request it answers.
- Shared designs leave out customer names and notes.
- Uploads are limited by size and by who may upload.
- Contact messages are checked, limited in number and made safe before they are emailed.
- Sign-in lasts at most seven days.

## User research

The team asked 76 people, including homeowners, designers and students, how they plan rooms. Full results are in the coursework report.

**How people plan now**

| Method | Share |
|---|--:|
| Online tools or apps | 34.2% |
| Sketches on paper | 31.6% |
| Measuring by hand | 22.4% |
| No process | 13.2% |
| Hiring a designer | 7.9% |

**What is hard**

| Problem | Share |
|---|--:|
| Picturing furniture in the space | 55.3% |
| Explaining ideas to a designer | 25.0% |
| Not knowing furniture sizes | 21.1% |

**What people want most** (share giving 5 out of 5)

| Feature | Share |
|---|--:|
| Requests to a professional designer | 57.9% |
| Live status of a request | 57.9% |
| 3D view of the room | 56.6% |
| Gallery with prices | 53.9% |
| Changing room and wall colours | 51.3% |
| 2D plan editor | 36.8% |
| Several rooms in one design | 27.6% |

The app covers every feature in this list. After the survey, the team grouped the furniture into categories and improved dragging and the 3D view.

**Usability goals**

| Goal | What it means here |
|---|---|
| Effective | A designer can make a layout that matches the real room |
| Efficient | Furniture is placed by dragging, during a conversation with a customer |
| Easy to learn | A new designer can use it without training |
| Satisfying | A customer feels sure about buying after seeing the room in 3D |

## Limits and next steps

**Today's limits**

- Rooms are rectangles, so L-shaped rooms and angled walls can't be drawn.
- The sun follows a typical day, not your address or the way the house faces.
- There is no undo for most changes. Removing an item can be undone.
- Large scenes need a device with a reasonable graphics card.
- The built-in models take about 815 MB, which some hosting plans won't accept. They can be moved to Firebase Storage.

**Planned**

1. Walls of any shape
2. Importing a home plan from a CAD file, PDF or photo
3. Real sun position for an address
4. Wi-Fi coverage map
5. Wiring plan
6. Shopping list with total cost, and a PDF plan

The details are in [docs/home-planner-plan.md](docs/home-planner-plan.md).

## Troubleshooting

| Problem | What to do |
|---|---|
| "Firebase is not configured" | Fill in `.env.local`, then restart `npm run dev`. |
| "Missing or insufficient permissions" | Publish the rules in `firestore.rules` and `storage.rules`. |
| No categories or colours | As an admin, open **Site content** and choose **Add starter lists**. |
| The gallery is empty | It shows only the shop's own furniture. Add some under **Furniture**. The built-in models are in the editor. |
| Uploaded models don't appear in 3D | Allow your site's address in the Storage bucket. See [CORS_SETUP.md](CORS_SETUP.md). |
| Contact messages don't arrive | Check the `SMTP_*` settings. While developing without them, messages are printed in the terminal. |
| The 3D view is blank or slow | Turn on hardware acceleration in the browser and close other 3D tabs. |

## Team

Group 06, Plymouth Batch 12. Areas of work are from the coursework report.

| Name | Area |
|---|---|
| Harindu Karunathilake | Designer dashboard |
| Chenul Thenuwara | Sign-in pages and roles |
| Yakupitige De Silva | Furniture management |
| Ashini Nanayakkara | Customer dashboard |
| Vismitha Gunasekara | Landing page |
| Herath M Thathsarani | User management |

### Contributing

1. Create a branch from `dev`.
2. Make your change, and add a test for new logic in `src/lib`.
3. Run `npm run lint`, `npm test` and `npm run build`.
4. Open a pull request into `dev`.

## Credits and licences

- **Amazon Berkeley Objects** models are © Amazon.com, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were resized and simplified.
- **Objaverse** models are by 508 people on Sketchfab, used under CC BY 4.0 or CC0. They were renamed, resized and simplified.
- **Poly Haven** surfaces, skies and models are CC0.

The app's `/credits` page names every Objaverse maker and links to their work. Keep that page if you publish the app, because the licences ask for it.

**This project's own code has no licence yet**, so others don't have permission to reuse it. The team can add a `LICENSE` file to change that.

## Sample data

The screenshots use this invented data. None of it is included in the app, and a new installation starts empty.

<details>
<summary><b>People</b></summary>

| Name | Role | Email |
|---|---|---|
| Nora Bennett | Admin | nora.bennett@example.com |
| Liam Carter | Designer | liam.carter@example.com |
| Priya Raman | Designer | priya.raman@example.com |
| Maya Collins | Customer | maya.collins@example.com |
| Owen Brooks | Customer | owen.brooks@example.com |
| Sofia Marin | Customer | sofia.marin@example.com |
| Daniel Kerr | Customer, deactivated | daniel.kerr@example.com |
</details>

<details>
<summary><b>Shop furniture</b></summary>

| Item | Category | Price (LKR) | Stock |
|---|---|--:|---|
| Andrews Leather Sofa | Sofas | 285,000 | In stock |
| Darian Pillow Sofa | Sofas | 198,000 | Out of stock |
| Andover Sofa | Sofas | 224,000 | In stock |
| Sadie Wingback Chair | Chairs | 96,500 | In stock |
| Alderman Accent Chair | Chairs | 112,000 | In stock |
| Rylee Coffee Table | Tables | 64,000 | In stock |
| Industrial Round Table | Tables | 48,500 | In stock |
| Alejandra Dining Table | Dining Tables | 176,000 | In stock |
| Leonard Nightstand | Side Tables | 38,000 | In stock |
| Chanton Sleigh Bed | Beds | 265,000 | In stock |
| Bishop Platform Bed | Beds | 189,000 | Out of stock |
| Rustic Bookcase | Bookcases | 84,000 | In stock |
</details>

<details>
<summary><b>Design requests</b></summary>

| Customer | Rooms | Status | Note |
|---|---|---|---|
| Maya Collins | Living Room 5.5 × 4.2 m, Dining Room 3.6 × 4.2 m | Waiting | Warm colours please, and somewhere quiet to read. |
| Maya Collins | Home Office 3.8 × 3.2 m | Being designed | Two people work here. Space for a printer. |
| Maya Collins | Main Bedroom 5.2 × 5 m | Ready | Soft lighting and a big wardrobe. |
| Owen Brooks | Studio Flat 6.4 × 5 m | Waiting | I rent, so nothing fixed to the walls. |
| Sofia Marin | Kitchen 4.2 × 3.6 m, Pantry 1.8 × 3.6 m | Being designed | We have two small children. Rounded corners would help. |
</details>
