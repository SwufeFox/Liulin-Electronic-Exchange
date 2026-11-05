export class EmailBudgetExceededError extends Error {
  constructor() {
    super("今日邮件发送额度已用尽，请明天再试。");
    this.name = "EmailBudgetExceededError";
  }
}
