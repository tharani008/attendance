
const proxyUrl = 'https://api.allorigins.win/raw?url=';
const targetUrl = 'https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics';
const fullUrl = proxyUrl + encodeURIComponent(targetUrl);

import fetch from 'node-fetch'; // Or global fetch in newer node

fetch(fullUrl)
    .then(res => res.text())
    .then(text => {
        if (text.includes('BEGIN:VCALENDAR')) {
            console.log("Successfully fetched Google Calendar!");
            console.log("Sample content: " + text.substring(0, 200));
        } else {
            console.log("Fetched content but not valid iCal: " + text.substring(0, 100));
        }
    })
    .catch(err => console.error("Fetch failed:", err));
