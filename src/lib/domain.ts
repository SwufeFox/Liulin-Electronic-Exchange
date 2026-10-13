/**
 * LLeeX 领域词表 —— 「柳林电子交易所」品牌语言的唯一来源。
 *
 * 设计原则：
 * 1. 每个枚举值都在这里定义中文标签，UI 绝不硬编码中文字符串。
 * 2. 数据库存英文枚举（稳定），展示层用这里的中文（可改）。
 * 3. 交易所隐喻只用于「信息组织与命名」，不引入任何真实交易语义。
 */

// ---------------------------------------------------------------------------
// 挂牌类型（Post.kind）
// ---------------------------------------------------------------------------

export const POST_KINDS = ["RESOURCE", "WANTED", "EXPERIENCE", "GOODS"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const POST_KIND_META: Record<
  PostKind,
  { label: string; short: string; verb: string; description: string }
> = {
  RESOURCE: {
    label: "资料挂牌",
    short: "资料",
    verb: "挂牌",
    description: "上传或链接一份可下载、可查阅的学习资料",
  },
  WANTED: {
    label: "求资料",
    short: "求料",
    verb: "发布需求",
    description: "找不到某份资料？发一条需求，让有料的人看到",
  },
  EXPERIENCE: {
    label: "经验帖",
    short: "经验",
    verb: "发帖",
    description: "课程体验、备考路线、选课建议——不是文件，但同样稀缺",
  },  GOODS: {
    label: "实物挂牌",
    short: "实物",
    verb: "挂牌",
    description: "教材、数码、生活用品等校园实物，支持自提或快递",
  },
};

// ---------------------------------------------------------------------------
// 实物成色、交易方式、订单状态
// ---------------------------------------------------------------------------

export const GOODS_CONDITIONS = [
  "NEW",
  "LIKE_NEW",
  "GOOD",
  "FAIR",
  "PARTS",
] as const;
export type GoodsCondition = (typeof GOODS_CONDITIONS)[number];

export const GOODS_CONDITION_LABEL: Record<GoodsCondition, string> = {
  NEW: "全新",
  LIKE_NEW: "几乎全新",
  GOOD: "成色良好",
  FAIR: "有使用痕迹",
  PARTS: "配件 / 问题品",
};

export const TRADE_METHODS = ["MEETUP", "EXPRESS", "BOTH"] as const;
export type TradeMethod = (typeof TRADE_METHODS)[number];

export const TRADE_METHOD_LABEL: Record<TradeMethod, string> = {
  MEETUP: "校内自提",
  EXPRESS: "快递",
  BOTH: "自提 / 快递",
};

export const ORDER_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; tone: "warning" | "info" | "success" | "muted" | "error"; hint: string }
> = {
  PENDING: { label: "待卖家确认", tone: "warning", hint: "订单已提交，等卖家确认这笔交易。" },
  ACCEPTED: { label: "交易中", tone: "info", hint: "卖家已确认，请按约定完成交付。" },
  COMPLETED: { label: "已完成", tone: "success", hint: "交易已由双方确认完成。" },
  CANCELLED: { label: "已取消", tone: "muted", hint: "这笔订单已取消。" },
};

export const DELIVERY_TYPES = ["DOWNLOAD", "MEETUP", "EXPRESS", "ONLINE"] as const;
export type DeliveryType = (typeof DELIVERY_TYPES)[number];
export function isDeliveryType(value: string): value is DeliveryType {
  return (DELIVERY_TYPES as readonly string[]).includes(value);
}

export const DELIVERY_TYPE_LABEL: Record<DeliveryType, string> = {
  DOWNLOAD: "数字文件",
  MEETUP: "校内面交",
  EXPRESS: "快递配送",
  ONLINE: "线上交付",
};

/** MVP 不做支付：订单只负责把双方撮合起来，并留下一条可追踪的状态记录。 */
export const PAYMENT_DISABLED_NOTE = "平台仅记录交易进度，不代收款或提供交易担保；订单状态不代表平台已完成付款或交付。";

// ---------------------------------------------------------------------------
// 资料形态（Post.resourceType）
// ---------------------------------------------------------------------------

export const RESOURCE_TYPES = [
  "NOTE",
  "PAST_EXAM",
  "SUMMARY",
  "TEMPLATE",
  "DATASET",
  "SLIDES",
  "CODE",
  "EXPERIENCE",
  "OTHER",
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  NOTE: "自制笔记",
  PAST_EXAM: "往年题",
  SUMMARY: "知识整理",
  TEMPLATE: "模板",
  DATASET: "数据集",
  SLIDES: "课件",
  CODE: "代码",
  EXPERIENCE: "经验总结",
  OTHER: "其他",
};

// ---------------------------------------------------------------------------
// 授权声明（Post.license）
// 平台鼓励原创 / 授权 / 开源 / 公共领域内容，这是合规的第一道闸门。
// ---------------------------------------------------------------------------

export const LICENSES = [
  "ORIGINAL",
  "AUTHORIZED",
  "OPEN",
  "PUBLIC_DOMAIN",
  "UNKNOWN",
] as const;
export type License = (typeof LICENSES)[number];

export const LICENSE_META: Record<
  License,
  { label: string; hint: string; allowed: boolean }
> = {
  ORIGINAL: {
    label: "本人原创",
    hint: "由我本人制作，我拥有完整权利",
    allowed: true,
  },
  AUTHORIZED: {
    label: "已获授权",
    hint: "已得到原作者明确许可在本平台分享",
    allowed: true,
  },
  OPEN: {
    label: "开源许可",
    hint: "以 MIT / CC 等开放许可发布，允许再分发",
    allowed: true,
  },
  PUBLIC_DOMAIN: {
    label: "公共领域",
    hint: "已进入公共领域，或为公开的官方文件",
    allowed: true,
  },
  UNKNOWN: {
    label: "来源不明",
    hint: "不确定授权状态。请勿上传教材扫描件、付费课程、真题答案等未授权内容",
    allowed: true,
  },
};

// ---------------------------------------------------------------------------
// 资料状态（Post.status）
// ---------------------------------------------------------------------------

export const POST_STATUSES = [
  "PUBLISHED",
  "HIDDEN",
  "REMOVED",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

// ---------------------------------------------------------------------------
// 价格：以「分」为整数存储。MVP 不做真实支付。
// ---------------------------------------------------------------------------

/** 免费上限：0 分 */
export const PRICE_FREE = 0;
/** 有偿资料价格区间（分）：¥1 ~ ¥200，仅作展示与线下沟通，不经手资金 */
export const PRICE_MIN_CENTS = 100;
export const PRICE_MAX_CENTS = 20_000;

// ---------------------------------------------------------------------------
// 分类（种子数据与之保持一致，见 prisma/seed.ts）
// ---------------------------------------------------------------------------

export const CATEGORY_SEED = [
  {
    slug: "exam",
    name: "考试复习",
    icon: "考",
    description: "期末、期中、补考、重修的复习资料与历年题整理",
    sortOrder: 10,
  },
  {
    slug: "coursework",
    name: "课程作业",
    icon: "课",
    description: "各门课程的作业模板、小组报告、pre 稿与参考实现",
    sortOrder: 20,
  },
  {
    slug: "certificate",
    name: "考证",
    icon: "证",
    description: "CPA、CFA、FRM、ACCA、证券/基金从业等备考资料",
    sortOrder: 30,
  },
  {
    slug: "postgrad",
    name: "考研升学",
    icon: "研",
    description: "考研、保研、留学申请的路线、经验与资料",
    sortOrder: 40,
  },
  {
    slug: "career",
    name: "实习就业",
    icon: "职",
    description: "简历模板、笔试面经、行业研究与求职经验",
    sortOrder: 50,
  },
  {
    slug: "data-tools",
    name: "数据与工具",
    icon: "数",
    description: "数据集、代码脚本、Stata/Python/R 教程与效率工具",
    sortOrder: 60,
  },
  {
    slug: "competition",
    name: "竞赛科研",
    icon: "赛",
    description: "数模、商赛、大创、挑战杯与科研入门的资料与经验",
    sortOrder: 70,
  },
  {
    slug: "campus",
    name: "校园生活",
    icon: "校",
    description: "选课、转专业、社团、交换、奖学金等校园信息",
    sortOrder: 80,
  },
] as const;

// ---------------------------------------------------------------------------
// 举报理由
// ---------------------------------------------------------------------------

export const REPORT_REASONS = [
  "INFRINGEMENT",
  "PORNOGRAPHY",
  "MALWARE",
  "FRAUD",
  "SPAM",
  "OTHER",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_META: Record<
  ReportReason,
  { label: string; hint: string }
> = {
  INFRINGEMENT: {
    label: "侵犯版权",
    hint: "未经授权上传了教材、付费课程、真题答案等受版权保护的内容",
  },
  PORNOGRAPHY: { label: "色情低俗", hint: "包含色情、低俗或不当内容" },
  MALWARE: { label: "恶意文件", hint: "文件含病毒、木马，或与描述严重不符" },
  FRAUD: { label: "欺诈", hint: "虚假宣传、收款后不提供资料等欺诈行为" },
  SPAM: { label: "垃圾内容", hint: "广告、引流、灌水或与学习无关的内容" },
  OTHER: { label: "其他违规", hint: "其他违反社区规范的内容，请在补充说明中描述" },
};

export const REPORT_STATUSES = ["OPEN", "RESOLVED", "REJECTED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; tone: "warning" | "success" | "muted" }
> = {
  OPEN: { label: "待处理", tone: "warning" },
  RESOLVED: { label: "已处置", tone: "success" },
  REJECTED: { label: "已驳回", tone: "muted" },
};

// ---------------------------------------------------------------------------
// 用户角色与状态
// ---------------------------------------------------------------------------

export const USER_ROLES = ["USER", "MODERATOR", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  USER: "用户",
  MODERATOR: "管理员",
  ADMIN: "管理员",
};

export function isStaff(role: string | null | undefined): boolean {
  return role === "MODERATOR" || role === "ADMIN";
}

// ---------------------------------------------------------------------------
// 排序方式（市场行情排序）
// ---------------------------------------------------------------------------

export const SORT_OPTIONS = [
  "latest",
  "hot",
  "downloads",
  "likes",
  "favorites",
  "views",
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const SORT_LABEL: Record<SortOption, string> = {
  latest: "最新挂牌",
  hot: "综合热度",
  downloads: "成交量",
  likes: "点赞",
  favorites: "收藏",
  views: "浏览",
};

// ---------------------------------------------------------------------------
// 课程三字母金融代码（LLeeX Course Tickers）
// ---------------------------------------------------------------------------

export const COURSE_TICKER_MAP: Record<string, string> = {
  "计量经济学": "JLJ",
  "金融学": "FIN",
  "统计学": "STA",
  "高等数学（上）": "MATH",
  "高等数学": "MATH",
  "微积分": "CALC",
  "Python 金融数据分析": "PYF",
  "会计学原理": "ACC",
  "公司金融": "CORP",
  "证券投资学": "SEC",
  "微观经济学": "ECON",
  "宏观经济学": "MACRO",
  "数据结构与算法": "DSA",
  "考研396": "M396",
  "四六级": "CET",
};

export function getCourseTicker(courseName?: string | null): string | null {
  if (!courseName) return null;
  return COURSE_TICKER_MAP[courseName] ?? null;
}
