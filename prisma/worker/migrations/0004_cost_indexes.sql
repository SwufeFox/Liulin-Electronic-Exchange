-- 费用滥用审查补充的查询索引（见 docs/cloudflare-cost-controls.md）。
-- 候选收集：搜索物化窗口按已发布市集挂牌的时间倒序取前 1000。
CREATE INDEX IF NOT EXISTS "Post_status_createdAt_id_idx" ON "Post" ("status", "createdAt", "id");
-- 代课当日行情：kind+status+subDate 定位当日，createdAt+id 决定最新卡片与最近成交。
CREATE INDEX IF NOT EXISTS "Post_kind_status_subDate_createdAt_id_idx" ON "Post" ("kind", "status", "subDate", "createdAt", "id");
-- 浏览计数 30 分钟去重按 (postId, visitorHash) 定位。
CREATE INDEX IF NOT EXISTS "PostView_postId_visitorHash_idx" ON "PostView" ("postId", "visitorHash");
-- 匿名下载 6 小时去重按 (postId, visitorHash, createdAt) 定位。
CREATE INDEX IF NOT EXISTS "Download_postId_visitorHash_createdAt_idx" ON "Download" ("postId", "visitorHash", "createdAt");
-- 通知轮询：本人未推送的浏览器通知按时间正序取前 20。
CREATE INDEX IF NOT EXISTS "Notice_userId_pushedAt_createdAt_idx" ON "Notice" ("userId", "pushedAt", "createdAt");
-- 站点地图按更新时间倒序取前 2000；kind 过滤后置，保证索引本身有序。
CREATE INDEX IF NOT EXISTS "Post_status_updatedAt_idx" ON "Post" ("status", "updatedAt");
