import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { env } from "./env";

let app: App | undefined;
let db: Firestore | undefined;

function getApp(): App {
  if (app) return app;
  const existing = getApps()[0];
  if (existing) return (app = existing);

  const projectId = env.firebaseProjectId();
  const serviceAccount = env.firebaseServiceAccount();
  app = serviceAccount
    ? initializeApp({ credential: cert(serviceAccount), projectId })
    : initializeApp({ projectId }); // emulator / local only
  return app;
}

export function firestore(): Firestore {
  if (!db) {
    db = getFirestore(getApp());
    // REST instead of gRPC: much faster cold starts on serverless.
    db.settings({ ignoreUndefinedProperties: true, preferRest: true });
  }
  return db;
}

export function adminAuth() {
  return getAuth(getApp());
}
