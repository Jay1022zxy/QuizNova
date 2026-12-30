<div align="center">
  <img src="public/icons/icon-192.png" width="108" height="108" alt="题境应用图标" />
  <h1>题境</h1>
  <p>把自己的 PDF 和 Word 题库带到手机上。</p>
  <p>
    <a href="https://github.com/Jay1022zxy/QuizNova/releases/latest"><strong>下载 Android APK</strong></a>
    · <a href="#开始练习">开始练习</a>
    · <a href="#题库格式">题库格式</a>
  </p>
</div>

---

## 开始练习

1. 从 [Releases](https://github.com/Jay1022zxy/QuizNova/releases/latest) 下载 APK 并安装。打开首页即可试做内置的数字逻辑题。
2. 点「导入」选择带文字层的 PDF、Word（`.docx`）或题境题库。用「校对筛选」查看缺答案、内容待补全和疑似重复的题，再保存题库。
3. 在题库里按章节和题型选范围，可同时勾选「只刷未做」。随机练习和抽题练习可以选择是否打乱选项顺序。薄弱题练习按每道题的历史正确率筛选，默认选中 80%。20%、40%、60%、80%、85%、90%、95% 各档包含等于该正确率的题，100% 档只选曾经答错过的题。未判分的作答不计入统计，未做过的题不参与筛选。退出后从首页或题库详情续做。

| 做题时 | 复习时 |
| --- | --- |
| 答对自动跳题，答错留在本题。「设置」可关闭自动跳题，或设为 0–1000 毫秒延迟。 | 错题本按题库整理，可单刷某个题库或合并练习。点星标可以收藏。 |
| 左右滑动可换题，点「题目总览」按题号跳转。 | 查看累计作答、正确率和近七天记录。正确率按已判分的作答计算。 |
| 提交后可查看原题解析、补写解析或记录笔记。填好 DeepSeek Key 后，点「AI 解析」可查看讲解和费用估算。 | 在「设置 → 外观」切换浅色、深色或跟随系统，选择松绿、亮紫、海蓝、珊瑚、琥珀或玫瑰，调整题目字体和字号。 |
| 点「编辑本题」更正题干、选项、答案或解析，保存后继续当前题。 | 点「本题重做」重新作答。每次提交计入统计，本轮进度按题目计。 |
| 在题目列表搜索题干、选项和解析，可编辑题目或从这道题开始练习。 | 答题时点「拿不准」，到首页的「待巩固」集中重刷。 |

「模拟考试」可指定单选、多选和判断题的数量及限时。切换页面后计时继续，交卷或到时后可看成绩和答卷。

答题页顶部可切换「答题 / 背题」，保留当前题和作答草稿。背题时可直接查看答案和解析，也可以隐藏答案自测。翻阅不计入作答统计。

英文题干和选项可以在答题页点选翻译。安卓版通过 Google Translate 的 [设备端翻译模型](https://developers.google.com/ml-kit/language/translation) 生成译文，首次下载语言包后可离线使用。网页版使用浏览器支持的本地翻译功能。

DeepSeek 根据题干、选项和题库参考答案生成解析。题库缺少答案时，由 DeepSeek 自行作答。生成的讲解自动保存到当前题目，原来的讲解和个人笔记会保留。保存后的解析随题库文件导出。

在答题页点「题目总览」可跳题，也可查看当前练习的进度、作答数和正确率。手机端的设置在底部导航栏。

在「学习统计」和「答题记录」右上角可切换全部题库或单个题库。练习概况、待复习错题、趋势图和作答明细都按所选范围统计。选中某一天或某个月后切换题库，可对照同一时段的记录。

「所有」从首次作答起按月展示，连续没有作答的月份合并显示。切换到周、月或年后，可用左右箭头翻页，或点日期跳转。点柱形或日历中的日期筛选明细，展开记录可对照自己的答案和当前参考答案。重做按次统计，未判分的作答不计入正确率。

更新公告在进入首页时显示。点「我知道了」后，本版本不再自动弹出。可随时在「设置 → 关于题境 → 当前版本更新公告」中查看。

题境每次冷启动时自动检查一次 GitHub 最新正式版。从后台返回、切换页面或恢复网络时不会重复检查。发现新版本后，首页会显示发布说明，点「前往下载」可打开对应的 GitHub 发布页。「不再提醒」只忽略该版本，后续新版本仍会提示。也可以在「设置 → 关于题境」中手动检查，包括已忽略的版本。离线时可以照常练习。

「设置 → 答题」中的「切题滑动动画」控制换题时的左右过渡。每题作答后显示个人作答次数和正确率，所有正确率均保留一位小数。错题本、收藏夹和待巩固中的题目按题库收起，点题库名称展开。

首页汇总在题境内使用 DeepSeek 导入题库和生成解析的估算费用。API 导入预览也显示当前文件的调用费用。金额按接口返回的用量估算，以 DeepSeek 账单为准。

在题库详情可以重命名题库。长按题目可批量修改章节和题型，或删除所选题目。

## 分享和备份

在题库详情点「导出」，可以保存文件或通过安卓系统分享。收到文件后，在题境中点「导入」并选择该 JSON 文件。导入、导出和日常练习可离线完成。

| 导出方式 | 文件内容 |
| --- | --- |
| **空白题库** | 题目、选项、答案和题库解析，适合分享给同学从头练习。 |
| **题库与练习记录** | 题库和本库的续做位置、作答记录、错题、收藏、草稿及笔记，适合备份和换设备。 |

在「我的题库」长按题库可进入多选，一次导出或删除选中的题库。点「全量备份」可导出全部题库和学习数据。在另一台设备选择「导入」，打开导出的文件即可恢复。

## 题库格式

每道题用数字编号，选项用字母标记。章节可另起一行写「第一章 章名」或「Unit 1」。答案和解析可以跟在每道题后面，也可以在文末按题号列在「参考答案」或「答案与解析」下。各题型重新编号时，答案区也保留对应的题型标题。

```text
一、单选题
1. 二输入与门何时输出 1？
A. 两个输入都为 0
B. 两个输入都为 1
答案：B
解析：只有两个输入同时为 1 时，与门才输出 1。
```

**导入范围**　扫描件可先用 OCR 转出文字层。旧版 `.doc` 可在 Word 中另存为 `.docx`。图表、复杂公式和多栏排版适合在预览里校对。

**解析方式**　默认在设备上解析。选择 DeepSeek API 时，题境用你填写的 Key 将提取的文字直接发送给 DeepSeek，费用计入该账号。题库与练习记录保存在本机。[DeepSeek API 文档](https://api-docs.deepseek.com/)

## 本地开发

Web 版支持通过 HTTPS 部署为 PWA，首次在线打开后可离线使用。本地开发需要 Node.js 22.12 或更高版本。

```sh
npm ci
npm run dev
```

运行测试和生产构建。

```sh
npm test
npm run build
```

使用 JDK 21 和 Android SDK 36 构建 Android 调试包。

```powershell
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

### 正式版签名

正式版使用固定的 `tijing` 签名。后续发布沿用同一个密钥库和应用包名，并递增 `versionCode`。密钥库保存在仓库外并单独备份。

首次创建签名时，在存放密钥库的目录运行以下命令。

```powershell
keytool -genkeypair -v -keystore tijing-release.p12 -storetype PKCS12 -alias tijing -keyalg RSA -keysize 3072 -validity 10950
```

构建正式版前，在当前终端设置 `TIJING_KEYSTORE`（密钥库的绝对路径）和 `TIJING_KEYSTORE_PASSWORD`，然后运行 `npm run android:sync`，进入 `android` 目录运行 `gradlew assembleRelease`。签名包位于 `android/app/build/outputs/apk/release/app-release.apk`。

也可手动运行 GitHub Actions 的「题境 Android」工作流并勾选「构建供本地签名的正式版」。下载 `tijing-release-build` 后，用固定密钥在本机签署 `tijing-release-unsigned.apk`，验证签名，再将签名后的 APK 上传到 Release。

构建 ARM64 版时，再勾选「正式版仅包含 ARM64」，或在本地运行 `gradlew assembleRelease -PtijingArm64=true`。ARM64 安装包适用于支持 `arm64-v8a` 的 Android 设备，并保留离线翻译。

从旧的调试签名版换到正式版时，在旧版中将题库逐个导出为「题库与练习记录」备份。卸载旧版、安装正式版后，再导入备份。同一正式签名的后续版本可以直接覆盖安装。

## iOS（停止维护）

iOS 版支持 iOS 16.4 及以上版本。可从「文件」导入带文字层的 PDF、Word（`.docx`）、题境题库和全量备份。导出时点「导出文件」，在系统分享面板中选择「存储到文件」，也可通过隔空投送等方式发送。iOS 版暂未提供离线翻译。

在装有 Xcode 的 Mac 上运行：

```sh
npm ci
npm run ios:sync
open ios/App/App.xcodeproj
```

选中 `App` scheme 并运行到 iPhone 模拟器。也可以手动运行 GitHub Actions 的「题境 iOS」工作流，构建 `tijing-ios-simulator` 产物。

发布到 TestFlight 时，在 App Store Connect 创建对应的 App 记录，在 Xcode 的 Signing & Capabilities 为 App 选择 Apple Developer 团队。选择通用 iOS 真机目标后运行 Product → Archive，再在 Organizer 中将构建上传到 App Store Connect，处理完成后即可在 TestFlight 中分发给测试人员。

## 参考

- 导入预览和本地题库管理。[拾题 PickQ](https://github.com/Nauv357/pickq)
- 文本型 PDF 的题目与答案提取。[pdf-quiz-practice](https://github.com/ayozoo/pdf-quiz-practice)
- 续做和错题练习。[QQuiz](https://github.com/handsomezhuzhu/QQuiz)
- 浏览器内解析和判分。[OpenAssess](https://github.com/collinsherriff/openassess)
