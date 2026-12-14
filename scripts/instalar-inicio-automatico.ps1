# Faz o Mudanca & Vendas ligar sozinho (sem janela) sempre que você entrar no Windows.
# Cria um atalho na pasta Inicializar do seu usuário. Não precisa de administrador.
# Para desfazer: scripts\remover-inicio-automatico.ps1

$projeto = Split-Path -Parent $PSScriptRoot
$startup = [Environment]::GetFolderPath('Startup')
$destino = Join-Path $startup 'Mudanca e Vendas.vbs'
New-Item -ItemType Directory -Force (Join-Path $projeto 'data') | Out-Null

# Roda "npm start" escondido e guarda o que ele escreve em data\servidor.log
$vbs = @"
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = "$projeto"
shell.Run "cmd /c npm start > ""$projeto\data\servidor.log"" 2>&1", 0, False
"@
Set-Content -Path $destino -Value $vbs -Encoding ASCII

Write-Host "Instalado: $destino"
Write-Host "O app vai ligar sozinho no proximo login. Registro em: $projeto\data\servidor.log"
