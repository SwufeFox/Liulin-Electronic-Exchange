/**
 * 市场语言工具：只做展示层的热度、做市商等级与排序。
 * 不涉及真实行情计算，也不引入任何交易逻辑。
 */
import type { PostKind } from "./domain";

/** 计算帖子综合热度。数量级来自真实互动字段，公式刻意简单、可解释。 */
export function heatScore(post: {
  viewCount: number;
  downloadCount: number;
  likeCount: number;
  favoriteCount: number;
  commentCount: number;
  createdAt: Date | string;
}): number {
  const ageDays =
    (Date.now() - new Date(post.createdAt).getTime()) / (24 * 60 * 60 * 1000);
  const recency = Math.max(0, 14 - ageDays) * 0.6;

  return Math.round(
    post.downloadCount * 5 +
      post.favoriteCount * 4 +
      post.likeCount * 3 +
      post.commentCount * 2 +
      post.viewCount * 0.1 +
      recency,
  );
}

export function sortByHeat<T extends Parameters<typeof heatScore>[0]>(
  posts: T[],
): T[] {
  return [...posts].sort((a, b) => heatScore(b) - heatScore(a));
}

/**
 * 贡献度在个人主页展示为一枚信誉与贡献等级。
 * 只有 4 级，保持纯粹简洁。
 */
export type MakerTier = {
  key: "observer" | "quotemaker" | "marketmaker" | "chief";
  label: string;
  hint: string;
  min: number;
};

export const MAKER_TIERS: MakerTier[] = [
  {
    key: "observer",
    label: "新入场",
    hint: "刚刚开始参与市场",
    min: 0,
  },
  {
    key: "quotemaker",
    label: "活跃发布者",
    hint: "已有多份资料被同学们下载与使用",
    min: 30,
  },
  {
    key: "marketmaker",
    label: "资深贡献者",
    hint: "持续为市场提供高质量内容",
    min: 150,
  },
  {
    key: "chief",
    label: "首席贡献者",
    hint: "市场里最值得信任的核心贡献者之一",
    min: 600,
  },
];

export function makerTier(contribution: number): MakerTier {
  for (let i = MAKER_TIERS.length - 1; i >= 0; i -= 1) {
    if (contribution >= MAKER_TIERS[i]!.min) return MAKER_TIERS[i]!;
  }
  return MAKER_TIERS[0]!;
}

/** 帖子类型对应的市场动作文案：资料是「成交」，求资料是「撮合」。 */
export function actionVerb(kind: string | null | undefined): string {
  if (kind === "WANTED") return "撮合";
  if (kind === "EXPERIENCE") return "阅览";
  return "成交";
}

/** 将 slug 作为类型守卫用于路由参数 */
export function isPostKind(value: string | null | undefined): value is PostKind {
  return value === "RESOURCE" || value === "WANTED" || value === "EXPERIENCE";
}