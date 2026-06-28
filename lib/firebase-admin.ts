import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { getAuth } from "firebase-admin/auth";
import path from "path";
import fs from "fs";

let firebaseApp: any = null;

export function getFirebaseAdmin(): any {
  if (firebaseApp) return firebaseApp;

  try {
    const projectId = process.env.FIREBASE_PROJECT_ID || "free-credits-5";

    // Find service account JSON file
    const files = fs.readdirSync(process.cwd());
    const sdkFile = files.find(
      (f) => f.includes("-firebase-adminsdk-") && f.endsWith(".json")
    );

    let serviceAccount: any = null;

    if (sdkFile) {
      const raw = fs.readFileSync(path.join(process.cwd(), sdkFile), "utf-8");
      serviceAccount = JSON.parse(raw);
      console.log(`✅ Firebase Admin: loaded service account from ${sdkFile}`);
    }

    if (getApps().length > 0) {
      firebaseApp = getApps()[0];
      return firebaseApp;
    }

    if (serviceAccount) {
      firebaseApp = initializeApp({
        credential: cert(serviceAccount),
        databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
      });
      console.log("✅ Firebase Admin initialized with service account.");
    } else {
      // Fallback: env vars
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

      if (projectId && clientEmail && privateKey) {
        firebaseApp = initializeApp({
          credential: cert({ projectId, clientEmail, privateKey } as any),
          databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
        });
        console.log("✅ Firebase Admin initialized with env vars.");
      } else {
        console.warn("⚠️ Firebase Admin: no credentials. Running in degraded mode.");
      }
    }
  } catch (e: any) {
    console.warn("⚠️ Firebase Admin init failed:", e.message);
  }

  return firebaseApp;
}

export async function verifyIdToken(token: string): Promise<any> {
  const app = getFirebaseAdmin();
  if (!app) return null;
  try {
    return await getAuth(app).verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function getDb(): Promise<any> {
  const app = getFirebaseAdmin();
  if (!app) return null;
  return getDatabase(app);
}
