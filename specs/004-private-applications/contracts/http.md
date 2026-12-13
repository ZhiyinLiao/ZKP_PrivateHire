# 本机 API
管理员头为 Authorization Bearer 令牌。请求正文类型为 application/json，最大 16 KiB。J 为不可复用的正整数域字符串，t 为 16 位非负十进制字符串。
- POST /jobs（管理员）仅收 J、t。演示固定雇主 13。服务端选择已登记的两个根和验证密钥。
- GET /jobs 及 GET /jobs/:id 公开开放岗位；PATCH /jobs/:id（管理员）接收 t 更新门槛并递增 v，或 open=false 关闭。
- POST /jobs/:id/applications 只收 proof 和 publicSignals，顺序 D,N。201 返回随机 id，400 格式错误，409 重复，410 已关闭，412 摘要过期，422 证明无效，500 数据库等内部错误。
- GET /jobs/:id/applications（管理员）返回 id、status、created_at。每次申请按服务端配置重算 D、验真、在写事务中复核岗位，最后使用雇主、岗位、N 唯一约束。
