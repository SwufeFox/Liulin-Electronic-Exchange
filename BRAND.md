# 品牌资源（public/）

`public/` 是 Next 对外原样提供的静态目录：`public/logo.svg` → `/logo.svg`。

## 待设计师交付

| 文件 | 用途 | 建议规格 |
| --- | --- | --- |
| `logo.svg` | 品牌标识，用于 Header / Footer / 登录页 | 正方形，24–32px 下仍清晰；透明背景；优先 SVG，位图给 2x PNG |

## 拿到文件后怎么接

1. 把文件放进 `public/`（例如 `public/logo.svg`）。
2. 打开 `src/components/brand.tsx`，把顶部的常量改成文件路径：

   ```ts
   const LOGO_SRC: string | null = "/logo.svg";
   ```

组件里已经写好两条渲染分支（图片 / 占位），改这一个常量即可，Header、Footer、
登录页与注册页都会自动切换，不需要动别的代码。

## 当前内置标识

`LOGO_SRC` 为 `null` 时会渲染内置 `L/E` 字标：40px 深色圆角方块、顶部柳绿色识别线与状态点。
它已经适配浅色、深色及小屏 Header；替换为正式 SVG 时仍保持 40px 占位，不会引起布局跳动。
