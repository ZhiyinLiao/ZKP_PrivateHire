# 签发契约
issueWork 和 issueCert 接收对应请求数组及深度，分别返回 snapshot 与 credentials。两个机构独立建树，认证组合共享一个根。钱包以自身 s,rw,rc 重建叶子，验证时必须另传可信快照，不能只信凭证自带的根。
seed:demo 输出 demo/work.json、demo/cert.json、demo/job.json 和 local/demo 下的钱包。个人钱包放 local/wallets。已存在的不完整或不匹配文件应报错退出，不能覆盖。
