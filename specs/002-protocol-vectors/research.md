# 选择依据
BN254 使用标量域，禁止用 JS Number 中转大整数。规范字符串先校验再转 BigInt。以 circomlibjs 的 buildPoseidonReference 生成一次性基准，应用侧使用 buildPoseidon，电路侧使用 circomlib。测试只读 JSON，避免两端同步漂移。岗位根取独立常量，避免改盐时连带改变岗位配置。
