# 品牌标识

## 当前位置

标志**内联在组件里**，不是静态文件——这样任意尺寸都锐利，也能直接跟随主题换色。

| 用途 | 文件 |
| --- | --- |
| 标记（几何图形） | `src/components/brand.tsx` → `LogoMark` |
| 完整锁定版式（标记 + 字标） | `src/components/brand.tsx` → `Brand` |
| favicon | `src/app/icon.svg`（Next 的文件约定，自动作为站点图标） |
| 引用处 | `src/components/site-header.tsx`、`src/app/login/page.tsx`、`src/app/register/page.tsx` |

`public/` 下**没有** logo 文件；`src/app/icon.svg` 是从概念稿的图标版（白标记 + navy 圆角方）还原的。

## 几何

标记取自交付的 Logo Concept 2，按原图逐像素描出，与源位图的整体重合度 IoU 0.935
（navy 形状 0.981）。画布 `viewBox="0 0 192 192"`，四条路径：

| 路径 | 作用 |
| --- | --- |
| `M58 2 4 40v47l54-36z` | 左上折角臂 |
| `M81 42h107l-18 37H58z` | 顶层层带 |
| `M57 97h114l17 34H68z` | 中层色带 |
| `M4 99v51l59 40h124v-40H79z` | 左下折角 + 底层层带 |

横向层带表达信息与资源的层叠流通，左侧折角的两臂表达双向撮合；整体同时读出 L / E / X。

**改动几何时请成组修改**：`brand.tsx`、`src/app/icon.svg` 两处用的是同一组坐标，
`icon.svg` 通过 `transform="translate(9 9) scale(0.24)"` 缩放进 64×64。

## 配色与主题

| 位置 | 浅色 | 深色 |
| --- | --- | --- |
| 标记与字标 | `#0B345D`（navy） | 白 |
| 副标题 / 中层色带 | `#87A1B6` | `foreground-subtle` |

标记的三条 navy 路径用 `fill="currentColor"`，中层那条用 `fillOpacity=".45"`——
所以它跟着外层文字色走，换主题不需要第二套图形。hover 时标记与字标转为 `primary`（柳绿）。

`Brand` 的字标是 `LLeeX`（17px，`font-extrabold`，负字距），副标题是 `柳林电子交易所`
（9px，`0.2em` 字距），与交付的导航示例一致。

## 命名规范

- 正式简称：**LLeeX**。不要写作 `LEE`、`LLex`、`Llex`。
- 中文全称：柳林电子交易所。
- 文案里首次出现建议用「LLeeX 柳林电子交易所」。
