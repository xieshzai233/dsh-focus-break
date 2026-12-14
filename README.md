# DSH Focus Break

面向 DSH 桌面端的「赛博摸鱼 / 自动休息」插件：让 AI 跑任务时自动切出去放松，需要接管或任务完成后再自动把 DSH 窗口拉回前台。

## 工作流程

1. **Agent 开始干活**：自动打开设定的休息网页（默认打开抖音）进入放松模式；
2. **触发动作审批**：若 DSH 弹出审批请求，自动取消尚未打开的休息网页，避免错过确认；
3. **任务结束或等待审批**：自动还原并激活已有的 DSH 窗口，拉回工作台。

## 环境要求

- **操作系统**：Windows（窗口还原与前台激活基于 PowerShell 实现）
- **客户端**：DSH Desktop

## 安装

```powershell
dsh plugin --profile desktop add github:xieshzai233/dsh-focus-break
```

## 自定义休息网页

在 DSH 打开 **插件 → DSH Focus Break → 配置 → 休息网页**，填写网址后点击「保存网址」。下次打开休息网页时将直接使用新地址，无需重启。点击「清除覆盖」可回到旧版自定义地址（如果有）或恢复默认抖音地址。

> DSH Web 同样提供该配置页，支持同步配置。

## License

[MIT License](./LICENSE)
