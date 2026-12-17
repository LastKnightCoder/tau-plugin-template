# 同步存储

同步存储提供方让用户把资料库同步到你接入的存储服务（对象存储、网盘等）。你只需要实现"读写远端文件"的几个基本操作；同步什么、怎么命名、版本与冲突、断点恢复都由 Tau 负责。

先读[服务提供方](README.md)了解共同的写法。

## 注册

```ts
import type { SyncProvider } from "@tau/plugins/sync";

context.sync.register({
  id: context.pluginId,
  name: "我的存储",
  background: "scoped-fetch-v1",
  create: (config, request = context.fetch) => createStorage(request, parseConfig(config)),
});

function createStorage(request: typeof fetch, config: MyConfig): SyncProvider {
  return {
    async uploadFile(name, bytes) {
      /* ... */ return true;
    },
    async downloadFile(name) {
      /* ... */ return new Uint8Array();
    },
    async fileExists(name) {
      /* ... */ return false;
    },
    async listFiles(prefix) {
      /* ... */ return [];
    },
    async createFileIfAbsent(name, bytes) {
      /* ... */ return true;
    },
  };
}
```

类型 `SyncProvider`、`SyncProviderDefinition`、`RemoteFileInfo` 从 `@tau/plugins/sync` 导入。

## 需要实现的方法

| 方法                              | 返回                        | 说明                                                         |
| --------------------------------- | --------------------------- | ------------------------------------------------------------ |
| `uploadFile(name, bytes)`         | `Promise<boolean>`          | 上传对象，已存在时覆盖                                       |
| `downloadFile(name)`              | `Promise<Uint8Array>`       | 下载对象                                                     |
| `fileExists(name)`                | `Promise<boolean>`          | 对象是否存在                                                 |
| `listFiles(prefix?)`              | `Promise<RemoteFileInfo[]>` | 列出前缀下的全部对象，**分页由你在内部处理完**，返回完整列表 |
| `createFileIfAbsent(name, bytes)` | `Promise<boolean>`          | 只在对象不存在时创建，已存在时返回 `false`                   |

`RemoteFileInfo` 包含 `name`、`path`（相对路径）、`size`，以及可选的 `lastModified`、`hash`。

### createFileIfAbsent 必须是原子的

Tau 用它来保证多台设备同时同步时不会互相覆盖。它必须使用存储服务本身的条件写入能力（如 S3 的 `If-None-Match: *`），**不能用"先查是否存在、再上传"来模拟**，那样在并发时会出错。

请求失败、无法确定结果时直接抛出错误，Tau 会按自己的规则核实。

## 增量同步的可选能力

从 `@tau/plugins` 0.78.0 起，提供方可以按存储服务的能力实现以下方法。最低客户端版本见[多端适配](../portability.md#声明支持的平台)。只实现上面的五个方法时，Tau 仍可通过轮询发现变更。

- `listChanges(cursor?)` 返回 `SyncChangeBatch`。首次调用不传游标，返回当前索引位置，Tau 再列举基线。后续返回 `changes` 和下一页的 `cursor`，每项包含相对路径 `path` 和操作 `type`（`put` 或 `delete`）。还有下一页时设 `hasMore: true`，旧游标失效时设 `resetRequired: true`。
- `watch(callbacks)` 返回 `SyncWatchHandle` 或解析为该句柄的 Promise。订阅当前存储空间得到确认后再调用 `callbacks.onState("connected")`，断线和重连时分别报告 `disconnected`、`reconnecting`。收到变化时仅调用 `callbacks.onChange()` 唤醒同步。变更和对象内容仍通过查询及下载接口读取。收到 `callbacks.signal` 的取消信号或调用句柄的 `close()` 时释放连接。
- `deleteObjects(names)` 每批最多接收 256 个明确的对象路径，只删除列出的对象。返回 `{ deleted }`，其中包括已删除及确认不存在的路径。缺少删除权限时抛出 `Error("REPLICA_DELETE_FORBIDDEN")`，其他失败也要如实报告，不能把未确认的路径列为成功。

## 配置表单

账号和存储位置用配置表单收集，`target` 写 `sync`。字段类型、校验和保存规则见[服务提供方 · 配置表单](README.md#配置表单)。保存后 Tau 会测试连接，告诉用户云端是否已有这份资料库。

## 注意事项

- 每次同步任务开始时，Tau 用当时的配置调用 `create`，任务过程中配置不变。
- 关闭设置页不影响进行中的同步。
- 实例收到的请求函数只用于本次同步，取消后按[后台能力约定](README.md#移动端后台能力)结束。
- 停用插件后，配置会保留。

把图片、附件上传到远端是另一套接口，见[资源上传](upload.md)。
