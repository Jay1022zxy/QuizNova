<div align="center">
  <img src="public/icons/icon-192.png" width="108" height="108" alt="题境应用图标" />
  <h1>题境 · QuizNova</h1>
  <p><strong>把 PDF 和 Word 讲义变成能在手机上离线练习的题库。</strong></p>
  <p>打乱选项，看看自己记住的是答案还是位置。按正确率筛出薄弱题，再用 AI 解析弄懂错因。</p>
  <p>
    <a href="https://github.com/Jay1022zxy/QuizNova/releases/latest"><strong>下载 Android APK</strong></a>
    · <a href="#核心功能">核心功能</a>
    · <a href="#开始练习">开始练习</a>
    · <a href="#题库格式">题库格式</a>
    · <a href="#分享和备份">分享和备份</a>
  </p>
</div>

## 核心功能

<table>
  <tr>
    <th width="33.33%" align="center"><strong>打乱选项顺序</strong></th>
    <th width="33.33%" align="center"><strong>薄弱题练习</strong></th>
    <th width="33.33%" align="center"><strong>AI 解析</strong></th>
  </tr>
  <tr>
    <td align="center">随机练习和抽题练习都能<strong>打乱选项</strong>，避免只记住答案的位置。含「以上都是」等关联选项的题会保留原序。</td>
    <td align="center">默认重练历史正确率 <strong>≤ 80%</strong> 的题。八档正确率可选，每档独立保存进度。</td>
    <td align="center">配置 DeepSeek API Key 后，一键生成并保存讲解。自动统计用量，<strong>每题约 0.001 元</strong>，首页可查累计费用。</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/shuffle.png" width="100%" alt="抽题练习中已选中打乱选项顺序" /></td>
    <td align="center"><img src="docs/screenshots/weak.png" width="100%" alt="选中正确率不超过 80%，筛出 4 道题" /></td>
    <td align="center"><img src="docs/screenshots/ai.png" width="100%" alt="多选题的 AI 讲解和单题预估费用" /></td>
  </tr>
  <tr>
    <th width="33.33%" align="center"><strong>本地导入</strong></th>
    <th width="33.33%" align="center"><strong>按范围练习</strong></th>
    <th width="33.33%" align="center"><strong>模拟考试</strong></th>
  </tr>
  <tr>
    <td align="center">PDF、Word 的答案集中在文末也能识别。保存前可筛出缺答案、内容不全或疑似重复的题。</td>
    <td align="center">按章节和题型选题，勾选「只刷未做」接着练。时间有限时，可以指定题数随机抽取。</td>
    <td align="center">自定单选、多选、判断题的数量和考试时长。切换页面后继续计时，交卷或到时后查看成绩和答卷。</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/import.png" width="100%" alt="Word 样题的本地解析预览和校对筛选" /></td>
    <td align="center"><img src="docs/screenshots/bank.png" width="100%" alt="题库详情里的题型筛选、只刷未做和练习模式" /></td>
    <td align="center"><img src="docs/screenshots/exam.png" width="100%" alt="设置模拟考试的题型、题量和时长" /></td>
  </tr>
  <tr>
    <th width="33.33%" align="center"><strong>错题与待巩固</strong></th>
    <th width="33.33%" align="center"><strong>答题与背题</strong></th>
    <th width="33.33%" align="center"><strong>学习统计</strong></th>
  </tr>
  <tr>
    <td align="center">错题可以跨题库重练。即使蒙对了，也能点「拿不准」，回到首页的「待巩固」集中复习。</td>
    <td align="center">切换模式时保留当前题和作答草稿。背题时可以看解析，也能隐藏答案自测，翻阅不计入统计。</td>
    <td align="center">按题库查看正确率和近七天的练习趋势。点选日期回看当天的作答，逐题对照自己的答案和参考答案。</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/answer.png" width="100%" alt="标记拿不准后对照错选项、正确答案和解析" /></td>
    <td align="center"><img src="docs/screenshots/memorize.png" width="100%" alt="背题模式下查看正确答案和解析，也可隐藏答案" /></td>
    <td align="center"><img src="docs/screenshots/stats.png" width="100%" alt="累计作答、待复习错题和近七天练习趋势" /></td>
  </tr>
</table>

<sub>截图中的作答记录、AI 讲解和费用为示例数据。点击图片可查看大图。</sub>

### 答题时的辅助功能

- **对照原题选项**。打乱后，解析沿用原题字母，页面会显示新旧选项的对应关系。
- **当场弄懂错因**。答错后停在原题，对照选项和解析，写下笔记，再点「本题重做」。发现题库有误，可以直接「编辑本题」。
- **查看 AI 讲解**。有参考答案时，DeepSeek 会围绕答案讲解；缺少答案时，会自行作答并解释原因。原解析和个人笔记都会保留。
- **点选翻译英文题目**。安卓版首次下载[语言包](https://developers.google.com/ml-kit/language/translation)后，可离线翻译英文题干和选项。

<details>
<summary>薄弱题怎么筛？正确率怎么算？</summary>

薄弱题练习可选 20%、40%、60%、80%、85%、90%、95% 和 100% 八档。前七档包含正确率等于所选值的题。例如，同一道题做了 5 次、答对 4 次，选 80% 就能练到它。选 100% 则会练到所有曾经答错过的题。未做过的题不参与筛选。

正确率只统计已判分的作答。同一道题重做后，每次提交都计入作答记录，本轮练习进度仍按一道题计算。

</details>

## 开始练习

1. [下载并安装 Android 版](https://github.com/Jay1022zxy/QuizNova/releases/latest)，打开首页即可试做内置的「数字逻辑 · 基础练习」。
2. 点「导入」，选择带文字层的 PDF、Word（`.docx`）或题境题库（`.json`）。在预览页用「校对筛选」检查题目，再保存题库。
3. 打开题库，选好练习范围和模式。进度自动保存在本机，下次从首页或题库详情继续。

左右滑动可以换题，点「题目总览」可按题号跳转。在「设置」中可以调整答对后自动跳题的延迟、题目字体和字号，也可以切换深色模式和主题色。

## 题库格式

每道题用数字编号，选项用字母标记。章节标题单独占一行，例如「第一章 逻辑门」或「Unit 1」。

```text
一、单选题
1. 二输入与门何时输出 1？
A. 两个输入都为 0
B. 两个输入都为 1
答案：B
解析：只有两个输入同时为 1 时，与门才输出 1。
```

答案和解析也可以集中放在文末的「参考答案」或「答案与解析」下，按题号列出。若不同题型都从第 1 题开始编号，答案区也要保留对应的题型标题。

**文件要求**　扫描件需先用 OCR 识别文字，旧版 `.doc` 可在 Word 中另存为 `.docx`。含图表、复杂公式或多栏排版的题目，建议在预览页对照原文校对。

**数据与费用**　题库和练习记录保存在本机。默认在设备上解析文档，导入、练习和导出均可离线完成。使用 [DeepSeek API](https://api-docs.deepseek.com/) 导入时会发送提取的文档文字，生成解析时会发送题干、选项和已有参考答案。首页可查看两项功能的估算费用，实际费用以你的 DeepSeek 账单为准。

## 分享和备份

在题库详情点「导出」，可以保存 JSON 文件或通过安卓系统分享。对方在题境中点「导入」并选择文件即可使用。

| 用途 | 选择 | 文件内容 |
| --- | --- | --- |
| 分享给同学 | **空白题库** | 题目、选项、答案和题库解析，不含个人练习记录。 |
| 保留单个题库的进度 | **题库与练习记录** | 题库、续做位置、作答记录、错题、收藏、草稿和笔记。 |
| 换设备 | **全量备份** | 全部题库和学习数据。在新设备上导入备份即可恢复。 |

在「我的题库」中长按题库可多选并批量导出，也可以点「全量备份」一次保存全部数据。
