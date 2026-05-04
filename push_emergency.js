
import { execSync } from 'child_process';
import fs from 'fs';

try {
    console.log('--- EMERGENCY PUSH STARTING ---');
    
    // Set Author
    execSync('git config user.email "website.lasak@gmail.com"', { stdio: 'inherit' });
    execSync('git config user.name "Lasak Admin"', { stdio: 'inherit' });

    console.log('1. Adding changes...');
    execSync('git add .', { stdio: 'inherit' });
    
    console.log('2. Committing changes...');
    const commitMsg = 'Fix: Unified Productivity Tracker and Permission Handling';
    try {
        execSync(`git commit -m "${commitMsg}"`, { stdio: 'inherit' });
    } catch (e) {
        console.log('Nothing to commit.');
    }
    
    console.log('3. Pushing to main...');
    execSync('git push origin main --force', { stdio: 'inherit' });
    
    console.log('--- PUSH SUCCESSFUL ---');
} catch (error) {
    console.error('--- PUSH FAILED ---');
    console.error(error.message);
}
