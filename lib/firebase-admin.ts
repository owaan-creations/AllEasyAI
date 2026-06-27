import admin from "firebase-admin";

let firebaseAdmin: any = null;

export function getFirebaseAdmin(): any {
  if (firebaseAdmin) return firebaseAdmin;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    firebaseAdmin = admin.initializeApp({
      credential: (admin as any).credential.cert({ projectId, clientEmail, privateKey }),
      databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
    });
    console.log("✅ Firebase Admin initialized with service account.");
  } else {
    console.warn("⚠️ Firebase Admin: missing credentials. Auth verification disabled.");
  }

  return firebaseAdmin;
}

export async function verifyIdToken(token: string): Promise<any> {
  const app = getFirebaseAdmin();
  if (!app) return null;
  try {
    return await app.auth().verifyIdToken(token);
  } catch (err: any) {
    console.warn("Token verification failed:", err.message);
    return null;
  }
}
