import { RoomData, Room } from '@/lib/design-context';

export interface DesignRequest {
    id: string;
    userId: string;
    designerId: string;
    customerName?: string;
    specialNotes?: string;
    rooms?: RoomData[];
    room?: Room; // Legacy support
    /** `changes`: the customer has seen the design and asked for something different */
    status: 'pending' | 'in_progress' | 'completed' | 'changes';
    createdAt: string;
    updatedAt: string;
    designId?: string;
    lastMessageAt?: string;
    lastMessageBy?: string;
}

export interface RequestMessage {
    id: string;
    authorId: string;
    text: string;
    kind: 'comment' | 'change';
    createdAt: string;
}
