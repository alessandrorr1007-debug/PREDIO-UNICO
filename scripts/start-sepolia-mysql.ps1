$ErrorActionPreference = 'Stop'
$base=(Resolve-Path "$PSScriptRoot/../.cache/mysql-8.4.13/mysql-8.4.13-winx64").Path
$dir=(Resolve-Path "$PSScriptRoot/../storage/private/mysql-sepolia").Path
if(!(Test-Path -LiteralPath "$dir/data/mysql.ibd")){throw 'Falta el directorio de datos de Sepolia.'}
function Test-PredioSepoliaListener {
  $listener = Get-NetTCPConnection -LocalPort 33317 -State Listen -ErrorAction SilentlyContinue
  if(!$listener){return $false}
  $service=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
  if($listener.LocalAddress -ne '127.0.0.1' -or $service.Name -ne 'mysqld.exe' -or !$service.CommandLine.Contains("$dir\data")){throw 'Puerto ocupado por otra instancia.'}
  return $true
}
if(Test-PredioSepoliaListener){
  Write-Output 'MySQL Sepolia ya está activo.'
  return
}
$arguments='--no-defaults --basedir="'+$base+'" --datadir="'+$dir+'\data" --port=33317 --bind-address=127.0.0.1 --mysqlx=OFF --log-error="'+$dir+'\server.log"'
$proc=Start-Process -FilePath "$base/bin/mysqld.exe" -ArgumentList $arguments -WindowStyle Hidden -PassThru
for($i=0;$i -lt 30;$i++){
  Start-Sleep -Milliseconds 500
  if($proc.HasExited){throw 'Falló el arranque de MySQL Sepolia.'}
  if(Test-PredioSepoliaListener){
    Write-Output 'MySQL Sepolia en 127.0.0.1:33317'
    return
  }
}
throw 'No se confirmó el arranque de MySQL Sepolia.'
