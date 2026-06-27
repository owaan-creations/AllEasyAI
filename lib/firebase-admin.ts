import admin from "firebase-admin";

let firebaseAdmin: any = null;

export function getFirebaseAdmin(): any {
  if (firebaseAdmin) return firebaseAdmin;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    try {
      firebaseAdmin = admin.initializeApp({
        credential: (admin as any).credential.cert({ projectId, clientEmail, privateKey }),
        databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
      });
      console.log("✅ Firebase Admin initialized.");
    } catch (e: any) {
      console.warn("⚠️ Firebase Admin init failed:", e.message);
    }
  } else {
    console.warn("⚠️ Firebase Admin: no credentials. Auth check skipped (client-side auth only).");
  }

  return firebaseAdmin;
}

export async function verifyIdToken(token: string): Promise<any> {
  const app = getFirebaseAdmin();
  if (!app) return null;
  try {
    return await app.auth().verifyIdToken(token);
  } catch {
    return null;
  }
}
