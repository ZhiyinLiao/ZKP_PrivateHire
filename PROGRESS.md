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
