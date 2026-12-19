# 一键构建 Sec-LLM 工具沙箱镜像（需要 Docker Desktop 已启动、代理已就绪）
Set-Location 'D:\AUST\大创\团支书njq\Sec-LLM-4.0'
Write-Host '开始构建沙箱镜像 sec-llm-sandbox:latest ...' -ForegroundColor Cyan
docker build -f sandbox/Dockerfile -t sec-llm-sandbox:latest .
if ($LASTEXITCODE -eq 0) {
    Write-Host "`n构建成功，当前镜像：" -ForegroundColor Green
    docker images | Select-String 'sec-llm-sandbox'
} else {
    Write-Host "`n构建失败，请把上面红色报错原文发给助手。" -ForegroundColor Red
}
Read-Host "`n按回车退出"
