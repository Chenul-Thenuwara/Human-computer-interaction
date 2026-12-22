import { db } from './firebase';
import { collection, getDocs } from 'firebase/firestore';
import { FurnitureItem } from './design-context';

export async function fetchFurnitureFromDB(): Promise<FurnitureItem[]> {
    const querySnapshot = await getDocs(collection(db, 'furniture'));
    const items: FurnitureItem[] = [];
    querySnapshot.forEach((docSnap) => {
        items.push({ id: docSnap.id, ...docSnap.data() } as FurnitureItem);
    });
    return items;
}
