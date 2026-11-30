@echo off
setlocal
chcp 65001 >nul

echo ===============================================
echo   停止大雁本地服务（WG-Connect，端口 8554）
echo ===============================================
echo.

set "STOPPED="
for /f %%A in ('powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*wg_connect*' -and $_.Name -notlike 'powershell*' -and $_.Name -notlike 'cmd*' } | Select-Object -ExpandProperty ProcessId"') do (
    echo   结束进程 PID %%A
    taskkill /PID %%A /F >nul 2>&1
    set "STOPPED=1"
)

if defined STOPPED (
    echo.
    echo 已停止大雁本地服务。
) else (
    echo   没有找到正在运行的大雁本地服务，端口 8554 目前空闲。
)

echo.
pause
