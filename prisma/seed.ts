import "dotenv/config";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { NodeSqliteAdapterFactory } from "../src/lib/node-sqlite-adapter.ts";
import { SUBSTITUTE_KIND, findSubstituteSlot } from "../src/lib/substitute.ts";

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const dbPath = databaseUrl.replace(/^file:/, "");
const dbFile = path.isAbsolute(dbPath)
  ? dbPath
  : path.resolve(process.cwd(), "prisma", dbPath);
const storageRoot = process.env.STORAGE_DIR ?? "storage";
const storageDir = path.isAbsolute(storageRoot)
  ? storageRoot
  : path.resolve(process.cwd(), storageRoot);

const adapter = new NodeSqliteAdapterFactory({ url: `file:${dbFile}` });
const prisma = new PrismaClient({ adapter });

const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number, hour = 10) {
  const date = new Date(Date.now() - days * DAY);
  date.setHours(hour, 12, 0, 0);
  return date;
}

function slugify(input: string) {
  const base = input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{Script=Han}a-z0-9\s-]/gu, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `seed-${randomBytes(3).toString("hex")}`;
}

function statDateKey(date: Date) {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function statDateKeyOffset(days: number) {
  return statDateKey(new Date(Date.now() + days * DAY));
}

async function clearDatabase() {
  await prisma.review.deleteMany();
  await prisma.orderMessage.deleteMany();
  await prisma.order.deleteMany();
  await prisma.report.deleteMany();
  await prisma.download.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.like.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.postTag.deleteMany();
  await prisma.post.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.course.deleteMany();
  await prisma.category.deleteMany();
  await prisma.session.deleteMany();
  await prisma.marketStat.deleteMany();
  await prisma.user.deleteMany();
}

const categorySeed = [
  { slug: "exam", name: "考试复习", icon: "考", description: "期末、期中、补考、重修的复习资料与知识点整理", sortOrder: 10 },
  { slug: "coursework", name: "课程作业", icon: "课", description: "课程作业模板、小组报告、pre 稿与参考实现", sortOrder: 20 },
  { slug: "certificate", name: "考证", icon: "证", description: "CPA、CFA、FRM、ACCA、证券/基金从业等备考资料", sortOrder: 30 },
  { slug: "postgrad", name: "考研升学", icon: "研", description: "考研、保研、留学申请的路线、经验与资料", sortOrder: 40 },
  { slug: "career", name: "实习就业", icon: "职", description: "简历模板、笔试面经、行业研究与求职经验", sortOrder: 50 },
  { slug: "data-tools", name: "数据与工具", icon: "数", description: "数据集、代码脚本、Stata/Python/R 教程与效率工具", sortOrder: 60 },
  { slug: "competition", name: "竞赛科研", icon: "赛", description: "数模、商赛、大创、挑战杯与科研入门的资料与经验", sortOrder: 70 },
  { slug: "campus", name: "校园生活", icon: "校", description: "选课、转专业、社团、交换、奖学金等校园信息", sortOrder: 80 },
];

const userSeed = [
  { username: "linyuan", displayName: "林园", college: "金融学院", major: "金融学", grade: "2023级", role: "MODERATOR", bio: "LEE 早期共建者，正在把散落的课程笔记整理成可搜索的资料。" },
  { username: "luoqi", displayName: "罗琪", college: "统计学院", major: "经济统计学", grade: "2023级", role: "USER", bio: "喜欢把代码和统计模型讲成人话。" },
  { username: "chenxi", displayName: "陈曦", college: "金融学院", major: "金融工程", grade: "2024级", role: "USER", bio: "计量经济学、Python、偶尔写点选课攻略。" },
  { username: "yangfan", displayName: "杨帆", college: "会计学院", major: "会计学", grade: "2022级", role: "USER", bio: "考证选手，CPA 备考中。" },
  { username: "xiaoyu", displayName: "小雨", college: "经济学院", major: "经济学", grade: "2024级", role: "USER", bio: "正在从零开始学数据分析。" },
  { username: "jiangnan", displayName: "江南", college: "金融学院", major: "投资学", grade: "2022级", role: "USER", bio: "实习与秋招经验分享者。" },
  { username: "muyu", displayName: "木鱼", college: "公共管理学院", major: "行政管理", grade: "2025级", role: "USER", bio: "大一新生，正在适应西财的期末周。" },
  { username: "demo", displayName: "体验同学", college: "金融学院", major: "金融学", grade: "2023级", role: "USER", bio: "用于本地开发体验的示例账号。" },
];

const courseSeed = [
  { name: "计量经济学", slug: "jiliang-jingji-xue", code: "ECO301", college: "经济学院" },
  { name: "金融学", slug: "jinrong-xue", code: "FIN201", college: "金融学院" },
  { name: "统计学", slug: "tongji-xue", code: "STAT201", college: "统计学院" },
  { name: "高等数学（上）", slug: "gaodeng-shuxue-shang", code: "MATH101", college: "数学学院" },
  { name: "Python 金融数据分析", slug: "python-jinrong-shuju-fenxi", code: "FIN330", college: "金融学院" },
  { name: "会计学原理", slug: "kuaijixue-yuanli", code: "ACC101", college: "会计学院" },
  { name: "公司金融", slug: "gongsi-jinrong", code: "FIN302", college: "金融学院" },
  { name: "证券投资学", slug: "zhengquan-touzixue", code: "FIN305", college: "金融学院" },
  { name: "微观经济学", slug: "weiguan-jingjixue", code: "ECO101", college: "经济学院" },
  { name: "数据结构与算法", slug: "shuju-jiegou-suanfa", code: "CS201", college: "计算机与人工智能学院" },
];

type SeedPost = {
  title: string;
  summary: string;
  body: string;
  kind: "RESOURCE" | "WANTED" | "EXPERIENCE" | "GOODS";
  authorUsername: string;
  courseSlug?: string;
  categorySlug: string;
  resourceType?: string;
  license: string;
  priceCents?: number;
  contact?: string;
  externalUrl?: string;
  tags: string[];
  createdAtDaysAgo: number;
  downloads: number;
  likes: number;
  favorites: number;
  views: number;
  comments: string[];
  asset?: boolean;
  /** 卡片封面图（外链）。没有封面时列表页展示按类型生成的图标缩略图。 */
  coverImageUrl?: string;
  /** 置顶：市集信息流里排在最前，卡片上打「置顶」标记。 */
  pinned?: boolean;
  // 实物挂牌属性（kind = GOODS）
  goodsCondition?: string;
  location?: string;
  tradeMethod?: string;
  stock?: number;
  shippingFeeCents?: number;
  salesCount?: number;
};

const seedPosts: SeedPost[] = [
  {
    title: "计量经济学 2026 春季期末复习笔记",
    summary: "按 OLS、异方差、工具变量、面板数据四条主线整理的自制复习笔记，含常见题型和易错点。",
    body: "## 这份笔记怎么用\n\n先看每个专题的「一句话框架」，再顺着例题把公式自己推一遍。复习周只看结论很容易在考场上卡在第二步。\n\n## 1. OLS 的基本假设\n\n- 线性于参数\n- 随机抽样\n- 无完全多重共线性\n- 零条件均值\n- 同方差\n\n## 2. 异方差\n\n看到残差图呈喇叭形，或者 White 检验显著，就优先考虑稳健标准误。\n\n## 3. 工具变量\n\n工具变量需要满足相关性和外生性。弱工具变量的问题往往比内生性本身更棘手。\n\n## 4. 面板数据\n\n固定效应与随机效应的选择，先想清楚个体效应和解释变量是否相关。\n\n> 笔记是个人整理，不包含任何未授权的教材扫描件。",
    kind: "RESOURCE",
    authorUsername: "chenxi",
    courseSlug: "jiliang-jingji-xue",
    categorySlug: "exam",
    resourceType: "NOTE",
    license: "ORIGINAL",
    tags: ["计量经济学", "期末复习", "笔记", "OLS"],
    createdAtDaysAgo: 1,
    downloads: 128,
    likes: 6,
    favorites: 5,
    views: 862,
    comments: ["回归结果解释那部分真的救了我。", "建议再补一张面板数据模型选择的流程图！"],
    asset: true,
  },
  {
    title: "金融学原理：一张图理清时间价值与风险",
    summary: "把货币时间价值、债券定价、CAPM 和风险收益关系串成一张知识地图，适合期末考前快速过框架。",
    body: "## 一条主线\n\n今天的 100 块和明年的 100 块不是一回事，所以所有金融资产定价都可以回到「折现」和「风险补偿」两件事。\n\n## 货币时间价值\n\n- 单利与复利\n- 现值与终值\n- 年金\n\n## 风险与收益\n\n- 期望收益\n- 方差与标准差\n- 系统性风险与非系统性风险\n- CAPM\n\n这张图最初是我期末复习时手绘的，后来重新整理成了文字版。",
    kind: "RESOURCE",
    authorUsername: "linyuan",
    courseSlug: "jinrong-xue",
    categorySlug: "exam",
    resourceType: "SUMMARY",
    license: "OPEN",
    tags: ["金融学", "知识整理", "期末复习"],
    createdAtDaysAgo: 2,
    downloads: 96,
    likes: 5,
    favorites: 4,
    views: 640,
    comments: ["思路很清晰，适合先建立框架。", "CAPM 那段要是能配一道例题就更好了。"],
    asset: true,
  },
  {
    title: "Python 金融数据分析：Pandas 常用操作速查",
    summary: "面向金融数据处理的 Pandas 速查：读写、清洗、时间序列、分组聚合和简单回测数据准备。",
    body: "## 为什么做这个速查\n\n金融数据分析的代码通常不难，但很容易忘。把最常用的操作整理在一页里，写作业时不用反复搜索。\n\n## 读取与检查\n\n```python\nimport pandas as pd\ndf = pd.read_csv('prices.csv', parse_dates=['date'])\ndf.info()\ndf.head()\n```\n\n## 时间序列\n\n- 设置日期索引\n- 重采样\n- 滚动窗口\n- 计算收益率\n\n## 分组聚合\n\n`groupby` 是处理多只股票、多个行业最常用的工具。\n\n代码采用 MIT 许可，可以自由修改。",
    kind: "RESOURCE",
    authorUsername: "luoqi",
    courseSlug: "python-jinrong-shuju-fenxi",
    categorySlug: "data-tools",
    resourceType: "CODE",
    license: "OPEN",
    tags: ["Python", "Pandas", "金融数据分析"],
    createdAtDaysAgo: 3,
    downloads: 84,
    likes: 5,
    favorites: 4,
    views: 590,
    comments: ["速查表已经放进收藏夹了。", "可以加一下 merge_asof 的用法吗？"],
    asset: true,
  },
  {
    title: "高等数学期末易错点整理（微积分篇）",
    summary: "极限、导数、中值定理和定积分应用里最容易丢分的点，配了典型陷阱提醒。",
    body: "## 极限\n\n- 等价无穷小要看清适用条件\n- 洛必达不是万能的，先检查是否是未定式\n\n## 导数与中值定理\n\n- 罗尔定理的三个条件缺一不可\n- 构造辅助函数是证明题的常见入口\n\n## 定积分应用\n\n面积、旋转体体积和物理应用，先把图形画出来再列式。\n\n## 复习建议\n\n把错题按「计算错」和「概念错」分开整理，后者的优先级更高。",
    kind: "RESOURCE",
    authorUsername: "muyu",
    courseSlug: "gaodeng-shuxue-shang",
    categorySlug: "exam",
    resourceType: "SUMMARY",
    license: "ORIGINAL",
    tags: ["高等数学", "期末复习", "易错点"],
    createdAtDaysAgo: 4,
    downloads: 211,
    likes: 6,
    favorites: 5,
    views: 1240,
    comments: ["中值定理证明题终于有思路了。", "建议再加一期级数专题。"],
    asset: true,
  },
  {
    title: "Stata 实证论文复现模板（含 do-file 结构）",
    summary: "一份可直接套用的 Stata do-file 模板，包含数据清洗、描述统计、基准回归和稳健性检验结构。",
    body: "## 目录结构\n\n- 00_master.do\n- 01_clean.do\n- 02_descriptive.do\n- 03_baseline.do\n- 04_robustness.do\n\n## 使用方式\n\n把原始数据放进 data/raw，把清洗后的数据输出到 data/clean。所有路径都写在 master 里，换电脑时只改一个地方。\n\n## 提醒\n\n模板解决的是工程结构问题，不替代你对识别策略的理解。",
    kind: "RESOURCE",
    authorUsername: "luoqi",
    courseSlug: "tongji-xue",
    categorySlug: "data-tools",
    resourceType: "TEMPLATE",
    license: "OPEN",
    tags: ["Stata", "实证研究", "模板", "代码"],
    createdAtDaysAgo: 5,
    downloads: 77,
    likes: 4,
    favorites: 5,
    views: 480,
    comments: ["do-file 结构很规范，已收藏。"],
    asset: true,
  },
  {
    title: "公司金融 Case Study 报告模板",
    summary: "公司估值 case 的分析框架、计算表结构和写作模板，适合小组作业快速搭骨架。",
    body: "## 分析框架\n\n1. 公司背景与行业\n2. 财务表现\n3. 估值假设\n4. DCF/WACC 计算\n5. 敏感性分析\n6. 投资建议与风险提示\n\n## 模板说明\n\n表格部分我放了空白结构，大家根据自己的案例填数即可。有偿资料请通过站内联系方式沟通，平台不参与支付。",
    kind: "RESOURCE",
    authorUsername: "yangfan",
    courseSlug: "gongsi-jinrong",
    categorySlug: "coursework",
    resourceType: "TEMPLATE",
    license: "ORIGINAL",
    priceCents: 300,
    contact: "站内私信或邮箱 yangfan@example.edu.cn（示例）",
    tags: ["公司金融", "Case Study", "报告模板"],
    createdAtDaysAgo: 6,
    downloads: 45,
    likes: 3,
    favorites: 2,
    views: 310,
    comments: ["框架很清楚，估值部分正好用得上。"],
    asset: true,
  },
  {
    title: "证券投资学期末背诵手册（自制）",
    summary: "按考点频次整理的投资学概念、公式和简答题框架，适合最后两周集中背诵。",
    body: "## 高频考点\n\n- 有效市场假说\n- 资产组合理论\n- CAPM 与 APT\n- 债券久期与凸性\n- 期权基本策略\n\n## 使用提醒\n\n背诵手册只能帮你减少「想不起来」的失分，不能替代理解。",
    kind: "RESOURCE",
    authorUsername: "chenxi",
    courseSlug: "zhengquan-touzixue",
    categorySlug: "exam",
    resourceType: "NOTE",
    license: "ORIGINAL",
    priceCents: 200,
    contact: "请通过站内联系方式沟通（示例资料，无真实交易）",
    tags: ["证券投资学", "背诵手册", "期末"],
    createdAtDaysAgo: 7,
    downloads: 63,
    likes: 4,
    favorites: 3,
    views: 420,
    comments: ["久期那部分总结得很好。"],
    asset: true,
  },
  {
    title: "CFA 一级数量方法思维导图（开源版）",
    summary: "数量方法章节的思维导图，覆盖货币时间价值、概率论、抽样估计和假设检验。",
    body: "## 内容范围\n\n- Time Value of Money\n- Probability Concepts\n- Common Probability Distributions\n- Sampling and Estimation\n- Hypothesis Testing\n\n本资料为个人原创整理，采用 CC BY 4.0 许可，欢迎继续补充。",
    kind: "RESOURCE",
    authorUsername: "yangfan",
    categorySlug: "certificate",
    resourceType: "SUMMARY",
    license: "OPEN",
    externalUrl: "https://github.com/",
    tags: ["CFA", "思维导图", "数量方法"],
    createdAtDaysAgo: 8,
    downloads: 52,
    likes: 3,
    favorites: 4,
    views: 300,
    comments: [],
    asset: false,
  },
  {
    title: "2026 考研 396 经济类联考数学笔记",
    summary: "396 数学部分的高频题型、公式清单和错题复盘方法，适合基础阶段到强化阶段过渡。",
    body: "## 备考路线\n\n基础阶段按章节过知识点，强化阶段按题型刷题，冲刺阶段只做错题和真题。\n\n## 高频题型\n\n- 函数、极限与连续\n- 一元函数微分学\n- 一元函数积分学\n- 多元函数微分学\n- 概率论基础\n\n笔记为个人整理，请勿倒卖。",
    kind: "RESOURCE",
    authorUsername: "xiaoyu",
    categorySlug: "postgrad",
    resourceType: "NOTE",
    license: "ORIGINAL",
    priceCents: 500,
    contact: "请联系发布者获取（示例资料，无真实交易）",
    tags: ["考研", "396", "数学", "笔记"],
    createdAtDaysAgo: 9,
    downloads: 38,
    likes: 4,
    favorites: 3,
    views: 260,
    comments: ["基础阶段的框架很实用。"],
    asset: true,
  },
  {
    title: "SQL 面试八股整理（数据分析岗）",
    summary: "数据分析岗位常见的 SQL 题型、窗口函数、索引和手写题思路整理。",
    body: "## 必会语法\n\n- JOIN\n- GROUP BY / HAVING\n- 子查询与 CTE\n- 窗口函数：ROW_NUMBER / RANK / LAG / LEAD\n\n## 手写题思路\n\n先拆解口径，再写 SQL。不要一上来就 JOIN 所有表。\n\n本文档为开源整理，采用 MIT 许可。",
    kind: "RESOURCE",
    authorUsername: "jiangnan",
    categorySlug: "career",
    resourceType: "SUMMARY",
    license: "OPEN",
    externalUrl: "https://github.com/",
    tags: ["SQL", "面试", "数据分析"],
    createdAtDaysAgo: 10,
    downloads: 31,
    likes: 3,
    favorites: 2,
    views: 210,
    comments: ["窗口函数面试真的必考。"],
    asset: false,
  },
  {
    title: "全国人口普查公开数据清洗脚本",
    summary: "对公开统计年鉴和普查数据做字段标准化、缺失值处理和可复现整理的 Python 脚本。",
    body: "## 数据来源\n\n国家统计局公开发布的人口普查汇总数据。原始数据请从官方渠道下载。\n\n## 脚本功能\n\n- 字段重命名\n- 地区编码标准化\n- 缺失值标记\n- 输出 analysis-ready 数据集\n\n## 许可\n\n脚本采用 MIT 许可，数据版权归原发布方所有。",
    kind: "RESOURCE",
    authorUsername: "luoqi",
    categorySlug: "data-tools",
    resourceType: "CODE",
    license: "PUBLIC_DOMAIN",
    tags: ["数据集", "Python", "数据清洗"],
    createdAtDaysAgo: 11,
    downloads: 18,
    likes: 2,
    favorites: 1,
    views: 150,
    comments: ["正好要做相关作业，感谢。"],
    asset: true,
  },
  {
    title: "求《计量经济学》伍德里奇课后题详细解析",
    summary: "期末复习需要，求一份课后题解析或讨论帖，最好能按章节整理。",
    body: "课程用的是伍德里奇教材。希望有同学能分享课后题解析，或者建一个讨论帖一起对答案。可以线上沟通。",
    kind: "WANTED",
    authorUsername: "muyu",
    courseSlug: "jiliang-jingji-xue",
    categorySlug: "exam",
    license: "UNKNOWN",
    tags: ["计量经济学", "求资料", "课后题"],
    createdAtDaysAgo: 1,
    downloads: 0,
    likes: 2,
    favorites: 1,
    views: 88,
    comments: ["我有一份自己整理的，但只覆盖了前六章。"],
    asset: false,
  },
  {
    title: "求金融工程 Python 代码框架",
    summary: "想找一个能复用的金融工程作业代码框架，包含期权定价和蒙特卡洛模拟。",
    body: "课程项目需要做期权定价与希腊字母计算。求一份结构清晰的 Python 框架，或者推荐开源库。",
    kind: "WANTED",
    authorUsername: "xiaoyu",
    categorySlug: "coursework",
    license: "UNKNOWN",
    tags: ["金融工程", "Python", "求资料"],
    createdAtDaysAgo: 3,
    downloads: 0,
    likes: 1,
    favorites: 0,
    views: 62,
    comments: [],
    asset: false,
  },
  {
    title: "从 0 到 1：我的大二暑期实习复盘",
    summary: "从投递、笔试、面试到入职的完整时间线，以及真正踩过的坑。",
    body: "## 时间线\n\n3 月：改简历，投递第一批。\n4 月：笔试和 AI 面集中出现。\n5 月：面试高峰。\n6 月：拿到 offer，准备入职。\n\n## 三个教训\n\n1. 简历上的每一段经历都要能讲出细节。\n2. 行业研究比刷行测更重要。\n3. 面试后当天复盘，不要拖。\n\n希望这份复盘对正在找实习的同学有帮助。",
    kind: "EXPERIENCE",
    authorUsername: "jiangnan",
    categorySlug: "career",
    license: "ORIGINAL",
    tags: ["实习", "面试", "复盘"],
    createdAtDaysAgo: 4,
    downloads: 0,
    likes: 5,
    favorites: 4,
    views: 470,
    comments: ["时间线太真实了，谢谢分享。", "想请教一下行业研究一般怎么做？"],
    asset: false,
  },
  {
    title: "计量经济学怎么学：一个普通学生的复盘",
    summary: "不堆资源，只讲学习顺序、验算习惯和期末如何把公式用起来。",
    body: "## 先把直觉建立起来\n\n计量经济学的公式很多，但大多数公式都在描述同一件事：用样本去推断总体关系。\n\n## 我的学习顺序\n\n1. 看课程 PPT 理框架\n2. 读教材对应章节\n3. 用 Stata 跑一遍\n4. 自己解释输出结果\n5. 做课后题\n\n## 期末复习\n\n不要只背公式，至少准备三道完整例题：OLS、异方差、工具变量。\n\n欢迎在评论区补充你的方法。",
    kind: "EXPERIENCE",
    authorUsername: "chenxi",
    courseSlug: "jiliang-jingji-xue",
    categorySlug: "exam",
    license: "ORIGINAL",
    tags: ["计量经济学", "学习方法", "复盘"],
    createdAtDaysAgo: 6,
    downloads: 0,
    likes: 6,
    favorites: 3,
    views: 520,
    comments: ["正在学这门课，很有参考价值。"],
    asset: false,
  },
  {
    title: "新同学市场规范与交易指南",
    summary: "西财校内资料、闲置实物、求购与经验分享的发布方式，以及线下交易须知。",
    body: "## 欢迎来到 LLeeX\n\n市集包含学习资料、闲置实物、求购需求与经验分享；代课有独立的行情入口。可以先搜索课程名或关键词，再登录收藏、评论或登记交易意向。\n\n## 怎么发布第一条挂牌\n\n1. 点击右上角「发布」\n2. 选择资料、实物、求购或经验类型\n3. 写清标题、摘要、正文、课程和标签\n4. 资料目前只支持外部链接，尚未开放文件上传；实物需说明成色、交易方式、库存和运费\n5. 核对授权声明与参考金额后发布\n\n填写的草稿会保留在当前标签页，并按账号区分；离开后返回可继续编辑，发布成功后自动清除。\n\n## 交易与社区原则\n\n平台只登记交易，不处理支付；交付与结算由双方在线下完成，订单需要双方确认才会完成。只分享原创、已授权、开源或公共领域的资料。遇到侵权或违规内容，请使用详情页底部的举报入口。",
    kind: "EXPERIENCE",
    authorUsername: "demo",
    categorySlug: "campus",
    license: "ORIGINAL",
    pinned: true,
    tags: ["新手指南", "社区", "LLeeX"],
    createdAtDaysAgo: 0,
    downloads: 0,
    likes: 6,
    favorites: 5,
    views: 286,
    comments: ["指南很清楚，已经发布第一份资料了。"],
    asset: false,
  },
  // -------------------------------------------------------------------------
  // 校园实物挂牌（kind = GOODS）
  // -------------------------------------------------------------------------
  {
    title: "伍德里奇《计量经济学导论》中文版（成色良好）",
    summary: "上学期计量课用的教材，书角有轻微折痕，内页干净无笔记，适合下学期选课的同学。",
    body: "## 书况说明\n\n- 封面完整，书角有轻微折痕\n- 内页干净，没有划线和大面积笔记\n- 附赠我自己整理的章节框架 A4 打印稿\n\n## 交易方式\n\n优先柳林校区西门或图书馆门口自提，也可以走校内快递。面交时请当场验书，确认后再付款。",
    kind: "GOODS",
    authorUsername: "chenxi",
    courseSlug: "jiliang-jingji-xue",
    categorySlug: "campus",
    license: "ORIGINAL",
    priceCents: 3800,
    contact: "站内留言或订单留言约定面交时间",
    tags: ["教材", "计量经济学", "二手书"],
    createdAtDaysAgo: 1,
    downloads: 0,
    likes: 4,
    favorites: 6,
    views: 312,
    comments: ["书还在吗？下周想收一本。"],
    asset: false,
    goodsCondition: "GOOD",
    location: "柳林校区西门 / 图书馆门口",
    tradeMethod: "BOTH",
    stock: 1,
    shippingFeeCents: 800,
    salesCount: 1,
  },
  {
    title: "卡西欧 fx-991CN X 科学计算器（几乎全新）",
    summary: "考试周临时买的备用机，只用过两次，功能完好，附原装硬壳和说明书。",
    body: "## 为什么出\n\n后来发现习惯用另一台，这台一直放在抽屉里，成色接近全新。\n\n## 说明\n\n- 支持大学物理、统计学常用函数\n- 附原装保护壳、说明书\n- 考场合规机型（请以当次考试要求为准）\n\n校内当面交易，可以现场按键测试。",
    kind: "GOODS",
    authorUsername: "luoqi",
    categorySlug: "campus",
    license: "ORIGINAL",
    priceCents: 6500,
    contact: "订单留言约定自提时间",
    tags: ["数码", "计算器", "考试用品"],
    createdAtDaysAgo: 2,
    downloads: 0,
    likes: 5,
    favorites: 4,
    views: 268,
    comments: ["正好需要，已经下单了。"],
    asset: false,
    coverImageUrl: undefined,
    goodsCondition: "LIKE_NEW",
    location: "柳林校区东门快递点",
    tradeMethod: "BOTH",
    stock: 2,
    shippingFeeCents: 600,
    salesCount: 0,
  },
  {
    title: "罗技 M330 静音无线鼠标（成色良好，可小刀）",
    summary: "宿舍换设备出闲置，静音按键适合图书馆使用，带 USB 接收器，电池仓干净。",
    body: "## 使用情况\n\n大二用了一学期，滚轮和按键都正常，无掉漆。\n\n## 交易\n\n- 柳林校区宿舍区门口自提\n- 也支持快递，运费 6 元，下单时会计入订单总额\n\n如需更多实拍图可以在订单留言里说。",
    kind: "GOODS",
    authorUsername: "yangfan",
    categorySlug: "campus",
    license: "ORIGINAL",
    priceCents: 4500,
    tags: ["数码", "鼠标", "宿舍好物"],
    createdAtDaysAgo: 3,
    downloads: 0,
    likes: 3,
    favorites: 2,
    views: 196,
    comments: [],
    asset: false,
    goodsCondition: "GOOD",
    location: "柳林校区宿舍区门口",
    tradeMethod: "BOTH",
    stock: 1,
    shippingFeeCents: 600,
    salesCount: 1,
  },
  {
    title: "CPA 会计教材 + 轻一练习册（2025 版，套装）",
    summary: "备考 CPA 会计用的教材和练习册套装，书上有少量铅笔标注，练习册前两章做过。",
    body: "## 套装内容\n\n- 会计教材（2025 版）\n- 轻一练习册（前两章有铅笔作答，可擦除）\n- 自制错题本打印稿一份\n\n## 适合谁\n\n刚开始准备 CPA 会计、想先低成本试水的同学。书是正版，介意标注的同学请谨慎下单。\n\n优先快递，也可以约在柳林校区面交。",
    kind: "GOODS",
    authorUsername: "yangfan",
    categorySlug: "certificate",
    license: "ORIGINAL",
    priceCents: 8800,
    contact: "订单留言联系",
    tags: ["CPA", "教材", "考证"],
    createdAtDaysAgo: 4,
    downloads: 0,
    likes: 4,
    favorites: 3,
    views: 224,
    comments: ["套装还在吗？想一起收。"],
    asset: false,
    goodsCondition: "FAIR",
    location: "柳林校区快递点代发",
    tradeMethod: "BOTH",
    stock: 1,
    shippingFeeCents: 1000,
    salesCount: 0,
  },
  {
    title: "考研英语一历年真题（2015-2024，含解析）",
    summary: "考研英语一真题合集，做过一遍但有完整解析，适合作为二刷或查漏补缺材料。",
    body: "## 内容\n\n- 2015-2024 英语一真题\n- 配套解析册完整\n- 部分年份阅读有铅笔标注\n\n整套转让，不单卖。校内自提或快递均可。",
    kind: "GOODS",
    authorUsername: "xiaoyu",
    categorySlug: "postgrad",
    license: "ORIGINAL",
    priceCents: 3200,
    tags: ["考研", "英语一", "真题"],
    createdAtDaysAgo: 5,
    downloads: 0,
    likes: 2,
    favorites: 2,
    views: 158,
    comments: [],
    asset: false,
    goodsCondition: "GOOD",
    location: "柳林校区西门",
    tradeMethod: "BOTH",
    stock: 1,
    shippingFeeCents: 800,
    salesCount: 0,
  },
  {
    title: "宿舍护眼台灯（三档调光，九成新）",
    summary: "毕业季清宿舍出的台灯，三档亮度可调，USB 供电，适合宿舍书桌。",
    body: "## 参数\n\n- 三档亮度，暖光 / 白光可切换\n- USB 供电，可用充电宝应急\n- 灯臂可折叠，方便收纳\n\n仅支持柳林校区自提，现场通电测试。",
    kind: "GOODS",
    authorUsername: "jiangnan",
    categorySlug: "campus",
    license: "ORIGINAL",
    priceCents: 2500,
    tags: ["生活用品", "台灯", "宿舍好物"],
    createdAtDaysAgo: 6,
    downloads: 0,
    likes: 3,
    favorites: 1,
    views: 132,
    comments: [],
    asset: false,
    goodsCondition: "LIKE_NEW",
    location: "柳林校区宿舍区",
    tradeMethod: "MEETUP",
    stock: 3,
    shippingFeeCents: 0,
    salesCount: 0,
  },
  {
    title: "考研数学基础讲义打印稿（装订成册，八五新）",
    summary: "自己打印装订的考研数学基础讲义，边角有翻阅痕迹，内容完整，适合打基础阶段。",
    body: "## 内容\n\n- 高等数学、线性代数、概率论三部分\n- 按章节装订成三册，方便携带\n- 有少量铅笔演算痕迹，可擦除\n\n## 交易\n\n柳林校区自提优先，也可以在订单留言里约时间。这是我自己的打印装订稿，不是出版教材。",
    kind: "GOODS",
    authorUsername: "demo",
    categorySlug: "postgrad",
    license: "ORIGINAL",
    priceCents: 1800,
    tags: ["考研", "数学", "讲义"],
    createdAtDaysAgo: 2,
    downloads: 0,
    likes: 2,
    favorites: 3,
    views: 174,
    comments: ["讲义排版很清楚。"],
    asset: false,
    goodsCondition: "GOOD",
    location: "柳林校区图书馆门口",
    tradeMethod: "MEETUP",
    stock: 1,
    shippingFeeCents: 0,
    salesCount: 0,
  },
];

// ---------------------------------------------------------------------------
// 交易演示数据：订单（覆盖全部状态）、留言与评价
// MVP 只做订单处理，不做支付，所以这里没有余额与流水。
// ---------------------------------------------------------------------------

const orderSeed = [
  {
    buyer: "demo",
    seller: "luoqi",
    title: "卡西欧 fx-991CN X 科学计算器（几乎全新）",
    quantity: 1,
    deliveryType: "MEETUP",
    status: "PENDING",
    createdAtDaysAgo: 0,
    contact: "微信 lee-demo（示例）",
    address: null as string | null,
    remark: "周三下午在菜园自提可以吗？",
    shippingFeeCents: 0,
    messages: [{ from: "demo", body: "你好，我周三下午想自提，方便吗？", daysAgo: 0 }],
  },
  {
    buyer: "demo",
    seller: "yangfan",
    title: "罗技 M330 静音无线鼠标（成色良好，可小刀）",
    quantity: 1,
    deliveryType: "EXPRESS",
    status: "ACCEPTED",
    createdAtDaysAgo: 4,
    acceptedDaysAgo: 4,
    contact: "13800000000（示例）",
    address: "西南财经大学柳林校区 XX 宿舍楼 101（示例地址）",
    remark: "请发普通快递即可。",
    shippingFeeCents: 0,
    messages: [
      { from: "demo", body: "我拍下了，麻烦发顺丰，谢谢。", daysAgo: 4 },
      { from: "yangfan", body: "收到，今天下午发出，运费我先垫。", daysAgo: 4 },
    ],
  },
  {
    buyer: "xiaoyu",
    seller: "chenxi",
    title: "伍德里奇《计量经济学导论》中文版（成色良好）",
    quantity: 1,
    deliveryType: "MEETUP",
    status: "COMPLETED",
    createdAtDaysAgo: 7,
    acceptedDaysAgo: 7,
    completedDaysAgo: 5,
    contact: "微信 chenxi-lee（示例）",
    address: null as string | null,
    remark: "图书馆门口面交，谢谢！",
    shippingFeeCents: 0,
    review: {
      rating: 5,
      body: "书况和描述一致，学姐还送了自己整理的章节框架，非常靠谱。",
      daysAgo: 5,
    },
    messages: [
      { from: "xiaoyu", body: "书还有吗？我想收。", daysAgo: 7 },
      { from: "chenxi", body: "还在，图书馆门口面交可以吗？", daysAgo: 7 },
      { from: "xiaoyu", body: "可以，明天下午三点见。", daysAgo: 6 },
    ],
  },
  {
    buyer: "jiangnan",
    seller: "yangfan",
    title: "CPA 会计教材 + 轻一练习册（2025 版，套装）",
    quantity: 1,
    deliveryType: "EXPRESS",
    status: "CANCELLED",
    createdAtDaysAgo: 3,
    cancelledDaysAgo: 3,
    contact: "微信 jiangnan-lee（示例）",
    address: "西南财经大学柳林校区 XX 宿舍楼 202（示例地址）",
    remark: "先登记一下，明天再确认。",
    shippingFeeCents: 1000,
    cancelReason: "买家取消：找到了同校同学的免费转让。",
    messages: [],
  },
  {
    buyer: "demo",
    seller: "yangfan",
    title: "公司金融 Case Study 报告模板",
    quantity: 1,
    deliveryType: "DOWNLOAD",
    status: "COMPLETED",
    createdAtDaysAgo: 5,
    acceptedDaysAgo: 5,
    completedDaysAgo: 5,
    contact: "站内留言或邮箱 yangfan@example.edu.cn（示例）",
    address: null as string | null,
    remark: null as string | null,
    shippingFeeCents: 0,
    review: {
      rating: 4,
      body: "模板骨架很省时间，估值部分的假设说明可以再细一点。",
      daysAgo: 4,
    },
    messages: [],
  },
];

type SeedUsers = Map<string, { id: string }>;
type SeedCreatedPost = { record: SeedPost; id: string; slug: string };

async function seedTrades(users: SeedUsers, createdPosts: SeedCreatedPost[]) {
  const postByTitle = new Map(createdPosts.map((item) => [item.record.title, item]));
  let orderSeq = 0;

  for (const seed of orderSeed) {
    const buyer = users.get(seed.buyer)!;
    const seller = users.get(seed.seller)!;
    const post = postByTitle.get(seed.title);
    const unitPriceCents = post?.record.priceCents ?? 0;
    const totalCents = unitPriceCents * seed.quantity + seed.shippingFeeCents;
    const createdAt = daysAgo(seed.createdAtDaysAgo);
    orderSeq += 1;
    const orderNo = `LEESEED${String(orderSeq).padStart(2, "0")}${randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const order = await prisma.order.create({
      data: {
        orderNo,
        buyerId: buyer.id,
        sellerId: seller.id,
        postId: post?.id ?? null,
        title: seed.title,
        kind: post?.record.kind ?? "GOODS",
        unitPriceCents,
        quantity: seed.quantity,
        shippingFeeCents: seed.shippingFeeCents,
        totalCents,
        status: seed.status,
        deliveryType: seed.deliveryType,
        contact: seed.contact,
        address: seed.address,
        remark: seed.remark,
        cancelReason: seed.cancelReason ?? null,
        createdAt,
        updatedAt: createdAt,
        acceptedAt: seed.acceptedDaysAgo !== undefined ? daysAgo(seed.acceptedDaysAgo) : null,
        buyerCompletedAt:
          seed.status === "COMPLETED" && seed.completedDaysAgo !== undefined
            ? daysAgo(seed.completedDaysAgo)
            : null,
        sellerCompletedAt:
          seed.status === "COMPLETED" && seed.completedDaysAgo !== undefined
            ? daysAgo(seed.completedDaysAgo)
            : null,
        completedAt:
          seed.completedDaysAgo !== undefined ? daysAgo(seed.completedDaysAgo) : null,
        cancelledAt:
          seed.cancelledDaysAgo !== undefined ? daysAgo(seed.cancelledDaysAgo) : null,
      },
    });

    for (const message of seed.messages) {
      await prisma.orderMessage.create({
        data: {
          orderId: order.id,
          senderId: users.get(message.from)!.id,
          body: message.body,
          createdAt: daysAgo(message.daysAgo, 15),
        },
      });
    }

    if (seed.review) {
      await prisma.review.create({
        data: {
          orderId: order.id,
          postId: post?.id ?? null,
          authorId: buyer.id,
          targetUserId: seller.id,
          rating: seed.review.rating,
          body: seed.review.body,
          createdAt: daysAgo(seed.review.daysAgo),
        },
      });
      await prisma.user.update({
        where: { id: seller.id },
        data: { reputation: { increment: seed.review.rating } },
      });
    }
  }
}

async function main() {
  await clearDatabase();
  await mkdir(storageDir, { recursive: true });

  const passwordHash = await hash("lee123456", 10);

  const users = new Map<string, { id: string }>();
  for (const item of userSeed) {
    const user = await prisma.user.create({
      data: {
        username: item.username,
        displayName: item.displayName,
        email: `${item.username}@example.edu.cn`,
        emailVerifiedAt: daysAgo(30),
        passwordHash,
        avatarUrl: null,
        bio: item.bio,
        school: "西南财经大学",
        college: item.college,
        major: item.major,
        grade: item.grade,
        role: item.role,
        contribution: 0,
        createdAt: daysAgo(30),
      },
    });
    users.set(item.username, user);
  }

  const categories = new Map<string, { id: string }>();
  for (const item of categorySeed) {
    const category = await prisma.category.create({ data: item });
    categories.set(item.slug, category);
  }

  const courses = new Map<string, { id: string }>();
  for (const item of courseSeed) {
    const course = await prisma.course.create({
      data: {
        ...item,
        credits: 3,
        summary: `${item.name} 课程资料与学习经验`,
      },
    });
    courses.set(item.slug, course);
  }

  const createdPosts: Array<{ record: SeedPost; id: string; slug: string }> = [];
  let seq = 0;

  for (const item of seedPosts) {
    seq += 1;
    const tagIds: string[] = [];
    for (const tagName of item.tags) {
      const tag = await prisma.tag.upsert({
        where: { name: tagName },
        update: {},
        create: { name: tagName, slug: slugify(tagName) },
      });
      tagIds.push(tag.id);
    }

    const slug = `${slugify(item.title)}-${randomBytes(3).toString("hex")}`;
    const createdAt = daysAgo(item.createdAtDaysAgo);

    let assetData:
      | { fileName: string; storageKey: string; mimeType: string; sizeBytes: number }
      | undefined;

    if (item.asset) {
      const fileName = `${item.title.slice(0, 28)}.md`;
      const storageKey = `seed/${slug}.md`;
      const filePath = path.join(storageDir, storageKey);
      await mkdir(path.dirname(filePath), { recursive: true });
      const content = `# ${item.title}\n\n${item.body}\n\n---\n本文件为 LEE 开发种子数据，仅用于本地演示。\n`;
      await writeFile(filePath, content, "utf8");
      assetData = {
        fileName,
        storageKey,
        mimeType: "text/markdown; charset=utf-8",
        sizeBytes: Buffer.byteLength(content, "utf8"),
      };
    }

    const post = await prisma.post.create({
      data: {
        slug,
        seq,
        kind: item.kind,
        direction: item.kind === "WANTED" ? "WANT" : "SELL",
        title: item.title,
        summary: item.summary,
        body: item.body,
        author: { connect: { id: users.get(item.authorUsername)!.id } },
        course: item.courseSlug
          ? { connect: { id: courses.get(item.courseSlug)!.id } }
          : undefined,
        category: { connect: { id: categories.get(item.categorySlug)!.id } },
        resourceType: item.resourceType ?? null,
        license: item.license,
        priceCents: item.priceCents ?? 0,
        contact: item.contact ?? null,
        externalUrl: item.externalUrl ?? null,
        status: "PUBLISHED",
        pinned: item.pinned ?? false,
        viewCount: item.views,
        createdAt,
        updatedAt: createdAt,
        coverImageUrl: item.coverImageUrl ?? null,
        goodsCondition: item.goodsCondition ?? null,
        location: item.location ?? null,
        tradeMethod: item.tradeMethod ?? null,
        stock: item.stock ?? 1,
        shippingFeeCents: item.shippingFeeCents ?? 0,
        salesCount: item.salesCount ?? 0,
        tags: { create: tagIds.map((tagId) => ({ tag: { connect: { id: tagId } } })) },
        assets: assetData ? { create: assetData } : undefined,
      },
    });

    createdPosts.push({ record: item, id: post.id, slug });
  }

  // ---------------------------------------------------------------------------
  // 代课市场种子（独立市场，不进市集信息流）
  // 铺三个交易日的行情盘：上午 / 下午 / 晚上各有求代课与接代课两侧报价，
  // 其中若干时段两侧价格重叠（求方出价 ≥ 接方要价），方便看到「可成交」。
  // ---------------------------------------------------------------------------

  type SubstituteSeed = {
    side: "SEEK" | "TAKE";
    slotId: string;
    dayOffset: number;
    priceCents: number;
    stock: number;
    salesCount: number;
    authorUsername: string;
    summary: string;
    contact: string;
  };

  const substituteSeed: SubstituteSeed[] = [
    { side: "SEEK", slotId: "morning-1-2", dayOffset: 0, priceCents: 5000, stock: 1, salesCount: 2, authorUsername: "linyuan", summary: "早课有实习面试，需要同学替我到课并帮记笔记。", contact: "微信 lee-linyuan" },
    { side: "TAKE", slotId: "morning-1-2", dayOffset: 0, priceCents: 4000, stock: 2, salesCount: 3, authorUsername: "chenxi", summary: "第一节没课，可以帮忙到课、签到和记重点。", contact: "微信 lee-chenxi" },
    { side: "TAKE", slotId: "morning-2-3", dayOffset: 0, priceCents: 3500, stock: 1, salesCount: 1, authorUsername: "luoqi", summary: "上午第二三节空着，可以代课，擅长记笔记。", contact: "微信 lee-luoqi" },
    { side: "SEEK", slotId: "morning-1-3", dayOffset: 0, priceCents: 4500, stock: 1, salesCount: 0, authorUsername: "muyu", summary: "连续三节要去医院，需要同学全程替课。", contact: "微信 lee-muyu" },
    { side: "SEEK", slotId: "morning-2-4", dayOffset: 0, priceCents: 6000, stock: 1, salesCount: 1, authorUsername: "yangfan", summary: "考证冲刺班冲突，求代上午第二到四节。", contact: "微信 lee-yangfan" },
    { side: "SEEK", slotId: "afternoon-1-2", dayOffset: 0, priceCents: 4000, stock: 2, salesCount: 2, authorUsername: "jiangnan", summary: "下午要参加宣讲会，求代前两节。", contact: "微信 lee-jiangnan" },
    { side: "TAKE", slotId: "afternoon-1-2", dayOffset: 0, priceCents: 3000, stock: 3, salesCount: 4, authorUsername: "demo", summary: "下午第一节第二节都没课，可以接单。", contact: "微信 lee-demo" },
    { side: "SEEK", slotId: "afternoon-1-3", dayOffset: 0, priceCents: 5000, stock: 1, salesCount: 0, authorUsername: "jiangnan", summary: "小组报告要外出调研，求代下午前三节。", contact: "微信 lee-jiangnan" },
    { side: "SEEK", slotId: "afternoon-2-4", dayOffset: 0, priceCents: 5500, stock: 1, salesCount: 1, authorUsername: "linyuan", summary: "上午连着下午有会，求代下午第二到四节。", contact: "微信 lee-linyuan" },
    { side: "TAKE", slotId: "afternoon-2-4", dayOffset: 0, priceCents: 5000, stock: 1, salesCount: 2, authorUsername: "muyu", summary: "整个下午都有空，可以连续代课。", contact: "微信 lee-muyu" },
    { side: "TAKE", slotId: "afternoon-3-5", dayOffset: 0, priceCents: 4500, stock: 1, salesCount: 0, authorUsername: "chenxi", summary: "下午后半段没安排，可以代课到晚上。", contact: "微信 lee-chenxi" },
    { side: "SEEK", slotId: "evening-1-2", dayOffset: 0, priceCents: 3000, stock: 1, salesCount: 1, authorUsername: "xiaoyu", summary: "晚课和社团例会冲突，求代前两节。", contact: "微信 lee-xiaoyu" },
    { side: "TAKE", slotId: "evening-1-2", dayOffset: 0, priceCents: 3000, stock: 2, salesCount: 0, authorUsername: "luoqi", summary: "晚上常在校，可以帮忙代晚课。", contact: "微信 lee-luoqi" },
    { side: "TAKE", slotId: "evening-1-3", dayOffset: 0, priceCents: 4000, stock: 1, salesCount: 1, authorUsername: "yangfan", summary: "晚上三节都能代，接受连续代课。", contact: "微信 lee-yangfan" },
    { side: "TAKE", slotId: "morning-1-2", dayOffset: 1, priceCents: 4000, stock: 2, salesCount: 0, authorUsername: "chenxi", summary: "明天上午第一节第二节都可代。", contact: "微信 lee-chenxi" },
    { side: "SEEK", slotId: "afternoon-2-3", dayOffset: 1, priceCents: 4500, stock: 1, salesCount: 0, authorUsername: "muyu", summary: "明天下午有体检，求代第二三节。", contact: "微信 lee-muyu" },
    { side: "SEEK", slotId: "evening-1-2", dayOffset: 1, priceCents: 2500, stock: 1, salesCount: 0, authorUsername: "demo", summary: "明天晚上要值班，求代前两节。", contact: "微信 lee-demo" },
    { side: "TAKE", slotId: "morning-3-4", dayOffset: 1, priceCents: 3000, stock: 1, salesCount: 1, authorUsername: "xiaoyu", summary: "明天上午后半段没课，可以代课。", contact: "微信 lee-xiaoyu" },
    { side: "SEEK", slotId: "afternoon-1-2", dayOffset: 2, priceCents: 5000, stock: 1, salesCount: 0, authorUsername: "luoqi", summary: "后天下午要参加竞赛答辩，求代前两节。", contact: "微信 lee-luoqi" },
    { side: "TAKE", slotId: "evening-2-3", dayOffset: 2, priceCents: 3500, stock: 2, salesCount: 0, authorUsername: "jiangnan", summary: "后天晚上可以代课后两节。", contact: "微信 lee-jiangnan" },
  ];

  let substituteCount = 0;
  for (const item of substituteSeed) {
    const slot = findSubstituteSlot(item.slotId);
    if (!slot) continue;

    seq += 1;
    const date = statDateKeyOffset(item.dayOffset);
    const sideLabel = item.side === "SEEK" ? "求代课" : "接代课";
    const title = `${date.slice(5)} ${slot.label} ${sideLabel}`;
    const createdAt = daysAgo(item.dayOffset, 9 + (substituteCount % 9));

    await prisma.post.create({
      data: {
        slug: `${slugify(title)}-${randomBytes(3).toString("hex")}`,
        seq,
        kind: SUBSTITUTE_KIND,
        title,
        summary: item.summary,
        body: `${slot.label}（连续 ${slot.periods} 节）\n\n${item.summary}\n\n站内只登记代课意向，不提供支付通道，双方确认后自行约定到课与结算。`,
        author: { connect: { id: users.get(item.authorUsername)!.id } },
        license: "ORIGINAL",
        priceCents: item.priceCents,
        contact: item.contact,
        status: "PUBLISHED",
        viewCount: 8 + ((substituteCount * 7) % 60),
        likeCount: substituteCount % 5,
        favoriteCount: substituteCount % 3,
        createdAt,
        updatedAt: createdAt,
        stock: item.stock,
        salesCount: item.salesCount,
        subSide: item.side,
        subSlotId: slot.id,
        subDate: date,
        subPeriods: slot.periods,
      },
    });
    substituteCount += 1;
  }

  const activeUsers = [...users.values()];

  for (const { record, id } of createdPosts) {
    if (record.downloads > 0) {
      const recent = Math.max(1, Math.ceil(record.downloads * 0.08));
      const rows = Array.from({ length: record.downloads }, (_, index) => {
        const isRecent = index < recent;
        const ageDays = isRecent ? 0 : 1 + (index % 13);
        const createdAt = new Date(Date.now() - ageDays * DAY - (index % 9) * 60 * 60 * 1000);
        const useUser = index % 3 === 0;
        return {
          postId: id,
          userId: useUser ? activeUsers[index % activeUsers.length]!.id : null,
          visitorHash: `seed-${randomBytes(8).toString("hex")}`,
          createdAt,
        };
      });
      await prisma.download.createMany({ data: rows });
    }

    if (record.likes > 0) {
      const rows = activeUsers
        .filter((user) => user.id !== users.get(record.authorUsername)!.id)
        .slice(0, record.likes)
        .map((user, index) => ({
          postId: id,
          userId: user.id,
          createdAt: new Date(Date.now() - (index + 1) * 12 * 60 * 60 * 1000),
        }));
      if (rows.length > 0) await prisma.like.createMany({ data: rows });
    }

    if (record.favorites > 0) {
      const rows = activeUsers
        .filter((user) => user.id !== users.get(record.authorUsername)!.id)
        .slice(0, record.favorites)
        .map((user, index) => ({
          postId: id,
          userId: user.id,
          createdAt: new Date(Date.now() - (index + 1) * 18 * 60 * 60 * 1000),
        }));
      if (rows.length > 0) await prisma.favorite.createMany({ data: rows });
    }

    for (const [index, body] of record.comments.entries()) {
      await prisma.comment.create({
        data: {
          postId: id,
          authorId: activeUsers[(index + 2) % activeUsers.length]!.id,
          body,
          status: "VISIBLE",
          createdAt: new Date(Date.now() - (index + 1) * 6 * 60 * 60 * 1000),
        },
      });
    }

    await prisma.post.update({
      where: { id },
      data: {
        downloadCount: record.downloads,
        likeCount: Math.min(record.likes, activeUsers.length - 1),
        favoriteCount: Math.min(record.favorites, activeUsers.length - 1),
        commentCount: record.comments.length,
      },
    });
  }

  for (const user of users.values()) {
    const posts = await prisma.post.findMany({
      where: { authorId: user.id },
      select: { downloadCount: true, likeCount: true, favoriteCount: true, commentCount: true },
    });
    const contribution = posts.reduce(
      (sum, post) =>
        sum +
        post.downloadCount +
        post.favoriteCount * 2 +
        post.likeCount * 3 +
        post.commentCount * 2,
      0,
    );
    await prisma.user.update({ where: { id: user.id }, data: { contribution } });
  }

  await seedTrades(users, createdPosts);
  console.log(`Seeded ${orderSeed.length} demo orders with messages and reviews.`);

  const [downloads, posts, comments, likes, favorites] = await Promise.all([
    prisma.download.findMany({ select: { createdAt: true } }),
    prisma.post.findMany({ select: { createdAt: true } }),
    prisma.comment.findMany({ select: { createdAt: true } }),
    prisma.like.findMany({ select: { createdAt: true } }),
    prisma.favorite.findMany({ select: { createdAt: true } }),
  ]);

  for (let i = 6; i >= 0; i -= 1) {
    const key = statDateKeyOffset(-i);
    const sameDay = (date: Date) => statDateKey(date) === key;
    await prisma.marketStat.upsert({
      where: { date: key },
      update: {
        newPosts: posts.filter((post) => sameDay(post.createdAt)).length,
        downloads: downloads.filter((download) => sameDay(download.createdAt)).length,
        comments: comments.filter((comment) => sameDay(comment.createdAt)).length,
        likes: likes.filter((like) => sameDay(like.createdAt)).length,
        favorites: favorites.filter((favorite) => sameDay(favorite.createdAt)).length,
      },
      create: {
        date: key,
        newPosts: posts.filter((post) => sameDay(post.createdAt)).length,
        downloads: downloads.filter((download) => sameDay(download.createdAt)).length,
        comments: comments.filter((comment) => sameDay(comment.createdAt)).length,
        likes: likes.filter((like) => sameDay(like.createdAt)).length,
        favorites: favorites.filter((favorite) => sameDay(favorite.createdAt)).length,
      },
    });
  }

  console.log(`Seeded ${users.size} users, ${categories.size} categories, ${courses.size} courses, ${createdPosts.length} posts.`);
  console.log(`Seeded ${substituteCount} 代课报价 across 3 交易日 (独立市场 /substitute).`);
  console.log("Demo accounts: linyuan / luoqi / chenxi / yangfan / xiaoyu / jiangnan / muyu / demo");
  console.log("Password for all seeded accounts: lee123456");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
