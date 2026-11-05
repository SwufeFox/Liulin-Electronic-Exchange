-- 账户级确认邮件冷却；改地址或清空邮箱不会重置此字段。
ALTER TABLE "User" ADD COLUMN "notifyEmailConfirmationSentAt" DATETIME;
