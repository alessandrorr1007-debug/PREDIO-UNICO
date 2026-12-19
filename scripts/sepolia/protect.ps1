$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Join-Path $PSScriptRoot "..\..")
$node = ".cache\runtime\node_modules\node-win-x64\bin\node.exe"
if (!(Test-Path -LiteralPath $node)) { $node = (Get-Command node.exe).Source }
if (Test-Path -LiteralPath "storage/private/sepolia-v2/signers.dpapi") {
    throw "Ya hay firmantes protegidos. No se reemplazaron."
}
$encrypted = foreach ($role in @("Aprobacion", "Aceptacion")) {
    $key = Read-Host "Sepolia - $role - clave privada de la cuenta de prueba (entrada oculta)" -AsSecureString
    try {
        if ($key.Length -notin 64,66) { throw "Longitud incorrecta. Usa la clave individual de la cuenta de prueba." }
        ConvertFrom-SecureString -SecureString $key
    } finally { $key.Dispose() }
}
ConvertTo-Json -InputObject @($encrypted) -Compress | & $node scripts/sepolia/save-signers.mjs
if ($LASTEXITCODE -ne 0) { throw "No se pudo guardar el par de firmantes." }
