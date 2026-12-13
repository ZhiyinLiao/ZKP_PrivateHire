# Stage 1 实施计划
[规格](spec.md) · [任务](tasks.md) · 2026-12-13

1. 使用 Stage 0 锁定的 TypeScript、circomlibjs 和 Circom 2，在 shared/protocol.ts 统一 BN254 标量域编解码和协议函数。四类 JSON 边界见 [数据模型](data-model.md)。
2. 以参考实现一次性计算虚构向量。独立编写 circuits/HashVectors.circom，用真实 WASM witness 和 TypeScript 优化实现分别核对九项，保存经核验的只读基准。
3. tests/protocol.ts 检查符号位置和单字段变体；build/protocol 与 build/smoke 隔离。运行 [复测步骤](quickstart.md)。

## 宪章复查
上游冒烟已通过。使用真实电路，额外输出仅限虚构测试，不生成资格证明。按设计保留字段顺序，固定向量可复查。无新增依赖或协议变更。
