# Desfaz o início automático criado por instalar-inicio-automatico.ps1
$destino = Join-Path ([Environment]::GetFolderPath('Startup')) 'Mudanca e Vendas.vbs'
if (Test-Path $destino) {
  Remove-Item $destino
  Write-Host "Inicio automatico removido."
} else {
  Write-Host "Nada para remover."
}
