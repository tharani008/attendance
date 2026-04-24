
import fs from "fs";
const content = fs.readFileSync("c:/multi attendance app/attentance app/all_employees_list.txt", "utf16le");
const lines = content.split("\n");
const match = lines.find(l => l.includes("1009"));
if (match) {
    console.log("MATCH FOUND:", match);
} else {
    console.log("NO MATCH for 1009 in all_employees_list.txt");
}
