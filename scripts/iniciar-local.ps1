param([switch]$SinNavegador, [switch]$SoloComprobar, [switch]$SinWifi, [switch]$SinPublico)
$ErrorActionPreference = 'Stop'
$env:PSModulePath = Join-Path $PSHOME 'Modules'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $url = 'http://127.0.0.1:13007'
    $manifest = Get-Content -Raw -LiteralPath 'deployments/sepolia-v2.json' | ConvertFrom-Json
    if (!$SoloComprobar) {
        if (Get-NetTCPConnection -LocalPort 13007 -State Listen -ErrorAction SilentlyContinue) {
            throw 'Puerto 13007 ocupado. Cierra la demo anterior antes de actualizar o usa npm run demo:check.'
        }
        $stamp = 'node_modules/.predio-lock'
        $hash = ((Get-FileHash package-lock.json,package.json).Hash -join '-') + (node -v)
        if (!(Test-Path $stamp) -or (Get-Content $stamp -Raw).Trim() -ne $hash -or !(Test-Path node_modules/.package-lock.json)) {
            npm.cmd ci --no-audit --no-fund --include=dev
            if ($LASTEXITCODE) { throw 'Fallo npm ci. Revisa Node, npm y la conexion.' }
            Set-Content -Path $stamp -Value $hash
        }
        $required = @('.env','.env.sepolia-v2','storage/private/sepolia-v2/migrate.env')
        $missing = @($required | Where-Object { !(Test-Path -LiteralPath $_ -PathType Leaf) })
        if ($missing.Count) {
            foreach ($file in $missing) { Write-Warning "Falta $file" }
            if (!(Test-Path 'storage/private/sepolia-v2/signers.dpapi')) { Write-Warning 'Falta storage/private/sepolia-v2/signers.dpapi' }
            if (!(Test-Path 'storage/private/sepolia-v2/documents')) { Write-Warning 'Falta storage/private/sepolia-v2/documents para los expedientes originales.' }
            throw 'Configuracion V2 incompleta. Consulta la preparacion privada del README.'
        }
        if (!(Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
            $services = @(Get-Service -Name 'MySQL*' -ErrorAction SilentlyContinue | Where-Object DisplayName -NotMatch 'Router')
            if ($services.Count -eq 1 -and $services[0].Status -eq 'Stopped') {
                Start-Service -InputObject $services[0]
            }
            for ($i=0; $i -lt 15; $i++) {
                if (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue) { break }
                Start-Sleep -Seconds 1
            }
            if ($i -eq 15) { throw 'Inicia MySQL local en el puerto 3306.' }
        }
        if (!(Test-Path 'storage/private/sepolia-v2/signers.dpapi')) {
            & "$PSScriptRoot/sepolia/protect.ps1"
        }
        $flags = @('--sepolia-v2','--demo')
        if (!$SinPublico) { $flags += '--publico' } elseif (!$SinWifi) { $flags += '--wifi' }
        if (!$SinNavegador) { $flags += '--browser' }
        & node backend/server.js @flags
        if ($LASTEXITCODE) { throw 'No se pudo ejecutar la demo V2.' }
        return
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

} finally {
    Pop-Location
}
