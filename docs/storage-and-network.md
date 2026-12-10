# 存储与网络

插件要记住自己的设置和进度、从网络取数据、和服务器保持长连接时，用这一篇的接口。它们在桌面和手机上用法相同。

## 私有存储

`context.storage` 是插件自己的键值存储，适合保存设置、进度、缓存等小块数据。

```ts
const saved = await context.storage.get("count");
const count = typeof saved === "number" ? saved : 0;
await context.storage.set("count", count + 1);
```

| 方法                               | 说明                                                   |
| ---------------------------------- | ------------------------------------------------------ |
| `get(key)`                         | 读取，不存在时返回 `undefined`                         |
| `set(key, value)`                  | 保存或覆盖                                             |
| `delete(key)`                      | 删除                                                   |
| `compareAndDelete?(key, expected)` | 仅在当前值仍等于期望 JSON 编码时原子删除，返回是否删除 |

### 数据保存在哪里

- 按插件和工作区隔离：同一个插件在不同工作区读到的是各自的数据，也读不到其他插件的数据。
- 保存在当前工作区的资料库里，随资料库同步。用户换一台设备，也能读到同样的数据。
- 停用、重启、更新插件都不会删除数据。用户卸载插件时可以选择是否一并删除。
- 数据跟随插件 ID。改了 ID，就成了另一个插件，读不到原来的数据。

### 能存什么

值必须是 JSON：`null`、布尔值、字符串、有限数字，以及由它们组成的数组和普通对象。不能存 `undefined`、函数、`Date`、`Map`、`NaN`、`Infinity` 或循环引用；日期先转成字符串或时间戳。

单个值不超过 1 MB。更大的内容（比如一篇长文）放进[插件内容](plugin-content.md#插件内容)的正文里。需要按字段筛选、排序的成批数据（比如分组、操作记录），用[插件记录](plugin-content.md#插件记录)。

### 使用要点

- **读取后校验**。`get` 返回的是 `JsonValue`，不带类型保证。数据可能来自旧版本的插件，也可能在其他设备上被修改过，使用前先检查结构，不符合时用默认值或提示错误。
- **改了要保存**。修改 `get` 返回的对象不会自动写回，必须再调用 `set`。
- **读写不是原子的**。"先 `get` 再 `set`"之间如果有另一次写入，后写的会覆盖先写的。保存期间禁用重复提交，模板的计数器按钮就是这样做的。
- **兼顾新旧版本**。用户可以把插件恢复到上一版，但数据不会跟着回退。改变数据结构时，让新版本能读懂旧数据，也尽量让旧版本读到新数据时不出错（例如只新增字段，不改已有字段的含义）。
- **不要存凭据**。账号、Token 这类配置会随资料库同步，不应放在这里。服务提供方的账号配置使用专门的配置保存接口，见[服务提供方](providers/README.md)。

### 接收其他设备的修改

页面把键值读进自己的缓存后，需要继续观察变化。使用随插件打包的工具，无需修改宿主：

```ts
import { observePluginStorage } from "@tau/plugins/storage-observer";

context.register(
  observePluginStorage(context, ["preferences"], async snapshot => {
    const value = snapshot.get("preferences");
    // 在插件侧校验并更新读取缓存，保留用户正在编辑的草稿。
    await refreshPreferences(value);
  })
);
```

首次交付快照，之后默认每2秒在前台读取，值未变化不重复通知；回到前台立即读取。读取或回调失败保留上次成功位置，下一轮重试；停用、切库后拒绝迟到读取。可用第四个参数的`onError`呈现错误，勿记录值或凭据。工具只观察，不写存储；它不提供字段级合并，也不执行收到的任务。

`observePluginValue(context, read, changed, options)` 可观察插件自己组合的有界 JSON 读取，例如当前打开页的摘录；读取所有权、范围和解析由插件决定。返回值应是可 JSON 编码的普通值，不用 Map、Date 或循环对象。

自定义内容／记录沿[持久声明](plugin-content.md#声明持久资料)和`entity.*`／`record.*`事件接管；键值中的普通数字或字符串不会被猜作宿主引用。数据协议版本、旧值解释与引用／资源路径由插件维护。账号、Token、Cookie与本机执行状态不能借键值观察跨端取得执行权。

## 本机凭据

使用 `context.secrets` 保存当前插件、当前工作区的 Token 或密码。它们保存在当前设备上，不随资料库同步。首次连接其他设备时需在那台设备上配置凭据。

```ts
await context.secrets.set("token", token);
const saved = await context.secrets.get("token");
await context.secrets.delete("token");
```

键与私有存储使用相同规则，值为字符串。键不存在时读取返回 `undefined`，删除不存在的键也会成功。系统决定是否要求认证；用户取消、系统拒绝或宿主没有系统安全存储时，调用失败。停用或重启后凭据保留，清除该插件在当前资料库的数据时一并删除。服务提供方的账号配置仍使用对应的配置接口。

### 迁移曾经放在私有存储中的凭据

迁移属于插件：先读取本机凭据与旧键，写入本机并回读验证成功后，再调用`storage.compareAndDelete(key, 原值)`。值按 JSON 编码比较，键顺序或编码不同会安全地返回`false`；发生并发替换时保留新值，下次重试。旧宿主没有该方法时不能改用无条件`delete`，应保留原件并提示升级。已有本机连接（含用户主动断开）不能被远端旧值覆盖；不同旧值可由插件另存本机待处理副本。

删除当前键不等于改写过去已经发布的事件、检查点、备份或旧客户端队列。对曾发布的凭据应在外部服务轮换，旧客户端也要升级；不得为了迁移删除未确认队列。秘密值不能进入日志、错误文本或同步数据。远端偏好不能授予本机安装、登录或后台执行权。

## 网络请求

用 `context.fetch` 发起网络请求。它的参数和返回值与标准的 `fetch` 相同：

```ts
const response = await context.fetch("https://api.example.com/status", {
  headers: { Authorization: `Bearer ${token}` },
});
if (!response.ok) throw new Error(`请求失败：${response.status}`);
const data: unknown = await response.json();
```

- 请求由 Tau 代为发出，不受浏览器跨域（CORS）限制，也不会携带浏览器的 Cookie。需要认证时，自己在请求头里提供。
- 插件停用时，进行中的请求会被自动取消。你也可以照常传入自己的 `signal`，两者任一中止都会取消请求，包括读取响应体的阶段。
- 支持流式读取请求和响应。应用切到后台或被系统结束后，请求不会继续。
- 和标准 `fetch` 一样，HTTP 4xx、5xx 不会抛出异常，要检查 `response.ok`。
- 响应数据先校验再使用，尤其是写入存储之前。
- 不要把私人的 API Key 写进源码。需要用户自己的凭据时，让用户在设置中填写。
- 能读到的用户数据都可以通过网络发送出去。只在功能确实需要时这样做，并在 README 里向用户说明。

## WebSocket

需要与服务器保持双向连接时（如实时语音识别、推送），用 `context.websocket.connect`。它返回一个和浏览器 `WebSocket` 用法相同的连接，事件、状态、`send`、`close` 都按标准工作：

```ts
const socket = context.websocket.connect("wss://api.example.com/stream", [], {
  headers: { Authorization: `Bearer ${token}` },
  signal,
});
socket.binaryType = "arraybuffer";
socket.addEventListener("open", () => socket.send(JSON.stringify({ type: "start" })));
socket.addEventListener("message", event => handle(event.data));
socket.addEventListener("error", () => fail(new Error("连接失败")));
socket.addEventListener("close", event => finish(event.code, event.reason));
```

| 参数        | 说明                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------- |
| `url`       | `wss://` 地址；`ws://` 只允许连本机。地址里不能带用户名密码和 `#` 片段                      |
| `protocols` | 子协议，与标准构造函数的第二个参数相同                                                      |
| `headers`   | 可选。握手请求头，常用于鉴权。不能设置 `Host`、`Connection`、`Upgrade` 和 `Sec-WebSocket-*` |
| `signal`    | 可选。中止时关闭这条连接                                                                    |

- 连接由 Tau 代为建立，不携带浏览器 Cookie，不自动重连，不跟随重定向。不要用 `instanceof WebSocket` 判断它。
- `send` 和 `close` 都是同步的，发送顺序和排队由 Tau 处理，不需要自己做流量控制。`bufferedAmount` 只表示还没发出去的字节，不代表服务器已经收到。
- 插件停用或切换工作区时，所有连接自动关闭。这时未发完的数据会被丢弃，不保证送达；正常结束时，先按服务的协议发送结束消息、等到最终结果，再调用 `close()`。
- 连接失败、断线或超出限制时，先触发 `error`，再触发一次 `close`（关闭码 1006）。`error` 事件的 `message` 会说明失败的类别：握手时的 HTTP 状态码、TLS 失败、网络不通或超时，查不到原因时是通用的连接失败。里面不会有原始错误、你的请求头或响应正文。

限制：单条消息最多 1 MiB；发送和接收各自最多排队 2 MiB、256 条；每个窗口最多同时 32 条连接；握手和关闭各最多等 10 秒。超出时连接失败，不会悄悄丢消息。
