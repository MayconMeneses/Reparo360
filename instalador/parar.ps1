# Desliga o sistema e o banco. Os dados ficam guardados (nada é apagado).
. (Join-Path $PSScriptRoot 'comum.ps1')
Set-Location $script:Raiz

Passo 'Desligando o Reparo360'
$textoPid = if (Test-Path $script:ArquivoPid) { (Get-Content $script:ArquivoPid -ErrorAction SilentlyContinue | Select-Object -First 1) } else { $null }
$id = 0
if (-not [int]::TryParse([string]$textoPid, [ref]$id)) {
    Remove-Item $script:ArquivoPid -ErrorAction SilentlyContinue
    Ok 'O sistema já estava desligado'
} else {
    $processo = Get-Process -Id $id -ErrorAction SilentlyContinue
    if (-not $processo) {
        Ok 'O sistema já estava desligado'
    } elseif ($processo.ProcessName -ne 'node') {
        Aviso ('O PID ' + $id + ' agora pertence a ' + $processo.ProcessName + ', não ao servidor do Reparo360. Nada foi encerrado.')
    } else {
        # O PID pode ter sido reaproveitado por outro processo node: só encerra se a linha de comando for a do projeto.
        $comando = (Get-CimInstance Win32_Process -Filter ('ProcessId = ' + $id) -ErrorAction SilentlyContinue).CommandLine
        if (-not $comando -or $comando -notmatch 'apps[\\/]api[\\/]dist[\\/]server\.js') {
            Aviso ('O PID ' + $id + ' é um processo node, mas não o servidor do Reparo360. Nada foi encerrado.')
        } else {
            Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
            Ok 'Sistema desligado'
        }
    }
    Remove-Item $script:ArquivoPid -ErrorAction SilentlyContinue
}

if ((Tem-Comando 'docker') -and (Docker-Pronto)) {
    & docker compose stop
    if ($LASTEXITCODE -eq 0) { Ok 'Banco de dados desligado (os dados continuam guardados)' } else { Aviso 'Não consegui desligar o banco.' }
}
