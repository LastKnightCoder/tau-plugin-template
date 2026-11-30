# Agent 运行模块

Agent 运行模块在桌面会话的 Node 进程中执行，用来接入引擎的原生扩展和会话能力。普通入口仍运行在浏览器中，负责设置、来源选择和提供方登记；只有 manifest 声明的运行模块进入会话进程。

## 声明与构建

在 manifest 中声明输出文件，targets 只保留 desktop：

```json
{
  "targets": { "desktop": { "minAppVersion": "0.68.1" } },
  "agent": {
    "apiVersion": 1,
    "runtime": "node",
    "modules": ["agent/runtime.mjs"],
    "assets": ["agent/settings.json"],
    "engines": { "pi": "1.5.2" }
  }
}
```

`agent/runtime.mjs` 对应源文件 `src/agent/runtime.ts`。构建器打包模块的依赖，`.mjs` 生成 ESM，`.js` 与 `.cjs` 生成 CommonJS。assets 列出项目根目录中的普通文件，按原路径和字节复制；模块和资源均加入完整性清单，生成 `agent-v1` 包。

运行模块需要的 Node 类型通过 `pnpm add -D @types/node` 安装。资源路径相对模块位置计算，例如 `new URL("./settings.json", import.meta.url)`。模块代码中的静态导入由构建器处理；需要保留为独立文件的动态资源用 assets 声明。

## 声明 Pi 兼容范围

使用 Pi 原生 API 的 Tau 插件必须在 `agent.engines.pi` 声明支持范围。先填实际验证的精确版本，例如 `"1.5.2"`；验证多个版本后可以写 `">=1.5.2 <1.6.0"` 或 `"1.5.2 || 1.7.0"`。开发依赖中的 Pi 版本不代替这个声明，版本范围也不会为插件另装一份 Pi。

安装或更新时，Tau 用自带的 Pi 版本检查范围；不匹配的更新会被拒绝，原插件保留。会话加载前按实际运行的 Pi 版本再次检查，不匹配时跳过该插件的运行模块并报告原因，普通入口、设置和数据保留。提供方贡献使用 Pi 的 bundle 时，在 contracts 中列出 `piNative` 对应的契约；缺少版本声明的 Pi 模块也会被跳过。只使用 Tau 服务、不使用 Pi 的模块可省略 engines。

原生 Pi 生态包沿用 Pi 的安装规则，不要求增加 Tau 清单。包作者按 Pi 的约定声明宿主依赖；`peerDependencies` 中的 `"*"` 不表示代码已经通过所有 Pi 版本的验证。固定扩展包版本或 Git ref 只固定下载内容，不保证引擎升级后的 API 兼容。

## 从普通入口登记

```tsx
import { definePlugin } from "@tau/plugins";
import type { PreparedAgentExtension } from "@tau/plugins/agent";

declare const __PLUGIN_META__: { id: string; name: string; version: string };

export default definePlugin({
  ...__PLUGIN_META__,
  create: () => ({
    async activate(context) {
      const runtimeModule = await context.agentExtensions.runtime("agent/runtime.mjs");
      const bundle: PreparedAgentExtension = {
        providerId: "extensions",
        extensionId: "default",
        revision: __PLUGIN_META__.version,
        configurationRevision: "default",
        source: null,
        runtimeModule,
        contracts: [],
        resources: [],
      };
      context.agentExtensions.register({
        id: "extensions",
        list: async () => [bundle],
        prepare: async () => bundle,
      });
    },
  }),
});
```

runtime 返回包快照的逻辑引用，不是安装目录中的可变路径。准备中的请求可用 signal 取消；完成后的引用归本次插件激活实例管理。

list 返回当前资料库希望新会话装配的已准备扩展。来源选择、下载目录和启用设置由提供方管理；prepare 用于显式准备指定候选，本身不启动会话。提供方在整个 activate 成功后才可发现，插件停用会取消准备并撤销发现。

## 运行入口

运行文件默认导出 `AgentRuntimeModule`，其 apiVersion 为 1，并实现 configure(context)。context 提供：

- runtime：本次物理进程的身份与代次。
- session：当前会话身份、资料库代次与工作目录。异步工作开始时捕获所需身份，不能在完成后用当前选中库猜测归属。
- bundle：本次装配的扩展快照与来源配置。
- native、services：本地契约目录。describe() 查看可用版本，use() 按 id、major 和最低 minor 取得对象，并通过调用方的类型守卫校验。
- signal、register：本次模块作用域的取消与资源回收。

原生引擎对象保留在会话进程中，不通过 JSON 序列化。Pi 扩展应由 Pi 原生资源加载器加载，继续使用原始 ExtensionAPI；不要把同步 Pi API 改造成逐方法 RPC。宿主业务调用使用所需领域的版本化服务契约。

会话装配失败会明确报错。已运行实例固定原代码版本；插件更新、停用或卸载不会替换在途模块。托管子 Agent 继承父会话的快照，并独立持有到实际进程退出。

## 提交与取消

运行模块在会话就绪后，通过 `@tau/plugins/agent-submissions` 的 `agentSessionControl` 取得版本化会话控制。`context()` 返回当前物理运行时、逻辑会话代次和历史 revision；每次操作都显式携带捕获的执行身份。

```ts
import { agentSessionControl } from "@tau/plugins/agent-submissions";

const control = context.services.use(agentSessionControl);
const identity = await control.context();
const execution = {
  ...identity,
  requestId: crypto.randomUUID(),
  inputId: crypto.randomUUID(),
};
const receipt = await control.submit(
  {
    inputId: execution.inputId,
    text: "整理当前任务",
    attachments: [],
    delivery: "normal",
  },
  execution
);
const result = await control.wait(
  receipt.requestId,
  {
    ...(await control.context()),
    requestId: crypto.randomUUID(),
  },
  { signal: context.signal }
);
```

`submit` 返回接收回执，不等待模型或命令执行完成。`status` 查询原请求，`wait` 等待结束，`subscribe` 观察带递增 sequence 的状态；用 `context.register(control.subscribe(listener))` 管理订阅。状态名可以增加，以 terminal 判断是否结束，以 delivered 判断用户消息是否真正送达。原始 execution 保留提交归属，context 表示合法会话转换后采用的逻辑身份。

每次新的投递使用新的 inputId；同一会话代次不得用另一 requestId 重复消费它。同一 requestId 与相同载荷可重放原回执，不重新执行；查询、等待和取消使用各自新的 requestId，并在参数中指定原 targetRequestId。输入通过真实 Pi 命令、模板、输入钩子与队列执行；delivery 支持 normal、steer、followUp，可用 targetRunId 指定原运行。attachments 使用 Pi 原生 `{ type: "image", data, mimeType }` 图片块；其他业务文件通过二进制资源及对应工具交付。

normal 在空闲时开始运行，忙时按 followUp 排队；steer 在原生插话边界送达，followUp 保留原生跟进顺序。Pi 扩展命令按原生规则可在运行中立即处理，目标运行已结束时不会偷偷转交给后续运行。

`cancel(targetRequestId, execution)` 定向取消原输入。仍在队列中的输入按身份移除，不影响同文输入；取消整轮拥有者时，未送达的受管输入以 returnedInputs 明确退回。已进入共享运行的其他输入不能单独撤回，返回 CANCEL_TOO_LATE，不误停后续运行。原生扩展直接清空队列也会结束相应等待。已运行钩子或命令的外部副作用可能无法撤销，失败中的 executionState 保留这种不确定性；容器退出不会报告为执行成功。取消 wait 的 signal 只结束观察，已接收输入继续执行，停止输入须显式 cancel。

`operate({ domain, method, payloadVersion, payload, expectedRevision? }, execution)` 调用同一会话协议的其他方法。方法版本与宿主协议分别协商；expectedRevision 在分派前核对历史。过期物理代次、逻辑代次或历史版本明确失败。运行模块的接口与桌面 IPC 使用同一请求去重和原生调度路径。

## 宿主服务

运行模块通过本地契约取得服务客户端，再显式捕获本次会话。`describe()` 返回当前实际可用的领域、方法和数据版本；未知方法或不兼容版本明确报错。

```ts
import { agentHostServices } from "@tau/plugins/agent-services";

const host = context.services.use(agentHostServices).forSession(context.session);
const result = await host.request(
  {
    domain: "tau.compiler",
    method: "tailwind.compile",
    payloadVersion: { major: 1, minor: 0 },
    payload: { source: '<div class="p-4">Hello</div>', language: "html" },
  },
  { signal: context.signal }
);
```

`forSession` 保存身份快照。异步任务应在开始时捕获它；原生切换会话后，旧调用会失败，不会写入新选中的资料库。请求选项支持 signal 与 onProgress；进度仍带领域和版本，来自本次请求。领域数据只包含有限 JSON 值；用 `agentJson(value)` 校验并复制包含资源引用等接口类型的数据，不传函数、Blob 或 AbortSignal。

### 二进制资源

```ts
import { agentBlobs, parseAgentBlobReference } from "@tau/plugins/agent-blobs";
import { agentJson } from "@tau/plugins/agent-protocol";

const blobs = context.services.use(agentBlobs).forSession(context.session);
const input = await blobs.put(new File([pcmBytes], "input.pcm"), { signal: context.signal });
try {
  const result = await host.request(
    {
      domain: "tau.compiler",
      method: "ffmpeg.run",
      payloadVersion: { major: 1, minor: 0 },
      payload: agentJson({
        files: [{ name: "input.pcm", blob: input.reference }],
        args: ["-f", "s16le", "-ar", "8000", "-ac", "1", "-i", "input.pcm", "output.wav"],
        outputs: [{ name: "output.wav", mimeType: "audio/wav" }],
      }),
    },
    { signal: context.signal, onProgress: event => console.log(event.payload) }
  );
  // 按业务需要校验 result.files 后，adopt(parseAgentBlobReference(...)) 取得输出句柄。
} finally {
  await input.dispose();
}
```

`ffmpeg.run` 返回 `{ files: [{ name, blob }], log }`，进度为 `tau.compiler / ffmpeg.progress` 的 `{ time }`，time 单位为秒。args 中使用任务文件名，输出类型使用 MIME 字符串。通过 `parseAgentBlobReference` 校验返回引用，再用 `blobs.adopt(reference)` 接收本次会话的输出租约。

句柄的 `stream({ signal })` 按消费需求读取字节，取消流会取消正在等待的读取；`toBlob({ signal })` 在调用方内存中完整读取，返回可直接用于 fetch、FormData 等原生 API 的真实 Blob，输入含文件名时保留 File 元数据。流式读取没有完整文件的内存分配，传输分块也不限制总文件大小。

资源引用是不可变字节的定位与租约，不能当作宿主文件路径。`dispose()` 释放自己的租约；需跨会话或运行时继续使用时，先在接收方调用 `retain(reference)` 建立独立租约，再释放原句柄。`adopt` 只接收已有的本作用域租约，不创建新的持有权。会话代次替换或进程退出会回收该作用域的剩余资源；业务仍应在 finally 中显式释放，避免长会话积累文件。

### 视频解析

`tau.videoExtractor` 的 `probe` 与 `getCaptions` 均使用数据版本 `{ major: 1, minor: 0 }`，输入为 `{ url, proxy? }`。probe 返回标题、封面、时长和可用媒体格式；getCaptions 返回字幕，没有字幕时返回 null。它们使用桌面端现有的 yt-dlp 执行器，支持请求取消；proxy 省略时沿用运行环境，显式空字符串表示禁用代理。首次准备可执行文件由并发调用共享，一个请求取消不会中断其他调用的准备。

独立 SDK 副本之间传递错误时，用 `parseAgentProtocolError(error)` 校验错误码、执行状态和可重试标记，再决定是否重试；不要依赖不同打包副本之间的 `instanceof AgentProtocolError`。已提交和结果不确定的错误不能被当作未执行而盲目重放。

### Git 发布

`tau.git / publishSnapshot` 的数据版本为 `{ major: 1, minor: 0 }`，输入沿用 `GitSnapshotRequest`：publicationId、remote、branch、author、authentication 和可选 cacheId。它消费已有发布流程登记的快照，使用会话所属窗口的发布执行器；不能把另一个窗口的 publicationId 当成本窗口的快照。请求取消会传给现有 Git 子进程，完成时返回 null。

`tau.git / selectCacheDirectory` 接受空对象，在会话所属应用窗口中选择缓存目录，返回 `{ id, label }`，用户取消时返回 null。没有对应应用窗口的客户端明确报错；已有普通插件的发布、缓存和认证语义保持相同。

### 保留同步函数和原插件上下文

带闭包的同步函数应留在原执行环境。普通入口可用 `context.agentExtensions.expose` 暴露一个版本化回调；回调仍可使用原来的完整 PluginContext，包括自定义 Markdown codec、业务数据和 UI 能力。运行模块传数据并等待结果，不需要把同步函数序列化。

```ts
const prefix = "本插件的前缀：";
const exposed = context.agentExtensions.expose({
  domain: "example.markdown",
  method: "serialize",
  payloadVersion: { major: 1, minor: 0 },
  async execute(input, call) {
    // 校验 input 后，在这里调用原 context.services.markdown，并传入本地 codec 闭包。
    return { prefix, input };
  },
});
```

将 `exposed.reference` 放入提供方返回的 source，例如 `agentJson({ converter: exposed.reference })`。运行模块通过 `@tau/plugins/agent-plugin-services` 的 `agentPluginServices` 取得客户端，先 `forSession(context.session)`，再 `call(parseAgentPluginServiceRef(context.bundle.source.converter), payload, { signal, onProgress })`。实际代码须先校验 source 的对象形状。回调的 call 包含原执行身份、该回调自己的 payloadVersion、signal 和异步 report(operation)。异步业务操作应继续传 call.signal。

`forSession` 选择本次调用的会话，不改变引用的原拥有者。会话切库后仍可调用有效的原引用：回调保留原 PluginContext 和闭包，call.execution 携带新的会话身份。原上下文的数据操作继续指向原库，调用身份用于归属、取消和显式目标路由。原拥有者退出后调用明确失败，不转给目标库的同名插件。

引用固定原插件、工作区和注册代次。整个插件激活成功后才可调用；停用、注销、原工作区插件宿主销毁或窗口退出会取消原调用，重新启用的同名回调不会接管旧引用。已经开始的副作用不会被取消自动回滚，执行状态不确定时不能盲目重试。数据只传有限 JSON；Blob 继续使用二进制资源契约或在回调原环境内处理，不能把资源引用冒充真实 Blob。

内置 `tau.markdown` 的 `deserialize`、`serialize`、`render` 使用数据版本 `{ major: 1, minor: 0 }`，分别接收 `{ source }`、`{ nodes }`、`{ source, theme? }`，返回原 Markdown 服务的节点、文本、HTML/CSS 与警告。自定义同步 codecs 在上述 expose 回调中使用原 `context.services.markdown`，保留原函数与闭包；内置 JSON 操作不会悄悄丢弃无法传输的函数。
