
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, query, where, setDoc, doc, deleteDoc } = require("firebase/firestore");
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

const BRANCH_ID = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";

const correctEmployees = [
    { id: 1, name: "Karthikeyan", email: "karthi.lasak@gmail.com", rfid: "0008211947", role: "branch_admin", dept: "mechanical" },
    { id: 2, name: "Elavarasan", email: "elavarasan.lasak@gmail.com", rfid: "0008252852", role: "employee", dept: "mechanical" },
    { id: 3, name: "SharangauthamS", email: "md@lasak.in", rfid: null, role: "admin", dept: "MD" },
    { id: 8, name: "Sasikeerthika", email: "sasikeerthika.lasak@gmail.com", rfid: "0008252896", role: "employee", dept: "IT" },
    { id: 9, name: "Brindha", email: "brindhaa.lasak@gmail.com", rfid: "0008198394", role: "employee", dept: "IT" },
    { id: 11, name: "Monika", email: "monikaa.lasak@gmail.com", rfid: "0008231347", role: "employee", dept: "IT" },
    { id: 17, name: "ShamiliSamporna", email: "shamli.lasak@gmail.com", rfid: "0008198399", role: "employee", dept: "IT" },
    { id: 20, name: "ManikandanRavichandran", email: "manikandan.lasak@gmail.com", rfid: "0008198391", role: "employee", dept: "Marketing" },
    { id: 21, name: "Lakshmanan", email: "lakshmanan.lasak@gmail.com", rfid: "0008231197", role: "employee", dept: "Marketing" }
];

async function sync() {
    console.log("Synchronizing Peelamadu Employees...");
    
    // Get existing employees for this branch
    const q = query(collection(db, "employees"), where("branch_id", "==", BRANCH_ID));
    const snap = await getDocs(q);
    const existingIds = snap.docs.map(d => d.id);
    const correctDocIds = correctEmployees.map(e => `peel_emp_${e.id}`);
    
    // 1. Add/Update correct employees
    for (const e of correctEmployees) {
        const docId = `peel_emp_${e.id}`;
        console.log(`Syncing ${e.name} (ID: ${e.id})...`);
        await setDoc(doc(db, "employees", docId), {
            device_user_id: e.id,
            name: e.name,
            email: e.email,
            rfid: e.rfid,
            role: e.role,
            department: e.dept,
            branch_id: BRANCH_ID,
            status: "active",
            joined_date: new Date().toISOString()
        }, { merge: true });
    }
    
    // 2. Remove employees not in the list for this branch
    for (const docId of existingIds) {
        if (!correctDocIds.includes(docId)) {
            console.log(`Deleting extraneous employee record: ${docId}...`);
            await deleteDoc(doc(db, "employees", docId));
        }
    }
    
    console.log("Sync complete!");
    process.exit(0);
}
sync().catch(console.error);
