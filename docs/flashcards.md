# 闪卡

插件可以在自己的页面里[读取闪卡](#读取闪卡和今日队列)、组织练习和[提交评分](#提交和撤销评分)。插件决定怎么出题和判分，Tau 负责更新复习进度和下次复习时间。

插件也可以帮用户把一段资料做成闪卡，放进 Tau 的卡组里复习。适合在读书、课程、文献这类插件里加一个「做成闪卡」按钮：最简单的做法是打开 Tau 自己的制卡窗口，用户确认后保存，插件不需要任何权限。

```ts
// 在按钮的点击事件里调用
const result = await context.flashcards.openCreate({
  content: "牛顿第二定律：F = ma。",
  title: "力学笔记",
});
// result.status：completed 或 cancelled；result.cards：用户保存的闪卡
```

插件介入得更多时，有这些方式可选：

| 方式                            | 适合                                      | 需要的权限                                              |
| ------------------------------- | ----------------------------------------- | ------------------------------------------------------- |
| [打开制卡窗口](#打开制卡窗口)   | 让用户在 Tau 的制卡界面里确认、编辑后保存 | 不需要（AI 模式需要 `ai:flashcardGeneration`）          |
| [直接创建](#直接创建卡组与闪卡) | 插件已经整理好了题目，直接写入            | `flashcards:read`、`flashcards:write`                   |
| [读取闪卡和今日队列](#读取闪卡和今日队列) | 查题、取卡、预览评分后的排期 | `flashcards:readCards` |
| [提交和撤销评分](#提交和撤销评分) | 将本次作答计入正式复习或撤销本插件的评分 | `flashcards:review` |
| [AI 生成](#ai-生成)             | 从一段资料生成草稿，或生成后直接保存      | `ai:flashcardGeneration`，保存还需要 `flashcards:write` |

制卡插件在 manifest 中按需声明权限，用户如何授权见[权限](permissions.md)。下面的例子同时支持创建和 AI 生成。

```json
{
  "permissions": [
    "flashcards:read",
    "flashcards:write",
    "ai:flashcardGeneration"
  ]
}
```

AI 制卡沿用用户在 Tau 中为「闪卡制作」分配的模型，不需要插件另外配置。用量、额度与授权方式和 [AI](ai.md#使用-tau-已有的模型分配) 中的 `requestCapability` 相同，用户撤销授权会取消进行中的生成。

桌面、Android 和 iOS 都支持手动制卡和复习。使用 Tau 的 AI 制卡时，宿主须启用 AI 并配置模型，见[多端适配](portability.md#各平台可用的接口)。

## 打开制卡窗口

```ts
const result = await context.flashcards.openCreate({
  mode: "ai", // 默认 "manual"：手动制卡
  content: "牛顿第二定律：F = ma。",
  title: "力学笔记",
});

// result.status：completed 或 cancelled
// result.cards：用户在窗口中已经保存的闪卡
```

| 参数         | 说明                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| `mode`       | `manual`（默认）预填题干和参考资料；`ai` 打开后自动开始生成，用户挑选、编辑后保存 |
| `content`    | 资料内容，Markdown 字符串或编辑器节点                                             |
| `title`      | 资料标题                                                                          |
| `deckId`     | 可选。目标卡组；省略时由用户选择，也可以现场新建                                  |
| `references` | 可选。闪卡的来源，见下文                                                          |

- 必须在用户操作（点击、按键）中调用。在定时器、后台任务里调用会被拒绝；也不要在 `activate` 中等待它。
- 返回的 Promise 在用户关闭窗口后才完成。用户取消时，`cards` 里仍包含取消前已经保存的闪卡，取消不会撤销它们。
- 同一个窗口同一时间只能打开一个制卡会话。
- 窗口里的保存由用户确认，所以不需要闪卡读写权限。

### 来源

不传 `references` 时，`content` 作为自定义参考资料随闪卡保存，`title` 是来源标题。传 `references: []` 表示不记录来源。

资料来自 Tau 中已有的正文时，传入正文引用，而不是把正文复制一份：

```ts
await context.flashcards.openCreate({
  mode: "ai",
  content: snapshot.markdown,
  references: [
    { refType: "content", contentRef: card.contentRef, title: card.title },
  ],
});
```

`contentRef` 来自 [`context.data`](user-data.md) 或[插件内容](plugin-content.md#插件内容)。引用其他内容的正文时需要对应的读取权限，插件自己的内容不需要。引用已失效或没有权限时，保存会被拒绝。

## 直接创建卡组与闪卡

```ts
const decks = await context.flashcards.listDecks();
const deck = await context.flashcards.createDeck({
  name: "力学",
  description: "基础概念",
});

const card = await context.flashcards.createCard({
  deckId: deck.id,
  type: "qa",
  prompt: [
    {
      type: "paragraph",
      children: [{ type: "formatted", text: "牛顿第二定律的表达式是什么？" }],
    },
  ],
  data: { answer: "F = ma" },
  tags: ["力学"],
  difficulty: "foundation",
});
```

| 闪卡字段     | 说明                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| `deckId`     | 所属卡组                                                                                                   |
| `type`       | 题型：`qa`（问答）、`boolean`（判断）、`cloze`（填空）、`single-choice`（单选）、`multiple-choice`（多选） |
| `prompt`     | 题干，编辑器节点                                                                                           |
| `detail`     | 可选。补充说明，编辑器节点                                                                                 |
| `data`       | 答案，结构随题型不同，见下表                                                                               |
| `tags`       | 可选。标签                                                                                                 |
| `difficulty` | 可选。`foundation`、`standard`、`advanced`                                                                 |
| `references` | 可选。来源，同上文                                                                                         |

| 题型                               | `data` 中的答案                                                |
| ---------------------------------- | -------------------------------------------------------------- |
| `qa`                               | `answer`                                                       |
| `boolean`                          | `booleanAnswer`                                                |
| `cloze`                            | `blanks`：`[{ id, placeholder, answer, alternativeAnswers? }]` |
| `single-choice`、`multiple-choice` | `options`：`[{ id, label, isCorrect, explanation? }]`          |

所有题型都可以附带 `explanation`（解析）、`hint`（提示）和 `referenceNotes`（参考笔记）。

- 这些方法直接写入用户的数据，调用前确认这是用户想要的。
- 闪卡属于用户，卸载插件不会删除。插件不能改写已有闪卡的题目或删除闪卡。
- 创建后，打开中的卡组、闪卡列表和计数会自动刷新。

## 读取闪卡和今日队列

使用 `@tau/plugins` 0.82.0 或更高版本。在 `manifest.json` 中按需声明权限和[对应平台的最低客户端版本](portability.md#闪卡复习)。读取题目、查询今日队列或预览排期只需要 `flashcards:readCards`。提交和撤销评分需要 `flashcards:review`。已有的卡组查询和制卡授权不包含这两项权限。

```json
{
  "targets": {
    "desktop": { "minAppVersion": "0.78.4" },
    "android": { "minAppVersion": "0.13.3" },
    "ios": { "minAppVersion": "0.13.3" }
  },
  "permissions": ["flashcards:readCards", "flashcards:review"]
}
```

```ts
const flashcards = context.flashcards;
const matches = await flashcards.listCards({
  deckId,
  statuses: ["learning", "review"],
  tag: "力学",
  search: "加速度",
  limit: 20,
});
const queue = await flashcards.getReviewQueue({ deckId, limit: 10 });
const first = queue[0];
if (first) {
  const preview = await flashcards.previewReview(first.id);
  // 选择「记得」时预计的下次复习时间
  const nextReview = new Date(preview.good.dueTime);
}
```

| 方法 | 返回内容 |
| --- | --- |
| `listCards(options?)` | 按最近更新时间倒序返回闪卡。筛选项都可省略，同时传入时取交集。`deckId` 只查本组，`tag` 精确匹配单个标签，`search` 搜索题干、补充说明和问答题答案。 |
| `getCard(cardId)` | 获取单张闪卡。不存在时返回 `null`。 |
| `getReviewQueue({ deckId?, limit? }?)` | 按 Tau 今日计划返回闪卡，包含学习步和当日配额内的新卡、旧卡，跳过暂停和搁置的卡。传入卡组时包含子卡组。队列为空时返回 `[]`。 |
| `previewReview(cardId)` | 返回四档预计排期。每档包含 `dueTime`、间隔毫秒数 `intervalMs` 和是否进入短期学习步 `isInSessionStep`。预览不会写入记录，实际时间以评分回执为准。 |

卡片包含 `id`、`deckId`、题干、补充说明、答案、解析、标签和难度。富文本答案和解析分别在 `data.answerRich` 和 `data.explanationRich` 中。分组填空按 `data.clozeGroup` 和每个空的 `group` 匹配。读取闪卡不会返回来源笔记正文或引用列表。

进度字段包括 `status`（`new`、`learning`、`review`、`suspended`）、下次复习时间 `dueTime`、上次评分时间 `lastReviewTime`、复习次数 `reviewCount`、记忆稳定性 `memoryStability`、记忆难度 `memoryDifficulty` 和修订 `revision`。时间均为毫秒时间戳。尚未复习的卡片可能没有上次评分时间和记忆参数，值为 `null`。

## 提交和撤销评分

用户自行评分、插件判题和 AI 带练都可以调用同一个接口。插件可以提前复习尚未到期的卡，也可以完全自行选题。只想练习时，不调用 `submitReview` 即可。

```ts
import { PluginConflictError, type PluginContext, type PluginFlashcard,
  type PluginFlashcardRating } from "@tau/plugins";

async function recordAnswer(
  context: PluginContext,
  card: PluginFlashcard,
  rating: PluginFlashcardRating
) {
  try {
    const result = await context.flashcards.submitReview({
      cardId: card.id,
      rating,
      expectedRevision: card.revision,
    });
    return { status: "saved" as const, result };
  } catch (error) {
    if (!(error instanceof PluginConflictError)) throw error;
    const current = await context.flashcards.getCard(card.id);
    return { status: "changed" as const, current };
  }
}
```

评分使用 `"again"`（忘记）、`"hard"`（模糊）、`"good"`（记得）或 `"easy"`（轻松）。授权后调用会直接写入一条正式复习记录，更新排期和统计，无须打开 Tau 的复习页。暂停的卡片不能评分。

建议传入出题时的 `expectedRevision`，尤其是在等待 AI 返回时。卡片已变化、已删除或已暂停时会抛出 `PluginConflictError`。重新读取后再决定是否继续，不要把旧答案自动套到新题上。省略修订时按调用时的当前卡片评分。**重复调用可能记为多次复习**，结果不确定时先核对进度。

评分回执包含 `cardId`、更新后的进度字段、`isInSessionStep`、是否触发易忘提醒 `leechTriggered`、是否自动暂停 `leechAutoSuspended`、本次搁置的同源卡编号 `buriedSiblingIds` 和 `undoToken`。队列是读取时的快照，想跟随最新计划时可重新调用 `getReviewQueue`。

```ts
// 在用户选择撤销时传入刚才评分回执中的凭据
const restored = await context.flashcards.undoReview(result.undoToken);
```

撤销会恢复进度并返回恢复后的进度字段。凭据只对当前启用的插件和当前资料库有效，每张卡只保留最近一次评分的凭据。卡片或评分记录已变化、凭据已使用或失效时会抛出 `PluginConflictError`。不要持久化凭据以供重启后使用。

## AI 生成

```ts
// 只生成草稿，插件可以先筛选，再逐张 createCard
const drafts = await context.flashcards.generate({
  content: "需要学习的内容",
  title: "资料",
});

// 生成后直接保存，跳过用户预览
const result = await context.flashcards.generateAndSave({
  content: "需要学习的内容",
  title: "资料",
  deckId: deck.id,
});
// result.cards：保存成功的闪卡
// result.failed：保存失败的项，{ index, message }
```

- `generate` 返回的草稿和 `createCard` 的参数结构相同，可以直接传给 `createCard`。
- `generateAndSave` 会绕过用户预览直接写入，只在用户明确要求时使用。
- `generateAndSave` 逐张保存，不是一个整体事务：部分成功、部分失败都有可能。**不要对整个调用重试**，否则已成功的闪卡会重复创建。需要精确重试时，用 `generate` 拿到草稿，再逐张 `createCard`。
- 取消或切换资料库会阻止后续写入，但已经写入的闪卡不会回滚。
- 用户没有为「闪卡制作」分配模型、未授权、额度不足或内容为空时，调用会明确失败。

## 适用范围

闪卡接口只在插件运行时中可用，编辑器块的渲染组件、博客中都不能使用。

资料来自用户的卡片或文章时，读取正文的写法见[正文](document-body.md#读写正文)。
