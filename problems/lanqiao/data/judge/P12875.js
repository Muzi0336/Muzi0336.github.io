// 蓝桥真题分点评测分片（自动生成）。sample 段由 build_judge_samples.py 维护；
// 手工补充的 generated/manual/authorized 用例请保留，脚本默认不覆盖含手工点的分片。
window.LQ_JUDGE_P12875 = {
  "problemId": "P12875",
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
  "note": "由 build_judge_samples.py 从题面公开样例自动导入（1 个样例，合计 100 分，样例均分）。本站练习用例，非蓝桥官方隐藏评测数据，分值为练习口径；自造/授权用例待补充。题源 luogu。",
  "testCases": [
    {
      "id": "sample-1",
      "input": "5\n80 /api/admin/**\n60 /api/*/delete\n75 /*/config/system\n90 /api/users/*/password\n50 /static/**/execute\n8\n/api/users/profile\n/api/admin/users\n/api/config/delete\n/dev/config/system\n/static/js/execute\n/api/users/123/password\n/static/css/js/execute\n/api/admin",
      "expected": "SAFE\nALERT: 80\nALERT: 60\nALERT: 75\nALERT: 50\nALERT: 90\nALERT: 50\nALERT: 80",
      "score": 100,
      "visible": true,
      "kind": "sample",
      "source": "sample"
    }
  ]
};
