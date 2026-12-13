# 工具选择
- 本机无原生 circom 和 Rust 工具链。使用锁文件固定 circom2 内置编译器，避免全局依赖。
- 本地单方贡献生成小型 Powers of Tau，校验后用于冒烟测试。实际容量依据验证密钥的 power 判断，不能只看 R1CS 行数。正式电路需重新选参。
- 使用 snarkjs 的 fullProve 与 verify，直接比较布尔结果，避免把命令异常误判为负例通过。
- 临时目录中 circom2 CLI 写出产物后仍可能不退出。tests/compile-smoke.cjs 直接运行同一编译器的 CircomRunner，仅预打开项目目录。此方案已在仓库及独立临时目录验证，未确认上游挂起的内部原因。
