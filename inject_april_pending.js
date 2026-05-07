import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'fs';

const env = readFileSync('.env', 'utf-8');
const config = {};
env.split('\n').forEach(line => {
  const [k, v] = line.split('=');
  if(k && v) config[k.trim()] = v.trim();
});

const app = initializeApp({
  apiKey: config.VITE_FIREBASE_API_KEY,
  authDomain: config.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: config.VITE_FIREBASE_PROJECT_ID,
  storageBucket: config.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: config.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: config.VITE_FIREBASE_APP_ID
});

const db = getFirestore(app);

const manualPending = {
  'manikandanravichandran': 765000,
  'nithish': 195000,
  'lakshmanan': 339500
};

async function run() {
  const empSnap = await getDocs(collection(db, 'employees'));
  const emps = empSnap.docs.map(d => ({id: d.id, ...d.data()}));
  
  let count = 0;
  for(const emp of emps) {
      const nameKey = (emp.name || '').toLowerCase().replace(/\s+/g, '');
      
      let pendingAmount = 0;
      if (nameKey.includes('manikandan')) pendingAmount = 765000;
      else if (nameKey.includes('nithish')) pendingAmount = 195000;
      else if (nameKey.includes('lakshman')) pendingAmount = 339500;
      
      if (pendingAmount > 0) {
          const lastMonthId = emp.id + '_2026-04';
          
          console.log(`Injecting April 2026 pending for ${emp.name} -> ₹${pendingAmount}`);
          
          await setDoc(doc(db, 'sales_targets', lastMonthId), {
              employee_id: emp.id,
              month: '2026-04',
              base_target: pendingAmount,
              target_amount: pendingAmount,
              achieved_amount: 0, 
              rollover_amount: 0
          }, { merge: true });
          
          count++;
      }
  }
  
  console.log(`Done! Injected April 2026 pending balances for ${count} employees.`);
}

run().catch(console.error);
