import { db } from './firebase';
import { collection, getDocs } from 'firebase/firestore';
import { FurnitureItem } from './design-context';

/** The furniture added by admins. Drafts are only for the admin pages. */
export async function fetchFurnitureFromDB({ drafts = false } = {}): Promise<FurnitureItem[]> {
    const querySnapshot = await getDocs(collection(db, 'furniture'));
    const items: FurnitureItem[] = [];
    querySnapshot.forEach((docSnap) => {
        items.push({ id: docSnap.id, ...docSnap.data() } as FurnitureItem);
    });
    return drafts ? items : items.filter(item => !item.hidden);
}
