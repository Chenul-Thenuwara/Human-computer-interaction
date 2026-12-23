import type { GUIDE_PICTURES } from "./guide-pictures";

export type GuidePlace = "customer" | "designer" | "admin" | "editor";

export interface GuideTopic {
  /** Also the topic's address on the guide page, so don't change it lightly */
  id: string;
  title: string;
  /** What to do, in order. Words between ** are shown strong. */
  steps: string[];
  /** Good to know, in no order */
  tips?: string[];
  picture?: keyof typeof GUIDE_PICTURES;
  /** The screens whose Help window has this topic */
  places: GuidePlace[];
  /** Other words people may search for */
  words?: string;
}

export interface GuideGroup { id: string; title: string; topics: GuideTopic[] }

export const GUIDE: GuideGroup[] = [
  {
    id: "start", title: "Start here", topics: [
      {
        id: "first-design", title: "Make your first design", picture: "dashboardCustomer", places: ["customer"], words: "begin new account sign up login",
        steps: [
          "Press **Design a room** on the home page, or **New design** on your dashboard.",
          "Pick a furnished room to change, an empty one, or a plan of your own home.",
          "Set the size of your room on the right, then add furniture from the left.",
          "Press **3D view** to look around, and **Save** to keep it.",
        ],
        tips: ["You can try everything without an account. You only need one to save, share or ask a designer.", "Prefer a whole house? Press **Open a copy** under one of the examples on your dashboard."],
      },
      {
        id: "editor", title: "Find your way around the editor", picture: "editorPlan", places: ["editor"], words: "screen layout buttons panel phone mobile",
        steps: [
          "The **2D plan** in the middle shows the home from above, drawn to size.",
          "The furniture is on the left. On a phone, press **Add furniture** at the bottom.",
          "The settings for the room, and for the piece you selected, are on the right. On a phone, press **Room settings**.",
          "The bar above the plan has the floors, the rooms, and the switch between the plan and 3D.",
        ],
      },
    ],
  },
  {
    id: "rooms", title: "Rooms and walls", topics: [
      {
        id: "room-size", title: "Set a room's size and shape", picture: "editorShape", places: ["customer", "editor"], words: "width length height corner L-shape T U wall measure",
        steps: [
          "Open **Name and size** and set the width, length and height.",
          "For anything but a rectangle, open **Room shape** and pick a ready-made shape.",
          "On the plan, drag a round corner to move it, or a blue square to push a whole wall.",
          "For exact sizes, type each corner's position in **Room shape**.",
        ],
        tips: ["Hold Shift while dragging to place something exactly, without snapping.", "Used to feet and inches? Switch under **Name and size**, or in your settings. You can type 12' 6\"."],
      },
      {
        id: "more-rooms", title: "Add rooms and floors", picture: "editorFloors", places: ["editor"], words: "storey upstairs level apartment building stairs lift",
        steps: [
          "Press **+** beside the room names, name the room, and drag it into place on the plan. Rooms that touch share a wall.",
          "To go up, press the floors button next to the floor list. Copy the floor you're on, or add an empty one.",
          "Open **Structure and garden** to add stairs between the floors.",
        ],
      },
      {
        id: "import-plan", title: "Import a plan of your home", picture: "importPlan", places: ["editor"], words: "upload dxf pdf photo scan cad drawing blueprint autocad dwg",
        steps: [
          "Press the **Import plan** button beside the room names and choose a DXF, PDF, JPG, PNG or WebP file.",
          "Set the size: check the units, choose the scale written on the plan, or drag a line along a wall whose length you know.",
          "Check the rooms that were found. Rename them, or untick the ones you don't want.",
          "Press **Add rooms**. One undo takes them all out again.",
        ],
        tips: [
          "A DXF file is the most exact. Save a DWG file as DXF first.",
          "For a photo taken at an angle, use **Straighten a slanted photo** first.",
          "The file is read on your own device and is never uploaded.",
        ],
      },
      {
        id: "doors-windows", title: "Add doors and windows", places: ["customer", "editor"], words: "opening passage garage glass shutter",
        steps: [
          "Open **Doors and windows** and add a door, window or opening.",
          "Choose its wall and style.",
          "Set its position, width and height with the sliders.",
        ],
        tips: ["An opening is a passage without a door, for example between a kitchen and a living room."],
      },
      {
        id: "surfaces", title: "Choose walls, floors, ceilings and roofs", places: ["editor"], words: "paint colour color wood tile brick marble plaster carpet thickness material",
        steps: [
          "Open **Walls** for thickness, surface and colour. You can set all walls together or one at a time.",
          "Open **Floor and shade** for the floor, and **Ceiling** for a flat or raised ceiling.",
          "Open **Roof** to choose its shape, slope and covering.",
          "Open **Outside of the walls** for what the building looks like from the street.",
        ],
      },
    ],
  },
  {
    id: "furnish", title: "Furniture and garden", topics: [
      {
        id: "furniture", title: "Place furniture", places: ["editor"], words: "sofa table chair move turn rotate duplicate delete search colour",
        steps: [
          "Search the library, or pick a category.",
          "Press **+** to add a piece to the middle of the room, or drag it onto the plan.",
          "Drag it to move it. Select it to turn, duplicate, recolour or remove it.",
        ],
        tips: [
          "Pictures and wall lamps go to the nearest wall. Small things can stand on a table, and move with it.",
          "Don't like a piece? Select it and press **Swap for something similar**.",
          "On a phone, use **+**, then drag the piece on the plan.",
          "Press the heart on a piece to find it again under your favourites.",
        ],
      },
      {
        id: "whole-room", title: "Furnish a whole room at once", places: ["editor"], words: "set template ready made starter bedroom kitchen office",
        steps: [
          "Press **Whole rooms** above the furniture.",
          "Pick a set. It is fitted to the size of your room.",
          "Choose whether it replaces what is there or is added to it.",
        ],
        tips: ["Press **Save this room as a set** to use your own arrangement again in another room."],
      },
      {
        id: "arrange", title: "Let the app arrange and check a room", places: ["editor"], words: "layout auto automatic algorithm blocked door narrow walk space warning clearance missing suggest match",
        steps: [
          "Press **Arrange it for me** in the room's settings. It moves the furniture so that people can walk and doors can open. Press it again for another idea.",
          "Below it you see what could be better, such as a door that hits a wardrobe. Press one to see the piece.",
          "Open **Still missing something?** for pieces that suit the colours and style of the room.",
        ],
        tips: ["Rather have it your way? **Undo** puts everything back."],
      },
      {
        id: "garden", title: "Design the garden and the street", picture: "editorGarden", places: ["editor"], words: "outside fence gate driveway pool lawn tree balcony stairs patio car",
        steps: [
          "Press **Structure and garden** beside the room names.",
          "Choose what to add: ground such as lawns and pools, fences, building parts such as stairs and balconies, or outdoor models.",
          "Drag it into place on the plan, and drag its round handles to resize it.",
        ],
        tips: ["To fence in everything at once, choose a kind of fence and press **Add all four sides**."],
      },
    ],
  },
  {
    id: "look", title: "See it in 3D", topics: [
      {
        id: "3d-view", title: "Look around in 3D", picture: "editor3d", places: ["editor"], words: "outside inside camera zoom sun night light lamp time picture cover",
        steps: [
          "Press **3D view**.",
          "Choose **Inside** to see one floor from above, or **Outside** to see the whole building.",
          "Drag to turn the view, and scroll or pinch to zoom.",
          "Pick a time of day, or drag the slider. The lamps light up after dark.",
        ],
        tips: ["The camera button saves a picture. The button next to it makes this view the cover of your design."],
      },
      {
        id: "walk", title: "Walk through your home", picture: "walkKitchen", places: ["editor"], words: "wasd arrow keys stairs lift elevator doors",
        steps: [
          "In the 3D view, choose **Walk**.",
          "Use W A S D or the arrow keys. On a phone, push the round stick in the corner.",
          "Drag to look around. Doors open when you come close.",
          "Walk up the stairs to reach the next floor. In a lift, choose the floor under **Lift to**.",
        ],
      },
    ],
  },
  {
    id: "share", title: "Save, share and print", topics: [
      {
        id: "save", title: "Save your work", places: ["editor"], words: "lost restore undo autosave",
        steps: [
          "Press **Save**, or Ctrl + S, and give your design a name.",
          "From then on it saves by itself. The line under the name says so.",
          "You'll find it under **My designs** on your dashboard.",
        ],
        tips: ["Before the first save, your work survives a refresh of the page, but is lost when you close the tab or sign out."],
      },
      {
        id: "versions", title: "Keep versions and try things out", places: ["editor"], words: "option history back copy compare earlier restore",
        steps: [
          "Press **Versions** at the top of the editor. On a phone it's under the three dots.",
          "Give the design as it is now a name and press **Keep this version**.",
          "Change anything you like. **Go back to it** brings the kept one back.",
        ],
        tips: ["As a designer, tick **Offer it to my customer** to let your customer compare a version with the latest one and choose."],
      },
      {
        id: "estimate", title: "See what it could cost, and print a plan", picture: "estimate", places: ["editor"], words: "price cost estimate budget money pdf print total shopping list",
        steps: [
          "Press **Cost estimate** at the top of the editor.",
          "It shows about what the furniture, the garden and the building would cost, and every piece with its size.",
          "Working to a budget? Type it in and press **Compare**. If it is too much, the app finds cheaper pieces that look alike.",
          "Press **Print or save PDF** for the list and a plan of every floor. For a PDF, choose “Save as PDF” in the print window.",
        ],
        tips: ["These are rough figures from typical prices, to help you plan. Nothing is sold in the app, and real prices depend on where you live and what you choose."],
      },
      {
        id: "share", title: "Show your design to someone", picture: "privateLink", places: ["customer", "designer"], words: "link gallery public private send friend",
        steps: [
          "Save the design and go to your dashboard.",
          "For a few people, press the **Private link** button on the design and create a link. They don't need an account.",
          "For everyone, press **Share in the gallery**.",
        ],
        tips: [
          "Both show the design as it was when you shared it. Press **Update** to show your latest saved version.",
          "Customer names and notes are never shown.",
        ],
      },
    ],
  },
  {
    id: "with-a-designer", title: "Work with a designer", topics: [
      {
        id: "request", title: "Ask a designer to furnish your rooms", picture: "requestForm", places: ["customer"], words: "professional help order",
        steps: [
          "On your dashboard, press **Request a design**.",
          "Set the size of your rooms, with their doors and windows, or start from a design you saved.",
          "Write what you like, your budget and when you need it. You can add photos.",
          "Choose a designer and press **Send request**.",
          "When your request says **Ready**, press **View design** to walk through it. Press **I love it** if it's right.",
        ],
        tips: ["Until the designer starts, you can still change your request under **Details**. You can cancel it until the design is ready.", "Make your own copy of the finished design to change it yourself."],
      },
      {
        id: "messages", title: "Write to your designer, or ask for changes", picture: "messages", places: ["customer"], words: "chat contact feedback",
        steps: [
          "Press **Messages** on your request, or while you look at the design.",
          "Under **About**, pick the room or piece you mean. You can add a photo too.",
          "Write your message and press **Send**.",
          "If the finished design should be different, write what to change and press **Ask for changes**. It goes back to your designer.",
        ],
      },
    ],
  },
  {
    id: "designers", title: "For designers", topics: [
      {
        id: "answer-request", title: "Answer a customer's request", picture: "dashboardDesigner", places: ["designer"], words: "complete deliver accept work",
        steps: [
          "Under **Customer requests**, press **Look at the request** to see the rooms, wishes, budget and photos.",
          "Say when you expect to finish and press **Accept and start**, or **Decline** with a reason.",
          "Furnish the rooms. The customer set the room sizes, so those are locked. What they asked for stays at the top.",
          "Press **Save** and choose **Keep as a draft** to go on later, or **Send to the customer** when it's ready.",
        ],
        tips: [
          "Requests with changes asked for come first in the list.",
          "Use **Messages** when something isn't clear. It's also at the top of the editor.",
        ],
      },
      {
        id: "introduce", title: "Introduce yourself to customers", places: ["designer"], words: "profile portfolio bio intro styles photo available busy holiday",
        steps: [
          "Open **Settings** and write how you work under **Your introduction**, with the styles you like.",
          "Share your best designs in the gallery. They appear on your page.",
          "Turn off **I take new requests** when you are busy or away.",
        ],
      },
      {
        id: "tasks", title: "Plan your days", places: ["designer"], words: "calendar todo to-do",
        steps: ["Under **Tasks**, pick a day.", "Write a task and press **+**. Tick it when it's done."],
      },
    ],
  },
  {
    id: "admins", title: "For admins", topics: [
      {
        id: "manage-users", title: "Manage people", picture: "adminUsers", places: ["admin"], words: "role account deactivate delete designer invite invitation",
        steps: [
          "Open **Users** and find the person by name, email or role.",
          "Press **Change role** to make them a customer, designer or admin.",
          "Press **Deactivate** to stop them signing in. Their designs are kept, and you can activate them again.",
          "To bring in a new designer, press **Invite a designer** and send them the link. It works once, for 7 days.",
        ],
        tips: ["Deleting an account can't be undone. Deactivate it if you aren't sure."],
      },
      {
        id: "manage-requests", title: "Look after requests", places: ["admin"], words: "late overdue reassign move another designer workload busy overview",
        steps: [
          "**Overview** shows what is late, who is waiting for an answer, and how busy every designer is.",
          "Open **Requests** and choose which ones to see, or search by customer, designer or style.",
          "Press **Move** to give a request to another designer. A design that was started goes along, and both people are told.",
        ],
      },
      {
        id: "manage-messages", title: "Answer messages from visitors", places: ["admin"], words: "contact inbox email reply",
        steps: ["Open **Messages** to read what people wrote on the contact page.", "Press **Reply by email** to write back from your own mail program.", "Press **Mark as answered**, so other admins don't answer again."],
      },
      {
        id: "manage-furniture", title: "Add your own furniture", picture: "adminFurniture", places: ["admin"], words: "catalogue product glb model price estimate draft upload",
        steps: [
          "Open **Furniture** and press **Add furniture**.",
          "Fill in the name, category and size in metres. The price is an estimate: leave it empty to use a typical one.",
          "Add a photo of up to 5 MB, and a 3D model as a GLB file of up to 20 MB.",
          "Press **Save**. It appears in the gallery and first in the design editor.",
        ],
        tips: [
          "Set **Who can see it** to a draft while you are still working on a piece.",
          "**Import** adds many pieces at once from a spreadsheet saved as CSV. **Get an example file** there shows which columns it needs.",
          "Tick several pieces to publish, hide or delete them together. **Copy** makes a second version of a piece.",
        ],
      },
      {
        id: "manage-content", title: "Change the site's text and photos", picture: "adminContent", places: ["admin"], words: "currency category colour contact about team headline",
        steps: [
          "Open **Site content**.",
          "For estimates in your own currency, set it with what one US dollar is worth. Then set the furniture categories and colours.",
          "Fill in the headline, photos, contact details and About page. Anything left empty is hidden on the site or uses the standard text.",
          "Press **Preview** to look at the site with your changes before anyone else does. Then press **Save**.",
        ],
        tips: ["**History** shows who changed what. It can also put earlier site content back."],
      },
    ],
  },
  {
    id: "problems", title: "If something goes wrong", topics: [
      {
        id: "slow-3d", title: "The 3D view is slow", places: ["editor"], words: "lag performance freeze loading",
        steps: [
          "Wait a moment the first time. The furniture has to be downloaded once.",
          "Close other tabs and programs that use 3D or video.",
          "Choose **Inside** for a big building. It draws one floor instead of all of them.",
        ],
      },
      {
        id: "plan-not-found", title: "My plan's rooms aren't found", places: ["editor"], words: "import wrong missing walls",
        steps: [
          "Open **Rooms not right?** and try another way of drawing walls.",
          "In a DXF file, tick only the layers that have walls.",
          "Use **Draw a missing room** and tap its corners.",
        ],
        tips: ["A sharp, straight picture works far better than a creased or blurred one."],
      },
      {
        id: "cant-sign-in", title: "I can't sign in", places: [], words: "password login email locked account forgot reset",
        steps: [
          "Press **Forgot your password?** on the sign-in page and follow the email you get. Look in your spam folder too.",
          "If you made your account with Google, use the Google button instead.",
          "If you're told that your account is deactivated, write to us on the Contact page.",
        ],
      },
    ],
  },
];

export const CONTROLS: { title: string; keys: [key: string, action: string][] }[] = [
  {
    title: "On the plan", keys: [
      ["Drag", "Move furniture or a room"], ["Shift + drag", "Move without snapping"], ["Arrow keys", "Move the selected piece"], ["R", "Turn it 90°"],
      ["Ctrl + D", "Duplicate it"], ["Delete", "Remove it"], ["Escape", "Clear the selection"],
    ],
  },
  { title: "Anywhere in the editor", keys: [["Ctrl + Z", "Undo"], ["Ctrl + Y", "Redo"], ["Ctrl + S", "Save"], ["?", "Open Help"]] },
  {
    title: "In 3D", keys: [
      ["Drag", "Turn the view, or look around while walking"], ["Scroll or pinch", "Zoom"], ["Right-drag", "Move sideways"], ["W A S D", "Walk"], ["↑ ↓", "Walk forwards and backwards"], ["← →", "Turn while walking"],
    ],
  },
];

const plain = (text: string) => text.replaceAll("**", "").toLowerCase();

/** The topics with every word that was typed, grouped as before. Groups without any are left out. */
export function searchGuide(query: string, groups = GUIDE): GuideGroup[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups.flatMap(group => {
    const topics = group.topics.filter(topic => {
      const text = plain([group.title, topic.title, ...topic.steps, ...(topic.tips ?? []), topic.words ?? ""].join(" "));
      return words.every(word => text.includes(word));
    });
    return topics.length ? [{ ...group, topics }] : [];
  });
}

export const topicsFor = (place: GuidePlace) => GUIDE.flatMap(group => group.topics).filter(topic => topic.places.includes(place));
