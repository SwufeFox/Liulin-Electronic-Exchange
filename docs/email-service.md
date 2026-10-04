# 邮箱验证与邮件提示

LLeeX 有两种不同用途的邮箱：注册登录邮箱（必须验证）和站内提示邮箱（登录后可另行配置）。邮件通过 Nodemailer SMTP 发送；当前邮件实现只支持 Node 部署，不支持 Cloudflare Workers。

## 注册邮箱验证

注册需要真实可收信的地址，并且站点必须配置好 SMTP。用户提交注册后，系统创建待验证账号并发送有效期 24 小时的签名确认链接；只有点击链接设置 `emailVerifiedAt` 后才能登录。确认邮件发送失败时，刚创建的账号会被删除，用户可重试。已有旧账号的 `emailVerifiedAt` 保持为空，但仅在其有邮箱时会限制登录；没有邮箱的历史账号仍可登录。

部署前确保已运行 `npm run db:push`（会执行兼容迁移）或 `npm run db:init`。没有完整 SMTP 配置时，注册会明确失败，不会将邮箱当作已验证。

## 配置 SMTP

从邮件服务商取得 SMTP 主机、端口、认证专用凭据和授权发件地址，通过运行时密钥配置注入：

```dotenv
SMTP_HOST="smtp.example.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="lee@example.com"
SMTP_PASS="provider-smtp-credential"
SMTP_FROM="LLeeX <lee@example.com>"
SITE_URL="https://your-public-host.example"
```

使用端口 587/STARTTLS 时按供应商要求配置 `SMTP_SECURE="false"`。不要把凭据提交到仓库。

## 站内提示邮箱

登录后在「提示」设置中填写地址，确认邮件链接后才能打开邮件提示。更改提示地址会撤销此前的确认。它与注册登录邮箱分开存储，可设置成不同地址。

交易事件邮件在交易提交后发送。SMTP 失败不会回滚交易；当前没有自动重试队列。发送超时为 8 秒。排错时检查运行进程的 SMTP 配置、授权发件人和出站网络。
