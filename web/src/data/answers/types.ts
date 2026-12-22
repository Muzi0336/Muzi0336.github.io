// 蓝桥参考答案分片类型（problems/lanqiao/data/answers/<id>.js）。
// 磁盘分片由 Python build_answers.py 生成、check_answers.py 校验；本文件是浏览器侧类型。
export type AnswerConfidence =
  | 'verified-run'
  | 'single-run'
  | 'cross'
  | 'conflict'
  | 'manual'
  | 'authorized'
  | 'fill-verified'
  | 'fill-cross'
  | 'fill-single'
  | 'fill-conflict'
  // 洛谷专栏题解通道（结果填空）：文本明写 / 程序本地运行 / 网页来源 / 自算核验
  | 'verified-cross'
  | 'cross-run'
  | 'single-cross';

export interface AnswerSource {
  aid: string;
  author?: string;
  lang?: string;
  source?: string;
  url?: string;
  file?: string;
  year?: string;
  method?: string;
}

export interface AnswerCandidate {
  answer: string;
  runs: number;
}

// 代码补全（code-fill）：按 starter 语言分组、按空位聚合的候选片段。
export interface CodeFillCandidate {
  fill: string;
  votes: number;
  aids?: string[];
}

export interface CodeFillSlot {
  slot: number;
  confidence: AnswerConfidence;
  top: CodeFillCandidate[];
  candidates?: string[];
}

// 增量 B：回填编译/运行核验结果（build_answers.py verify_codefill_group 产出）。
export interface CodeFillVerify {
  status:
    | 'verified'
    | 'compiled-stdin'
    | 'run-ok-no-reference'
    | 'compiled'
    | 'compile-failed'
    | 'missing-slot';
  compileOk?: boolean;
  matched?: boolean;
  attempts?: number;
  combo?: string[];
  reference?: string;
  referenceSource?: { aid?: string; lang?: string };
  stdout?: string;
  note?: string;
}

export interface CodeFillGroup {
  fam: string;
  starterIndex?: number;
  slots: CodeFillSlot[];
  verify?: CodeFillVerify;
}

export interface AnswerShard {
  id: string;
  kind: string;
  title?: string;
  answer: string;
  confidence: AnswerConfidence;
  source: AnswerSource[];
  candidates?: AnswerCandidate[];
  fills?: CodeFillGroup[];
  updatedAt?: string;
  note?: string;
}

export interface AnswerCatalogItem {
  id: string;
  kind: string;
  title?: string;
  answer: string;
  confidence: AnswerConfidence;
  sources: number;
  updatedAt?: string;
}

export interface AnswerCatalog {
  generated: string;
  count: number;
  items: AnswerCatalogItem[];
}
