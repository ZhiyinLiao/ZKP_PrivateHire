# Stage 0 任务

## 基础
- [x] T001 锁定 package.json、package-lock.json 与 tsconfig.json，核对 .gitignore。
- [x] T002 在 circuits/Smoke.circom 定义平方关系，在 tests/smoke.ts 建立独立构建目录与参数校验。

## US1 · 真实证明
- [x] T003 [US1] 在 tests/smoke.ts 生成并验证唯一输出 49 的证明。

## US2 · 篡改检查
- [x] T004 [US2] 在 tests/smoke.ts 复用 T003 的 proof 和密钥，断言 50 被拒绝。

## 复现和交接
- [x] T005 检查 tests/smoke.ts 的跨目录编译退出行为，从空目录安装并复测两项验收。
- [x] T006 核对 README.md、PROGRESS.md 及参数校验值，完成交接。

依赖顺序为 T001 到 T006，US2 必须复用 US1，串行执行。验收入口见 contracts/smoke.md。
