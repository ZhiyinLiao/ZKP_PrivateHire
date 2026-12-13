# 哈希契约 v1
H 为 Poseidon，首参数为用途标签。p = 21888242871839275222246405745257275088548364400416034343698204186575808495617，取值区间 [0,p)。
- Bw,Bc = H(1,s,rw), H(1,s,rc)
- Lw = H(2,Iw,1,Bw,m)，Lc = H(3,Ic,1,Bc,a,z)
- empty = H(4,0)，node = H(5,Lw,Lc)，reverse = H(5,Lc,Lw)。混合叶子仅测试左右顺序，不代表实际凭证树。
- D = H(6,E,J,v,Iw,Ic,Rw,Rc,t)，N = H(7,s,E,J)
测试电路输出顺序为 D,N,Bw,Bc,Lw,Lc,empty,node,reverse。正式电路只能输出前两项。
