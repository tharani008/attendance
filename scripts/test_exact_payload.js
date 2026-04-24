import fetch from 'node-fetch';

async function testExactPayload() {
    try {
        const payload = {
            leaveId: "TEST-" + Date.now(),
            employeeName: "Brindha",
            employeeEmail: "brindhaa.lasak@gmail.com",
            leaveType: "Sick Leave",
            fromDate: "Mar 21, 2026",
            toDate: "Mar 21, 2026",
            reason: "testing identical payload",
            branchId: "1223e1e3-eb6b-46dd-a297-e5fe96e75993"
        };
        console.log("Sending payload:", payload);

        const response = await fetch('http://attendance.lasak.in/api/notify-leave', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const status = response.status;
        const text = await response.text();
        console.log("API Status:", status);
        console.log("API Body:", text);

    } catch (e) {
        console.error("Test failed:", e);
    }
}

testExactPayload();
