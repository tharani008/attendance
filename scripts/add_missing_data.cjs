
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, setDoc, collection, addDoc } = require("firebase/firestore");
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

const BRANCH_ID = "1223e1e3-eb6b-46dd-a297-e5fe96e75993"; // Peelamadu

async function migrate() {
    console.log("Registering Device A250900779...");
    await setDoc(doc(db, "devices", "A250900779"), {
        sn: "A250900779",
        name: "Peelamadu Terminal (Active)",
        branch_id: BRANCH_ID,
        status: "online",
        last_seen: new Date().toISOString()
    }, { merge: true });

    const users = [
        { id: 1009, name: "User 1009" },
        { id: 1004, name: "User 1004" },
        { id: 1010, name: "User 1010" }
    ];

    for (const u of users) {
        console.log(`Registering User ${u.id}...`);
        await setDoc(doc(db, "employees", `emp_${u.id}`), {
            device_user_id: u.id,
            name: u.name,
            branch_id: BRANCH_ID,
            role: "employee",
            status: "active",
            email: `user${u.id}@example.com`,
            joined_date: new Date().toISOString()
        }, { merge: true });
    }

    console.log("Migration complete!");
    process.exit(0);
}

migrate().catch(err => {
    console.error(err);
    process.exit(1);
});
