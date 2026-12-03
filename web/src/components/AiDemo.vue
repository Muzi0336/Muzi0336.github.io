<script setup lang="ts">
import { computed, ref } from "vue";

type Tab = "hint" | "why" | "check";
const tabs: Array<{ key: Tab; label: string }> = [
  { key: "hint", label: "给一点提示" },
  { key: "why", label: "为什么错" },
  { key: "check", label: "检查思路" },
];
const active = ref<Tab>("hint");
const moreOpen = ref(false);
const activeIndex = computed(() => tabs.findIndex((tab) => tab.key === active.value));

function select(key: Tab, focus = false) {
  active.value = key;
  moreOpen.value = false;
  if (focus) {
    requestAnimationFrame(() => {
      document.getElementById(`demoTab${key[0].toUpperCase()}${key.slice(1)}`)?.focus();
    });
  }
}

function move(event: KeyboardEvent, index: number) {
  let next = index;
  if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
  else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else return;
  event.preventDefault();
  select(tabs[next].key, true);
}
</script>

<template>
  <div class="ai-demo">
    <section class="demo-problem" aria-labelledby="demoProblemTitle">
      <div class="demo-problem-head">
        <div>
          <h3 id="demoProblemTitle">数据加密</h3>
          <p>算法题库 #269 · 字符与序列 · 入门</p>
        </div>
        <span>真实题目</span>
      </div>
      <p class="demo-question">加密时第 <i>i</i> 个字符向右移动 <i>i</i> 位，位置从 1 开始。给密文，还原原文。</p>
      <div class="sample-pair" aria-label="题面样例">
        <div><b>输入</b><code>Igopt]vzun</code></div>
        <div><b>输出</b><code>HelloWorld</code></div>
      </div>
      <p class="demo-attempt-label">一次失败尝试</p>
      <pre class="demo-code"><code>for i, ch in enumerate(s):
    out.append(chr(ord(ch) - i))</code></pre>
      <p class="demo-note">交互示例 · 预置内容，不调用 AI</p>
    </section>

    <section class="demo-conversation" aria-labelledby="demoConversationTitle">
      <div class="demo-conversation-head">
        <h3 id="demoConversationTitle">卡点追问</h3>
        <span>本地分层回答</span>
      </div>
      <p class="demo-user-question">“为什么第一个字符出来是 I，不是 H？”</p>

      <div class="demo-tabs" role="tablist" aria-label="选择回答方式">
        <button
          v-for="(tab, index) in tabs"
          :id="`demoTab${tab.key[0].toUpperCase()}${tab.key.slice(1)}`"
          :key="tab.key"
          type="button"
          role="tab"
          :aria-selected="active === tab.key"
          :tabindex="active === tab.key ? 0 : -1"
          :aria-controls="`demoPanel${tab.key[0].toUpperCase()}${tab.key.slice(1)}`"
          @click="select(tab.key)"
          @keydown="move($event, index)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="demo-answer-stack" aria-live="polite">
        <section
          id="demoPanelHint"
          role="tabpanel"
          aria-labelledby="demoTabHint"
          data-demo-panel="hint"
          :hidden="active !== 'hint'"
        >
          <p>先只比较第一位：密文 <code>I</code> 的 ASCII 码是 73，明文 <code>H</code> 是 72，两者只差 1。题面要求第 1 位减去 1，但 <code>enumerate</code> 第一次给出的 <code>i</code> 是 0。</p>
          <button type="button" class="demo-more" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
            {{ moreOpen ? "收起这一步" : "再提示一步" }}
          </button>
          <div v-if="moreOpen" class="demo-more-panel">
            <p>把枚举改成 <code>enumerate(s, start=1)</code>，或者继续用 0-based，但减法写成 <code>i + 1</code>。</p>
          </div>
        </section>
        <section
          id="demoPanelWhy"
          role="tabpanel"
          aria-labelledby="demoTabWhy"
          data-demo-panel="why"
          :hidden="active !== 'why'"
        >
          <p>这不是字符编码问题，而是位置基准混用了。题面中的“第 1 位”是 1-based；<code>enumerate(s)</code> 是 0-based。当前代码让每一位都少减了 1，所以从第一字符开始就错。</p>
          <button type="button" class="demo-more" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
            {{ moreOpen ? "收起这一步" : "再提示一步" }}
          </button>
          <div v-if="moreOpen" class="demo-more-panel">
            <p>按题面直接写：<code>shift = i + 1</code>，再执行 <code>chr(ord(ch) - shift)</code>。</p>
          </div>
        </section>
        <section
          id="demoPanelCheck"
          role="tabpanel"
          aria-labelledby="demoTabCheck"
          data-demo-panel="check"
          :hidden="active !== 'check'"
        >
          <p>逐位核对密文与明文的 ASCII 差：<code>I-H=1</code>、<code>g-e=2</code>、<code>o-l=3</code>。差值应依次为 1 到字符串长度；如果第一项是 0，说明下标基准错了。</p>
          <button type="button" class="demo-more" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
            {{ moreOpen ? "收起这一步" : "再提示一步" }}
          </button>
          <div v-if="moreOpen" class="demo-more-panel">
            <p>再检查空串、长度为 1 与含空格的输入；解密只依赖字符和位置。</p>
          </div>
        </section>
      </div>

      <div class="demo-actions">
        <a class="portal-button" href="/problems/algorithm/q.html?id=269">在原题中继续问</a>
      </div>
      <p class="demo-footnote">本页不请求接口，也不会写入 API Key。</p>
    </section>
  </div>
</template>
