// 蓝桥真题分点评测配置 · 1882 k倍区间（Dotcpp 2017 第八届省赛，对应蓝桥云课原题 97）
// 练习用例：官方公开样例 + 手工验证的边界/前缀和用例；非蓝桥官方隐藏评测数据，分值为本站练习口径。
// 加载方式：题目页按需 <script src="data/judge/1882.js">，读取 window.LQ_JUDGE_1882。
window.LQ_JUDGE_1882 = {
  "problemId": "1882",
  "kind": "program",
  "languages": ["cpp", "c", "java", "python"],
  "totalScore": 100,
  "scoring": "sum",
  "timeLimitMs": 1000,
  "memLimitMb": 128,
  "checker": "whitespace",
  "version": 1,
  "note": "阶段1试点：1 个官方公开样例 + 3 个手工验证用例（N=1 边界、全可整除、前缀和模 3）。期望输出经前缀和/枚举核验；阶段5由构建管线扩充自造与授权用例。本站练习用例，非官方隐藏数据。",
  "testCases": [
    {
      "id": "sample-1",
      "input": "5 2\n1\n2\n3\n4\n5",
      "expected": "6",
      "score": 20,
      "visible": true,
      "kind": "sample",
      "source": "sample"
    },
    {
      "id": "boundary-n1",
      "input": "1 1\n1",
      "expected": "1",
      "score": 30,
      "visible": false,
      "kind": "boundary",
      "source": "generated"
    },
    {
      "id": "all-divisible",
      "input": "3 2\n2\n4\n6",
      "expected": "6",
      "score": 30,
      "visible": false,
      "kind": "normal",
      "source": "generated"
    },
    {
      "id": "prefix-mod3",
      "input": "4 3\n1\n2\n3\n4",
      "expected": "4",
      "score": 20,
      "visible": false,
      "kind": "normal",
      "source": "generated"
    }
  ]
};
