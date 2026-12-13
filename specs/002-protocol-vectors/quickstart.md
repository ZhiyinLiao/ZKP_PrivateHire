# 复测
根目录执行 npm ci、npm run test:smoke、npm run test:protocol。检查五组各九项、非法编码与变更范围。基准在 tests/fixtures/vectors.json，禁止用测试结果覆盖。若有差异，先对照 contracts/protocol.md 核查标签、顺序和符号表。
