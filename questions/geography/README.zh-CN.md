# 地理题答案表

[English](README.md) · **简体中文**

[题干](prompts.json) · [完整答案](answers.json) · [核对表](answers.csv) · [数据口径](../../datasets/geography/README.zh-CN.md)

251 道英文题分为 10 类，共 2,506 条题目与国家的对应关系。玩家只需举出一个例子。答案表列出地理库 v0.3 的 193 个联合国会员国中符合条件的全部国家。

按题号关联文件。每个答案包含三字码、原两字码和游戏显示名。中亚题的答案为哈萨克斯坦、吉尔吉斯斯坦、塔吉克斯坦、土库曼斯坦、乌兹别克斯坦。竞技游戏建议将答案表保存在服务端。

在仓库根目录运行 `python3 questions/geography/build.py`，可离线重建两份答案文件。脚本对每题逐国检查规则，拒绝重复答案集或重复题号。

- 区域按 CLDR 层级和地理库注明的分组规则划分，陆地边界包含基础库中注明的海外特殊情形。
- 拼写题按英文游戏名单判断，保留 Turkey、Cabo Verde、Democratic Republic of the Congo 三个旧拼法。字母数不含标点、空格和组合附加符号。
- 答案穷尽范围仅限上述数据快照。独立人工审题、玩家输入匹配、拼写容错和稀有度计分另行处理。

## 自行构建答案匹配器

游戏规则中说明一次国家范围即可。英文题干已省略范围提示。

| 文件与字段 | 结构与用途 |
| --- | --- |
| `prompts.json[]` | `id` 关联答案，`topic` 是分类，`question` 是英文题干，`rule` 中所有条件须同时满足。 |
| `answers.json` | `dataset`、`version`、`scope`、`language`、`exhaustive_within_snapshot` 说明数据集、版本、范围、语言及范围内答案是否列全。 |
| 答案表的 `questions[]` | 每题在原字段上增加整数 `answer_count` 和数组 `answers[]`，答中任一国家即可。 |
| `answers[]` | `iso3` 关联国家，`iso2` 是两字码，`name` 是游戏显示名。 |
| `countries.json[iso3].names[]` | `lang` 是语言，`kind` 是名称类型，`value` 是文本。标有 `review: true` 的名称先跳过，复核后再用。 |

例如题目 `geo-de68884d9f` 的答案之一是 `{"iso3":"KAZ","iso2":"KZ","name":"Kazakhstan"}`。通过 `countries["KAZ"].names` 获取更多写法。一个国家可以有多个名称，同一个名称也可能指向多个国家。

[复制英文开发提示词](README.md#copy-this-prompt-into-your-coding-assistant)，填入编程语言和接受的答题语言。大小写、国家代码和拼写容错由开发者配置。
