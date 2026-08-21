import 'dotenv/config';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (!process.env.FIREBASE_CREDENTIAL) {
  console.error('FIREBASE_CREDENTIAL env variable is not set');
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(process.env.FIREBASE_CREDENTIAL);
} catch (err) {
  console.error('FIREBASE_CREDENTIAL is not valid JSON:', err.message);
  process.exit(1);
}

if (serviceAccount.private_key) {
  serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
}

const firebaseApp = initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore(firebaseApp);

// initializeApp() never actually talks to Firebase — it just builds SDK
// objects locally. The only way to know the credentials/project are valid
// is to make one real call.
const checkDbConnection = async () => {
  try {
    await db.listCollections();
    console.log('DB is connected successfully');
    return true;
  } catch (err) {
    console.error('DB connection failed:', err.message);
    return false;
  }
};

export { db, firebaseApp, checkDbConnection };