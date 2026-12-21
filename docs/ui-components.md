# 界面组件与样式

插件的页面、设置、面板都是 React 组件。用 `@tau/ui` 的按钮、弹窗、输入框等组件搭界面，它们会跟随用户的主题切换，在手机上适配触摸、系统返回键和安全区；自己写的样式要加插件专属前缀，用 Tau 的主题变量取颜色，避免和 Tau 或其他插件的样式互相覆盖。所有带界面的插件都会用到这一篇。

```tsx
// src/HelpButton.tsx
import { useState } from "react";
import { Button, Dialog, DialogBody, Panel } from "@tau/ui";
import "./styles.css";

export function HelpButton() {
  const [open, setOpen] = useState(false);
  return (
    <Panel className="yourname-help">
      <Button variant="ghost" onClick={() => setOpen(true)}>
        查看说明
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="使用说明">
        <DialogBody>计数保存在当前资料库里，停用插件后保留。</DialogBody>
      </Dialog>
    </Panel>
  );
}
```

```css
/* src/styles.css */
.yourname-help {
  color: var(--tau-ink-2);
  border-radius: var(--tau-radius-md);
}
```

把 `HelpButton` 放进任意页面或设置组件里即可，页面怎么注册见[页面与入口](pages.md)。

## 界面组件与样式

### 常用组件

| 组件         | 常用属性                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`     | `onClick`、`disabled`、`loading`、`loadingText`；`variant` 可选 `primary`、`secondary`、`soft`、`ghost`、`danger`、`danger-soft`                  |
| `Panel`      | 内容容器                                                                                                                                          |
| `Dialog`     | `open`、`onOpenChange`、`title`，`footer` 放操作按钮                                                                                              |
| `DialogBody` | 弹窗正文                                                                                                                                          |
| `Sortable`   | 拖动排序：`items`、`getKey`、`onMove(from, to)`、`renderItem(item, state)`，把 `state.handleProps` 展开到拖动手柄上；手柄获得焦点时方向键前后移动 |

此外还有 `Input`、`NumberInput`、`Switch`、`Select`、`Menu`、`Drawer`、`Popover`、`Tabs`、`DatePicker` 等，完整的组件列表和属性见 `@tau/ui` 的类型提示。

`Dialog`、`Drawer`、`Popover`、`Select`、`Menu` 自己处理 Esc 和手机的系统返回键；自己画的浮层怎样接 Esc，见[页面显示状态与 Esc](pages.md#页面显示状态与-esc)。

### 输入文字

依赖下述组词保护或 `data-unstyled` 时，请将 `manifest.json` 中对应平台的 `minAppVersion` 设为桌面端 `0.78.1`、Android 和 iOS `0.13.1` 或更高版本。

单行使用 `Input`，多行使用 `Textarea`。像使用 React 原生输入框一样读取 `event.currentTarget.value`。拼音组词时，控件保留正在编辑的文字，选词后通过 `onChange` 交付确认的内容。选词回车不会触发控件的 `onKeyDown`。保存、搜索和筛选可以直接使用 `onChange` 收到的值。

```tsx
import { Input } from "@tau/ui";

<Input
  value={title}
  onChange={event => setTitle(event.currentTarget.value)}
  onBlur={event => saveTitle(event.currentTarget.value)}
  onKeyDown={event => {
    if (event.key === "Enter") event.currentTarget.blur();
  }}
/>
```

需要完全自定义样式时，加上 `data-unstyled` 即可直接渲染原生输入框，不增加外层容器。需要根据正在组词的文字调整高度时，使用 `onInput`。切换编辑对象时，用记录 ID 作为 `key`，避免用随时会变化的标题。

### 用滑杆调节数值

`@tau/ui` 0.10.0 提供 `Slider`，最低客户端版本见[多端适配](portability.md#声明支持的平台)。拖动时用 `onValueChange` 更新预览，松手、松开方向键或点击刻度时用 `onValueCommit` 保存最终值。

```tsx
import { Slider } from "@tau/ui";

<Slider
  aria-label="缩放比例"
  min={50}
  max={200}
  step={5}
  defaultValue={100}
  marks={[{ value: 100, label: "原始大小", highlight: true }]}
  formatTooltip={value => value + "%"}
  onValueCommit={value => void context.storage.set("zoom", value)}
/>
```

### 输入时刻

只需要输入时刻时，用 `TimeField`。`value` 与 `onValueChange` 使用 `HH:mm` 字符串，`step` 控制快捷网格的分钟间隔，默认 15 分钟；用户仍可键入任意分钟：

```tsx
import { useState } from "react";
import { TimeField } from "@tau/ui";

export function ReminderTime() {
  const [time, setTime] = useState("09:00");
  return <TimeField value={time} onValueChange={setTime} step={15} />;
}
```

输入 `9` 或 `9:5` 时，失焦后分别整理为 `09:00`、`09:05`；无效输入在失焦时恢复上次有效值。需要按 Enter 提交时传 `onSubmit(time)`。

### 浮层避让与跟随

工具条的浮层需要避开正在编辑的对象时，在 `Popover` 或 `AnchoredPanel` 上传入 `avoid`。回调在每次定位时返回对象的视口坐标；没有需要避开的对象时返回 `null`。对象随画布平移等操作移动时，同时打开 `followAnchor`：

```tsx
import { Button, Popover } from "@tau/ui";

export function ObjectOptions({ target }: { target: HTMLElement | null }) {
  return (
    <Popover
      trigger={<Button>对象选项</Button>}
      avoid={() => target?.getBoundingClientRect() ?? null}
      followAnchor
    >
      <div>选择对象的显示方式</div>
    </Popover>
  );
}
```

有足够空间时，浮层会移到避让区域四周；空间不足时仍按普通定位显示。只在需要逐帧跟随移动对象时打开 `followAnchor`。

### 关闭确认框后继续操作

`ConfirmDialog` 的 `onConfirm` 处理确认动作，`onAfterClose` 在退场结束后调用。需要等确认框完全关闭再打开另一层界面时，用 `onAfterClose`；取消关闭也会调用它，需要时由自己的状态判断是否继续。

### 定位设置行

`SettingRow` 可以传 `id`，让页面通过 `document.getElementById(id)?.scrollIntoView()` 滚动到这一行。ID 使用插件专属前缀，避免与其他设置重复。

### 迁移 fillRemaining

从 UI 0.6.0 升级到 0.7.0 时，搜索 `ResizableAndHideableSidebar` 的 `fillRemaining` 属性。按面板的用途迁移：

- 原来省略或传 `false`：保留 `width`、`open` 和已有回调，删除显式的 `fillRemaining={false}` 即可。
- 原来传 `true`，让内容占满剩余宽度：用普通容器承载这块内容，让父布局分配空间。横向 flex 容器中的内容区设置 `flex: 1` 和 `minWidth: 0`。如果有开合按钮，把按钮放在内容区外，用 `hidden={!open}` 控制内容区显隐，内部组件可继续保留状态。
- 同一行既有可拖动侧栏又有弹性正文：侧栏继续用显式宽度，正文作为相邻的弹性容器。侧栏的宽度动画和拖动回调仍由组件负责。

```tsx
import { useState, type ReactNode } from "react";
import { ResizableAndHideableSidebar } from "@tau/ui";

export function SplitPane({
  open,
  sidebar,
  content,
}: {
  open: boolean;
  sidebar: ReactNode;
  content: ReactNode;
}) {
  const [width, setWidth] = useState(280);
  return (
    <div style={{ display: "flex", height: "100%" }}>
      <ResizableAndHideableSidebar
        open={open}
        width={width}
        onWidthChange={setWidth}
        style={{ flexShrink: 0 }}
      >
        {sidebar}
      </ResizableAndHideableSidebar>
      <section style={{ flex: 1, minWidth: 0 }}>{content}</section>
    </div>
  );
}
```

### 自己写样式

自己写的样式放在 CSS 文件里，在入口或组件中 `import`：

- 选择器加上插件专属前缀（如 `.yourname-counter`），不要修改 `body` 或 Tau 自身元素的样式。
- 颜色、圆角等使用 Tau 的主题变量（如 `var(--tau-accent)`），这样会跟随用户的主题切换。
- SVG 图片可以直接在 CSS 里用 `url()` 引用，构建时会内联进样式，不需要额外复制文件。
- 用 Tailwind 时，导入 `@tau/plugins/tailwind.css`，它把 Tau 的主题变量映射成 Tailwind 语义类（如 `bg-surface`、`text-ink-1`）。Tau 不会替插件生成 Tailwind 样式，需要你在构建时自己编译，并按下一节给类名加前缀。

手机和桌面的屏幕宽度不同，布局的适配方法见[多端适配 · 适配不同的屏幕](portability.md#适配不同的屏幕)。

## 用 Tailwind 时加前缀

插件的样式和 Tau、用户的博客模板加载在同一个页面里。Tailwind 的工具类名是通用的：你的 `.flex`、`.hidden` 和 Tau 的同名类是两条规则，插件样式加载得更晚，会把 Tau `hidden md:flex` 这类响应式写法覆盖掉，表现为 Tau 或博客的界面在某些宽度下错乱，而且只在用到你的插件的页面出现。

所以 Tailwind 的类名要加插件专属的前缀，和上面「选择器加插件专属前缀」是同一条规则。Tailwind 4 在导入主题时声明前缀：

```css
/* src/tailwind.css */
@import "tailwindcss/theme.css" layer(theme) prefix(yourname);
@import "tailwindcss/utilities.css" layer(utilities) source(none);
@import "@tau/plugins/tailwind.css";
@source "./";
```

组件里的类名都写成带前缀的形式，前缀写在最前面，变体跟在后面：

```tsx
<div className="yourname:flex yourname:items-center yourname:gap-2 yourname:md:hidden">
  <span className="yourname:text-ink-2 yourname:hover:text-accent">说明</span>
</div>
```

- 前缀只能用小写字母，取插件名的简写即可，如图册用 `ig`。
- 没写前缀的类名不会生成样式，开发时就能看出来。
- 传给 `@tau/ui` 组件的 `className` 也写带前缀的类名；组件自身的样式由 Tau 提供，不受影响。
- 不在 JSX 里的字符串（如 `style={{ overflow: "hidden" }}`、字段名 `kind: "block"`）不会再被当成类名生成多余的样式。

建议在构建脚本里检查编译结果：Tailwind 产物里出现不带前缀的类选择器就报错，避免漏改的配置把通用类名发布出去。

接下来读[页面与入口](pages.md)，把组件放进一个用户能打开的页面。

## 界面语言

为插件提供自己的词典，Tau 会自动传入当前界面语言。组件里的文案用 `t`，交给 Tau 显示的页面、命令和入口标题用 `messages.ref`；用户切换语言时两者都会更新。

创建 `src/locales/zh-CN.json`、`src/locales/zh-TW.json` 和 `src/locales/en-US.json`，文件内容分别为：

```json
{ "title": "阅读列表", "empty": "还没有阅读记录" }
```

```json
{ "title": "閱讀清單", "empty": "還沒有閱讀紀錄" }
```

```json
{ "title": "Reading list", "empty": "No reading history yet" }
```

在入口导入这些文件：

```tsx
import zhCN from "./locales/zh-CN.json";
import zhTW from "./locales/zh-TW.json";
import enUS from "./locales/en-US.json";
import { defineI18n, definePlugin, useI18n } from "@tau/plugins";

declare const __PLUGIN_META__: { id: string; name: string; version: string };

const messages = defineI18n({
  fallbackLocale: "zh-CN",
  resources: { "zh-CN": zhCN, "zh-TW": zhTW, "en-US": enUS },
});

function ReadingList() {
  const { t } = useI18n(messages);
  return <p>{t("empty")}</p>;
}

export default definePlugin({
  ...__PLUGIN_META__,
  i18n: messages,
  create: () => ({
    activate(context) {
      const page = context.pages.register({
        id: "reading",
        title: messages.ref("title"),
        component: ReadingList,
      });
      context.navigation.registerEntry({ id: "reading", title: messages.ref("title"), page });
    },
  }),
});
```

- `resources` 是语言标签到已导入 JSON 文件的映射。文案放在独立文件中，TypeScript 只负责导入和注册。繁体中文可以使用 `zh-TW`；`zh-HK`、`zh-MO`、`zh-Hant` 会按繁体文字体系匹配。词典使用扁平的字符串 key，key 中的点是普通字符。
- TypeScript 配置启用 `resolveJsonModule`；JSON 会随插件代码打包，用户不需要额外下载词典。
- 词典由插件作者提供，至少包含 `fallbackLocale` 对应的非空词典。缺少用户所选语言或某条文案时，使用插件的默认语言。
- 在文案中写 `{{name}}`，调用 `t("greeting", { name: "Tau" })` 传值。英文数量形式可写 `item_one` 和 `item_other`，调用 `t("item", { count: 2 })`。
- 非 React 动作用 `context.i18n.t(key, values)`。在组件中使用 Hook，使文案随语言刷新；不要在模块顶层把译文存为常量。
- 命令、页面、功能入口、侧栏菜单、设置分区、首页面板和桌面窗口标题都可以使用词典引用。注册上下文动作时可将 `messages.ref("action.title")` 传给 `context.actions.register` 的 `title`；桌面 Notebook 的 `context.notebooks.registerOutput` 也接受本地化的 `title` 和 `description`。注册 ID、产物数据及用户输入的文字保持原值。
- `Dialog`、`ConfirmDialog` 和 `Select` 的默认按钮与提示由 Tau 按界面语言提供。显式传入的文案优先使用，插件作者需自行调用 `t` 翻译这些自定义文案。
- 声明式提供方表单可以在配置中使用 `messages.ref()`，分组、字段和远程选项会随语言更新，保存值和请求不变；见[配置表单](/docs/providers/README.md#跟随界面语言)。
- 静态编辑器组件同样可以使用 `useI18n(messages)`，无需 activate。插件不必安装翻译库或创建 Provider。
- 文案按文本渲染，不传给 HTML 注入接口。已有笔记、用户自定义名称和协议字段保持原样。

需要使用自己的翻译库时，通过 `usePluginEnvironment().locale` 读取语言，或在非 React 逻辑中使用 `context.environment.locale` 和 `context.environmentChanges.subscribe`。后者返回可手动 dispose 的订阅，也会在插件停用后自动回收。

### 让进行中的提示跟随语言切换

UI 0.7.1 的 `toast.loading` 可以直接接收返回字符串的函数。首次调用时保存初始文本，提示显示时再次读取当前译文。回调只负责读文案，启动同步等操作放在回调外。用户在操作途中切换语言，提示会原位更新。给插件词典添加 `syncing`，例如简体中文写「正在同步」，英文写 “Syncing”。

```ts
import type { PluginContext } from "@tau/plugins";
import { toast } from "@tau/ui";

export async function syncWithNotice(context: PluginContext, sync: () => Promise<void>) {
  const getMessage = () => context.i18n.t("syncing");
  const id = toast.loading(getMessage);
  try {
    await sync();
    toast.resolve(id);
  } catch (error) {
    toast.reject(id);
    throw error;
  }
}
```

`resolve(id)` 和 `reject(id)` 会结束载入状态，分别使用 Tau 当前语言的完成或失败提示。需要自定义结果时，在操作结束时调用 `context.i18n.t(...)`，将译文作为第二个参数传入。普通字符串仍保存创建时的文案。`toast.show`、`success`、`error`、`warning` 和 `info` 也接受函数消息。
