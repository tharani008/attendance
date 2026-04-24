/**
 * Parses attendance data from biometric device export file (dat/log/txt)
 * Expected format: 1    2023-10-27 09:00:00    0    ... (tab separated)
 * Returns array of objects: { device_user_id, timestamp, punch_type }
 */
export const parseDeviceData = (fileContent) => {
    const lines = fileContent.split('\n');
    const records = [];
    const errors = [];
    let successCount = 0;

    lines.forEach((line, index) => {
        if (!line || !line.trim()) return;

        // Try tab split first (common for .dat files)
        let parts = line.split('\t');

        // If not tab separated, try multiple spaces
        if (parts.length < 2) {
            parts = line.split(/\s+/);
        }

        // We need at least UserID and Timestamp
        // Common formats:
        // 1. UserID  Pin  Verified  Timestamp  Status  WorkCode
        // 2. UserID  Timestamp  Status ...

        if (parts.length >= 2) {
            try {
                // Heuristic to find timestamp column
                // Usually it's the one with ':' and '-'
                const timeIndex = parts.findIndex(p => p.includes(':') && (p.includes('-') || p.includes('/')));

                if (timeIndex === -1) {
                    // Skip invalid lines without date
                    return;
                }

                // User ID is usually the first column
                const userId = parseInt(parts[0], 10);
                const timestampStr = parts[timeIndex];

                // Status is usually after timestamp
                // 0/Check-In, 1/Check-Out
                let status = '0'; // Default to check-in
                if (parts.length > timeIndex + 1) {
                    status = parts[timeIndex + 1];
                }

                // Map status to punch_type
                // 0, 4 = check_in
                // 1, 5 = check_out
                // 2 = lunch_out
                // 3 = lunch_in
                let punchType = 'check_in';
                if (['1', '5', 'CheckOut', 'OUT'].includes(status)) {
                    punchType = 'check_out';
                } else if (['2', 'LunchOut'].includes(status)) {
                    punchType = 'lunch_out';
                } else if (['3', 'LunchIn'].includes(status)) {
                    punchType = 'lunch_in';
                }

                if (!isNaN(userId) && timestampStr) {
                    // Use the actual timestamp from the file
                    const parsedDate = new Date(timestampStr);
                    const finalTimestamp = isNaN(parsedDate.getTime())
                        ? new Date(Date.now() + (index * 1000)).toISOString()
                        : parsedDate.toISOString();

                    records.push({
                        device_user_id: userId,
                        timestamp: finalTimestamp,
                        punch_type: punchType,
                        raw: line
                    });
                    successCount++;
                }
            } catch (err) {
                errors.push(`Line ${index + 1}: ${err.message}`);
            }
        }
    });

    return { records, errors, count: successCount };
};
