@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

title 大雁本地服务 - 关闭此窗口即停止服务
echo ===============================================
echo   大雁本地服务（WG-Connect，端口 8554）
echo   关闭这个窗口或按 Ctrl+C 即可停止服务
echo ===============================================
echo.

where python >nul 2>&1
if errorlevel 1 (
    where py >nul 2>&1
    if errorlevel 1 (
        echo 没有找到 Python。请安装 Python 3 并加入 PATH，
        echo 或直接双击打包好的 wg_connect 程序。
        echo.
        pause
        exit /b 1
    )
    set "PYRUN=py"
) else (
    set "PYRUN=python"
)

%PYRUN% "apps\wg_connect\server.py"

echo.
echo 服务已退出。
pause
