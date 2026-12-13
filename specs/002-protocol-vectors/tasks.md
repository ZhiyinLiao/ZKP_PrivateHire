# Stage 1 任务
## 基础
- [x] T001 复核 PROGRESS.md 与 Stage 0 冒烟结果。
## US1
- [x] T002 [US1] 在 shared/protocol.ts 定义域编码与交换类型，在 tests/protocol.ts 验证边界。
## US2
- [x] T003 [US2] 实现 shared/protocol.ts 的七类哈希和 circuits/HashVectors.circom。
- [x] T004 [US2] 用 tests/fixtures/vectors.json 核对九项与公开对顺序。
## US3
- [x] T005 [US3] 在 tests/protocol.ts 比对四种变体的影响范围。
## 交接
- [x] T006 回归两个 npm 脚本，更新 README.md、PROGRESS.md。

依次执行 T001–T006，T003 的两端可独立实现。验收标准见 spec.md。
