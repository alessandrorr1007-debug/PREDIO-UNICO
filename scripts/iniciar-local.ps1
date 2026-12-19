param([switch]$SinNavegador, [switch]$SoloComprobar)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $url = 'http://127.0.0.1:13007'
    $manifest = Get-Content -Raw -LiteralPath 'deployments/sepolia-v2.json' | ConvertFrom-Json
    $node = Join-Path $PWD '.cache/runtime/node_modules/node-win-x64/bin/node.exe'
    if (!(Test-Path -LiteralPath $node)) { $node = (Get-Command node.exe).Source }
    $mysql = Get-Service -Name MySQL80 -ErrorAction SilentlyContinue
    if ($mysql -and $mysql.Status -eq 'Stopped' -and !$SoloComprobar) {
        Start-Service -Name MySQL80
        $mysql.Refresh()
    }
    if ($mysql) { Write-Output "MySQL80 | estado $($mysql.Status) | inicio $($mysql.StartType)" }
    if (!$SoloComprobar) {
        for ($i=0; $i -lt 20; $i++) {
            if (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue) { break }
            Start-Sleep -Seconds 1
        }
    }
    if (!(Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
        throw 'MySQL local no escucha en 3306. Comprueba el servicio antes de continuar.'
    }
    if (!(Get-NetTCPConnection -LocalPort 13007 -State Listen -ErrorAction SilentlyContinue)) {
        if ($SoloComprobar) { throw 'API local apagada. Ejecuta npm run demo.' }
        $server = Start-Process -WindowStyle Hidden -FilePath $node -ArgumentList 'backend/server.js','--sepolia-v2' -WorkingDirectory $PWD -PassThru
        for ($i=0; $i -lt 60; $i++) {
            Start-Sleep -Seconds 1
            if ($server.HasExited) { throw 'V2 no pudo iniciar. Revisa el perfil local, MySQL y los firmantes.' }
            if (Get-NetTCPConnection -LocalPort 13007 -State Listen -ErrorAction SilentlyContinue) { break }
        }
    }
    $chain = Invoke-RestMethod "$url/api/v1/chain/config" -MaximumRedirection 0 -TimeoutSec 10
    if ($chain.chainId -ne 11155111 -or $chain.nft -ne $manifest.contracts.PredioNFT.address -or
        $chain.market -ne $manifest.contracts.PredioMarketplace.address) {
        throw 'El puerto 13007 pertenece a otro perfil. No se ha detenido ningun servicio.'
    }
    $health = Invoke-RestMethod "$url/api/v1/health" -MaximumRedirection 0 -TimeoutSec 10
    if ($health.database -ne 'ok' -or $health.chainId -ne 11155111) { throw 'Revisa MySQL y Sepolia.' }
    if ($SoloComprobar -and $health.stale) { throw 'Sepolia sin sincronizar. Repite la comprobacion en unos segundos.' }
    if ($health.stale) { Write-Warning 'Sincronizando Sepolia. Espera antes de firmar.' }
    Write-Output "PredioUnico V2 | $url | MySQL OK | Sepolia | bloque $($health.height)"
    if (!$SinNavegador -and !$SoloComprobar) { Start-Process -FilePath $url }
} finally {
    Pop-Location
}
