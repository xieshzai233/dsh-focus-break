# DSH Focus Break

DSH的桌面端插件

- 任意 Agent 开始工作，自动打开网页(默认抖音)开始放松模式；
- DSH 发出动作审批请求时，取消尚未打开的休息网页；
- 工作结束或待审批：尝试还原并激活已有的 DSH 窗口；

## 安装

   ```powershell
   dsh plugin --profile desktop add "git+https://github.com/xieshzai233/dsh-focus-break.git#36fd042b99a78afdc329af3753760d63f62f1fee"
   ```
   
## 换成其他网页

在 DSH 打开 **插件 → DSH Focus Break → 配置 → 休息网页**，填网址后点「保存网址」。下次打开休息网页时直接用新地址，不用重启。点「清除覆盖」回到旧版自定义地址（如果有）或默认抖音

DSH Web 也提供同一配置页