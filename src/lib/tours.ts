/** The short tours that show people around the first time they open a screen. */
export type TourName = "customer" | "designer" | "admin" | "editor" | "view";

export interface TourStep {
  /** The `data-tour` name of the part to point at. Without one, the step stands in the middle of the screen. */
  target?: string;
  title: string;
  /** Words between ** are shown strong */
  text: string;
}

const HELP: TourStep = { target: "help", title: "Help is always here", text: "Open **Help** for short instructions, the keyboard shortcuts, or to see this tour again." };

export const TOURS: Record<TourName, TourStep[]> = {
  customer: [
    { title: "Welcome to Prism", text: "Design your home, furnish it, and walk through it before anything is built. This shows you where things are and takes about half a minute." },
    { target: "new-design", title: "Design it yourself", text: "**New design** starts from a furnished room, an empty one, or a plan of your home. Change it, and look at it in 3D." },
    { target: "request-design", title: "Or ask a designer", text: "**Request a design** sends your rooms to a designer, who furnishes them and sends them back. You can write to each other along the way." },
    { target: "examples", title: "Or start from a finished home", text: "Open a copy of an example to look around it and change anything you like. It's the quickest way to see what the app can do." },
    HELP,
  ],
  designer: [
    { title: "Welcome to Prism", text: "This is where customers' requests arrive and where you design for them. This shows you where things are and takes about half a minute." },
    { target: "requests", title: "Customer requests", text: "New requests appear here. **Look at the request** shows the rooms, wishes and budget, and lets you accept or decline. **Messages** lets you ask the customer something." },
    { target: "new-design", title: "Your own designs", text: "**New design** starts one without a request, for example to share in the gallery." },
    { target: "tasks", title: "Plan your work", text: "Pick a day and write down what has to be done. Only you can see your tasks." },
    HELP,
  ],
  admin: [
    { title: "Welcome to Prism Admin", text: "Here you look after the furniture, the people who use the app, and the text and photos on the site." },
    { target: "admin-dashboard", title: "Overview", text: "Start here. It shows what is late, who is waiting for an answer, and how busy every designer is." },
    { target: "admin-requests", title: "Requests", text: "Every request and who works on it. **Move** gives one to another designer." },
    { target: "admin-messages", title: "Messages", text: "What visitors wrote on the contact page." },
    { target: "admin-users", title: "Users", text: "Everyone who signs up starts as a customer. Use **Change role** to make someone a designer or an admin, or **Invite a designer**." },
    { target: "admin-furniture", title: "Furniture", text: "Add your own pieces with their size, a photo and a 3D model. They come first in the design editor." },
    { target: "admin-content", title: "Site content", text: "Set the currency for estimates, furniture categories, colours, photos, contact details and the About page." },
    HELP,
  ],
  editor: [
    { target: "plan", title: "Your plan", text: "This is the home from above, drawn to size. Drag furniture and rooms to move them." },
    { target: "library", title: "Add furniture", text: "Search thousands of pieces, all at their real size. Press **+** to put one in the room, or pick **Whole rooms** to furnish it in one go." },
    { target: "settings", title: "Change the room", text: "Set the size, walls, doors, windows, roof and ceiling here. **Arrange it for me** places the furniture, and warns you when something is in the way. When you select a piece of furniture, its settings appear here too." },
    { target: "rooms", title: "Rooms and garden", text: "Press **+** to add a room, or the button next to it to import a plan of your home. **Structure and garden** has stairs, fences, driveways and trees." },
    { target: "views", title: "See it in 3D", text: "Switch to **3D view** at any time to look around, or to walk through the rooms." },
    { target: "save", title: "Save your work", text: "Save once and it keeps saving by itself. If something goes wrong, **Undo** takes back your last change." },
    HELP,
  ],
  view: [
    { target: "look", title: "Three ways to look", text: "**Inside** shows one floor from above, **Walk** puts you in the room at eye height, and **Outside** shows the whole building." },
    { target: "time", title: "Any time of day", text: "Pick a time or drag the slider to move the sun. After dark, the lamps light up." },
    { target: "picture", title: "Keep a picture", text: "Save what you see as a picture, or use it as the cover of your design." },
  ],
};

const key = (tour: TourName, uid: string) => `prism_tour_${tour}_${uid}`;

/** Whether this person has had this tour in this browser. If that can't be remembered, they are left in peace. */
export function hasSeenTour(tour: TourName, uid: string): boolean {
  try {
    return localStorage.getItem(key(tour, uid)) !== null;
  } catch {
    return true;
  }
}

export function rememberTour(tour: TourName, uid: string) {
  try {
    localStorage.setItem(key(tour, uid), "seen");
  } catch (error) {
    console.warn("Could not remember the tour:", error);
  }
}

export interface Box { left: number; top: number; width: number; height: number }
interface Size { width: number; height: number }

/** Space between the card and what it points at, and between the card and the edge of the screen */
const GAP = 14, EDGE = 12;

/** Where to put a tour's card: next to its target where there is room, and otherwise over the emptier end of the screen. */
export function placeCard(target: Box | null, card: Size, screen: Size): { left: number; top: number } {
  const within = (value: number, size: number, room: number) => Math.max(EDGE, Math.min(value, room - size - EDGE));
  const middle = { left: within((screen.width - card.width) / 2, card.width, screen.width), top: within((screen.height - card.height) / 2, card.height, screen.height) };
  if (!target) return middle;

  const right = target.left + target.width, bottom = target.top + target.height;
  const left = within(target.left + (target.width - card.width) / 2, card.width, screen.width);
  const top = within(target.top + (target.height - card.height) / 2, card.height, screen.height);
  const tall = card.height + GAP + EDGE, wide = card.width + GAP + EDGE;
  if (screen.height - bottom >= tall) return { left, top: Math.max(EDGE, bottom + GAP) };
  if (target.top >= tall) return { left, top: target.top - GAP - card.height };
  if (screen.width - right >= wide) return { left: right + GAP, top };
  if (target.left >= wide) return { left: target.left - GAP - card.width, top };
  const low = target.top + target.height / 2 <= screen.height / 2 + 1;
  return { left, top: low ? screen.height - card.height - EDGE : EDGE };
}
