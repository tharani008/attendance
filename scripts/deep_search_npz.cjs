
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs } = require("firebase/firestore");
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

async function deepSearch() {
    console.log("Deep searching for 'NPZ' in project:", firebaseConfig.projectId);
    
    // Check devices
    console.log("\nSearching Devices...");
    const dSnap = await getDocs(collection(db, "devices"));
    let found = false;
    dSnap.forEach(d => {
        const data = d.data();
        const str = JSON.stringify({id: d.id, ...data});
        if (str.includes("NPZ")) {
            console.log("FOUND DEVICE:", str);
            found = true;
        }
    });
    if (!found) console.log("No device matching 'NPZ' found.");

    // Check logs
    console.log("\nSearching Recent Logs...");
    const lSnap = await getDocs(collection(db, "attendance_logs"));
    console.log(`Total logs to scan: ${lSnap.size}`);
    let logFound = 0;
    lSnap.forEach(l => {
        const data = l.data();
        const str = JSON.stringify({id: l.id, ...data});
        if (str.includes("NPZ")) {
            logFound++;
            if (logFound <= 5) console.log("FOUND LOG:", str);
        }
    });
    console.log(`Total 'NPZ' logs found: ${logFound}`);

    process.exit(0);
}
deepSearch();
