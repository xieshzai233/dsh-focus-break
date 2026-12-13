# DSH Focus Break

DeepSeek Harness（DSH）Desktop 的 Windows 插件。不是独立桌面软件，不安装系统服务，不改 DSH 本体，也不会代点授权。

- 任意 Agent 开始工作，同一轮只打开一次休息网页。默认延迟 1.8 秒，短任务不会弹网页。并行会话全部停止后才因「任务结束」切回 DSH。
- DSH 发出动作审批请求时，取消尚未打开的休息网页，并优先请求恢复 DSH 窗口。默认等 200 毫秒，以跳过瞬间就自动解决的请求。审批处理后，本轮不会再抢回浏览器。
- 工作结束或待审批：尝试还原并激活已有的 DSH 窗口；不关浏览器、不按键、不自动点击批准。Windows 如果拒绝把键盘焦点转交给后台程序，插件会闪烁 DSH 任务栏图标提醒，不能保证每次强制抢到焦点。

## 安装

适用目标：使用官方 DSH Bundle 插件体系的 **Windows 版 DSH Desktop**。只把 DSH 跑在终端或普通浏览器里不会得到原生 DSH 窗口。项目以 DSH 0.2.2-rc.5 的事件接口为基线；其他版本和桌面壳需要实测。

1. 将 `dsh-focus-break-0.2.0.tgz` 放到 Windows 本机。打开 DSH Desktop 的「插件 / 管理插件」，选择「添加插件」，输入 tar.gz 包的**绝对路径**（例：`C:\Users\you\Downloads\dsh-focus-break-0.2.0.tgz`）。
2. 安装后重启 DSH Desktop；确认插件已启用。新版界面保存网址无需重启。
3. 如果使用命令行，先启动过 DSH Desktop 一次，再完全退出它。已安装官方 `dsh` 命令的情况下执行：
   ```powershell
   dsh plugin --profile desktop add "C:\Users\you\Downloads\dsh-focus-break-0.2.0.tgz"
   ```
   如果使用第三方 Desktop 壳，优先用其「插件」界面，避免装到不同的 profile。

## 换成其他网页

在 DSH 打开 **插件 → DSH Focus Break → 配置 → 休息网页**，填网址后点「保存网址」。下次打开休息网页时直接用新地址，不用重启。点「清除覆盖」回到旧版自定义地址（如果有）或默认抖音。

DSH Web 也提供同一配置页；配置按当前 DSH profile 保存。自动打开浏览器和窗口切换在运行 DSH 宿主的 Windows 上发生，浏览器页面不获取系统权限。若没有 DSH Desktop 窗口，不会把普通 Chrome/Edge 窗口当作 DSH 窗口拉回。

### 高级选项与旧版配置文件

在资源管理器输入 `%LOCALAPPDATA%\DshFocusBreak`。目录不存在可新建，创建 `config.json`，例如：

```json
{
  "url": "https://www.bilibili.com/",
  "startDelayMs": 1800
}
```

只填你想改的设置；没有配置文件就使用抖音。也可以把项目的 `config.example.json` 复制成 `config.json` 再改。网页仅允许 HTTP/HTTPS，不支持带用户名密码的地址，插件不会把对话、工具参数或审批原因传给网页。

| 字段 | 说明 |
| --- | --- |
| `enabled` | 默认 `true`；改为 `false` 并重启可暂停插件 |
| `url` | 默认 `https://www.douyin.com/`，交给 Windows 默认浏览器打开 |
| `startDelayMs` | 0–60000；默认 1800 |
| `approvalDelayMs` | 0–3000；默认 200 |
| `focusOnCompletion` | 默认 `true`；关闭只影响完成事件，审批仍提醒 |
| `processNames` | 精确的 Windows 进程名列表。若返回不了 DSH，查看「任务管理器 → 详细信息」；填 DSH 窗口所属的 exe 名（可带或不带 `.exe`），不要填 Chrome、Edge、PowerShell 或终端 |

如需重定位配置，可在启动 DSH 的环境设置 `DSH_FOCUS_BREAK_CONFIG` 为配置文件绝对路径。无效配置会停用插件，不会误开网页。

## Windows 验收顺序

1. 在 DSH 发起一项已授权、会工作数秒的普通任务，确认默认浏览器打开配置页。
2. 让任务完成，确认 DSH 恢复到前面；若系统禁止切焦点，则确认任务栏图标闪烁。
3. 在一个测试任务中触发 DSH 本来就会询问的审批。确认 DSH 恢复或闪烁；插件不会审批，你可手动拒绝继续。
4. 并行跑两项：网页只开一次，第一个结束时不切回，全部结束才切回。两次之间不需要关闭网页。
5. 如果机器的应用控制策略禁止 PowerShell 脚本或动态加载 Windows API，插件不能执行相应操作；不要为它关闭系统安全策略。

卸载：在 Desktop「插件」里移除，或完全退出 Desktop 后运行 `dsh plugin --profile desktop remove dsh-focus-break`。配置文件可自行删除。

## 开发

`npm test` 运行状态机、配置安全、DSH 事件绑定和 Windows 命令参数测试；`npm pack` 生成可装进 DSH 的包。没有第三方运行依赖，没有 npm 安装脚本。Windows 系统脚本无常驻服务。

事件依据：[DSH Agent lifecycle](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/core.md#agentstatus--emit)、[DSH approval](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/approval.md)、[DSH Bundle packaging](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.md)、[Windows foreground activation](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setforegroundwindow)。

配置页依据：[DSH live configuration forms](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/adding-a-settings-card.md)。
