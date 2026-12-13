# Copies this project to the Lightsail machine and starts it.
# Usage: .\scripts\deploy-lightsail.ps1 -HostName 1.2.3.4
param(
  [Parameter(Mandatory = $true)][string]$HostName
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Pem = Join-Path $Root 'orion-lightsail.pem'
if (-not (Test-Path $Pem)) { throw "Missing $Pem. Run provision-lightsail.ps1 first." }

Push-Location (Join-Path $Root 'frontend')
if (-not (Test-Path 'node_modules')) {
  npm ci
  if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
}
npm run build
if ($LASTEXITCODE -ne 0) { throw 'frontend build failed' }
Pop-Location

$archive = Join-Path $env:TEMP 'orion-deploy.tgz'
if (Test-Path $archive) { Remove-Item $archive }
Push-Location $Root
tar --exclude .git --exclude node_modules --exclude backend/.venv --exclude backend/.env --exclude *.pem -czf $archive .
if ($LASTEXITCODE -ne 0) { throw 'Could not pack the project.' }
Pop-Location

$ssh = @('-i', $Pem, '-o', 'StrictHostKeyChecking=accept-new', "ubuntu@$HostName")
ssh @ssh "sudo mkdir -p /opt/orion && sudo chown ubuntu:ubuntu /opt/orion"
scp -i $Pem -o StrictHostKeyChecking=accept-new $archive "ubuntu@${HostName}:/tmp/orion-deploy.tgz"
$envFile = Join-Path $Root 'backend\.env'
$envText = Get-Content -Raw $envFile
if ($envText -match '(?m)^ALLOWED_ORIGINS=') {
  $envText = [regex]::Replace($envText, '(?m)^ALLOWED_ORIGINS=.*$', "ALLOWED_ORIGINS=http://${HostName},https://$($HostName -replace '\.','-').sslip.io,http://localhost:5173")
} else {
  $envText = $envText.TrimEnd() + "`nALLOWED_ORIGINS=http://${HostName},https://$($HostName -replace '\.','-').sslip.io,http://localhost:5173`n"
}
$tempEnv = Join-Path $env:TEMP 'orion.env'
Set-Content -Path $tempEnv -Value $envText -NoNewline
scp -i $Pem -o StrictHostKeyChecking=accept-new $tempEnv "ubuntu@${HostName}:/tmp/orion.env"
Remove-Item $tempEnv
ssh @ssh "rm -rf /opt/orion/frontend/dist && tar -xzf /tmp/orion-deploy.tgz -C /opt/orion && mv /tmp/orion.env /opt/orion/backend/.env && rm -f /tmp/orion-deploy.tgz && chmod 600 /opt/orion/backend/.env && sed -i 's/\r$//' /opt/orion/scripts/lightsail-remote.sh && LIGHTSAIL_HOST=${HostName} bash /opt/orion/scripts/lightsail-remote.sh"
if ($LASTEXITCODE -ne 0) { throw 'The server setup did not finish.' }
Remove-Item $archive
Write-Host "Deployed to http://${HostName}"
