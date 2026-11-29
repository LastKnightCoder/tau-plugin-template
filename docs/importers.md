# 导入专用格式

导入器让用户在 Tau 的导入窗口中选择自己的文件格式。它只解析用户本次选择的来源；目标位置、预览、附件搬运、创建正文与撤销由 Tau 管理。

支持的平台与客户端要求见[多端适配](portability.md#导入专用格式)。注册前检查 `context.importers`。插件停用后会取消扫描并移除入口；已经完成的扫描计划和已导入正文由 Tau 保存。

安装包含此接口的 SDK 后再切换示例入口。默认计数器仍可使用已发布 SDK；专用格式示例在被入口导入后参与类型检查。

完整示例在 `examples/importer.ts`，数据在 `examples/importer-fixture.taujsonl`：逐行读取 JSONL，生成目录、两篇互链正文和一张暂存图片。将入口改为 `export { default } from "../examples/importer"`，并将 manifest 的 targets 限定为 desktop 后构建。

每份文档要有在此次来源中唯一且稳定的 `sourceId`。可以提供 Markdown，或编辑器节点与对应契约；不要把已有资料库正文 ID 当作导入身份。

`source.read` 是有背压的异步字节流；每次读取后再处理下一块，避免收集完整文件。`readText` 会校验单篇处理预算，适合独立正文，不适合整个大型导出包。

生成附件时调用 `source.stage(fileName, chunks, signal)`，把返回资源放进文档的 `resources`，正文通过 `importResourceUrl(resource.path)` 引用。图片、音视频和附件须使用对应正文节点及资源字段，普通超链接不自动变成附件。

文档互链使用 `importDocumentUrl(targetSourceId)`。宿主会在目标创建后生成应用内链接；未选中的目标保留引用文字并报告。自定义 `tau-import-*` 引用只用于转换过程，不是可长期存储的正文地址。

表格先产出 `kind: "table"` 的来源身份、标题与表头，再逐行产出 `kind: "table-row"` 与 `cells`。宿主按页暂存行，目标数据库当前使用文本列。

可预期的单项失败可产出 `kind: "diagnostic"`，包含 `sourceId`、`code`、`severity` 和 `message`。来源整体损坏时抛出错误。检查传入的取消信号，不吞掉取消异常。
