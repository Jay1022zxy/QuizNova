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
2. 点「导入」选择带文字层的 PDF、Word（`.docx`）或题境题库。在预览里校对题干、选项、答案和解析，再保存题库。
3. 选顺序、随机或指定题数的抽题练习。退出后，从首页或题库详情继续上次进度。

| 做题时 | 复习时 |
| --- | --- |
| 单选、判断题点选后判分，多选题提交后判分，填空和简答题可对照答案自评。 | 答错的题进入错题本，答对后移出。点星标可以收藏题目。 |
| 提交后查看原题解析，也可以手填解析或补充笔记。 | 查看累计作答、正确率和近七天记录。正确率按已判分的作答计算。 |
| 点「编辑本题」更正题干、选项、答案或解析，保存后继续当前题。 | 点「本题重做」重新作答。每次提交计入统计，本轮进度按题目计。 |

## 分享和备份

在题库详情点「导出」，可以保存文件或通过安卓系统分享。收到文件后，在题境中点「导入」并选择该 JSON 文件。导入、导出和日常练习可离线完成。

| 导出方式 | 文件内容 |
| --- | --- |
| **空白题库** | 题目、选项、答案和题库解析，适合分享给同学从头练习。 |
| **题库与练习记录** | 题库和本库的续做位置、作答记录、错题、收藏、草稿及笔记，适合备份和换设备。 |

## 题库格式

每道题用数字编号，选项用字母标记。答案和解析可以跟在每道题后面，也可以在文末按题号列在「参考答案」或「答案与解析」下。各题型重新编号时，答案区也保留对应的题型标题。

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

## 参考

- 导入预览和本地题库管理。[拾题 PickQ](https://github.com/Nauv357/pickq)
- 文本型 PDF 的题目与答案提取。[pdf-quiz-practice](https://github.com/ayozoo/pdf-quiz-practice)
- 续做和错题练习。[QQuiz](https://github.com/handsomezhuzhu/QQuiz)
- 浏览器内解析和判分。[OpenAssess](https://github.com/collinsherriff/openassess)
