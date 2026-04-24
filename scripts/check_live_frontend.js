import fetch from 'node-fetch';
import fs from 'fs';

async function checkLiveCode() {
    let out = "Fetching http://attendance.lasak.in ...\n";
    const htmlRes = await fetch("http://attendance.lasak.in?bust=" + Date.now());
    const html = await htmlRes.text();
    
    // Find script tag e.g. <script type="module" crossorigin src="/assets/index-D7U5B0g5.js"></script>
    const scriptMatch = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
    if (!scriptMatch) {
         out += "Could not find main JS bundle.\n";
         fs.writeFileSync('scripts/live_check.txt', out);
         return;
    }
    const jsUrl = "http://attendance.lasak.in" + scriptMatch[1] + "?bust=" + Date.now();
    out += "Found JS bundle: " + jsUrl + "\n";
    
    const jsRes = await fetch(jsUrl);
    const js = await jsRes.text();
    
    // Check for the old buggy code snippet
    const hasOldBug = js.includes('email?.toLowerCase().trim()===');
    const hasOldBug2 = js.includes('email?.toLowerCase().trim() ===');
    
    // Check for new fix
    const hasNewFix = js.includes('dbEmail.toLowerCase().trim()===') || js.includes('dbEmail.toLowerCase().trim() ===');
    
    out += "---- Deployment Check ----\n";
    out += "Contains old buggy find() logic? " + (hasOldBug || hasOldBug2) + "\n";
    out += "Contains new patched dbEmail logic? " + hasNewFix + "\n";
    
    if (hasOldBug || hasOldBug2) {
         out += "RESULT: The live website is STILL serving the old buggy code on the actual disk.\n";
    } else if (hasNewFix) {
         out += "RESULT: The live website correctly updated to the new code.\n";
    } else {
         out += "RESULT: Could not definitively parse the minified JS logic.\n";
    }
    fs.writeFileSync('scripts/live_check.txt', out);
}

checkLiveCode();
