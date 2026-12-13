# Creates the 2 GB Lightsail machine in Mumbai. Run this after `aws configure`.
# The SSH private key is written to orion-lightsail.pem and is not printed.
$ErrorActionPreference = 'Stop'
$Region = 'ap-south-1'
$Name = 'orion'
$KeyName = 'orion-deploy'
$Pem = Join-Path $PSScriptRoot '..\orion-lightsail.pem'

aws sts get-caller-identity --region $Region | Out-Host

$existing = aws lightsail get-instances --region $Region --output json | ConvertFrom-Json
$names = @()
if ($existing.instances) { $names = @($existing.instances.name) }
if ($names -contains $Name) {
  Write-Host "Instance $Name already exists."
} else {
  $bundles = aws lightsail get-bundles --region $Region --output json | ConvertFrom-Json
  $bundle = @($bundles.bundles | Where-Object { $_.ramSizeInGb -eq 2 -and $_.isActive })[0].bundleId
  if (-not $bundle) { throw 'No active 2 GB Lightsail bundle was found.' }
  Write-Host "Using bundle $bundle"

  $prints = aws lightsail get-blueprints --region $Region --output json | ConvertFrom-Json
  $blueprint = @($prints.blueprints | Where-Object { $_.blueprintId -like 'ubuntu_*' -and $_.isActive } | Sort-Object blueprintId -Descending)[0].blueprintId
  if (-not $blueprint) { throw 'No active Ubuntu blueprint was found.' }
  Write-Host "Using blueprint $blueprint"

  $keys = aws lightsail get-key-pairs --region $Region --output json | ConvertFrom-Json
  $keyNames = @()
  if ($keys.keyPairs) { $keyNames = @($keys.keyPairs.name) }
  if ($keyNames -notcontains $KeyName) {
    $created = aws lightsail create-key-pair --region $Region --key-pair-name $KeyName --output json | ConvertFrom-Json
    $material = $created.privateKeyBase64
    if (-not $material) { $material = $created.privateKey }
    if (-not $material) { throw 'Lightsail did not return a private key.' }
    if ($material -match 'BEGIN') {
      [IO.File]::WriteAllText($Pem, $material.Trim() + "`n")
    } else {
      [IO.File]::WriteAllBytes($Pem, [Convert]::FromBase64String(($material -replace '\s', '')))
    }
    icacls $Pem /inheritance:r /grant:r "$($env:USERNAME):(R)" | Out-Null
    Write-Host "Saved the SSH key to $Pem"
  } elseif (-not (Test-Path $Pem)) {
    throw "The key pair $KeyName already exists in AWS, but $Pem is missing. Create a new key pair name or restore the file."
  }

  aws lightsail create-instances --region $Region --instance-names $Name --availability-zone "${Region}a" --blueprint-id $blueprint --bundle-id $bundle --key-pair-name $KeyName | Out-Host
  Write-Host 'Waiting for the instance to start...'
  do {
    Start-Sleep -Seconds 15
    $state = aws lightsail get-instance-state --region $Region --instance-name $Name --query 'state.name' --output text
    Write-Host $state
  } while ($state -ne 'running')
}

aws lightsail put-instance-public-ports --region $Region --instance-name $Name --port-infos "fromPort=22,toPort=22,protocol=tcp" "fromPort=80,toPort=80,protocol=tcp" "fromPort=443,toPort=443,protocol=tcp" | Out-Null
$ip = aws lightsail get-instance --region $Region --instance-name $Name --query 'instance.publicIpAddress' --output text
Write-Host "Public IP: $ip"
