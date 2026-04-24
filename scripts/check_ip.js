
import https from "https";
https.get("https://api.ipify.org", (res) => {
    res.on("data", (ip) => {
        console.log("Current Public IP:", ip.toString());
    });
});
