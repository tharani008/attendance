$headers = @{}
$body = "999`t1001`t1`t2026-02-13 10:00:00`t0`t0"
# Corrected URL format based on server.js: /iclock/cdata?table=ATTLOG
$url = "http://localhost:8081/iclock/cdata?table=ATTLOG&SN=TESTDEVICE"

try {
    # Using Invoke-WebRequest for better error handling and raw content post
    $response = Invoke-WebRequest -Uri $url -Method Post -Body $body -ContentType "text/plain"
    Write-Host "Server Response: $($response.Content)"
} catch {
    Write-Host "Error: $($_.Exception.Message)"
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        Write-Host "Server Error Details: $($reader.ReadToEnd())"
    }
}
