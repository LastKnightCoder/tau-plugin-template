# 音频来源

音频提供方让用户从你接入的播客平台或音频网站添加音频。启用后，编辑器的「音频」菜单和白板工具栏、右键菜单的「音频」里会出现以你的提供方命名的入口。

插件只需要懂得音频来源本身：识别链接、查询标题和封面、给出能直接播放的音频地址。添加弹窗、播放器和续播都由 Tau 完成。

先读[服务提供方](README.md)了解共同的写法。

## 流程

1. 用户在你的入口粘贴一个链接，比如一期播客的页面地址。
2. Tau 调用 `matches(url)` 确认链接属于你的插件，再调用 `resolve(url)` 获取标题、封面和 `ref`。
3. 用户确认后，Tau 把页面链接和 `ref` 保存到文档中。
4. 每次显示这段音频时，Tau 调用 `getPlayback(ref)` 获取当前的播放地址，直接在线播放。

## 注册

```ts
import type { AudioInstance } from "@tau/plugins";

context.audio.register({
  id: context.pluginId,
  name: "我的播客",
  create: (): AudioInstance => ({
    matches: url => /^https:\/\/podcast\.example\.com\/episode\//.test(url),
    async resolve(url, signal) {
      const episode = await fetchEpisode(context, url, signal);
      return {
        title: episode.title,
        cover: episode.cover,
        author: episode.showName,
        ref: { episodeId: episode.id },
      };
    },
    async getPlayback(ref, signal) {
      const episode = await fetchEpisodeById(
        context,
        String(ref.episodeId),
        signal,
      );
      return { url: episode.audioUrl };
    },
  }),
});
```

| 方法                       | 说明                                                                      |
| -------------------------- | ------------------------------------------------------------------------- |
| `matches(url)`             | 同步判断链接是否属于你的来源，**不访问网络**                              |
| `resolve(url, signal)`     | 返回 `{ title, cover?, author?, ref }`，`author` 显示在添加预览的标题下方 |
| `getPlayback(ref, signal)` | 每次播放前调用，返回 `{ url }`，可以是会过期的地址                        |

链接属于其他已启用插件时，Tau 会提示用户改用对应的入口。

## ref：可以长期保存的音频引用

`ref` 会原样写进文档，以后只能靠它找回音频：

- `ref` 必须是可以长期保存的 JSON，例如单集 ID。
- 不要放会过期的地址、Cookie 或 Token。
- 不要使用 `type`、`title`、`cover` 这三个键，它们由 Tau 占用。

## 播放地址

`getPlayback` 返回的 `url` 必须是 `http` 或 `https` 地址，播放器直接打开它，不附加请求头。需要 Referer、Cookie 才能访问的音频暂时无法接入。

用户开启「自动缓存远程音频」时，Tau 会在播放的同时把音频缓存到本机。
