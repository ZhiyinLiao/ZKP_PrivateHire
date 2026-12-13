# 数据
沿用 [v1](../002-protocol-vectors/data-model.md)。工作请求为 commitment,m，认证请求为 commitment,a,z。m 在 0–65535，a,z 是字符串位。快照字段为 issuerId,type,snapshotId,depth,root。凭证按请求顺序返回，方向从叶向根，0 左 1 右。岗位草稿暂缺 circuitId，Stage 4 由可信构建清单补入。
