# PrivateHire 开发进度

## 2026-12-13 · Stage 0 · 已验收

- [x] SC-01 真实 PLONK 正例和篡改负例均通过。
- [x] SC-02 独立空目录安装锁定依赖并重新生成全部产物，验收通过。
- [x] SC-03 git check-ignore 命中钱包、输入、witness、数据库、参数和构建密钥样本。

首次检查只有 Spec Kit 初始化文件，无旧进度或上游测试。复用现有 ZKP_PrivateHire 仓库。初版冒烟测试后补入 Spec Kit 流程，按 [规格](specs/001-verify-plonk-smoke/spec.md) 完成跨目录修复和最终验收。项目宪章位于 .specify/memory/constitution.md，规格目录含 spec.md、plan.md、research.md、data-model.md、contracts/smoke.md、quickstart.md、checklists/requirements.md、tasks.md。

### 文件和命令
- package.json、package-lock.json、tsconfig.json、.gitignore、README.md、PROGRESS.md。实测 Node 23.9.0、npm 10.9.2、Circom 2.2.3（circom2 0.2.23）、snarkjs 0.8.0、circomlib 2.0.5、circomlibjs 0.1.7。用 node -v、npm -v、npm ls --depth=0、node_modules/.bin/circom2 --version 核对。
- circuits/Smoke.circom、tests/compile-smoke.cjs、tests/smoke.ts 实现编译、参数准备、设置、导出和证明验证。执行 npm install --save-exact snarkjs circomlib circomlibjs circom2 typescript@5 tsx @types/node@22 @types/snarkjs --registry=https://registry.npmjs.org --no-audit --no-fund。
- 在 .specify/scripts/bash/ 下使用 resolve-template.sh、create-new-feature.sh、setup-plan.sh、setup-tasks.sh 和 check-prerequisites.sh，复查命令见 [快速复测](specs/001-verify-plonk-smoke/quickstart.md)。
- npm run test:smoke 包含 npm run typecheck。最终仓库和独立临时目录各 2 项通过、0 项失败，退出码均为 0。独立目录从空目录复制 README 指定源码后执行 npm ci --offline --no-audit --no-fund，使用本机 npm 缓存。每次均为私有输入 1、公开输入 0、公开输出 1，x=7 得 ["49"] 并验真，同一 proof 改为 ["50"] 验证返回 false。
- 另在临时副本将平方改为平方加一，npm run test:smoke 实际得到 50，断言失败并退出 1，随后恢复副本。此为预期失败，未改仓库电路。

### 产物与校验
仓库本次目录为 build/smoke/run-BsK9y2/。关键文件为 Smoke.r1cs、Smoke_js/Smoke.wasm、Smoke.zkey、verification_key.json、final.ptau、SHA256SUMS。R1CS 非线性约束 1，PLONK 约束 2，域大小 8。本机 snarkjs 随机单方贡献，BN254 power 6，容量 64，已准备 Phase 2 并通过 powersoftau verify。两次 shasum -a 256 -c SHA256SUMS 均为 OK。
- 仓库 SHA-256 为 `66a2c69a9b71c3f41a621acf1dbace5b10ba6699280d9c0ec8f549f3aebd4173`。
- 独立目录 run-g5L1ZU 的 SHA-256 为 `3cc03a91ba8a6cbfdbccdd3b9351fcefd2ef5e55f4120e2885dd47c6bf63f691`。

### 失败与处理
默认镜像解析失败，改用官方 npm 源。tsx 命令创建 IPC 管道被拒绝，改为 node --import tsx。临时目录运行 circom2 CLI 写完文件未退出，关闭 stdin 后仍可复现超时，改用项目目录内的 CircomRunner 后通过。每条编译及 snarkjs 子命令限时 60 秒。

### 未测与下一步
未验证跨平台环境、正式可信参数和 Stage 1–7。单方参数仅用于冒烟。下次先复跑 npm run test:smoke，再用设计指南第 3、4 节建立 Stage 1 规格，先在 shared/protocol.ts 定义 BN254 域编码、格式版本与标签 1–7，再建 HashVectors.circom 和固定向量，以 npm run test:protocol 验收。

## 2026-12-13 · Stage 1 · 已验收

- [x] SC-01 在 shared/protocol.ts 实现 BN254 标量域编码、版本 1、七个标签与四类交接类型。4 个合法值往返成功，23 个非法输入全部拒绝。编码器及承诺函数还拒绝 −1 和 p。
- [x] SC-02 固定 tests/fixtures/vectors.json。用 circomlibjs 0.1.7 的 buildPoseidonReference 一次性生成期望值，buildPoseidon 与 circuits/HashVectors.circom 各自核对。基准及四个变体共 45/45 项跨端一致，5/5 组 witness 通过 R1CS 校验，失败 0。符号表前两项为 D、N。测试电路有 14 个私有输入、9 个公开输出、2700 条非线性及 4006 条线性约束。
- [x] SC-03 v 从 3 到 4 只改变 D，J 从 17 到 18 同时改变 D 和 N。单改 rw 或 rc 只改变对应承诺、叶子及用该叶子计算的两个有序节点，岗位根固定，D 和 N 均不变。Stage 0 回归 2/2 通过。

### 改动与复测
- [Spec Kit 002](specs/002-protocol-vectors/spec.md) 含规格、计划、任务、研究记录、数据模型、契约、快速复测与需求清单。执行 resolve-template.sh、create-new-feature.sh、setup-plan.sh、setup-tasks.sh 和 check-prerequisites.sh。当前检出使用本机 feature.json 指向 002，其他检出可设置 SPECIFY_FEATURE=002-protocol-vectors。
- 另改 package.json、README.md、tests/compile-smoke.cjs，新增 shared/circomlibjs.d.ts、tests/compile.cjs 和 tests/protocol.ts。复用 Stage 0 锁定依赖。
- npm run test:smoke 验证上游，npm run test:protocol 通过。构建样本在 build/protocol/run-uJ0GFp/，含 HashVectors.r1cs、HashVectors.sym、HashVectors_js/HashVectors.wasm 和五份虚构 witness。独立空目录复制源码后执行 npm ci --offline --no-audit --no-fund，再运行以上两个脚本，均返回 0，包含 tsc --noEmit。
- shasum -a 256 核对向量文件，测试前后均为 `ddec377192f387d55490b1d12623c463d11223d8e7c384d1b694606fde05cd3a`。
- 故障注入仅在临时副本交换 N 中 E 和 J 的顺序，npm run test:protocol 如期返回 1 并定位 baseline Circom N。副本已恢复。

### 未测与下一步
本阶段只测哈希与编码，未验证资格证明、路径真实性或 API 输入校验。额外输出仅用于虚构测试。下一阶段先复跑 test:protocol，再按第 3 节用 shared/protocol.ts 的承诺和节点函数实现钱包秘密生成、模拟签发与深度 4 的 Merkle 路径，随后验证深度 8 快照。

## 2026-12-13 · Stage 2 · 已验收

- [x] SC1 通过 wallet/identity.ts 独立拒绝采样三个非零域元素。issuers/work.ts、issuers/cert.ts 各自检查请求字段，issuers/batch.ts 只组装对应属性和路径。检查两机构响应及导出文件均未发现钱包秘密或盐。
- [x] SC2 shared/merkle.ts 实现深度 1–12 的有序树、空叶填充、路径与离线验根。先在深度 4 单独验证 3 条路径，随后在 4、8 两种深度测试 12 对凭证。修改叶子属性、兄弟节点、非对称方向位、路径长度或快照信息均被拒绝。互换凭证并带上原盐仍因持有者不同而失败。
- [x] SC3 scripts/demo.ts、scripts/seed-demo.ts 生成 12 人、两个深度 8 快照与岗位草稿。覆盖 35、36、42 月 × 00、01、10、11。Alice 为 42 月 01，Bob 为 36 月 10。连续执行复用原数据，已验证个人钱包不变、不完整或不匹配的演示数据拒绝覆盖。

### 文件与命令
[Spec Kit 003](specs/003-issuer-snapshots/spec.md) 含规格、计划、任务、研究、数据模型、签发契约、快速复测与需求清单。执行 resolve-template.sh、create-new-feature.sh、setup-plan.sh、setup-tasks.sh 和 check-prerequisites.sh。另更新 .gitignore、package.json、README.md、PROGRESS.md，新增 tests/issuers.ts。无新增依赖。

- npm run test:protocol 上游通过。npm run typecheck、npm run test:issuers 通过，4 组成功，0 失败、0 跳过。
- npm run seed:demo 连跑两次，先 created 后 reused。读取仓库实际文件，12 个钱包、24 条路径均通过，文件无组或其他用户读写权限，公开文件不含这 36 个私有值。git check-ignore 确认生成文件与个人钱包不纳入 Git。
- 独立空目录 npm ci --offline --no-audit --no-fund 后依次执行 npm run test:smoke（2/2）、npm run test:protocol（45/45、23 个非法输入全部拒绝）、npm run test:issuers（4/4）、npm run seed:demo 两次（创建、复用），均退出 0。
- 产物为 demo/work.json、demo/cert.json、demo/job.json 和 local/demo/ 下 12 份私有记录。快照按批次随机生成，跨机器须各自运行生成命令。

### 未测与下一步
模拟签发不验证现实身份，快照未签名，依赖可信导入。钱包为本地明文。未测试深度 12 性能、资格电路和服务端；岗位草稿按设计留待 Stage 4 添加 circuitId。下次先回归 test:issuers，再根据设计第 3、4、6.1 节实现 Stage 3 的 MerklePath.circom 与 Eligibility.circom。拼凑负例需绕过钱包预检查直接测试电路。

## 2026-12-13 · Stage 3 · 已验收

按更新后的设计指南第 0、3–6 节执行，[Spec Kit 004](specs/004-private-applications/spec.md) 统一管理 Stage 3–6 的需求、任务与契约。上游 test:issuers 4/4 通过。

- circuits/MerklePath.circom、circuits/Eligibility.circom、scripts/build.ts、scripts/artifacts.ts、shared/inputs.ts、tests/circuit.ts。两份凭证使用同一非零 s。双路径、工龄和门槛 16 位范围、比较、认证位及 OR 均约束。符号表和验证密钥核实只有 D、N。
- npm run build:zk -- --depth 8 成功。校验 Hermez power 16 的 BLAKE2b-512，SHA-256 和参数来源见 build/d8/manifest.json。14,781 条 R1CS、20,216 个 PLONK 约束、域 32,768，容量 65,536。深度 4、12 也分别构建成功，约束 13,976、26,456，域 16,384、32,768。4、12 仅验构建，未做性能实验。
- npm run test:circuit 通过。36 月 10、01、11 真实证明全部单独验真，15 项直接 witness 负例均被拒绝。覆盖 35 月、48 月无证、跨人拼凑、非法属性及方向、篡改路径与零秘密。测试构造匹配异常属性的根，避免把无效路径当成资格约束验证。
- 首个下载地址返回 403，改用锁定 snarkjs 包列出的 circom.info 地址。Circom 不允许匿名组件直接用 ===，改为显式信号。首次无证用例误按下标选中双证样本，改为按认证位选择后全量复测通过。inspect 关于 LessThan 低位的提示见 README。

## 2026-12-13 · Stage 4 · 已验收

- wallet/check.ts、wallet/identity.ts、wallet/prepare.ts、wallet/cli.ts 以及 shared/verify.ts、scripts/verify.ts、scripts/demo.ts、scripts/seed-demo.ts、tests/support.ts、tests/wallet.ts。纯函数与文件 I/O 分离，CLI 和 Worker 共用快照复核、组装及输出校验。seed:demo 将匹配的旧岗位草稿升级并保留原钱包。
- npm run seed:demo，npm run prove -- --job demo/job.json --wallet local/demo/alice.json --out out/application.json，npm run verify -- demo/job.json build/d8/verification_key.json out/application.json，均成功。独立验证进程无需钱包。重复 CLI 导出应另选尚不存在的文件名。
- npm run test:wallet 退出 0。覆盖同岗两次 proof 不同且 N 一致、跨岗 N 变化、交换信号、篡改 proof、错误密钥、额外字段、缺少凭证、快照不匹配、版本错误和资格不足。

## 2026-12-13 · Stage 5 · 已验收

- server/schema.sql、server/api.ts、tests/api.ts。SQLite 注册公开快照与密钥，管理员发布、更新或关闭岗位，匿名申请通过服务端摘要和 PLONK 校验后在事务内复核开放状态及配置。唯一键冲突返回 409，其他数据库错误不作重复处理。
- npm run test:api 在独立 SQLite 中通过。越权、非法编码、注入键、篡改 N 或 proof、用较低门槛生成的真实证明及人为数据库异常测试后仍为 0 行。十次并发 1×201、9×409、1 行。另一岗位 201，原岗位更新版本后旧包 412，新包同 N 返回 409，关闭后 410。两个岗位共 2 行。未进行生产负载测试。

## 2026-12-13 · Stage 6 · 已验收

- web/index.html、web/admin.html、web/app.css、web/src/main.ts、web/src/prover.worker.ts、server/site.ts、server/dev.ts、tests/e2e.ts、scripts/mixed.ts、package.json 与锁文件、.gitignore、README.md、[docs/demo.md](docs/demo.md)。依赖新增 esbuild 0.28.2 和 playwright-core 1.66.0。仅明确列出的公开资源可访问。主页面按编译固定的清单校验版本、深度和两个产物的 SHA-256，Worker 复核凭证、组装并执行真实 fullProve。成功、取消或切换时释放私有状态。两个会话彼此隔离。
- 初测切换文件时 Worker 还在初始化 Poseidon，检查消息过早送达。修复后核实 Playwright 记录的两个加载事件都是同源 blob:，不计为 HTTP 传输，仍保留全部事件参与私有值扫描。新增刷新规则中途换钱包测试复现了另一处就绪竞态，统一排队直到 ready，原用例复测通过。
- 独立临时目录通过 npm ci --offline --no-audit --no-fund（本机缓存）、npm run setup:demo（复制已校验的通用参数，重新生成电路产物、密钥及演示凭证），与项目 d8 清单逐字节相同。npm run dev 以独立端口启动，curl 确认首页、管理页和初始空列表后关闭。npm run demo:mixed 成功生成隔离负例。源码及测试目录对照无差异。
- 最终 npm run test:e2e 退出 0，Chrome 158.0.8127.108。离线选择钱包、预检查、取消、真实证明、联网提交 201、同钱包重证重投 409、独立看板 1 行。离线实测 14.34 秒及 2,286 B，第二次 15.24 秒及 2,282 B。35 月、过期岗位、切换规则中断在途任务、篡改 N、损坏 WASM、直接读取钱包路径均按预期被拦截。检查请求、浏览器日志与持久化存储，所测流程无私有凭证外发或持久化。终端日志仅有工具信息、SQLite 实验性提示和验收结果。独立的助手分步演示见 docs/demo.md。
- Stage 0–2 分别复测 2/2、45/45 与非法编码拒绝、4/4，Stage 3–6 的各脚本分别通过。npm run test:stages 为这些脚本的串行入口。npm run typecheck 与 git diff --check 通过。
- 未实测物理内存耗尽、其他浏览器、生产部署或真实机构签发。浏览器只在预载后支持离线计算，联网才能提交。快照、应用代码和本地构建清单需可信。Stage 7 尚未执行，下一步是按第 6.2、6.3 节设计多深度重复测量及普通 Merkle 对照，保留原始数据。

## 2026-12-14 · Stage 0–6 复查

- 在 Chrome 中模拟岗位刷新请求延迟。修复前选择器显示 17，实际加载岗位 18。web/src/main.ts 现在在修改选项前检查请求是否过期，并在提交时复核选中岗位。tests/e2e.ts 新增申请页与招聘页乱序响应测试。还调整了从浏览器历史缓存返回时的 Worker 初始化，未单独验证各浏览器的缓存恢复行为。
- 隔离副本使用虚构标记复现快照多余字段进入前端包的风险。server/registry.ts 由 server/site.ts 和 server/api.ts 共用，按公开结构校验快照；网页只接收构建清单中的必要项。相同异常快照现被拒绝。tests/issuers.ts 加入额外字段、类型、深度和编码负例。
- npm run test:stages 退出 0，修复后另跑 npm run test:issuers（5/5）、npm run test:api、npm run typecheck 和 git diff --check。Chrome 158 断网生成 14.23 秒，无 HTTP 传输；重投 409。10 次并发一条入库。该次耗时只描述单次验收。
- 截至提交 158f5a2 的实际目录，Stage 7 仍未完成。缺少 npm test、npm run bench、bench/、results/、docs/correctness.md 和 docs/report.md。当前回归入口为 npm run test:stages。

## 2026-12-14 · Stage 7 · 已验收

- [Spec Kit 005](specs/005-benchmark-report/spec.md) 记录目标、方案、数据格式、对照口径与任务。新增 bench/run.ts、baseline.ts、summary.ts，更新 scripts/build.ts、server/api.ts 与 package.json。新增 docs/report.md、docs/PrivateHire.pdf、docs/submission.md、docs/correctness.md 及 results 下的三份证据。
- npm run bench 返回 0。单机 Apple M2 Pro，Node 23.9.0。三种深度各 3 次预热、30 次正式串行测量，99 对全部通过。深度 4/8/12 单线程证明中位数为 7.50/14.69/14.43 秒，独立验真 9.55/9.71/9.52 毫秒，普通路径验证 1.62/2.55/3.42 毫秒。三组基线都接受混合持有者路径。精确数字和设置成本见 results/summary.csv，构建证据见 results/environment.json。
- npm run bench:summary -- --check 和独立 Python 复算确认 90 个正式样本全部八项中位数与 P95 一致。打包检查 56 个文件，排除了钱包、witness、数据库、开发环境、绝对路径与可重建的证明产物。交付 ZIP 和单页 PDF 放在仓库外同级 PrivateHire-Submission 目录。英文报告已渲染检查。
- 解压 ZIP 到独立临时目录，从空依赖、无参数、无钱包状态实际执行 npm ci --registry=https://registry.npmjs.org --no-audit --no-fund、npm run bench:summary -- --check、npm run setup:demo、npm test，均返回 0。npm run dev 实测两页和岗位列表可访问后停止。npm run demo:mixed 生成负例。Chrome 158 离线首证 14.42 秒，2,281 字节，恢复联网后 201，再次生成后 409，招聘端仅 1 条，资格不足被本地拒绝。复查解压副本的 56 个交付文件与原 ZIP 完全一致。
- 局限为单机测量、模拟签发、可信参数及前端。复现由助手在同一台机器独立目录完成，尚无外部评分者或其他平台复测。后续若更新协议或实现，重新运行实验并同步报告。
