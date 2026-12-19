# 启动后端开发服务
# 说明：本机 Python 是 mini 发行版，venv 里 _ssl 的 DLL 依赖有加载问题，
# 所以用全局 Python + venv 的 site-packages 来运行，效果一致。
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:PYTHONPATH = Join-Path $root '.venv\Lib\site-packages'
Set-Location (Join-Path $root 'backend')
& 'D:\mini1\python.exe' -m uvicorn main:app --host 127.0.0.1 --port 8000
