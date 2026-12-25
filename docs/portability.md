# 多端适配

同一个插件包可以同时运行在 Tau 桌面、Android 和 iOS 上：写一份代码、发布一个 ZIP，用户在哪个平台安装，就在哪个平台运行。各平台的差异都集中在这一篇；其他文档里的接口在手机上能不能用，以这里的[接口表](#各平台可用的接口)为准。

## 声明支持的平台

使用 `@tau/plugins` 0.82.0 和 `@tau/ui` 0.10.0 时，基础功能最低支持 Tau 桌面端 **0.78.0**、Android 和 iOS **0.13.0**。使用文字识别接口的插件仅支持桌面端 **0.78.1** 及以上版本。使用[闪卡复习接口](#闪卡复习)时需要提高最低版本。模板的 `manifest.json` 在 `targets` 中列出这三个平台。发布前只保留实际支持的平台。

```json
{
  "targets": {
    "desktop": { "minAppVersion": "0.78.0" },
    "android": { "minAppVersion": "0.13.0" },
    "ios": { "minAppVersion": "0.13.0" }
  }
}
```

- 没有列出的平台不能安装这个插件。至少要列一个平台。
- `minAppVersion` 必填，填你实际测试过的 Tau 版本（桌面在「设置 › 关于与更新」里查看，手机在「我的」页底部的「关于」里查看），写完整的版本号，不写范围。用户的 Tau 低于这个版本时，插件中心不会向他们提供这一版。
- 列出一个平台，表示插件的**全部功能**都已在这个平台上适配并测试过。只有部分功能能用的平台，不要列。
- 用到下表中只有桌面支持的接口时，只写 `desktop`。

插件、独立 Skill 与博客模板共用包协议，包类型和支持平台分别声明。构建器生成包格式、入口和摘要，并确保平台最低版本满足包协议要求。只声明 `desktop` 的包仍使用同一协议。

你不需要在 manifest 里声明用到了哪些接口：Tau 根据平台和版本判断能否安装，接口本身由代码注册。

## 各平台可用的接口

| 接口                                                           | 桌面 | Android / iOS | 说明                                                                                                                      |
| -------------------------------------------------------------- | ---- | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pages`、`navigation`                                          | ✓    | ✓             | 桌面的功能入口在侧边栏，手机在「我的」顶部功能宫格，见[页面与入口](pages.md)                                              |
| 页面右栏、`app.openWeb`                                        | ✓    |               | 主窗口用户操作可打开停靠页面或 HTTP(S) 网页，见[在右栏打开页面和网页](pages.md#在右栏打开页面和网页)                      |
| `importers` | ✓ | | 桌面主窗口提供格式识别与流式解析，见[导入专用格式](importers.md) |
| `app.pickLocalPaths`                                           | ✓    |               | 系统文件或文件夹选择对话框，见[选择本机文件或文件夹](references.md#选择本机文件或文件夹)                                  |
| `windows`                                                      | ✓    |               | 独立窗口、自动外观与同插件跨窗口通信，见[桌面插件窗口](windows.md)                                                        |
| `secrets`                                                      | ✓    | ✓             | 本机系统凭据，仅原生客户端可用。                                                                                          |
| `i18n`、`environmentChanges`                                   | ✓    | ✓             | 读取插件翻译、订阅环境变化。                                                                                                      |
| `settings`、`storage`、`fetch`、`websocket`                    | ✓    | ✓             |                                                                                                                           |
| `environment`、`register`、`signal`、`pluginId`、`workspaceId` | ✓    | ✓             |                                                                                                                           |
| `commands`                                                     | ✓    | 部分          | 手机上可以注册，但没有命令面板，用户找不到；主要功能要另外注册功能入口                                                    |
| `home`                                                         | ✓    | ✓             | 手机上显示在「今天」页，见[挂到 Tau 的界面里 · 首页面板](app-surfaces.md#首页面板)                                        |
| `actions`                                                      | ✓    | 部分          | 手机只有卡片、文章、项目文档详情页的「更多」菜单，见[挂到 Tau 的界面里 · 对象动作](app-surfaces.md#对象动作)              |
| `sidebar`、`views`、`notebooks`、`notifications`               | ✓    |               | 跨平台的入口用 `navigation`，结果显示在页面里                                                                             |
| `speech`                                                       |      | ✓             | 见[通知、语音输入与朗读 · 语音输入](notifications-and-voice.md#语音输入)                                                  |
| `tts.open`                                                     | ✓    |               | 见[通知、语音输入与朗读 · 朗读](notifications-and-voice.md#朗读)                                                          |
| `upload.save`                                                  | ✓    |               | 见[插件内容与记录 · 保存资源文件](plugin-content.md#保存资源文件)                                                         |
| 正文文字装饰（`textDecorations`） | ✓ | | 桌面主窗口可以标记词语、选择目标并悬停预览，见[编辑器交互](editor-interactions.md#在正文中标出文字) |
| 编辑器块（`editorExtensions`、`editorCodecs`）                 | ✓    | ✓             | 见[编辑器块](#编辑器块)                                                                                                   |
| `sync`、`upload`、`tts`、`asr`、`images`、`video`、`audio` 提供方 | ✓    | ✓             | 见[服务提供方](#服务提供方)；手机上 `video`、`audio` 不支持 `extract` 源                                                  |
| `ocr` 提供方 | ✓ | | 桌面端 0.78.1 起支持，见[文字识别](providers/ocr.md) |
| `embeddings`、`publish` 提供方                                    | ✓    |               |                                                                                                                           |
| `permissions`、`data`、`content`、`events`                     | ✓    | 部分          | 手机能读写卡片、文章、项目、项目文档、待办和日程；白板、Notebook、材料与对话只有桌面能读，见[读写用户数据](user-data.md)  |
| `app`                                                          | ✓    | 部分          | 手机可以选择、描述和打开上述内容与插件内容，`run` 只有新建卡片、插入项目文档和协作共享，见[引用用户的内容](references.md) |
| `ContentEditor`、`ContentPreview`、`EntityRef`                 | ✓    | 部分          | 手机上在插件页面与设置里可用，能引用的类型与 `app` 相同，见[正文](document-body.md#嵌入正文编辑器)                        |
| `entities`、`records`、`links`、`transaction`                  | ✓    | ✓             | 插件停用后，手机上不能打开它的内容，见[插件内容与记录](plugin-content.md)                                                 |
| `excerpts`                                                     | ✓    | 部分          | 手机上插件可以注册、写入和读回摘录，但用户不能在手机上引用摘录，见[摘录](excerpts.md)                                     |
| `materials`                                                    | ✓    | 部分          | 手机上只能把本插件写入的摘录转为卡片，其他材料返回空的动作列表                                                            |
| `pomodoro` | ✓ | 部分 | 免授权动作和数据接口均要求桌面 0.78.0、手机 0.13.0 或更高。两端共用计时、预设、账本、统计和提示音。背景音、小窗和沉浸窗仅桌面端提供，见[番茄专注](pomodoro.md) |
| `flashcards`                                                   | ✓    | 部分          | 两端均可制卡、读题、取今日队列、预览排期及提交和撤销评分。AI 制卡需要宿主启用 AI，见[闪卡](flashcards.md)                                      |
| `ai`                                                           | ✓    | 部分          | 手机支持文本、图片和流式调用，但没有给插件 AI 功能选模型的入口，见[AI](ai.md)                                             |
| `mcp`、`chat`                                                  | ✓    | 部分          | 手机上可以注册，但工具不会出现在手机的对话里，见[MCP 工具](mcp.md)                                                        |
| `agentExtensions`                                            | ✓    |               | 在会话进程中装配原生运行模块，见 [Agent 运行模块](agents.md) |
| `services`                                                     | ✓    |               |                                                                                                                           |
| 白板扩展（`whiteboardExtensions`）                             | ✓    |               |                                                                                                                           |
| `backend`（本机后台）                                          | ✓    |               | 只声明桌面目标，见[本机后台](backend.md)                                                                                |
| 随插件附带的 Skill                                             | ✓    | ✓             | 手机上 AI 只读说明和资料，不执行脚本，见[Skill](skills.md)                                                   |
| 独立 Skill 包                                                  | ✓    | ✓             | 可以带脚本，脚本只在桌面执行，手机上 AI 只读说明，见[Skill · 独立的 Skill 包](skills.md#独立的-skill-包)                  |

代码里能导入某个接口，不代表它在当前平台可用。以上表为准，不确定时在真机上试。

### 待办与日程接口

完整待办/日程能力在桌面、Android 和 iOS 的开发版中实现，包括目录读取与创建/修改、提醒、备注、重复规则、实例状态、正文变化读取及带身份的对象通知。SDK 的接口声明不代表用户安装的 Tau 已具备这些能力；使用这些接口的正式插件，应等待对应客户端发行，并以实际通过验证的版本填写 targets.minAppVersion。

未具备接口的客户端不能通过省略参数代替成功。插件可以在入口检查需要的方法，给出升级提示；调用失败时保留处理进度，不能把失败当作空列表。目录写入需要独立的适配支持；只读目录接口可用不代表可以创建或改名，方法存在也不能代替成功结果。

```ts
import type { PluginContext } from "@tau/plugins";

function supportsTaskSync(context: PluginContext) {
  return typeof context.data.todos.setRecurrence === "function"
    && typeof context.data.todos.occurrenceStates?.query === "function"
    && typeof context.data.changes?.query === "function";
}
```

- 桌面和手机使用相同参数与条件写入方式，见[待办与日程](task-data.md)。
- 写入日程地点前检查 `context.data.calendar.supportsLocations === true`；不支持时提示升级，不能把被忽略的地点当成保存成功。
- 使用独立重复日程、按展开实例 ID 读取或传 `scope` 前检查 `context.data.calendar.supportsRecurrence === true`；不支持时提示升级，不能把被忽略的规则或作用域当成保存成功。
- 正文勾选项可设置多个提醒。普通勾选项使用绝对时刻，重复勾选项和重复独立待办使用当日零点偏移。
- 不支持任意 RRULE、自定义 VTIMEZONE 规则或多设备执行互斥。需要这些数据的插件应明确提示无法表达的部分。
- 只发布 SDK 不会升级 Tau，也不会自动开放插件中心的平台范围。

### 闪卡复习

从 `@tau/plugins` 0.82.0 起，[读取闪卡和今日队列](flashcards.md#读取闪卡和今日队列)、预览排期、提交和撤销评分使用独立权限。声明 `flashcards:readCards` 或 `flashcards:review` 中任意一项时，`targets` 中每个已声明平台的 `minAppVersion` 都要达到对应的最低版本。

| 平台 | 最低客户端版本 |
| --- | --- |
| `desktop` | **0.78.4** |
| `android`、`ios` | **0.13.3** |

任一平台版本过低，构建会提示该平台所需的最低版本。只查询卡组或制卡的插件可以继续沿用原有版本要求。复习接口本身不依赖宿主的 AI 功能。

### 手机上能申请的权限

- [番茄专注](pomodoro.md)的计时、预设、统计、历史与声音权限。
- 用户数据：`cards`、`articles`、`projects`、`documents`、`todos`、`calendar` 各自的 `:read`、`:write`、`:delete`，以及 `flashcards:read`、`flashcards:write`、`flashcards:readCards`、`flashcards:review`。
- AI：[AI](ai.md) 里列出的 `ai:<能力名>`。
- 语音输入：`speech:input`。

声明了 `android` 或 `ios` 的插件如果申请了上面之外的权限，构建和插件中心都会拒绝。`minAppVersion` 填得太低、低于某个权限要求的手机版本时，`pnpm build` 会报错并给出需要的版本，按提示改高即可。和桌面一样，安装不等于授权，第一次访问时由用户决定，见[权限](permissions.md)。

## 页面与入口

### 导入专用格式

`importers` 仅在 Tau 桌面端 0.70.0 及更新版本的主窗口可用。插件提供格式识别和逐项解析，预览、资源上传、正文创建与撤销由 Tau 完成，见[导入格式](importers.md)。使用该能力的插件须将 `targets.desktop.minAppVersion` 设为 `0.70.0` 或更新的实际验收版本；移动端不提供导入入口。

示例使用 SDK `0.67.0` 或更新版本。仅升级 SDK 不会为旧版 Tau 增加导入接口；注册前仍需检查 `context.importers`。

页面和入口分开注册。同一份代码在桌面上出现在侧边栏，在手机上出现在「我的」顶部的功能宫格：

```tsx
const page = context.pages.register({
  id: "tasks",
  title: "任务管理",
  component: TasksPage,
});
context.navigation.registerEntry({
  id: "tasks",
  title: "任务管理",
  icon: TasksIcon,
  page,
});
context.settings.register({
  id: "preferences",
  title: "设置",
  component: Settings,
});
```

- 只是从别的页面打开的详情页，可以不注册入口。
- 手机上没有命令面板，主要功能一定要有入口。
- 页面容器默认已避开系统安全区，布局与吸底规则见[页面与入口 · 手机页面的布局边界](pages.md#手机页面的布局边界)。
- `@tau/ui` 的 `Dialog`、`Drawer` 在手机上会处理系统返回键和安全区，直接使用即可。
- 手机系统可能随时结束应用进程，不保证调用离开守卫或 `deactivate`。数据在用户操作时就保存。

## 适配不同的屏幕

布局按容器宽度决定，不按平台。手机横屏、平板、桌面窄窗口都可能出现，同一个平台的宽度也不固定：

```css
.yourname-board {
  container-type: inline-size;
}
@container (min-width: 640px) {
  .yourname-board {
    display: grid;
    grid-template-columns: 240px 1fr;
  }
}
```

- 用 CSS 容器查询或媒体查询切换布局，不要根据平台名推断屏幕大小，也不要解析 User-Agent。
- 触摸屏上没有悬停和右键。所有操作都要有能点击的按钮，悬停、右键、拖拽只作为增强。
- 屏幕旋转或分屏时布局会变，正在编辑的内容不能丢。

### 读取运行环境

大部分插件不需要读取环境。确实需要按平台区分交互时，在组件里用 `usePluginEnvironment()`，在组件外读 `context.environment`：

```tsx
import { usePluginEnvironment } from "@tau/plugins";

function Toolbar() {
  const { platform, input } = usePluginEnvironment();
  const touch = input.coarsePointer && !input.finePointer;
  // ...
}
```

| 字段                  | 说明                                                                    |
| --------------------- | ----------------------------------------------------------------------- |
| `platform`            | `desktop`、`android`、`ios`，在博客里为 `web`。平板沿用所在系统的平台名 |
| `input.coarsePointer` | 设备有触摸屏这类粗指针                                                  |
| `input.finePointer`   | 设备有鼠标、触控板这类细指针                                            |

两种指针可以同时存在，比如接了鼠标的平板。它们说的是设备有什么，不是这一次操作来自哪里；判断某次手势的来源，看 `PointerEvent.pointerType`。接入鼠标时增加便捷操作，不要因此删掉触摸按钮。

### App 回到前台

用户切到别的应用再回来（手机），或者切到别的窗口再回到 Tau（桌面），Tau 会在 `window` 上派发 `tau:app-foreground`；离开时派发 `tau:app-background`。适合回到前台时静默刷新一次外部数据，比如同步阅读进度：

```ts
let running: Promise<void> | undefined;
// 「立即同步」按钮也调用它，两处共用同一个进行中的请求
const syncQuietly = () =>
  (running ??= syncReadingProgress(context).finally(() => {
    running = undefined;
  }));

const onForeground = () => void syncQuietly().catch(() => undefined);
window.addEventListener("tau:app-foreground", onForeground);
context.register({
  dispose: () => window.removeEventListener("tau:app-foreground", onForeground),
});
```

- 短时间内反复切换只会收到一次 `tau:app-foreground`（约 500 毫秒内合并）。刚打开应用、一直停在前台时不会收到。
- Tau 内部切换页面不算离开前台；页面切走、切回用组件的 effect 处理，见[页面与入口](pages.md#页面显示状态与-esc)。
- 自动刷新不要弹提示，结果直接更新到界面上。和手动刷新共用同一个进行中的请求，不要同时发出两次。
- 用防抖、定时器推迟的刷新，在收到 `tau:app-background` 时取消。网络请求用 `context.fetch`，插件停用时会自动取消，停用后不要再补跑。

## 移动端后台任务

普通插件按前台运行设计。切走时取消定时刷新，异步初始化后用 `context.environmentChanges.isForeground?.()` 核对状态。回前台从已确认的位置继续，不依赖最后一次计时器、离开通知或 `deactivate` 一定执行。需要新授权时等用户回到应用。

只有宿主可以安排后台任务。同步存储和资源上传需分别按[存储提供方的后台要求](providers/README.md#移动端后台能力)声明和实现。插件不能申请常驻或自行延长执行时间。

## 编辑器块

编辑器块在桌面和手机上使用同一份 `editorExtensions` 和 `editorCodecs`：节点类型、数据和渲染都相同，不要为手机另建一套节点。

- 手机上，插入、上下移动、删除等标准操作由 Tau 提供；用 `SourceBlockEditor` 的源码块，编辑时会打开全屏的源码页。见[源码块与媒体块 · 源码预览块](editor-source-media.md#源码预览块)。
- 块里自定义的操作（如图册排序、画图）要自己适配触摸：保留能点击的按钮，拖拽只作为增强。

## 服务提供方

同步存储、资源上传、语音合成、语音识别、图片生成、视频来源和音频来源这几类提供方，在桌面和手机上使用同一套注册接口和配置表单。配置界面由 Tau 按平台渲染，你不需要写两套。同步的分块、校验和重组、音视频的流式代理和音画分离无损合并也由 Tau 处理，不需要为手机另写分支；手机上视频与音频来源暂不支持 `extract` 源。文字识别、嵌入模型和博客发布只在桌面。写法见[服务提供方](providers/README.md)。

## 测试

声明一个平台之前，在这个平台上完整走一遍：安装、启用、使用每项功能、保存、取消、停用，以及完全退出后重新打开。手机上额外检查软键盘、中文输入法、系统返回键和横竖屏切换。模拟器能发现大部分问题，但上架前最好在真机上再试一次。

本地安装与调试的方法见[快速开始 · 在 Tau 里调试](getting-started.md#在-tau-里调试)。
