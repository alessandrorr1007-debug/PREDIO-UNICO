$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Join-Path $PSScriptRoot "..\..")
$node = ".cache\runtime\node_modules\node-win-x64\bin\node.exe"
if (!(Test-Path -LiteralPath $node)) { $node = (Get-Command node.exe).Source }
$password = Read-Host "MySQL local - contrasena de root (entrada oculta)" -AsSecureString
try {
    if (!$password.Length) { throw "Contrasena vacia." }
    ConvertFrom-SecureString -SecureString $password | & $node scripts/sepolia/provision-v2.mjs
    if ($LASTEXITCODE) { throw "No se pudo completar el aprovisionamiento." }
} finally { $password.Dispose() }
