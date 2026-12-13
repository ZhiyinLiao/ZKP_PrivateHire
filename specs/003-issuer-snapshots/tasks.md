# Stage 2 任务
## 基础
- [x] T001 核对设计、PROGRESS.md、test:protocol。
- [x] T002 实现 shared/merkle.ts，以深度 4 调试。
## 签发
- [x] T003 [US1] 实现 wallet/identity.ts 及 issuers/ 两入口。
## 离线验证
- [x] T004 [US2] 实现钱包核验及 tests/issuers.ts 中的路径负例。
## 演示
- [x] T005 [US3] 实现 scripts/seed-demo.ts 和深度 8 文件验证、隐私及重跑测试。
## 交接
- [x] T006 回归、更新 README.md 与 PROGRESS.md。
按编号执行。T002 与 T003 的随机数部分互不依赖，T005 依赖 T004。
