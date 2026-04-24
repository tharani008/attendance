<?php
// Load environment variables from .env file
function loadEnv($path)
{
    if (!file_exists($path)) {
        return;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0) {
            continue;
        }
        list($name, $value) = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value);
        if (!array_key_exists($name, $_SERVER) && !array_key_exists($name, $_ENV)) {
            putenv(sprintf('%s=%s', $name, $value));
            $_ENV[$name] = $value;
            $_SERVER[$name] = $value;
        }
    }
}

loadEnv(__DIR__ . '/.env');

$SUPABASE_URL = getenv('VITE_SUPABASE_URL');
$SUPABASE_KEY = getenv('VITE_SUPABASE_ANON_KEY');

// Helper to log to a file
function logMessage($msg)
{
    $logFile = __DIR__ . '/server.log';
    $timestamp = date('Y-m-d H:i:s');
    file_put_contents($logFile, "[$timestamp] $msg" . PHP_EOL, FILE_APPEND);
}

// Function to send data to Supabase
function insertAttendanceLog($deviceUserId, $timestamp, $punchType = 'check_in')
{
    global $SUPABASE_URL, $SUPABASE_KEY;

    $url = $SUPABASE_URL . '/rest/v1/attendance_logs';
    $data = [
        'device_user_id' => $deviceUserId,
        'timestamp' => $timestamp,
        'punch_type' => $punchType
    ];

    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Content-Type: application/json',
        'apikey: ' . $SUPABASE_KEY,
        'Authorization: Bearer ' . $SUPABASE_KEY,
        'Prefer: return=minimal' // Don't return the inserted row to save bandwidth
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode >= 200 && $httpCode < 300) {
        logMessage("Inserted User $deviceUserId at $timestamp");
        return true;
    } else {
        logMessage("Supabase Error ($httpCode): $response");
        // Also echo error to output so we can see it in curl
        echo "Supabase Error: $response\n";
        return false;
    }
}

// Handle ADMS Requests
// The device sends requests to /iclock/cdata?SN=...&table=...

$method = $_SERVER['REQUEST_METHOD'];
$uri = $_SERVER['REQUEST_URI'];

// Check if it's an ADMS request
if (strpos($uri, '/iclock/cdata') !== false) {

    // 1. Handshake (GET Request)
    if ($method === 'GET') {
        // Device is checking server config
        // Return strict format expected by ZKTeco
        echo "GET OPTION FROM: " . $_GET['SN'] . "\n";
        echo "ATTLOGStamp=None\n";
        echo "OPERLOGStamp=None\n";
        echo "ATTPHOTOStamp=None\n";
        echo "ErrorDelay=30\n";
        echo "Delay=10\n";
        echo "TransTimes=00:00;14:05\n"; // Sync time
        echo "TransInterval=1\n";
        echo "TransFlag=1111000000\n";
        echo "TimeZone=330\n"; // India (+5:30 = 330 min)
        echo "Realtime=1\n";
        echo "Encrypt=0\n";
        exit;
    }

    // 2. Data Push (POST Request)
    if ($method === 'POST') {
        // Read raw input stream
        $rawPostData = file_get_contents('php://input');

        // Parse logic for ADMS
        // Typical format: 
        // ID=1	Type=0	Time=2024-02-10 10:00:00	...
        // OR just header lines followed by data lines

        // We will look for lines that contain timestamps
        $lines = explode("\n", $rawPostData);
        $count = 0;

        foreach ($lines as $line) {
            $line = trim($line);
            if (empty($line))
                continue;

            // Try to extract User ID and Time
            // Regex to find "ID=number" or just number at start
            // Regex to find timestamp like "2024-02-10 10:00:00"

            $userId = null;
            $timestamp = null;

            // Pattern 1: Tab separated or space separated simple logic
            // 1  2024-02-10 10:00:00  1  1
            if (preg_match('/^(\d+)\s+([\d-]+\s[\d:]+)/', $line, $matches)) {
                $userId = $matches[1];
                $timestamp = $matches[2];
            }
            // Pattern 2: Key=Value pairs
            // ID=1  Time=2024...
            elseif (preg_match('/ID=(\d+)/i', $line, $idMatch) && preg_match('/Time=([\d-]+\s[\d:]+)/i', $line, $timeMatch)) {
                $userId = $idMatch[1];
                $timestamp = $timeMatch[1];
            }

            if ($userId && $timestamp) {
                // Format timestamp to ISO 8601 for Supabase
                $isoTimestamp = date('c', strtotime($timestamp));

                if (insertAttendanceLog($userId, $isoTimestamp)) {
                    $count++;
                }
            }
        }

        // Return strict "OK" as expected by device
        echo "OK";
        exit;
    }
}

// Default response for other URLs
echo "ADMS Server Running via PHP";
?>