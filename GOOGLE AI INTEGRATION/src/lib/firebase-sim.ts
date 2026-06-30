/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Simulated Firebase Firestore Module using LocalStorage
// Easily swappable with 'firebase/firestore' in production

class SimulatedFirestore {
  private getStorageKey(collectionName: string): string {
    return `firebase_sim_db_${collectionName}`;
  }

  private getAllFromCollection(collectionName: string): Record<string, any> {
    const raw = localStorage.getItem(this.getStorageKey(collectionName));
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }

  private saveCollection(collectionName: string, data: Record<string, any>) {
    localStorage.setItem(this.getStorageKey(collectionName), JSON.stringify(data));
  }

  public async setDoc(collectionName: string, docId: string, data: any): Promise<void> {
    const collectionData = this.getAllFromCollection(collectionName);
    collectionData[docId] = {
      ...data,
      id: docId,
      updatedAt: new Date().toISOString()
    };
    this.saveCollection(collectionName, collectionData);
  }

  public async getDoc(collectionName: string, docId: string): Promise<{ exists: boolean; data: () => any; id: string } | null> {
    const collectionData = this.getAllFromCollection(collectionName);
    const docData = collectionData[docId];
    return {
      exists: !!docData,
      id: docId,
      data: () => docData || null
    };
  }

  public async getDocs(collectionName: string): Promise<{ docs: Array<{ id: string; data: () => any }> }> {
    const collectionData = this.getAllFromCollection(collectionName);
    const docs = Object.keys(collectionData).map(id => ({
      id,
      data: () => collectionData[id]
    }));
    return { docs };
  }

  public async deleteDoc(collectionName: string, docId: string): Promise<void> {
    const collectionData = this.getAllFromCollection(collectionName);
    delete collectionData[docId];
    this.saveCollection(collectionName, collectionData);
  }
}

const firestoreInstance = new SimulatedFirestore();

// Mimic the real Firebase SDK interface
export const db = {
  collection: (name: string) => name
};

export async function setDoc(docRef: { collection: string; id: string }, data: any) {
  return firestoreInstance.setDoc(docRef.collection, docRef.id, data);
}

export async function getDoc(docRef: { collection: string; id: string }) {
  return firestoreInstance.getDoc(docRef.collection, docRef.id);
}

export async function getDocs(collectionName: string) {
  return firestoreInstance.getDocs(collectionName);
}

export function doc(database: any, collectionName: string, id: string) {
  return { collection: collectionName, id };
}

export function collection(database: any, collectionName: string) {
  return collectionName;
}
