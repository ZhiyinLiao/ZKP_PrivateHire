# PrivateHire

已完成最小 PLONK 证明、协议一致性及模拟签发（Stage 0–2）。项目根目录是 ZKP_PrivateHire，以下命令都在仓库根目录执行。

## 从空目录复现

安装 Git 和 Node.js（含 npm）。实测 macOS arm64、Node 23.9.0、npm 10.9.2。依赖由 package-lock.json 锁定，包含 TypeScript 5.9.3、circom2 0.2.23（Circom 编译器 2.2.3）、snarkjs 0.8.0、circomlib 2.0.5、circomlibjs 0.1.7，无需全局安装或 Rust。

将包含本阶段文件的源码复制到空目录，进入该目录。最少需要 package.json、package-lock.json、tsconfig.json、circuits/、shared/、tests/、wallet/、issuers/ 和 scripts/。首次安装需要访问 npm 官方源。

```sh
npm ci --registry=https://registry.npmjs.org
npm run test:smoke
```

测试先执行 TypeScript 类型检查，随后编译 circuits/Smoke.circom，生成参数并验证，执行 PLONK setup、导出验证密钥、在内存中计算 witness 并生成证明。仅有一个私有输入 x 和一个公开输出 square。成功时最后两行为

```text
PASS x=7, [49] accepted
PASS same proof, [50] rejected
```

任一命令或断言失败均以非零状态退出。每次运行在 build/smoke/run-* 下创建独立目录，日志的 Artifacts 行给出具体路径。该目录包含 Smoke.r1cs、Smoke.sym、Smoke_js/Smoke.wasm、Smoke.zkey、verification_key.json 和参数文件。重建无需历史产物。

## 测试参数

snarkjs 在本地生成 BN254（bn128）Powers of Tau，使用 32 字节随机熵做单方贡献，准备 Phase 2 并执行 powersoftau verify。power 为 6，容量 64，实测 PLONK 域大小为 8。每次生成的 final.ptau 不同，在对应运行目录执行 `shasum -a 256 -c SHA256SUMS` 检查文件完整性。单方参数仅供冒烟测试，正式资格电路需另选容量足够且来源可信的参数。

本地钱包和私有输入分别存入 local/ 和 private/，数据库放在 local/，生成物放在 build/、params/ 或 out/。这些目录已从 Git 排除。

## 开发交接
先读 [项目宪章](.specify/memory/constitution.md) 和 [进度](PROGRESS.md)。[Stage 0 规格](specs/001-verify-plonk-smoke/spec.md) 对应 Spec Kit 编号 001。后续每阶段先用 $speckit-specify 写验收场景，再用 $speckit-plan、$speckit-tasks 和 $speckit-implement 推进，复测并追加进度。原始设计指南保存在仓库外的 Final Project/PrivateHire_ZKP_Design.md。

## Stage 1 · 协议一致性

安装依赖后运行 `npm run test:protocol`。测试会编译 circuits/HashVectors.circom，在 build/protocol/run-* 内计算五组虚构 witness，逐组校验 R1CS，并将九个输出与 TypeScript 比较。基准值固定在 tests/fixtures/vectors.json。正常结果包含编码检查及五行 9/9。

[协议契约](specs/002-protocol-vectors/contracts/protocol.md) 定义七个标签和哈希顺序。[数据模型](specs/002-protocol-vectors/data-model.md) 约定岗位、凭证、钱包及提交包的交接格式。shared/protocol.ts 中 parseField 和 encodeField 负责在 JSON 字符串与 bigint 间转换。不要用 Number 解析域值。

HashVectors 公开中间值，只适用于虚构样本。正式资格电路必须另建，且只能公开 D 和 N。后续修改协议时同步核查 [规格](specs/002-protocol-vectors/spec.md)、两端实现及固定向量，禁止测试自动刷新期望值。

## Stage 2 · 模拟签发与离线验根

```sh
npm run test:issuers
npm run seed:demo
```

测试在独立临时目录运行。生成命令在本地用两个独立签发入口生成深度 8 的快照。工作机构 19 只接收工作承诺与月数，认证机构 23 只接收认证承诺与 AWS、Azure 两个位。所有认证组合共用一个认证根。钱包保存前对照两份快照复核。

| 路径 | 用途 |
|---|---|
| demo/work.json、demo/cert.json | 招聘端初始化使用的公开快照。需通过可信渠道登记 |
| demo/job.json | 门槛为 36 个月的岗位草稿。Stage 4 添加 circuitId 后用于正式证明 |
| local/demo/alice.json | 42 个月，仅 Azure |
| local/demo/bob.json | 36 个月，仅 AWS，秘密与 Alice 不同 |
| local/demo/m35-10.json | 35 个月，仅 AWS，工龄不足 |
| local/demo/m42-00.json | 42 个月，无证 |
| local/wallets/ | 留给个人钱包，生成器不写入 |

共 12 位虚构持有者，覆盖 35、36、42 个月与 00、01、10、11 的全部组合。除 Alice 和 Bob 外，文件名为 m月数-认证位.json，AWS 在前。钱包文件是本地明文，禁止提交或发送到招聘端。

再次运行会核验并复用完整数据。缺失部分文件或校验失败时命令返回非零。请先备份并检查两组文件是否来自同一次签发。要生成全新批次，可在独立空目录按上述安装步骤复现。不要混用不同批次的根与凭证。

[规格](specs/003-issuer-snapshots/spec.md) · [签发契约](specs/003-issuer-snapshots/contracts/issuance.md) · [进度](PROGRESS.md)
