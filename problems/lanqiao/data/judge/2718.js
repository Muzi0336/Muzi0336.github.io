// 蓝桥真题分点评测分片（自动生成）。sample 段由 build_judge_samples.py 维护；
// 手工补充的 generated/manual/authorized 用例请保留，脚本默认不覆盖含手工点的分片。
window.LQ_JUDGE_2718 = {
  "problemId": "2718",
  "kind": "program",
  "languages": [
    "cpp",
    "c",
    "java",
    "python"
  ],
  "totalScore": 100,
  "scoring": "sum",
  "timeLimitMs": 3000,
  "memLimitMb": 512,
  "checker": "whitespace",
  "version": 1,
  "note": "由 build_judge_samples.py 从题面公开样例自动导入（1 个样例，合计 100 分，样例均分）。本站练习用例，非蓝桥官方隐藏评测数据，分值为练习口径；自造/授权用例待补充。题源 dotcpp。",
  "testCases": [
    {
      "id": "sample-1",
      "input": "7 10\n8\nnew 1 0 3 2 5\nnew 2 4 4 2 5\nnew 3 3 3 4 6\nresize 3 3 6\nmove 1 0 5\nclose 2\nnew 4 1 1 3 5\nactive 3",
      "expected": "........+-\n.+---+..+-\n.|   |....\n.+-+----+.\n...|    |.\n...+----+.\n..........",
      "score": 100,
      "visible": true,
      "kind": "sample",
      "source": "sample"
    }
  ]
};
