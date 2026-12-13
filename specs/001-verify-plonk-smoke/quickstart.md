# Stage 0 复测
按 [README](../../README.md) 安装，在根目录运行 npm run test:smoke。检查两行 PASS 和退出码，再进入日志指定的运行目录核对 SHA256SUMS。对照 [进度](../../PROGRESS.md) 查看已测环境。
在新检出中可用 `SPECIFY_FEATURE=001-verify-plonk-smoke .specify/scripts/bash/check-prerequisites.sh --json --require-tasks --include-tasks` 检查规格目录。
