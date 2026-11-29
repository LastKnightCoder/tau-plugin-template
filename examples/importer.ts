import { definePlugin, defineImporter, importDocumentUrl, importResourceUrl, type ImportSource } from "@tau/plugins";

declare const __PLUGIN_META__: { id: string; name: string; version: string };

async function* lines(source: ImportSource, path: string, signal: AbortSignal) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let pending = "";
  for await (const chunk of source.read(path, signal)) {
    pending += decoder.decode(chunk, { stream: true });
    let end: number;
    while ((end = pending.indexOf("\n")) >= 0) {
      const line = pending.slice(0, end);
      if (line.length > 1024 * 1024) throw new Error("单条笔记超过 1 MiB");
      yield line;
      pending = pending.slice(end + 1);
    }
    if (pending.length > 1024 * 1024) throw new Error("单条笔记超过 1 MiB");
  }
  pending += decoder.decode();
  if (pending.trim()) yield pending;
}

export const personalNotes = defineImporter({
  id: "personal-notes",
  name: "个人 JSONL 笔记",
  extensions: ["taujsonl"],
  detect: () => ({ confidence: "certain" }),
  async *scan(source, { signal, progress }) {
    let done = 0;
    for await (const file of source.files(signal)) {
      if (!file.path.endsWith(".taujsonl")) continue;
      for await (const line of lines(source, file.path, signal)) {
        if (!line.trim()) continue;
        const value: unknown = JSON.parse(line);
        if (!value || typeof value !== "object" || !("id" in value) || typeof value.id !== "string" ||
          !("title" in value) || typeof value.title !== "string" || !("markdown" in value) || typeof value.markdown !== "string")
          throw new Error("笔记缺少 id、title 或 markdown");
        const folder = "folder" in value ? value.folder : [];
        const links = "links" in value ? value.links : [];
        if (!Array.isArray(folder) || folder.some(part => typeof part !== "string") ||
          !Array.isArray(links) || links.some(id => typeof id !== "string")) throw new Error("无效的目录或引用");
        let markdown = value.markdown;
        for (const target of links) markdown += `\n\n[${target}](${importDocumentUrl(`${file.path}:${target}`)})`;
        const resources = [];
        if ("imageBase64" in value) {
          if (typeof value.imageBase64 !== "string") throw new Error("无效的图片");
          const binary = atob(value.imageBase64);
          const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
          const resource = await source.stage("image.png", (async function* () { yield bytes; })(), signal);
          resources.push(resource);
          markdown += `\n\n![图片](${importResourceUrl(resource.path)})`;
        }
        yield { kind: "document", sourceId: `${file.path}:${value.id}`, title: value.title, folder, body: { markdown }, resources };
        progress(++done);
      }
    }
  },
});

export default definePlugin({
  ...__PLUGIN_META__,
  create: () => ({ activate(context) {
    if (!context.importers) throw new Error("请使用支持专用格式导入的 Tau 桌面版本");
    context.importers.register(personalNotes);
  } }),
});
