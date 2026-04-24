$headers = @{
    "Content-Type" = "text/plain"
}
$body = "999`t1001`t1`t2026-02-13 10:00:00`t0`t0"
$url = "http://localhost:8081/iclock/cdata?table=ATTLOG&SN=TESTDEVICE"

try {
    $response = Invoke-RestMethod -Uri $url -Method Post -Headers $headers -Body $body
    Write-Host "Server Response: $response"
} catch {
    Write-Host "Error: $($_.Exception.Message)"
}
