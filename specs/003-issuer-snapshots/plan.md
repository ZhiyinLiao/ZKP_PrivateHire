# Stage 2 计划
[规格](spec.md) · [任务](tasks.md) · 2026-12-13

1. 复用 shared/protocol.ts 和 Stage 1 锁定依赖。shared/merkle.ts 以有序分层数组实现补空、路径生成与独立验根。
2. wallet/identity.ts 用随机字节拒绝采样。issuers/ 分别处理工作和认证批次，按位置返还路径；钱包独立重算承诺与根。
3. scripts/seed-demo.ts 在保存前逐一核验；公开快照和私有钱包分别写入。tests/issuers.ts 在临时目录验证真实文件、负例和重跑保护。

## 宪章复核
上游已复测；真实 Poseidon 运算不模拟验根。只用虚构数据，秘密限本地，继承原编码与叶子顺序。以 test:issuers 验收并回归前两阶段。无需修改协议或密钥。
