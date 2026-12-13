# v1 数据结构
所有域值使用规范十进制字符串。snapshotId、circuitId 是文本标识，depth 是整数元数据。
- JobConfig 从招聘端到钱包，含 E,J,v,Iw,Ic,Rw,Rc,t,depth,circuitId。前八项参与 D。
- Credential 从机构到钱包，含 issuerId,snapshotId,root,attributes,siblings,bits。工作属性为 m，认证属性为 a,z。路径从叶到根，方向字符串 0 表示当前节点在左，1 在右。
- WalletRecord 仅本地，含 s,rw,rc,workCredential,certCredential。
- Application 仅含 snarkjs 原生 proof 和 publicSignals 两元组 [D,N]，禁止附加身份字段。结构类型不替代后续 API 的运行时校验。
