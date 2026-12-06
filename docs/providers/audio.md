# 音频来源

音频提供方通过自绘 `picker` 接入播客、音频网站或网盘。启用后，编辑器、白板、项目树和媒体库会列出以提供方命名的入口。

先读[服务提供方](README.md)。选音组件的配置、取消、锁定和错误处理与[视频选片组件](video.md#选片组件)相同，使用 `AudioPickerProps`；白板只允许单选。

## 注册

```ts
import type { AudioInstance } from "@tau/plugins";
import { AudioPicker } from "./AudioPicker";

context.audio.register({
  id: context.pluginId,
  name: "我的音频来源",
  picker: AudioPicker,
  create: (config): AudioInstance => ({
    async getPlayback(ref, signal) {
      const audio = await fetchAudio(context, config, String(ref.audioId), signal);
      return {
        url: audio.url,
        headers: audio.headers,
        mimeType: audio.mimeType,
        expiresAt: audio.expiresAt,
      };
    },
  }),
});
```

`getPlayback` 是唯一必需的实例方法；`matches` 与 `resolveUrl` 可选，仅用于无界面链接解析。`create(config)` 同步创建实例，不发起网络请求。提供方可以声明可选 `icon` 和 `pickerSize: "md" | "lg"`。

## 选择结果

调用 `await onConfirm({ items, groupTitle? })`，每项为 `{ title, cover?, author?, url?, ref }`。`url` 是原页面链接，可省略；`ref` 必须是可长期保存的 JSON，不放临时直链、Cookie 或 Token，不使用宿主占用的 `type`、`title`、`cover` 键。

写入失败时 Promise 拒绝，组件应保留当前选择并允许重试。多选结果最多 500 项；项目树在多项带 `groupTitle` 时建立同名父文档。

## 播放与缓存

`getPlayback` 返回 `{ url, headers?, mimeType?, expiresAt? }`。地址必须是 HTTP(S)；`expiresAt` 是 Unix 毫秒时间戳。

无请求头和过期时间时直接在线播放；带请求头或过期时间时经本机 Range 代理播放，临近过期或收到 401/403 时静默刷新。代理与音频笔记缓存下载都逐跳校验公网地址、拒绝 HTTPS 降级，仅向原播放源同源地址注入请求头。会话在元素卸载、窗口销毁或提供方停用时释放。

插件音频不会按临时地址自动缓存。音频笔记需要转录或绘制波形时，由 Tau 按提供方与稳定引用缓存到本机；已有缓存可直接播放。请求头不会写入文档或缓存索引。

## 配置

每个插件一份音频配置。设置分区声明 `target: "audio"`；表单由宿主保存，组件设置接收 `audioConfig.value` 与 `audioConfig.save(next)`。选音器也可通过 `saveConfig(next)` 原地完成登录并保存，下一次 `create(config)` 读取更新后的配置。
