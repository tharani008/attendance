
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function testSMTP() {
    console.log('--- SMTP Local Test ---');
    console.log('Host:', process.env.SMTP_HOST);
    console.log('Port:', process.env.SMTP_PORT);
    console.log('User:', process.env.SMTP_USER);
    console.log('From:', process.env.SMTP_FROM);
    console.log('-----------------------');

    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT),
        secure: false, // true for 465, false for other ports
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
        tls: {
            rejectUnauthorized: false
        }
    });

    try {
        console.log('Attempting to send test email...');
        const info = await transporter.sendMail({
            from: process.env.SMTP_FROM,
            to: process.env.SMTP_USER, // Send to self
            subject: "SMTP Test from Local Machine",
            text: "If you are reading this, your SMTP settings in .env are working correctly from your local machine!",
            html: "<b>If you are reading this, your SMTP settings in .env are working correctly from your local machine!</b>",
        });

        console.log('✅ Success! Message sent:', info.messageId);
        console.log('Check your inbox at:', process.env.SMTP_USER);
    } catch (error) {
        console.error('❌ SMTP Error:', error.message);
        if (error.code === 'EAUTH') {
            console.error('Hint: Authentication failed. Double check your App Password.');
        } else if (error.code === 'ESOCKET') {
            console.error('Hint: Network connection failed. Check your Port (587) and Firewall.');
        }
    }
}

testSMTP();
