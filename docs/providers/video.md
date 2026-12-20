# 视频来源

视频提供方让用户从你接入的视频网站或自建服务（如 NAS）添加视频。启用后，编辑器、白板、项目视频笔记和学习资料的「添加视频」中会出现以你的提供方命名的入口。

插件自行提供选片界面，负责查询标题、浏览目录、选择清晰度或勾选合集。Tau 提供弹窗外框，接收选择结果后插入文档或保存笔记；下载、音视频合并、缓存和播放仍由 Tau 完成。

先读[服务提供方](README.md)了解共同的写法。

## 流程

1. 用户从你的来源入口打开 `picker`。
2. 你的组件完成链接解析、搜索、目录浏览或多选。
3. 调用 `await onConfirm({ items, groupTitle? })`，每项包含 `{ title, cover?, url?, ref }`。
4. Tau 写入成功后结束选择；写入失败时 Promise 拒绝，你的组件保留选择并显示错误，允许用户重试。
5. 播放时 Tau 调用 `getPlayback`，下载时优先调用 `getDownload`。可选的 `getCaptions` 提供平台字幕。

## 注册

```ts
import type { VideoInstance } from "@tau/plugins";
import { VideoPicker } from "./VideoPicker";

context.video.register({
  id: context.pluginId,
  name: "我的视频来源",
  picker: VideoPicker,
  pickerSize: "lg",
  create: (config): VideoInstance => ({
    cacheKey: ref => `${ref.videoId}:${ref.quality}`,
    async getPlayback(ref, signal) {
      const stream = await fetchStreamUrl(context, config, ref, signal);
      return { kind: "file", stream: { url: stream.url, headers: stream.headers } };
    },
  }),
});
```

`picker` 是 `ComponentType<VideoPickerProps>`。可选的 `icon` 用于来源菜单，`pickerSize` 为 `"md"` 或 `"lg"`，默认 `"md"`。`create(config)` 同步创建播放实例，不发起网络请求。

| 方法                                 | 说明                                                            |
| ------------------------------------ | --------------------------------------------------------------- |
| `cacheKey(ref)`                      | 必需，稳定缓存身份，应包含清晰度；命中缓存时不再取播放源        |
| `getPlayback(ref, signal, options?)` | 必需，返回当前可用的播放源                                      |
| `getQualities(ref, signal, options)` | 可选，按当前账号与设备能力返回可播放的画质选项                  |
| `getDownload(ref, signal, options?)` | 可选，重新检查权限并返回 `file`、`split`、`extract` 或 `null`   |
| `getCaptions(ref, signal)`           | 可选，返回字幕或 `null`                                         |
| `matches(url)`                       | 可选，仅为浏览器交接等无界面场景同步识别链接，不访问网络        |
| `resolveUrl(url, signal)`            | 可选，为无界面场景返回一个默认选项，结构与 `items` 中的单项相同 |

## 选片组件

组件接收 `context`、当前 `config` 和可选的 `saveConfig(next)`。账号、代理或原地登录结果通过 `saveConfig` 保存，不放进媒体引用；`openSettings()` 打开本插件设置。

- `multiple` 决定是否允许多选；为 `false` 时只提交一项。
- `initialUrl` 是入口预填的页面链接，可能为空；`embedded` 表示已嵌在其他弹窗中，可据此隐藏自己的取消按钮。
- `onConfirm` 的 `items` 至少一项，最多 500 项。`url` 是原页面地址，可以省略；仅凭 `ref` 也能播放和续播。
- 多项提交可附带 `groupTitle`，项目树据此建立同名父文档。
- 宿主负责提交期间的互斥与关闭锁。解析或登录等插件自己的工作使用 `setLocked(true)`，并在结束时解锁；卸载时中止请求。
- 失败时保留当前选择并显示可读错误。异步代码捕获 `onConfirm` 的拒绝，不要把失败当作已添加。
- 来源切换或取消会卸载组件。不要在取消后的迟到请求中再次提交。

合集、多 P、搜索结果和文件夹列表都由组件自行组织，不再向宿主交付清晰度或列表模型。使用 `@tau/ui` 的 `Select` 等组件，与宿主交互保持一致。

## 平台字幕

实现 `getCaptions` 后，用户打开视频笔记就能直接看到网站自带的字幕（人工字幕或自动字幕），不用等转录。读取来源提供的字幕，保留原字幕的时间戳；视频没有字幕时返回 `null`，不支持字幕的来源可以省略这个方法。

```ts
async getCaptions(ref, signal) {
  const captions = await fetchCaptions(context, ref, signal);
  if (!captions?.length) return null;
  return {
    language: "zh-CN",
    segments: captions.map(line => ({ text: line.text, start: line.startMs, end: line.endMs })),
  };
}
```

- `segments` 每项是 `{ text, start, end }`，`start`、`end` 是相对视频起点的毫秒数，`end` 必须大于 `start`。时间戳无效时 Tau 视为失败，空白的句子会被去掉，全部为空时按没有字幕处理。
- Tau 只给还没有字幕或转录的笔记自动填充，已保存的内容不会因为重新打开而被替换。用户在笔记里点「转录」时用的是音频识别，不调用 `getCaptions`。
- 网络或认证失败时抛出可读的错误，用户仍可以点「转录」。读取超过 30 秒会被取消，把 `signal` 传给每个请求。

## ref：可以长期保存的视频引用

用户选中的 `ref` 会原样写进文档和数据库，以后只能靠它找回视频。所以：

- `ref` 必须是可以长期保存的 JSON，例如视频 ID 加清晰度。
- 不要放会过期的地址、Cookie 或 Token。
- 不要使用 `type`、`title`、`thumbnail` 这三个键，它们由 Tau 占用。
- `cacheKey` 也不要用会变的签名地址：账号刷新或地址过期，不应该改变同一个视频、同一清晰度的缓存标识。

## 切换画质

从 `@tau/plugins` 0.80.0 起，视频提供方可实现 `getQualities(ref, signal, options)`。画质切换、双轨播放和独立下载取源需要 Tau 桌面端 0.78.0 或移动端 0.13.0 及以上版本。插件按当前账号和 `options.dashCodecs` 返回同一视频、同一分集的 `{ label, ref, current? }` 列表。每个选项提供简短的画质名称和可重新取源的引用，用 `current: true` 标记原始档位。只列出实际有可用媒体的档位。不要返回临时播放地址、请求头或账号凭据。

宿主按 `cacheKey` 去重。播放时少于两档会隐藏菜单。原画质无法打开时，即使只剩一个可用档位，用户也能主动选择它。选择后，宿主用该档的 `ref` 查缓存、调用 `getPlayback` 和按需下载。插件应严格匹配选择的档位，失效时返回错误。宿主恢复进度、倍速和播放状态，同画质候选都不可用时尝试回到原画质。原笔记引用不变。旧插件无需实现此方法。

## 播放源

支持双轨播放的宿主会向 `getPlayback` 传入 `VideoPlaybackOptions`。使用 `VideoPlaybackSource` 返回播放源，使用 `VideoDownloadSource` 描述可下载的文件、双轨或提取任务。

- `dashCodecs` 列出设备支持的编码前缀，空数组表示不能在线合播双轨。选择当前分集、清晰度可播放的一组轨道，不改变引用。
- 在结果中用 `candidate` 标识候选，不包含签名和凭据。切换时排除 `failed` 中的候选，续签时按 `refresh` 返回同一组轨道和分段索引。
- `purpose` 可为 `play`、`audio` 或 `download`。转录只需音频时可单独返回音轨。允许离线的点播显式返回 `canDownload: true`，未提供 `getDownload` 时宿主按下载用途重新取源。下载时，`getDownload` 的可选第三个参数也提供 `dashCodecs`、`failed` 和 `refresh`。优先沿用当前可播放的候选，避开失败线路，重新检查下载权限。缓存开关、任务和文件都由宿主管理。
- `cacheKey` 应区分账号或连接、文件和清晰度。不要把 Cookie、签名地址等临时数据写入键或引用。

`getPlayback` 每次返回一个播放源。

| `kind`    | 结构                                          | 说明                                       |
| --------- | --------------------------------------------- | ------------------------------------------ |
| `file`    | `{ stream }`                                  | 音视频合一的单个文件                       |
| `split`   | `{ video, audio }`                            | 缺少分段信息的两轨，仅供下载后合并         |
| `extract` | `{ url, videoFormat?, audioFormat?, proxy? }` | 由桌面解析服务选择可播放的格式或提供下载   |
| `stream`  | `{ stream, mimeType?, expiresAt? }`           | 公网 HTTP(S) 渐进流，经本机 Range 代理播放 |
| `dash`    | `{ video, audio, duration, expiresAt? }`      | 带分段信息的 MP4 双轨，时长以秒计          |
| `hls`     | `{ stream, mimeType?, expiresAt? }`           | 公网 HLS 清单与分片，经本机代理播放        |

`dash` 两轨在 `url` 和可选 `headers` 之外各提供 `codecs`、`bandwidth`（比特每秒）、`initialization` 和 `indexRange`。两个区间都是包含首尾的字节范围字符串，例如 `0-799` 与 `800-1023`。宿主向播放元素提供仅含本机代理地址的清单。

`stream` 是 `{ url, headers? }`。需要 Referer、Cookie 等请求头时放在 `headers` 里，Tau 在下载或流式代理时使用，不会写入文档或缓存索引。流式请求逐跳校验公网地址、拒绝 HTTPS 降级，只向原播放源同源地址注入请求头。`expiresAt` 为 Unix 毫秒时间戳；临近过期或上游返回 401/403 时，Tau 静默重调 `getPlayback`，组件无需处理续签。

## 使用内置的视频解析器

对于内置解析器支持的网站，可以先用 `context.services.videoExtractor.probe` 查询可下载的格式，再返回 `kind: "extract"`：

```ts
const probe = await context.services.videoExtractor.probe(url, { signal });
// probe：{ title, cover?, duration?, formats }
// formats 每项：{ id, videoOnly, audioOnly, ext, width, height, fps, bitrate, size, note }
```

桌面宿主可在可直接请求的 HTTPS 格式上提供 `stream.videoCodec` 和 `stream.audioCodec`。按设备编码、容器和可用音轨筛选可播画质，双轨的分段索引由宿主在播放时读取。根据 `formats` 组织清晰度，`getPlayback` 时返回 `{ kind: "extract", url, videoFormat, audioFormat }`。插件不能自己启动外部程序下载视频。

内置解析器支持的网站，字幕也可以交给它读，结果直接作为 `getCaptions` 的返回值：

```ts
context.video.register({
  id: context.pluginId,
  name: "我的视频站",
  picker: VideoPicker,
  create: (config): VideoInstance => {
    const proxy = readProxy(config); // 配置表单里的代理地址，没填时为 undefined
    const pageUrl = (ref: VideoRef) => `https://video.example.com/v/${String(ref.videoId)}`;
    return {
      cacheKey: ref => `${ref.videoId}:${ref.quality}`,
      async getPlayback(ref) {
        return { kind: "extract", url: pageUrl(ref), videoFormat: String(ref.quality), proxy };
      },
      async getCaptions(ref, signal) {
        return context.services.videoExtractor.getCaptions(pageUrl(ref), { proxy, signal });
      },
    };
  },
});
```

- 它只读一条字幕：人工字幕优先于自动字幕，同类里优先视频的原语言。
- 支持 JSON3、WebVTT（`.vtt`）和 SubRip（`.srt`）三种字幕格式，同一语言有多种时按这个顺序选。结果已经是纯文本加毫秒起止时间，样式标签和 HTML 实体都已去掉。
- 没有这几种格式的字幕、或字幕里没有有效的句子时返回 `null`。它不下载视频，也不做转录。
- `proxy` 与下载视频时用的代理保持一致。

## 配置表单

账号、Cookie、代理等通过配置表单让用户填写：

```ts
context.settings.register({
  id: "video",
  title: "我的视频站",
  target: "video",
  form: {
    groups: [
      {
        title: "连接",
        fields: [{ key: "proxy", label: "代理地址", type: "url", optional: true }],
      },
    ],
  },
});
```

每个插件一份配置。多个视频来源可以同时启用，Tau 按用户选择的来源挂载对应组件。扫码登录等特殊交互改用组件，组件收到 `videoConfig`：`value` 和 `save(value)`。保存后，下一次 `create` 就会读到新的值。

## 插件不可用时

- 插件未启用时，已保存的视频显示需要启用插件的提示，数据保留。
- 视频来源在桌面和手机上都可用，但手机上不支持 `extract` 源（见[多端适配](../portability.md)）。未安装对应插件时，以及在发布的站点上，这些视频只显示说明，不能播放。

## 测试清单

- 不属于你的链接、没有可用格式的视频。
- 地址过期后重新获取播放源。
- 音视频分离的视频。
- 已缓存的视频离线播放。
- 实现了 `getCaptions` 时：有字幕、没有字幕和读取失败的视频各开一条新的视频笔记。
- 更新账号配置、取消下载、停用插件。
- 网站限制或认证失败时，返回可读的错误，不要返回无法播放的结果。
