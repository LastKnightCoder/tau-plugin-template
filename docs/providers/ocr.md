# 文字识别

从 `@tau/plugins` 0.81.0 起可以注册文字识别引擎。只声明桌面目标，在 `manifest.json` 中将 `targets.desktop.minAppVersion` 设为 `0.78.1` 或更高版本。

在插件的 `activate` 中注册引擎。用户在桌面端「设置 → AI 服务 → 文字识别」中选中它后，Notebook 会把需要识别的 PDF 页面交给你的插件。

```ts
import type { OCRImage, OCRResult, PluginContext } from "@tau/plugins";

export function registerOCR(
  context: PluginContext,
  recognizePage: (image: OCRImage, signal: AbortSignal) => Promise<OCRResult>
) {
  context.ocr.register({
    id: context.pluginId,
    name: "我的文字识别",
    processing: "remote",
    create() {
      return {
        async recognize(images, { signal }) {
          const pages: OCRResult[] = [];
          for (const image of images) {
            signal.throwIfAborted();
            pages.push(await recognizePage(image, signal));
          }
          return pages;
        },
      };
    },
  });
}
```

将你的识别函数作为第二个参数传入。完全在本机处理时声明 `local`，将页面发送到服务端时声明 `remote`。服务地址和凭据可通过插件自己的设置和密钥存储管理。调用自带程序需要按插件后台的规则声明工具和权限。

每次转换创建一个实例，连续批次复用它。每张图包含 PNG 字节 `data`、`mimeType`、`width` 和 `height`。返回数组与输入一一对应，单页结果形如 `{ blocks: [{ text: "第一行" }, { text: "第二行" }] }`。文字块按阅读顺序排列，可附加 0 到 1 的 `confidence` 和以左上角为原点的归一化坐标数组 `polygon: [{ x, y }, ...]`。

空白页返回 `{ blocks: [] }`。服务不可用或识别失败时抛出错误，避免将残缺内容保存为完整资料。收到取消信号后停止请求。需要释放连接或模型时，在实例上实现 `dispose()`。
