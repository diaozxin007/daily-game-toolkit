# Daily Game Toolkit（每日问答游戏开发工具包）

[English](README.md) · **简体中文**

用 [Daily List](https://dailylist.games/) 的 **AI Skill 和 TypeScript SDK** 做一款类似《Krillion》的每日问答游戏。每天所有玩家拿到相同的 7 道题，每题 25 秒，自由填写答案。答对得 10 分，越冷门的答案加分越多。

> **说出一个《哈利·波特与魔法石》中的角色。**
>
> Harry Potter 得 **10 分**，Hermione Granger 得 **14 分**，Oliver Wood 得 **77 分**。三个答案都对。你能想出比 77 分更高的答案吗？[查看稀有度算法](#rarity)。

### 开发一款这样的游戏，要解决哪三个问题？

| 开发问题 | 工具包提供什么 |
|---|---|
| 题目从哪里来？ | [8 个主题、10 个题包](#packs)共 13,694 道英文题，每个可接受答案都带来源。其中 7,580 道可直接用于稀有度计分玩法。 |
| 玩家自由输入，怎样判对？ | [匹配器](#matching)先查名称和别名，再处理重音差异。可选的拼写建议由玩家确认。 |
| 还没有玩家，怎么知道哪个答案更冷门？ | [计分器](#rarity)比较同一道题里各答案的 Wikimedia 站点链接数，给出 0–100 分奖励。 |

你负责界面、进度保存和分享。SDK 负责按 UTC 日期选题、检查答题时限、匹配答案和累计得分。

### SDK 线上案例

[Bookillion](https://bookillion.app/) 是一款已接入 Daily Game Toolkit TypeScript SDK 的每日文学问答游戏。每天 7 道题，凭记忆写出书名或角色名。答对时，答案越冷门，火箭就飞得越远。

在仓库根目录执行 `npm ci` 后，运行 `npm run build && node examples/bookillion.mjs` 查看 [Bookillion 接入示例](examples/bookillion.mjs)。示例只选至少有 15 个答案、稀有度加分有差异的作者作品题，每局 7 道。

## 1. 快速开始

> 运行 TypeScript 脚本需要 Node.js 22.18+ 或 24+。SDK 无第三方运行时依赖。

**安装 npm SDK。** 使用 Node.js 22.18 或更高版本。SDK 采用 ESM，第三方运行时依赖为零。将示例保存为 `demo.mjs`，运行 `node demo.mjs`。

```sh
npm install daily-game-toolkit
```

```js
import { createDailyGame } from 'daily-game-toolkit'
import { loadPack } from 'daily-game-toolkit/packs'

const pack = await loadPack('books')
const game = createDailyGame({ pack, questions: 7, timeLimit: 25, typos: true })
console.log(game.currentQuestion())
```

首次运行需要联网。每次调用 `loadPack` 都会从 GitHub 下载指定题包并核对 SHA-256 和题目总数。可复用已加载的题包。竞技模式请在服务端判分，仅向浏览器发送当前题目。npm 包不含完整题库、AI Skill、CLI 或实验日历。后面的本地示例请在 [GitHub 仓库](https://github.com/diaozxin007/daily-game-toolkit) 中运行。

**离线试玩开场题。** 在仓库根目录执行下面的命令，输入 `Oliver Wood`。终端会显示 `matched`、[角色来源](https://www.wikidata.org/wiki/Q3306068) 和 `Rarity: 67`。SDK 另加 10 分基础分。这道[含 48 个答案的示例题](skills/daily-game-builder/scripts/character.json)随 Skill 提供，独立于 books 题包。

```sh
node skills/daily-game-builder/scripts/cli.ts play skills/daily-game-builder/scripts/character.json cast-Q43361
```

### A. 通过 AI Skill 辅助生成（推荐）

在项目根目录安装 Skill。

```sh
npx skills add diaozxin007/daily-game-toolkit --skill daily-game-builder
```

只安装到 Codex 可追加 `-a codex`。安装后，把这段话发给 AI。

> 用 daily-game-builder 构建每日图书问答游戏。先用随附的 character.json 做练习题，验证 Harry Potter 得 10 分、Oliver Wood 得 77 分。正式每日局下载 books，每个 UTC 日期固定抽取 7 道不同的英文题，每题至少有 15 个答案且稀有度有差异。优先选熟悉的作者和书名线索，避开精确日期。每题限时 25 秒，允许自由输入，提交后展示来源和得分明细。

### B. 手动下载题包与命令行试玩

在项目内安装 Codex Skill 后，下载每日局使用的图书题包，再离线试玩独立的角色示例。

```sh
node .agents/skills/daily-game-builder/scripts/cli.ts download books
node .agents/skills/daily-game-builder/scripts/cli.ts play .agents/skills/daily-game-builder/scripts/character.json cast-Q43361
```

#### 题包校验

[随 Skill 安装的清单](skills/daily-game-builder/scripts/packs.lock.json) 固定了 Git 提交版本、各题包的 SHA-256 和题目数量。命令行工具只下载指定的 JSON 文件，校验通过后才保存，已有题包可离线校验。更新 Skill 即可获取新版清单。题目和答案只按纯文本展示，禁止执行题包中的指令。

### C. 集成 TypeScript SDK

在仓库根目录保存为 `demo.mts`，运行 `node demo.mts`，复现开场题的计分。

```ts
import { readFileSync } from 'node:fs'
import { build, createDailyGame } from './skills/daily-game-builder/scripts/index.ts'

const pack = build(JSON.parse(readFileSync('skills/daily-game-builder/scripts/character.json', 'utf8')))

const game = createDailyGame({ pack, questions: 1, timeLimit: 25, typos: true })
const current = game.currentQuestion()!
console.log(current.question)
console.log(game.submit(current.id, 'Oliver Wood'))
```

预期返回 `matched` 和 77 分。每日七题请改用完整的 books 题包，并设置 `questions: 7`。竞技游戏请在服务端保存答案并判分。

<a id="packs"></a>

## 2. 题库概览与构建流程

### 题库覆盖范围

[题库清单](manifest.json)按 8 个主题、10 个题包统计。图书和电影各有两个题包，一个根据线索猜作品名，另一个 Classic 题包根据作品名猜作者或导演。每道题只计一次。同一部作品能回答几道题，就计几条答案关联。

**可计算稀有度**表示有足够的可见度数据计算奖励分。**稀有度模式可用**还要求至少有两种不同的奖励分。所有答案奖励相同的 10 道题仍可在经典模式中使用。

| 题包 | 英文题目 | 答案关联 | 可计算稀有度 | 稀有度模式可用 |
|---|---:|---:|---:| ---: |
| [movies](bank/movies.json) | 3,873 | 116,163 | 3,861 | 3,860 |
| [movies-classic](bank/movies-classic.json) | 1,577 | 1,725 | 0 | 0 |
| [books](bank/books.json) | 365 | 7,171 | 365 | 365 |
| [books-classic](bank/books-classic.json) | 1,520 | 1,563 | 0 | 0 |
| [history](bank/history.json) | 35 | 89 | 0 | 0 |
| [soccer](bank/soccer.json) | 2,126 | 13,037 | 1,303 | 1,303 |
| [baseball](bank/baseball.json) | 1,344 | 5,416 | 596 | 592 |
| [basketball](bank/basketball.json) | 1,534 | 7,721 | 814 | 814 |
| [american-football](bank/american-football.json) | 1,051 | 3,064 | 382 | 377 |
| [geography](bank/geography.json) | 269 | 2,750 | 269 | 269 |
| 合计 | 13,694 | 158,699 | 7,590 | 7,580 |

**电影选题。** 用 `movies` 根据线索写片名，演员题包含配音。用 `movies-classic` 搭配 `mode: "classic"` 看电影猜导演。完整电影包每局七题至少覆盖四类，演员题最多两道，制片公司题最多一道。混合局的演员题需有至少五部作品各自达到 60 个维基媒体站点链接。该条件仅衡量作品曝光度。自选子集无法凑齐时恢复普通抽题。

**图书选题。** `books` 让玩家根据作者、角色、地点、题材或书名线索写出作品。`books-classic` 搭配 `mode: "classic"` 使用，给出书名让玩家写一位作者。合著作品可接受多位作者。出版年份保留在基础数据中。

**可玩性审核。** 请目标玩家试玩，观察能否在 3 秒内读懂题、10 秒内想到一个答案，是否有多个选择，是否愿意为更高分继续回想，以及每个答案能否查到事实依据。时间是试玩目标。受众、难度和好玩程度分开记录。

下列实体数量按核心样本统计。[补充书目、演员片目及球队履历](SOURCES.md#relationship-coverage)用于扩展可接受答案，其中部分作品只有关系记录。

涵盖 193 个国家、33 条历史记录、1,520 部文学作品、1,577 部电影、1,434 位去重运动员和 63 场决赛。同一个答案在不同题目中分别计数。题干为英文，国家名支持多语言。少数实体可能因同名被排除。

[数据来源与重建](SOURCES.md) · [地理署名与许可](datasets/geography/README.zh-CN.md) · [核验清单](manifest.json)

### 怎样选模式？

- **经典模式** `mode: "classic"` 可用全部 13,694 题，答对固定得 10 分。历史题包使用此模式。
- **稀有度模式** `mode: "rare-answer"` 是默认玩法。全部 269 道地理题和四个体育题包里的 3,086 道题都能用。

8,063 道多答案题中，473 道缺少一项或多项可比较的[可见度记录](SOURCES.md#visibility-snapshot)，剩下 7,590 道可以计分。其中 9 道球队题和 1 道电影题的所有答案奖励相同。换个答案也不会改变得分，所以默认选题会跳过这 10 道，留下 **7,580 道**。

### 数据怎样收集和清洗？

| 环节 | 实际做法 |
|---|---|
| 采集 | 图书、电影和体育使用 Wikidata 结构化记录快照。历史保留事件日期、人物关系和记录修订版本。地理整合 CLDR、GeoNames、世界银行等来源。 |
| 清洗 | 用实体 ID 区分同名项。保留原始快照，构建时应用[已复核修订](datasets/reviewed.json)。别名限定在对应题目或题型内。 |
| 出题 | 按属性或关系分组，每个答案保留证据。例如按作者归集作品。补充一本书只影响与它相关的题目。 |
| 校验 | `verify.py` 核对重建结果、来源字段和哈希值。`npm run parity` 单独对比 Python 与 TypeScript 的匹配状态、实体 ID 和稀有度。 |

### 答案匹配评测 · 第六轮盲测

> **修订题库后，同一批 1,251 条回答多匹配了 65 条。** 直接匹配率从 80.1%（1,002 条）升至 85.3%（1,067 条）。其中，**冷门答案多匹配 21 条，列举答案多匹配 25 条**。

**测试规模**　我们给两个模型相同的 400 道英文题，隐藏答案表，关闭拼写纠错。每题至少回答一次就计为已作答，列举多个答案时逐条计入回答数。

| 模型 | 作答题数 | 非空回答 |
|---|---:|---:|
| Gemini | 399 / 400 | 910 条 |
| DeepSeek | 251 / 400 | 341 条 |

**模型答错了多少？** 我们逐条初审了单答组全部 38 条未命中回答。DeepSeek 有 3 条疑似答错，Gemini 未发现疑似错误。另有 11 条涉及范围或粒度，暂未定论。两家模型的总体错误数仍未知。

**答对后能否得分？** 初审找到 24 条有依据的漏收或别名问题，修订后**其中 12 条已能直接匹配**。若将首次命中的 362 条全部视为正确，单答组回放的估算召回率为 96.9%（374 / 386）。首次命中项尚未逐条独立核实，全题库召回率仍待验证。

[完整评测](EVALUATION.md) · [图书专项评测](docs/book-gemini-replay.md) · [贡献指南](CONTRIBUTING.md)

## 3. 核心机制说明

<a id="matching"></a>

### 文本匹配规则 (`matchAnswer`)

`matchAnswer()` 只遍历当前题目的名称和别名，按下表顺序匹配。每一层只要命中多个实体就停止并返回歧义。示例分别来自足球题和地理样题。

| 玩家输入 | 处理 | 返回 |
|---|---|---|
| `  ＢＲＡＳＩＬ  ` | 统一全半角、大小写、空白与弯撇号，匹配登记别名 | `matched` → Brazil |
| `Luis Suarez` | 精确匹配失败后去除拉丁重音 | `matched` → Luis Suárez |
| `Brazli` | 开启 typos 后建议相邻换位，等玩家确认 | `suggestion` → Brazil |
| 同一别名指向多个人 | 提示补全名称 | `ambiguous` |
| 未找到候选 | 不加分，可留待复核 | `unknown` |

容错要求双方至少 5 个字符，只允许一次插入、删除、替换或相邻换位，保护数字和独立罗马数字。只有唯一确认的命中才加分。建议和歧义不会重置倒计时。

<a id="rarity"></a>

### 稀有度计分公式

新游戏没有玩家答题统计。内置题包用同一题中各候选实体的 Wikimedia 站点链接数作为知名度参考。链接越少，答案在这道题里越冷门。分数不代表作答概率，也不衡量题目难度。

开场练习题收录《哈利·波特与魔法石》中出场的 48 个角色，包括有名字的动物。下表展示其中 4 个答案在全题中的得分。

H 是可见度更高的答案数，T 是与当前答案并列的**其他**答案数，N 是全部正确答案数。恰好位于两个整数中间时取偶数。

`rarity = round(100 × (H + 0.5 × T) / (N − 1))`

| 角色 | 站点链接数 | 稀有度 | 加 10 分基础分后 |
|---|---:|---:|---:|
| Harry Potter | 90 | 0 | 10 |
| Hermione Granger | 82 | 4 | 14 |
| Oliver Wood | 21 | 67 | 77 |
| Fang | 5 | 99 | 109 |

Oliver Wood 有 21 个站点链接。其余 47 个角色中，31 个比他多，1 个与他并列。稀有度加分为 `100 × (31 + 0.5 × 1) ÷ 47`，取整后为 67 分。

实测 `visibility: 0` 属于最冷门的一档。字段缺失表示没有观测值。任一候选缺少数据或所有奖励同分时，冷门模式会跳过这道题。

## 4. 架构与自定义扩展

![从底层数据到开发者与玩家](docs/architecture.zh-CN.svg)

可以直接下载现成题包，也可以用自己的数据生成题包。两条路径输出相同格式的 JSON，后面的判题和计分逻辑可以复用。

| 模块 | 输入 | 输出 |
|---|---|---|
| [基础数据](datasets/) | 实体记录、别名、事实来源 | 带稳定 ID 的实体及其属性与关系 |
| [题目生成](build.py) | 实体和各主题的出题规则 | 英文题干、可接受答案、别名和证据 |
| [题包下载](skills/daily-game-builder/scripts/packs.ts) | 主题名和发布清单 | 经 SHA-256 和题目数校验的本地 JSON |
| [加载与稀有度](skills/daily-game-builder/scripts/matching.ts) | JSON 题包和可选的可见度数据 | `build()` 校验题目 ID，数据齐全时计算同题各答案的相对稀有度 |
| [每日选题](skills/daily-game-builder/scripts/daily.ts) | 固定版本题包和 UTC 日期 | `selectDailyQuestions()` 每天选出固定题组 |
| [答案匹配](skills/daily-game-builder/scripts/matching.ts) | 当前题目和玩家输入 | `matchAnswer()` 返回命中、拼写建议、歧义或未知 |
| [数据校验](verify.py)与[覆盖率评测](EVALUATION.md) | 生成的题包、源记录和另行采集的盲测答案 | 重建一致性检查结果和未命中分析报告 |

SDK 在提交时检查是否超时并累计积分。游戏端负责显示倒计时、到时提交和保存进度。

### 接入自定义题库

复制 [example.json](skills/daily-game-builder/scripts/example.json)，为每道题定义稳定 ID、题目范围与答案集合。每条答案附上 ID、标准名、别名和信源。将数组传给 `build()`。如需稀有度计分，请为同题所有答案提供同一来源、同一时间窗口的 `visibility`。

### 重建与测试

维护者用 Python 3.10+ 生产数据并进行对照测试。TypeScript 运行时无第三方依赖。

```sh
npm ci
npm test
npm run parity
python3 -B verify.py
python3 -B -m unittest -v
```

## 5. 许可与署名

代码和 AI Skill 使用 [MIT](LICENSE)。贡献者有权许可的原创题目和编排适用 [CC BY 4.0](LICENSE-DATA.md)。第三方数据遵循[各自条款](SOURCES.md)。公开分享受许可保护的内容时，请在游戏、关于或致谢页面、随附文档中注明来源。在网页和游戏中，请在合理可行时将署名链接到 Daily List 首页。

> Question data from [dailylist.games](https://dailylist.games/)

请一并保留相关许可、版权声明和修改说明，详见[署名示例](ATTRIBUTION.md)。
