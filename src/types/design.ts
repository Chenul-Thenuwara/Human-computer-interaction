import type { Design, Room, RoomData } from '@/lib/design-context';

export type RequestStatus =
    | 'pending'
    | 'in_progress'
    | 'completed'
    /** The customer has seen the design and asked for something different */
    | 'changes'
    /** The customer is happy with it */
    | 'approved'
    | 'declined'
    | 'cancelled';

export interface DesignRequest {
    id: string;
    userId: string;
    designerId: string;
    customerName?: string;
    specialNotes?: string;
    rooms?: RoomData[];
    roof?: Design['roof'];
    outdoor?: Design['outdoor'];
    room?: Room; // Legacy support
    status: RequestStatus;
    createdAt: string;
    updatedAt: string;
    /** The version the customer approved, when the designer offered several */
    chosenOption?: string;
    /** When the status last changed. Missing in older requests. */
    statusAt?: string;
    designId?: string;
    lastMessageAt?: string;
    lastMessageBy?: string;
    /** In the site's currency */
    budget?: number;
    /** The day the customer needs it, as YYYY-MM-DD */
    neededBy?: string;
    style?: string;
    /** Addresses of uploaded pictures of the rooms */
    photos?: string[];
    /** The day the designer expects to finish, as YYYY-MM-DD */
    dueDate?: string;
    declineReason?: string;
    /** When an admin gave it to another designer */
    assignedAt?: string;
}

/** The room or piece a message is about */
export interface MessageAbout {
    roomId: string;
    itemId?: string;
    label: string;
}

export interface RequestMessage {
    id: string;
    authorId: string;
    text: string;
    kind: 'comment' | 'change';
    createdAt: string;
    about?: MessageAbout;
    photo?: string;
}
