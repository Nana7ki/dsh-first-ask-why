# dsh-first-ask-why

## 🐟 给大肥鱼的 10 秒自检卡

- 在当前本地工作区记住为什么做、拿来干嘛、哪些边界不能碰。
- 只注册一个工具 `first_ask_why`。用 `set` 立卡，`show` 查看，`clear` 清卡。
- 卡片保存在工作区的 `.first-ask-why.json`，同一目录里的会话共享一张卡。
- 没立卡时不注入提醒。有卡时每轮最多注入 320 个字符，工具定义另占上下文。
- 提醒能帮你回看目标，不能强制阻止操作。换任务前先看旧卡，收工后及时清卡。
- 无额外运行依赖。需要 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 和明确的本地工作区。

## 安装或升级到 0.1.1

**0.1.0 可能显示安装成功，重启后却找不到工具。** 修复版会自动挂载。请从下方 GitHub 地址安装，旧版下载包仍是 0.1.0。

1. 桌面端先在应用菜单的[管理 dsh 命令](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/apps/desktop/README.zh.md)中安装桌面版自带命令，完全退出应用，再开新终端。独立安装的 npm 命令不能管理 `desktop`。
2. 已装旧版时，先按下文[卸载](#卸载)移除旧包，**升级时保留卡片**。曾经手工挂载过的用户还需按下文处理旧配置。首次安装可直接跳到下一步。
3. 按自己使用的配置运行一行。

```sh
# 桌面端
dsh plugin --profile desktop add github:Nana7ki/dsh-first-ask-why
# 网页端
dsh plugin --profile web add github:Nana7ki/dsh-first-ask-why
# 无界面模式
dsh plugin --profile headless add github:Nana7ki/dsh-first-ask-why
```

重启对应的 DSH，在本地工作区新开会话，发一句话验货。

> 请实际调用 `first_ask_why`，把 `action` 设为 `show`，告诉我工具返回了什么。

能读出原卡或收到「当前工作区还没有可用的 WHY 锚点」就说明挂载成功。若提示找不到工具，先确认安装和启动用的是同一个 profile。

### 只给手工挂载过的用户

先备份自己的 `cordis.patch.yml`。删除旧 `insert` 列表中手工添加的那一项 `name: dsh-first-ask-why`，保留其他插件。若该列表只剩这一项，移除对应的空 `insert` 块。若曾用 `--patch` 单独加载本插件，也请停用那条挂载。重复插入，尤其是用了不同的 ID，可能触发 `already registered`。

如果原来改过卡片文件名或顺序，把原值保留在同一 profile 的配置覆盖项里。以下示例使用默认值，普通安装无需添加。

```yaml
- id: dsh-first-ask-why
  config:
    filename: .first-ask-why.json
    order: 75
```

## 怎么用

> 开工前先用 `first_ask_why` 立卡。这次只修登录按钮报错，明天要给同事演示，别动其他页面。

`set` 必填 `why`（动机）和 `use`（用途），`dont`（红线）选填。每项最多 80 个字符。切换本地工作区后，工具和提醒一起跟随当前目录。读到损坏的 JSON 时会跳过提醒，请先备份再检查原文件。卡片是明文，请勿写入密钥或口令。

> 做完了。请调用 `first_ask_why` 的 `clear`，清掉当前工作区的卡片。

## 卸载

退出对应的 DSH，再运行下面的命令。网页端把 `desktop` 换成 `web`，无界面模式换成 `headless`。

```sh
dsh plugin --profile desktop remove dsh-first-ask-why
```

卸载只移除插件。若要同时清理卡片，请在卸载前逐个进入工作区调用 `clear`，或在卸载后自行核对并删除相应的卡片文件。

[更新记录](CHANGELOG.md) · [反馈问题](https://github.com/Nana7ki/dsh-first-ask-why/issues) · [MIT 许可证](LICENSE)
