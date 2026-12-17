# PrivateHire

PrivateHire 在浏览器中生成 PLONK 证明，由招聘端独立验真并按岗位防重。两个演示共用钱包持有者绑定逻辑，使用独立的电路、密钥和数据库。

| 演示 | 资格条件 | 公开信号 |
| --- | --- | --- |
| [选择性披露](docs/submission.md#optional-certificates-demo) · `/certs/` | 岗位 101 要求工龄至少 36 个月，申请人可以从五类证书中自选披露，也可以不披露 | 岗位摘要 D、岗位防重标识 N、披露掩码 M |
| [原版](docs/submission.md#original-experiment) · `/` | 工龄达标，且持有 AWS 或 Azure 证书 | D、N |

[English setup and walkthrough](docs/submission.md) · [Selective disclosure circuit](circuits/Certificates.circom) · [Tests](tests/certificates.ts)

## 快速启动与验收

从 ZKP_PrivateHire 根目录执行。需要支持 node:sqlite 的 Node、npm、curl，以及用于端到端测试的 Google Chrome。实测 Node 23.9.0，SQLite 实验性提示不影响本机测试。

```sh
npm ci --registry=https://registry.npmjs.org
npm run setup:demo
npm run dev
```

**复现选择性披露实验**  首次运行 `npm run dev` 会构建扩展电路，并在本机生成模拟钱包。打开[选择性披露页面](http://127.0.0.1:4173/certs/)，载入 `local/certificate-samples-v2.json`。选择 36 个月和 AWS、Azure、Google Cloud 三种证书，仅披露 AWS 和 Google Cloud（M = 5）。在[招聘看板](http://127.0.0.1:4173/certs/admin)查看结果。钱包样例含私密信息，请勿上传。完成 `setup:demo` 后，运行 `npm run test:certs` 可单独验证新版。

**原版实验**  在 [招聘管理](http://127.0.0.1:4173/admin) 用终端显示的令牌发布新岗位，在另一个独立浏览器会话打开 [匿名申请](http://127.0.0.1:4173/)，等待资源就绪，选择 local/demo/alice.json。先生成、检查，再提交。原版首次启动没有预发布岗位。

- [分步演示和浏览器离线验收](docs/demo.md)
- [Stage 3–6 规格](specs/004-private-applications/spec.md) · [接口契约](specs/004-private-applications/contracts/http.md) · [进度记录](PROGRESS.md)
- 自动回归用 `npm run test:stages`，串行执行 Stage 0–6。只验收主流程用 `npm run test:e2e`。两者均在 setup:demo 后执行，不依赖正在运行的开发服务。

## Stage 0 · 最小证明

## 从空目录复现

安装 Git 和 Node.js（含 npm）。实测 macOS arm64、Node 23.9.0、npm 10.9.2。依赖由 package-lock.json 锁定，包含 TypeScript 5.9.3、circom2 0.2.23（Circom 编译器 2.2.3）、snarkjs 0.8.0、circomlib 2.0.5、circomlibjs 0.1.7，无需全局安装或 Rust。

将包含本阶段文件的源码复制到空目录，进入该目录。最少需要 package.json、package-lock.json、tsconfig.json、circuits/、shared/、tests/、wallet/、issuers/、scripts/、server/ 和 web/。首次安装需要访问 npm 官方源。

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

snarkjs 在本地生成 BN254（bn128）Powers of Tau，使用 32 字节随机熵做单方贡献，准备 Phase 2 并执行 powersoftau verify。power 为 6，容量 64，实测 PLONK 域大小为 8。每次生成的 final.ptau 不同，在对应运行目录执行 `shasum -a 256 -c SHA256SUMS` 检查文件完整性。单方参数仅供冒烟测试，正式资格电路单独使用下述 Hermez 参数。

本地钱包和私有输入分别存入 local/ 和 private/，数据库放在 local/，生成物放在 build/、params/ 或 out/。这些目录已从 Git 排除。

## 开发交接
先读 [项目宪章](.specify/memory/constitution.md) 和 [进度](PROGRESS.md)。[Stage 0 规格](specs/001-verify-plonk-smoke/spec.md) 对应 Spec Kit 编号 001。后续每阶段先用 $speckit-specify 写验收场景，再用 $speckit-plan、$speckit-tasks 和 $speckit-implement 推进，复测并追加进度。原始设计指南保存在仓库外的 Final Project/PrivateHire_ZKP_Design.md。

## Stage 1 · 协议一致性

安装依赖后运行 `npm run test:protocol`。测试会编译 circuits/HashVectors.circom，在 build/protocol/run-* 内计算五组虚构 witness，逐组校验 R1CS，并将九个输出与 TypeScript 比较。基准值固定在 tests/fixtures/vectors.json。正常结果包含编码检查及五行 9/9。

[协议契约](specs/002-protocol-vectors/contracts/protocol.md) 定义七个标签和哈希顺序。[数据模型](specs/002-protocol-vectors/data-model.md) 约定岗位、凭证、钱包及提交包的交接格式。shared/protocol.ts 中 parseField 和 encodeField 负责在 JSON 字符串与 bigint 间转换。不要用 Number 解析域值。

HashVectors 公开中间值，只适用于虚构样本。正式资格电路 Eligibility 仅公开 D 和 N。后续修改协议时同步核查 [规格](specs/002-protocol-vectors/spec.md)、两端实现及固定向量，禁止测试自动刷新期望值。

## Stage 2 · 模拟签发与离线验根

```sh
npm run test:issuers
npm run seed:demo
```

测试在独立临时目录运行。生成命令在本地用两个独立签发入口生成深度 8 的快照。工作机构 19 只接收工作承诺与月数，认证机构 23 只接收认证承诺与 AWS、Azure 两个位。所有认证组合共用一个认证根。钱包保存前对照两份快照复核。

| 路径 | 用途 |
|---|---|
| demo/work.json、demo/cert.json | 招聘端初始化使用的公开快照。需通过可信渠道登记 |
| demo/job.json | CLI 用的 36 个月岗位配置。先构建再签发会带上 circuitId，不会自动发布到网站 |
| local/demo/alice.json | 42 个月，仅 Azure |
| local/demo/bob.json | 36 个月，仅 AWS，秘密与 Alice 不同 |
| local/demo/m35-10.json | 35 个月，仅 AWS，工龄不足 |
| local/demo/m42-00.json | 42 个月，无证 |
| local/wallets/ | 留给个人钱包，生成器不写入 |

共 12 位虚构持有者，覆盖 35、36、42 个月与 00、01、10、11 的全部组合。除 Alice 和 Bob 外，文件名为 m月数-认证位.json，AWS 在前。钱包文件是本地明文，禁止提交或发送到招聘端。

再次运行会核验并复用完整数据。缺失部分文件或校验失败时命令返回非零。请先备份并检查两组文件是否来自同一次签发。要生成全新批次，可在独立空目录按上述安装步骤复现。不要混用不同批次的根与凭证。

[规格](specs/003-issuer-snapshots/spec.md) · [签发契约](specs/003-issuer-snapshots/contracts/issuance.md) · [进度](PROGRESS.md)

## Stage 3 · 组合资格电路

`npm run build:zk -- --depth 8` 首次用 curl 下载 [Hermez Powers of Tau 16](https://circom.info/powersOfTau28_hez_final_16.ptau)。脚本在使用前比对锁定 snarkjs README 表中的 BLAKE2b-512。已有参数可放在 params/pot_final.ptau。每个深度需要单独的密钥，构建输出在 build/d4、build/d8 或 build/d12。manifest.json 记录 SHA-256、circuitId、编译参数、PLONK 域大小和公开顺序。更改电路后需重建并匹配新配置。编译器 inspect 会提示 LessThan 子组件的低位没有被父组件直接引用，位分解仍在子组件中约束。

## Stage 4 · 离线 CLI

先运行 setup:demo。输出文件名应尚未使用。验证进程只读岗位、验证密钥和申请包。

```sh
npm run prove -- --job demo/job.json --wallet local/demo/alice.json --out out/first.json
npm run verify -- demo/job.json build/d8/verification_key.json out/first.json
```

## Stage 5–6 · 服务和网页

服务只监听回环地址。演示雇主为 13，默认规则版本为 1。管理员以 Bearer 令牌发布和管理岗位，申请请求不携带管理员令牌。SQLite 文件在 local/privatehire.sqlite。前端包由 esbuild 在启动时构建，静态路由采用明确的文件清单，钱包文件不在其中。申请页面与 CLI 共用 wallet/prepare.ts，证明计算在独立 Worker 内完成，API 独立验真。更新岗位后在申请页点「刷新岗位」重新加载配置，离线期间的旧版本会在提交时被拒绝。

本项目是课程原型。信任边界、失败处理和验收示例见 [演示说明](docs/demo.md)。Stage 7 的实验与复现见下文。

## Stage 7 · 实验、简报与验收

- [原版电路的英文基准报告](docs/PrivateHire.pdf) · [Markdown 源文](docs/report.md) · [正确性矩阵](docs/correctness.md) · [提交版说明](docs/submission.md)
- 已执行的原始测量见 [raw.csv](results/raw.csv)、[environment.json](results/environment.json) 和 [summary.csv](results/summary.csv)。安装依赖后运行 `npm run bench:summary -- --check` 可直接校验，无需重新生成证明。
- 完整功能验收依次执行 `npm ci --registry=https://registry.npmjs.org`、`npm run setup:demo`、`npm test`。复测浏览器需要安装 Google Chrome。页面演示另运行 `npm run dev`。
- 重跑性能实验在单独的干净副本执行 `npm run bench`。它会重新构建三个深度、启用本机临时服务与独立数据库、备份旧数据至 build/bench-*/ 后重新写入 results/。不要同时跑其他重负载任务。本机完整一轮约 21 分钟。计算摘要使用每组 30 个正式样本，剔除 3 个预热样本，P95 取升序第 29 项。失败样本不能被当成有效测量。
- 申请包字节数为紧凑 JSON 的 UTF-8 字节数，不计 HTTP 头。API 延迟已包含一次服务端验真与事务，不与单独的 verify_ms、db_ms 相加。每次测量后在计时区外仅清空当次实验专用申请表，使下一轮仍可测成功插入。普通 Merkle 对照仅本地运行，不发往 API。
