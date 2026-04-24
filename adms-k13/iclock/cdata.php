<?php
// cdata.php - Standard Handler for eSSL K13 Pro / ADMS Devices
// LOCATION: /iclock/cdata.php

// ------------------------------------------------------------------
// 1. CONFIGURATION & ENV LOADING
// ------------------------------------------------------------------

// Simple Env Loader
function load_custom_env($path)
{
    if (!file_exists($path))
        return false;
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos(trim($line), '#') === 0)
            continue;
        list($name, $value) = explode('=', $line, 2);
        putenv(trim($name) . "=" . trim($value));
    }
    return true;
}

// Try to load .env from same folder, or one level up
if (!load_custom_env(__DIR__ . '/.env')) {
    load_custom_env(__DIR__ . '/../.env');
}

$SUPABASE_URL = getenv('VITE_SUPABASE_URL');
$SUPABASE_KEY = getenv('VITE_SUPABASE_ANON_KEY');

// ------------------------------------------------------------------
// 2. LOGGING FUNCTION
// ------------------------------------------------------------------
function write_log($msg)
{
    $logfile = __DIR__ . '/server_log.txt';
    $ts = date('Y-m-d H:i:s');
    file_put_contents($logfile, "[$ts] $msg" . PHP_EOL, FILE_APPEND);
}

// ------------------------------------------------------------------
// 3. MAIN LOGIC
// ------------------------------------------------------------------
$method = $_SERVER['REQUEST_METHOD'];
$request_uri = $_SERVER['REQUEST_URI'];

// A. HANDSHAKE (GET)
if ($method === 'GET') {
    $sn = $_GET['SN'] ?? 'Unknown';
    write_log("HANDSHAKE: Device $sn connected.");

    // Return standard ZK/eSSL config
    header('Content-Type: text/plain');
    echo "GET OPTION FROM: $sn\n";
    echo "ATTLOGStamp=None\n";
    echo "OPERLOGStamp=None\n";
    echo "ATTPHOTOStamp=None\n";
    echo "ErrorDelay=30\n";
    echo "Delay=10\n";
    echo "TransTimes=00:00;14:05\n";
    echo "TransInterval=1\n";
    echo "TransFlag=1111000000\n";
    echo "TimeZone=330\n";
    echo "Realtime=1\n";
    echo "Encrypt=0\n";
    exit;
}

// B. DATA RECEIVE (POST)
if ($method === 'POST') {
    $input = file_get_contents('php://input');
    write_log("DATA RECEIVED: " . substr($input, 0, 100) . "...");

    if (!$SUPABASE_URL || !$SUPABASE_KEY) {
        write_log("ERROR: Supabase credentials missing in .env");
        echo "OK";
        exit;
    }

    $lines = explode("\n", $input);
    $count = 0;

    foreach ($lines as $line) {
        $line = trim($line);
        if (empty($line))
            continue;

        // Parse: USERID  TIMESTAMP  STATUS  ...
        // e.g. 1	2024-02-10 16:00:00	1	1 ...
        $parts = preg_split('/\s+/', $line);

        if (count($parts) >= 2) {
            $userId = $parts[0];
            $dt = $parts[1] . ' ' . $parts[2];

            if (strtotime($dt)) {
                $isoTime = date('c', strtotime($dt));

                // Send to Supabase
                $url = $SUPABASE_URL . '/rest/v1/attendance_logs';
                $payload = json_encode([
                    'device_user_id' => $userId,
                    'timestamp' => $isoTime,
                    'punch_type' => 'check_in'
                ]);

                $ch = curl_init($url);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    "apikey: $SUPABASE_KEY",
                    "Authorization: Bearer $SUPABASE_KEY",
                    "Content-Type: application/json",
                    "Prefer: return=minimal"
                ]);

                $res = curl_exec($ch);
                $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);

                if ($code >= 200 && $code < 300) {
                    $count++;
                } else {
                    write_log("SUPABASE ERROR ($code): $res");
                }
            }
        }
    }

    write_log("PROCESSED: $count records saved.");
    echo "OK";
    exit;
}

// C. FALLBACK
echo "ADMS Server Ready (K13 Pro Mode). Path: /iclock/cdata.php";
?>