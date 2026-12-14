$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Test-PredioPort([int]$Number) {
  return [bool]([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | Where-Object Port -eq $Number)
}
function Start-PredioService([int]$PortNumber,[string]$Program,[string]$Arguments,[string]$Label) {
  if (Test-PredioPort $PortNumber) { return }
  $log = ".cache/t020-control/$Label-$(Get-Date -Format yyyyMMddHHmmss)"
  $service = Start-Process -FilePath $Program -ArgumentList $Arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput "$log.log" -RedirectStandardError "$log.err"
  for ($i=0; $i -lt 240; $i++) {
    if (Test-PredioPort $PortNumber) { return }
    if ($service.HasExited) { break }
    Start-Sleep -Milliseconds 500
  }
  throw "No arrancó $Label. Revisa $log.err"
}
foreach ($file in @('storage/private/t020-chain.json','.cache/phase6/server.env','.cache/phase6/recovered.json','.cache/mysql-8.4.13/data-phase5/mysql.ibd')) {
  if (!(Test-Path -LiteralPath $file)) { throw "Falta $file" }
}
$base=(Resolve-Path .cache/mysql-8.4.13).Path
Start-PredioService 33316 "$base/mysql-8.4.13-winx64/bin/mysqld.exe" ('--no-defaults --basedir="'+$base+'\mysql-8.4.13-winx64" --datadir="'+$base+'\data-phase5" --port=33316 --bind-address=127.0.0.1 --mysqlx=OFF --log-error="'+$base+'\server.log"') 'mysql'
Start-PredioService 8545 node.exe 'scripts/t020-node.js' 'chain'
$manifest=Get-Content .cache/phase6/recovered.json -Raw | ConvertFrom-Json
$block=Invoke-RestMethod http://127.0.0.1:8545 -Method Post -ContentType application/json -Body '{"jsonrpc":"2.0","id":1,"method":"eth_getBlockByNumber","params":["0x3",false]}'
if ($block.result.hash -ne $manifest.binding.blockHash) {throw 'El nodo activo pertenece a otro despliegue.'}
Start-PredioService 3000 node.exe '--env-file=.cache/phase6/server.env backend/server.js' 'api'
for ($i=0; $i -lt 30; $i++) {
  $health=Invoke-RestMethod http://127.0.0.1:3000/api/v1/health
  if ($health.database -eq 'ok' -and $health.chainId -eq 31337 -and $health.stale -eq $false) {
    $health
    return
  }
  Start-Sleep 2
}
throw 'Cadena sin reconciliar.'
