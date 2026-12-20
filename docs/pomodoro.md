# 番茄专注

使用本页任何接口，包括免授权的 `pomodoro.start` 和 `pomodoro.open`，都要将 `targets` 中的桌面最低版本设为 `0.78.0` 或更高，Android 和 iOS 设为 `0.13.0` 或更高。模板会检查构建结果中的动作名。动态拼接动作名时也要声明最低版本。运行时可通过 `context.pomodoro?.capabilities.available` 判断当前宿主是否提供番茄专注。这个值只表示宿主支持，读取和控制仍需相应授权。

想给插件页面加一个「开始专注」按钮，可以直接打开 Tau 的预设选择界面。用户选中预设后，Tau 负责计时、提醒和记账。这个按钮不需要声明番茄权限，插件也拿不到用户选中的预设。

```tsx
import type { PluginPageProps } from "@tau/plugins";
import { Button } from "@tau/ui";

export function StartFocus({ context }: PluginPageProps) {
  return (
    <Button onClick={() => void context.app.run("pomodoro.start", {})}>
      开始专注
    </Button>
  );
}
```

这类宿主动作只能在用户点击或按键后调用。用 `context.app.run("pomodoro.open", { view: "history" })` 查看历史。可选的 `view` 有 `focus`、`history`、`mini`、`immersive`，桌面端的专注和历史在同一页。打开小窗或沉浸窗之前，先查看 `context.pomodoro.capabilities.mini` 或 `immersive`。

## 自己画一个计时面板

将下面的字段并入 manifest，按实际支持的平台保留 targets。只显示倒计时可以只申请 `pomodoro-timer:read`。

```json
{
  "targets": {
    "desktop": { "minAppVersion": "0.78.0" },
    "android": { "minAppVersion": "0.13.0" },
    "ios": { "minAppVersion": "0.13.0" }
  },
  "permissions": [
    "pomodoro-timer:read",
    "pomodoro-timer:write",
    "pomodoro-presets:read"
  ]
}
```

在[插件页面](pages.md)中调用 `usePomodoroTimer()`。第一次显示时，Hook 只查询读权限。用户允许后，Hook 自动订阅计时并每秒更新剩余或已用时间。用户撤销权限后，Hook 清空快照，重新获准后自动读取。

```tsx
import { useState } from "react";
import {
  PluginConflictError,
  PluginPomodoroError,
  usePomodoroTimer,
  type PluginPageProps,
  type PluginPomodoroPreset,
} from "@tau/plugins";
import { Button } from "@tau/ui";

export function FocusPanel({ context }: PluginPageProps) {
  const { timer, presets } = context.pomodoro;
  const { current, permission, error } = usePomodoroTimer();
  const [list, setList] = useState<PluginPomodoroPreset[]>();
  const [message, setMessage] = useState("");

  async function run(action: () => Promise<unknown>) {
    setMessage("");
    try {
      await action();
    } catch (cause) {
      if (context.signal.aborted) return;
      if (cause instanceof PluginConflictError) {
        setList(undefined);
        setMessage("计时或预设已变化，请按最新状态重新操作。");
      } else if (cause instanceof PluginPomodoroError && cause.code === "committed") {
        setList(undefined);
        setMessage("操作已生效，请重新加载，勿重复提交。");
      } else setMessage(String(cause));
    }
  }

  async function load() {
    const result = await presets.list({ archived: false });
    if (!context.signal.aborted) setList(result.items);
  }

  return (
    <section>
      {message && <p role="alert">{message}</p>}
      {error != null && <p role="alert">{String(error)}</p>}
      {permission === "prompt" && (
        <Button onClick={() => void run(() => context.permissions.request(["pomodoro-timer:read"]))}>
          允许读取计时
        </Button>
      )}
      {permission === "denied" && <p>请在插件详情中允许读取计时。</p>}
      {current === null && <Button onClick={() => void run(load)}>加载预设</Button>}
      {current === null && list?.length === 0 && <p>请先在 Tau 中创建番茄预设。</p>}
      {current === null && list?.map(preset => (
        <Button key={preset.id} onClick={() => void run(() => timer.start(preset))}>
          {preset.name}
        </Button>
      ))}
      {current && (
        <>
          <p>{current.remainingMs === null
            ? "已用 " + Math.floor(current.elapsedMs / 1000)
            : "剩余 " + Math.ceil(current.remainingMs / 1000)} 秒</p>
          {current.state === "running" && <Button onClick={() => void run(() => timer.pause(current))}>暂停</Button>}
          {current.state === "paused" && <Button onClick={() => void run(() => timer.resume(current))}>继续</Button>}
          {current.state === "waiting" && <Button onClick={() => void run(() => timer.advance(current))}>进入下一阶段</Button>}
          <Button onClick={() => void run(() => timer.stop(current))}>结束</Button>
        </>
      )}
    </section>
  );
}
```

### 读取和控制计时

- `current === undefined` 表示还没有可用快照。查看 `permission` 可以区分查询中（`undefined`）、等待询问（`prompt`）、拒绝（`denied`）和已授权（`granted`）。读取失败时查看 `error`。只有 `current === null` 表示已确认空闲。
- `phase` 区分专注、休息和长休息，取值为 `focus`、`break` 和 `long-break`。轮次从 1 开始。等待确认时 `state` 是 `waiting`，`nextPhase` 给出待开始的阶段。到点由 Tau 结算。
- 开始时传入预设。控制时直接传入当前快照，或者上一次操作返回的计时身份，例如 `const paused = await timer.pause(current)`，下次点击时可调用 `await timer.resume(paused)`。阶段切换、暂停、继续和改绑都会让旧版本失效。遇到 `PluginConflictError` 时根据最新状态让用户重新选择，避免将旧操作重试到新一轮。
- `skipBreak(current)` 跳过休息或待开始的休息，跳过长休息会结束整组并返回 `null`。`stop(current)` 结束整组，可能返回 `saved`、`discarded`、`noFocus` 或 `cancelled`。未满五分钟手动结束时由 Tau 询问是否放弃。确认期间即使超过五分钟，只要仍是同一计时版本，确认放弃就不记账。休息和等待不增加记录。
- `timer.get({ includePreset: true })` 另需预设读权限。需要查看关联时传 `includeTarget: true`。通过 `context.app.pick` 取得用户亲选的待办或日程，或使用已获相应读取权限的引用。只支持独立待办和真实日程。调用 `timer.start(preset, { target })` 或 `timer.setTarget(current, target)` 进行关联，传 `null` 可解除当前关联。标题用 `context.app.describe` 获取。

在 React 页面外，单次读取用 `timer.get()`，持续监听用 `timer.subscribe`。订阅会报告初始权限和后续变化，不会弹窗。获准后首次回调给出当前快照，之后在状态变化时刷新。`audio.subscribe` 支持相同的权限和错误回调。

```ts
import type { PluginContext } from "@tau/plugins";

export function watchTimer(context: PluginContext) {
  return context.pomodoro.timer.subscribe(
    current => console.log(current?.phase ?? "空闲"),
    {
      onPermissionChange: state => console.log("计时读取权限", state),
      onError: error => console.error(error),
    }
  );
}
```

不用时调用返回值的 `dispose()`。插件停用会释放订阅，正在进行的计时继续。

## 按需申请权限

写入前未获授权会抛出 `PluginPermissionError`。写入已经提交、返回最新身份前授权发生变化时，SDK 会抛出 `PluginPomodoroError`，其 `code` 为 `committed`。此时不要重试写入，获得读取权限后重新查询。无需返回对象身份的操作仍会返回原有结果。

计时、预设、统计、记录和声音接口都在 `context.pomodoro` 下。查看[授权与撤销](permissions.md)了解拒绝和后台无法询问时的处理方式。

| 权限 | 允许调用 |
| --- | --- |
| `pomodoro-timer:read` | `timer.get`、`timer.subscribe` |
| `pomodoro-timer:write` | 开始、暂停、继续、结束、跳过休息、进入下一阶段、改绑。可以控制用户手动启动的计时。直接开始还需读取预设 |
| `pomodoro-presets:read` | `presets.list`、`presets.get` |
| `pomodoro-presets:write` | `presets.create`、`update`、`setArchived`、`reorder` |
| `pomodoro-presets:delete` | `presets.delete`，限没有历史记录的已归档预设 |
| `pomodoro-stats:read` | `stats.today`、`stats.summary`、`stats.daily`，只返回次数与时长 |
| `pomodoro-sessions:read` | `sessions.get`、`query`、`summary`。读取备注还需 `calendar:read` |
| `pomodoro-sessions:write` | `sessions.updateDuration`，同步调整结束时间和日历时段 |
| `pomodoro-sessions:delete` | `sessions.delete`，移除这一轮和它产生的专注日历时段 |
| `pomodoro-audio:read` | `audio.get`、`audio.subscribe` |
| `pomodoro-audio:write` | `audio.update`、`audio.previewCue` |

## 管理预设、账本和声音

预设包含 `name`、`mode`、`durationMin`、`rounds`、`breakMin`、`longBreakMin` 和 `autoAdvance`。正计时 `countup` 只有一轮。倒计时 `countdown` 可配置循环，最后长休息为 0 时直接结束。修改预设不会改变正在运行的循环。在用预设无法归档。`setArchived(preset, false)` 可以恢复已归档的预设。

修改或删除时直接传入读到的对象或上次写入的结果。例如 `const updated = await presets.update(preset, { durationMin: 45 })`，接着可以调用 `await presets.setArchived(updated, true)`。恢复时使用 `setArchived` 最新的返回值。预设和历史记录的身份不能混用。

排序时用 `const list = await presets.list({ archived: false })` 读取完整列表，调整 `list.items` 的顺序，再调用 `await presets.reorder(list)`。列表中的预设和顺序版本必须来自同一次读取。

- 读取本机今天的专注次数和时长用 `const { count, focusMs } = await stats.today()`，按记录结束时间归入本地自然日。每日统计用 `stats.daily({ fromDay, toDay })`，日期为本地 YYYY-MM-DD，包含起始日，不含结束日，每次最多 366 天。累计统计用 `stats.summary({ all: true })`。
- 明细查询用 `sessions.query({ from, to, limit, cursor })`，时间为 Unix 毫秒，包含起点，不含终点。默认按结束时间，按开始时间查用 `basis: "start"`。沿用同一筛选条件传回 `nextCursor`，每页最多 100 条。按预设、循环、目标、状态过滤分别用 `presetId`、`cycleId`、`target`、`status`。`sessions.summary` 支持同一组过滤条件，`groupBy` 可选 `day`、`hour`、`preset`。按待办来源日程汇总时，获准读取待办后也会合并该待办的专注，重复关联只算一次。
- 修正时长用 `sessions.updateDuration(record, focusMs)`，专注毫秒数不含暂停。缩短跨天记录后，`sessions.listNotes(id)` 仍能找到撤下时段的备注，`hidden` 标识是否撤下。`sessions.readNote(id, noteId)` 读取 Markdown。调用 `sessions.delete(record)` 删除带备注记录时需用户确认，遇到其他日历关联时请用户在 Tau 内处理。用户可在插件详情页恢复七天内删除的记录和预设。删除预设后，列表里看不到它，也不能用它开始新计时。另一台设备已经开始的专注仍可正常保存。恢复的预设保持归档状态。
- `audio.update({ cue: { volume: 50 } })` 调整本机提示音。音量为 0 到 100，声音设为 `null` 可关闭。试听必须由用户点击或按键触发。只有 `capabilities.backgroundAudio` 为真时才能设置 `background`。
- `context.events.on` 支持 `pomodoro-preset`、`pomodoro-session` 各自的 `.created`、`.updated`、`.deleted` 事件。用完整事件名订阅，收到后按 ID 读取。每轮有效专注单独记账。同步回放也会触发刷新，发送通知等一次性动作应跳过 `origin.kind === "sync"`。事件不提供离线补发保证。

只有预设与已保存记录随资料库同步。正在运行的计时和声音设置留在本机，手机进程被系统回收后不会恢复活动计时。
