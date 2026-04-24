
import fetch from 'node-fetch';

async function sendTestLeave() {
    const apiUrl = 'http://localhost:8081'; // Local server
    const testData = {
        leaveId: 'TEST-LEAVE-' + Date.now(),
        employeeName: 'Brindha (Test)',
        employeeEmail: 'brindhaa.lasak@gmail.com',
        leaveType: 'Sick Leave',
        fromDate: '2026-03-21',
        toDate: '2026-03-22',
        reason: 'This is a test message to verify if administrators receive the leave notification.',
        branchId: 'peel_branch'
    };

    console.log('Triggering test leave notification...');
    try {
        const response = await fetch(`${apiUrl}/api/notify-leave`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testData)
        });

        const result = await response.json();
        if (response.ok) {
            console.log('Success! Notification triggered:', result);
        } else {
            console.error('Failed to trigger notification:', result);
        }
    } catch (error) {
        console.error('Error reaching the server:', error.message);
    }
}

sendTestLeave();
