import fetch from 'node-fetch';
import fs from 'fs';

async function testLiveApi() {
    let out = "Testing live API: http://attendance.lasak.in/api/notify-leave\n";
    try {
        const response = await fetch('http://attendance.lasak.in/api/notify-leave', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                leaveId: "TEST-LIVE-" + Date.now(),
                employeeName: "Live Test Bot",
                employeeEmail: "brindhaa.lasak@gmail.com",
                leaveType: "Test Leave",
                fromDate: "Mar 21, 2026",
                toDate: "Mar 21, 2026",
                reason: "testing live API",
                branchId: "peel_branch"
            })
        });

        const status = response.status;
        out += "Status Code: " + status + "\n";
        
        const text = await response.text();
        out += "Response Body: " + text + "\n";

    } catch (error) {
        out += "Fetch failed: " + error.toString() + "\n";
        out += "Error code: " + error.code + "\n";
    }
    fs.writeFileSync('scripts/live_api_out_node.txt', out, 'utf8');
}

testLiveApi();
