<#
 organizar-pokemon.ps1 - Reorganiza E:\Pokemon numa estrutura unica.

 USO (PowerShell):
   .\organizar-pokemon.ps1                         # SIMULACAO: mostra o que seria movido, nao altera nada
   .\organizar-pokemon.ps1 -Executar               # aplica
   .\organizar-pokemon.ps1 -Executar -ZipDoJogo "C:\Users\voce\Downloads\PrimeiroJogo2D.zip"

 ANTES DE EXECUTAR: feche o RetroHub (porta 8000), o PokeRogue (8002), terminais/editores abertos dentro
 dessas pastas e o Radmin/jogos que usem esses arquivos. Tudo e MOVIDO no mesmo disco (instantaneo, nada e copiado/apagado).
 Para voltar atras: execute o arquivo desfazer-organizacao.ps1 que o script cria na raiz.
#>
[CmdletBinding()]
param(
  [string]$Raiz = 'E:\Pokemon',
  [string]$ZipDoJogo = '',
  [switch]$Executar
)
$ErrorActionPreference = 'Stop'

$modo = if ($Executar) { 'EXECUTANDO' } else { 'SIMULACAO (nada sera alterado; use -Executar para aplicar)' }
Write-Host "== Organizar Pokemon: $modo ==" -ForegroundColor Cyan

# ---------- caminhos ----------
$antigoHub = Join-Path $Raiz 'Emuladores'
$antigoWeb = Join-Path $Raiz 'JogosWeb'
$novoHub   = Join-Path $Raiz 'RetroHub'
$jogos     = Join-Path $Raiz 'Jogos'
$novoWeb   = Join-Path $jogos 'Web'
$autorais  = Join-Path $jogos 'Autorais'
$bkHub     = Join-Path $Raiz 'Backups\RetroHub'
$bkWeb     = Join-Path $Raiz 'Backups\JogosWeb'
$docs      = Join-Path $Raiz 'Documentos'
$extras    = Join-Path $Raiz 'Extras'

# ---------- verificacoes ----------
foreach ($p in @($antigoHub, $antigoWeb)) {
  if (-not (Test-Path -LiteralPath $p)) { throw "Pasta nao encontrada: $p (ja foi organizado, ou a raiz esta errada?)" }
}
foreach ($p in @($novoHub, $novoWeb)) {
  if (Test-Path -LiteralPath $p) { throw "Destino ja existe: $p. Abortando para nao misturar pastas." }
}
$portas = Get-NetTCPConnection -State Listen -LocalPort 8000, 8001, 8002 -ErrorAction SilentlyContinue
if ($portas) {
  $lista = ($portas | ForEach-Object { $_.LocalPort } | Sort-Object -Unique) -join ', '
  if ($Executar) { throw "Ha servidores rodando nas portas: $lista. Feche o RetroHub/PokeRogue e tente de novo." }
  Write-Warning "Servidores rodando nas portas: $lista (feche antes de usar -Executar)."
}

# ---------- plano de movimentos ----------
$passos = New-Object System.Collections.Generic.List[object]
function Add-Passo($de, $para) { $passos.Add([pscustomobject]@{ De = $de; Para = $para }) }

# backups
Get-ChildItem -LiteralPath $antigoHub -Directory -Filter '_backup*' | ForEach-Object { Add-Passo $_.FullName (Join-Path $bkHub $_.Name) }
Get-ChildItem -LiteralPath $antigoWeb -Directory -Filter '_backup*' | ForEach-Object { Add-Passo $_.FullName (Join-Path $bkWeb $_.Name) }
# documentos soltos
Get-ChildItem -LiteralPath $antigoHub -File | Where-Object { $_.Extension -in '.pdf', '.xlsx', '.xls', '.docx', '.doc' } |
  ForEach-Object { Add-Passo $_.FullName (Join-Path $docs $_.Name) }
# extras que nao fazem parte do hub
foreach ($n in 'NightCoop-0.2.1-beta-2.5', 'NightCoop-0.2.1-beta-2.5.zip', 'CyberpunkAAAAAAA', 'hwi_855_6115', 'RobloxPlayerInstaller-H98G4H6WQC.exe') {
  $p = Join-Path $antigoHub $n
  if (Test-Path -LiteralPath $p) { Add-Passo $p (Join-Path $extras $n) }
}
# renomeia/move as duas pastas principais (por ultimo)
Add-Passo $antigoHub $novoHub
Add-Passo $antigoWeb $novoWeb

Write-Host "`nPlano:" -ForegroundColor Yellow
$passos | ForEach-Object { Write-Host ("  {0}`n    -> {1}" -f $_.De, $_.Para) }
if ($ZipDoJogo) { Write-Host ("  [zip do jogo] {0}`n    -> {1}" -f $ZipDoJogo, (Join-Path $autorais 'PrimeiroJogo2D')) }
Write-Host ("  [editar] hub-apps.json: '{0}/JogosWeb' -> '{0}/Jogos/Web'" -f ($Raiz -replace '\\', '/'))

if (-not $Executar) { Write-Host "`nSimulacao concluida. Rode com -Executar para aplicar." -ForegroundColor Green; return }

# ---------- execucao ----------
Start-Transcript -Path (Join-Path $Raiz 'organizar-log.txt') -Append | Out-Null
$feitos = New-Object System.Collections.Generic.List[object]
try {
  New-Item -ItemType Directory -Force -Path $jogos, $autorais, $bkHub, $bkWeb, $docs, $extras | Out-Null
  foreach ($p in $passos) {
    if (Test-Path -LiteralPath $p.Para) { throw "Destino ja existe: $($p.Para)" }
    Move-Item -LiteralPath $p.De -Destination $p.Para
    $feitos.Add($p)
    Write-Host "OK  $($p.De) -> $($p.Para)" -ForegroundColor Green
  }

  # caminhos absolutos do RetroHub
  $apps = Join-Path $novoHub 'hub-apps.json'
  $apps_bak = ''
  if (Test-Path -LiteralPath $apps) {
    $apps_bak = "$apps.bak-antes-organizar"
    Copy-Item -LiteralPath $apps -Destination $apps_bak -Force
    $fwd = $Raiz -replace '\\', '/'
    $txt = [IO.File]::ReadAllText($apps, [Text.Encoding]::UTF8)
    $txt = $txt.Replace("$fwd/JogosWeb", "$fwd/Jogos/Web").Replace("$fwd/Emuladores", "$fwd/RetroHub")
    [IO.File]::WriteAllText($apps, $txt, (New-Object Text.UTF8Encoding $false))
    Write-Host "OK  hub-apps.json atualizado (backup: $apps_bak)" -ForegroundColor Green
  }

  # jogo autoral
  if ($ZipDoJogo) {
    if (-not (Test-Path -LiteralPath $ZipDoJogo)) { throw "Zip nao encontrado: $ZipDoJogo" }
    $tmp = Join-Path $env:TEMP ('pj2d_' + [guid]::NewGuid().ToString('N'))
    Expand-Archive -LiteralPath $ZipDoJogo -DestinationPath $tmp
    $itens = @(Get-ChildItem -LiteralPath $tmp)
    $destJogo = Join-Path $autorais 'PrimeiroJogo2D'
    if ($itens.Count -eq 1 -and $itens[0].PSIsContainer) { Move-Item -LiteralPath $itens[0].FullName -Destination $destJogo }
    else { Move-Item -LiteralPath $tmp -Destination $destJogo }
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "OK  jogo extraido em $destJogo (rode 'npm install' e 'npm start' la dentro)" -ForegroundColor Green
  }

  # README da raiz
  $readme = @'
# E:\Pokemon

    Pokemon\
    |-- RetroHub\            hub de emuladores (server.js, HubEmuladores.html, porta 8000)
    |   |-- Pokemon\         ROMs (GBA, Nintendo DS, Switch 1)
    |   |-- Saves\           saves e capas
    |   |-- emulatorjs\      emuladores
    |   |-- Logs\
    |   `-- hub-apps.json    projetos que aparecem no hub
    |-- Jogos\
    |   |-- Web\             PokeRogue, PokeClicker, pokeemerald, showdown
    |   `-- Autorais\        seus jogos (PrimeiroJogo2D - estilo GBA)
    |-- Backups\             RetroHub\ e JogosWeb\ (pastas _backup_*)
    |-- Documentos\          PDFs e planilhas
    `-- Extras\              NightCoop, Cyberpunk, instaladores

Para iniciar o hub: cd RetroHub; node server.js  ->  http://localhost:8000
Para desfazer a organizacao: .\desfazer-organizacao.ps1
'@
  Set-Content -LiteralPath (Join-Path $Raiz 'README.md') -Value $readme -Encoding UTF8
}
catch {
  Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Movimentos ja feitos ficaram registrados; use desfazer-organizacao.ps1 para reverter." -ForegroundColor Yellow
}
finally {
  # script de desfazer (ordem inversa)
  $q = { param($s) $s.Replace("'", "''") }
  $linhas = @('$ErrorActionPreference = ''Stop''')
  if ($apps_bak) { $linhas += "Copy-Item -LiteralPath '$(& $q $apps_bak)' -Destination '$(& $q $apps)' -Force" }
  for ($i = $feitos.Count - 1; $i -ge 0; $i--) {
    $linhas += "Move-Item -LiteralPath '$(& $q $feitos[$i].Para)' -Destination '$(& $q $feitos[$i].De)'"
  }
  $linhas += "Write-Host 'Organizacao desfeita.' -ForegroundColor Green"
  Set-Content -LiteralPath (Join-Path $Raiz 'desfazer-organizacao.ps1') -Value $linhas -Encoding UTF8
  Stop-Transcript | Out-Null
}

Write-Host "`nConcluido. Proximos passos:" -ForegroundColor Cyan
Write-Host "  1) cd $novoHub ; node server.js        (hub em http://localhost:8000)"
Write-Host "  2) Atalhos/.bat/.lnk antigos que apontavam para Emuladores ou JogosWeb precisam ser atualizados."
