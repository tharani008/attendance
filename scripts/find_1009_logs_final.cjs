
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, query, where } = require("firebase/firestore");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function findLogs() {
    console.log("Searching for User 1009 logs in:", firebaseConfig.projectId);
    const q1 = query(collection(db, "attendance_logs"), where("device_user_id", "==", 1009));
    const q2 = query(collection(db, "attendance_logs"), where("device_user_id", "==", "1009"));
    
    const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
    console.log(`Found ${s1.size + s2.size} logs for 1009.`);
    s1.forEach(d => console.log(`- [${d.data().timestamp}] SN: ${d.data().device_sn}`));
    s2.forEach(d => console.log(`- [${d.data().timestamp}] SN: ${d.data().device_sn}`));
    
    process.exit(0);
}
findLogs();
