# PrivateHire · 现场验收

以 36 个月及 AWS 或 Azure 认证为例。只使用虚构钱包。演示服务绑定本机，申请人和招聘方分别使用两个浏览器会话。

## 1. 启动

实测 macOS arm64、Node 23.9.0、npm 10.9.2、Chrome 158.0.8127.108。需要支持 node:sqlite 的 Node 和 curl。以下命令均从 ZKP_PrivateHire 根目录执行。首次安装与获取通用参数需要联网。

```sh
npm ci --registry=https://registry.npmjs.org
npm run setup:demo
npm run demo:mixed
npm run dev
```

已有依赖和构建时直接执行 `npm run dev`。setup:demo 依次编译深度 8 电路、校验参数、设置 PLONK、生成密钥和清单、签发或复核演示钱包，再绑定岗位配置的 circuitId。demo:mixed 是可选的负例工具，输出一个 local/negative-*/mixed.json 路径，不修改现有钱包。打开文件选择器时，macOS 可用 Shift + Command + G 输入目录路径。

服务打印两个地址和一次本地管理员令牌。也可启动前自行设置 ADMIN_TOKEN 和 PORT。令牌仅在招聘页使用，不填入任何申请字段。Ctrl+C 停止服务；数据库 local/privatehire.sqlite 保留记录，重复演示请用新的正整数岗位编号。

## 2. 招聘方发布

在普通窗口打开 [招聘管理](http://127.0.0.1:4173/admin)。输入终端令牌，设定岗位编号和最低工龄 36，点击「发布岗位」。确认初始计数为 0。展示 demo/work.json 和 demo/cert.json 中的机构、快照、深度及根。服务只登记公开配置和验证密钥。签发在准备阶段完成，招聘方无须访问个人钱包。

## 3. 申请人断网生成

1. 在独立无痕窗口打开 [匿名申请](http://127.0.0.1:4173/)，选择刚发布的岗位。加载期间约需下载 53 MiB 的证明密钥及 WASM，等待「资源已校验，可断网」和钱包选择器可用。
2. 打开开发者工具 Network，选 All，清空已有记录，设为 Offline。此后再选 local/demo/alice.json。不要刷新浏览器。预检查应显示两份凭证有效、资格符合。
3. 点击「生成证明」，等待 Proof Inspector 出现实际 JSON。记录资源加载时间、本地生成时间和紧凑 JSON 字节数。生成过程中可取消，切换岗位、钱包或刷新规则会丢弃旧结果。
4. 核对离线期间无 HTTP 请求。浏览器可能列出 blob: 本地 Worker 加载事件。Application 标签页检查站点的 Cookies、Local/Session Storage、IndexedDB 和 Cache Storage，不应有钱包数据。Console 和服务终端不应出现钱包内容。
5. 恢复 No throttling，点击「提交申请」。检查 POST /jobs/编号/applications 的 Payload 与预览相同。顶层只有 proof 和 publicSignals，后者按 [D,N] 排列，不含钱包文件、姓名、工龄、认证位、路径、秘密、盐或管理员令牌。预期 201 和随机申请编号。
6. 返回招聘窗口点「刷新看板」，核对相同编号、已验证状态和时间。不能看到申请人的属性、凭证或证明原文。

## 4. 重投与负例

| 操作 | 预期 |
|---|---|
| 重新选 Alice，生成并再次提交 | 409，仍为一条，N 不变 |
| 选 local/demo/m35-10.json | 工龄不足，本地提示资格不符，无法提交 |
| 选 local/demo/m42-00.json | 缺少认证，无法提交 |
| 选 demo:mixed 打印的混合钱包 | 两张凭证不匹配，无法提交 |
| 新建另一岗位，在生成期间切换岗位 | 旧任务取消，提交按钮禁用 |
| 向另一岗位提交旧证明或篡改 N | 自动化测试分别验证 412、422，记录数不增加 |

## 5. 自动验收

完成 setup:demo 后执行 `npm run test:stages`，或分开执行下列脚本。Chrome 测试使用 Playwright Core 启动系统安装的 Google Chrome。测试使用独立端口、会话和 SQLite 文件，可与演示库分开运行。真实证明计算需要数分钟，具体时间依机器而定。

| 命令 | 判断依据 |
|---|---|
| npm run test:smoke | 49 通过、50 被拒 |
| npm run test:protocol | 45 项哈希比对和编码测试 |
| npm run test:issuers | 两种深度、12 人的双凭证和负例 |
| npm run test:circuit | 36 月三种认证组合全部验真，15 个非法见证被拒。负例可能打印 Circom ERROR，需查看对应 PASS rejected 和最终退出码 |
| npm run test:wallet | 单独进程验真，改包、错误密钥、同岗及跨岗测试 |
| npm run test:api | 并发十投一次成功，过期、篡改和普通数据库异常不误写 |
| npm run test:e2e | 真实 Chrome 断网选钱包生成、联网提交、重投、看板和边界检查。截图写入本次 build/browser-*/ |

## 6. 本机分步演示记录

2026-12-13，完整浏览器测试通过后，助手在另一组隔离 Chrome 会话中逐步操作并核对截图。岗位 5410、门槛 36、初始 0 条。断网选择 Alice 后首次本地证明 14.56 秒、2,284 字节，联网得到 201。再次生成 2,290 字节，得到 409。35 月和混合钱包均在本机被拦截，最终刷新看板为 1 条。该次操作由助手通过 Playwright 分步驱动，未经独立用户验收。计时只描述这次运行，不代表 Stage 7 的性能统计。

## 限制

原型依赖模拟签发、可信快照、构建产物与网页代码。钱包是本地明文文件，未实现撤销、账户找回、真实身份审核或网络匿名。每岗防重以同一秘密为边界。浏览器测试验证所测流程的数据传输和存储行为，不能替代密码学审计。若设备内存不足、版本不符或资源校验失败，应停止操作并核对构建，不会切换到服务器代算。
