# Stage 0 实施计划

2026-12-13 · [需求](spec.md) · [任务](tasks.md)

## 技术路线
1. FR-01 用 npm 锁定 Node 工具链，TypeScript 严格检查，按 README 从空目录验证安装。
2. FR-02 在 circuits/Smoke.circom 约束平方。tests/smoke.ts 为每次运行分配独立目录，编译 R1CS、WASM、符号表，准备并验证 BN254 参数，设置 PLONK 并导出密钥。
3. FR-03 检查验证密钥协议、公开值数量、实际域容量。用同一证明逐项执行 [验收契约](contracts/smoke.md)。在不同工作目录复测，尤其检查编译进程是否退出。
4. FR-04 在 PROGRESS.md 登记结果，并以 README 和 [快速复测](quickstart.md) 交接。

## 宪章检查
设计和交付均对照原则 I–V。仅验收 Stage 0，使用真实证明和单变量负例，私有输入仅在内存中处理，不改变资格协议，锁文件与独立目录支持复现。无例外。

## 项目结构
单一 npm 项目，无服务端及数据库。源码位于 circuits/ 与 tests/，参数和密钥仅留在 build/smoke/。决策见 [research.md](research.md)，数据关系见 [data-model.md](data-model.md)。
