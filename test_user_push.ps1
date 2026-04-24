$url = "http://localhost:8081/iclock/cdata.aspx?table=USER&SN=NFZ8253801012"
$body = "101	Mock User 101	1234	1	0	0`n102	Mock User 102	1234	1	0	0"
Invoke-WebRequest -Method Post -Uri $url -Body $body -ContentType "text/plain"
