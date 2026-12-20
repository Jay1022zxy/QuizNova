# 题境

把 PDF 或 Word 中的题目导入手机，随时开始练习。题库、进度、收藏、错题和解析存放在当前设备，无需注册。

## 使用

- 首页可以直接试做内置的数字逻辑题，也可以从上次的位置继续。
- 点「导入题库」选择 PDF 或 Word 文件。保存前可检查、修改或补录题干、选项、答案与解析。
- 顺序练习按原题序出题。随机练习打乱全库。抽题练习随机抽取指定数量的题目，同一轮内均不重复。
- 单选和判断题在点选后判分，多选题在提交后判分。填空和简答题可对照参考答案自评。提交后自动显示题目解析，也可以手填或补充笔记。
- 答错的题自动进入错题本，再次答对后移出。练习时点星标可以收藏当前题。
- 首页和「学习统计」显示正确率和近七天的作答情况。正确率按已判分的作答计算，同一道题的多次作答分别计数。

## 分享题库

打开题库详情，点「导出」。安卓可通过系统菜单发送文件，也可用文件选择器保存到本机或可用的 U 盘。收到文件的人在题境中点「导入」，打开这个 JSON 文件即可。导入和导出都可离线完成。

- **空白题库**保留题目、选项、答案和题库解析，导入后从头练习。
- **题库与练习记录**还会带上本题库的作答记录、顺序／随机／抽题的续做位置、错题、收藏和练习时补写的解析及笔记。使用题境 0.2.0 或更新版本导入，练习记录会随新题库恢复。

## 题库排版

按题号分题，用字母标记选项。

```text
一、单选题
1. 二输入与门何时输出 1？
A. 两个输入都为 0
B. 两个输入都为 1
答案：B
解析：只有两个输入同时为 1 时，与门才输出 1。
```

答案和解析也可以按题号集中放在文末，以「参考答案」或「答案与解析」另起一行。不同题型各自从 1 编号时，请在答案区沿用对应的题型标题。

带 Unit 标签的题目、前置零编号，以及省略冒号的「答案」「解析」「讲解」标签也可以导入。

### 导入范围

PDF 需带文字层，扫描件可先用 OCR 转出文字层。Word 支持 `.docx`，旧版 `.doc` 可以在 Word 另存后导入。依赖原图表、复杂公式或多栏排版的题目需要在预览中校对并补录。

### DeepSeek API

导入页可选择「本地解析」或「DeepSeek API」。API 模式使用你填写的 Key，将从 PDF 或 Word 提取出的文字直接发给 DeepSeek 整理，费用按你的账号结算。Key 在本次打开应用期间可重复使用。解析后请在预览确认题目、答案和解析。[DeepSeek API 文档](https://api-docs.deepseek.com/)

## 安装与运行

Android 安装包在 [GitHub Actions](https://github.com/Jay1022zxy/QuizNova/actions/workflows/android.yml)。进入成功的构建，下载「题境-Android」并解压，打开其中的 APK 安装。安装包是供试用的调试构建。

Web 版部署到 HTTPS 后，可用支持 PWA 的浏览器安装到主屏幕。首次在线打开后可离线刷题和导入。浏览器、Android 应用和不同设备分别保存各自的数据。

本地开发使用 Node.js 22.12 或更高版本。

```sh
npm ci
npm run dev
```

运行解析测试和生产构建。

```sh
npm test
npm run build
```

Android 本地构建需要 JDK 21 和 Android SDK 36。更新项目资源后可从 Android Studio 构建。Windows 命令如下。

```powershell
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

## 参考

- 导入预览和本地题库管理。[拾题 PickQ](https://github.com/Nauv357/pickq)
- 文本型 PDF 的题目与答案提取。[pdf-quiz-practice](https://github.com/ayozoo/pdf-quiz-practice)
- 续做和错题练习。[QQuiz](https://github.com/handsomezhuzhu/QQuiz)
- 浏览器内解析和判分。[OpenAssess](https://github.com/collinsherriff/openassess)
