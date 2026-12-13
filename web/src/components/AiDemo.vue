<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, CircleAlert, Sparkles } from 'lucide-vue-next';

const tabs = [
  { key: 'hint', label: '一点思路' },
  { key: 'why', label: '定位错误' },
  { key: 'check', label: '复盘突破' },
] as const;
const active = ref(1);
const moreOpen = ref(false);
const fixed = computed(() => active.value === 2 || (active.value === 1 && moreOpen.value));
const input = 'Igopt]vzun';
const expected = 'HelloWorld';
const output = computed(() =>
  Array.from(input, (c, i) => String.fromCharCode(c.charCodeAt(0) - i - Number(fixed.value))).join(''),
);

function select(index: number) {
  active.value = index;
  moreOpen.value = false;
}
function move(event: KeyboardEvent, index: number) {
  const keys: Record<string, number> = {
    ArrowRight: (index + 1) % tabs.length,
    ArrowLeft: (index + tabs.length - 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  };
  if (!Object.hasOwn(keys, event.key)) return;
  event.preventDefault();
  select(keys[event.key]);
  document.getElementById(`demoTab-${tabs[active.value].key}`)?.focus();
}
</script>

<template>
  <div class="tutor">
    <section class="example" aria-labelledby="demoProblemTitle">
      <div class="heading">
        <h3 id="demoProblemTitle">数据加密</h3>
        <span>算法练习 #269 · Python</span>
      </div>
      <p>加密时，第 <i>i</i> 个字符向右移动 <i>i</i> 位，位置从 1 开始。请还原明文。</p>
      <div class="snippet" aria-label="解密代码示例">
        <code>s = input()</code>
        <code>out = []</code>
        <code :class="{ suspect: active === 1 && !fixed, corrected: fixed }"
          >for i, ch in enumerate(s<mark v-if="fixed">, start=1</mark>):</code
        >
        <code>{{ '    out.append(chr(ord(ch) - i))' }}</code>
        <code>print(''.join(out))</code>
      </div>
      <div class="io">
        <span
          >输入 <code>{{ input }}</code></span
        ><span
          >预期 <code>{{ expected }}</code></span
        >
      </div>
      <div class="result" :class="{ passed: fixed }" role="status">
        <component :is="fixed ? Check : CircleAlert" :size="17" aria-hidden="true" />
        {{ fixed ? '样例通过' : '输出不一致' }} <code>{{ output }}</code>
      </div>
    </section>
    <section class="advice" aria-labelledby="demoConversationTitle">
      <div class="heading">
        <h3 id="demoConversationTitle"><Sparkles :size="20" aria-hidden="true" />AI 助教</h3>
        <span>预置演示，不调用 AI</span>
      </div>
      <div class="choices" role="tablist" aria-label="选择演示阶段">
        <button
          v-for="(tab, i) in tabs"
          :id="`demoTab-${tab.key}`"
          :key="tab.key"
          role="tab"
          type="button"
          :aria-selected="active === i"
          :tabindex="active === i ? 0 : -1"
          :aria-controls="`demoPanel-${tab.key}`"
          @click="select(i)"
          @keydown="move($event, i)"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="demo-answer-stack">
        <section id="demoPanel-hint" role="tabpanel" aria-labelledby="demoTab-hint" :hidden="active !== 0">
          <h4>先只看第一个字符</h4>
          <p>
            密文从 <code>I</code> 开始，明文应该从
            <code>H</code> 开始。它们的字符编码相差多少？再看看循环第一次取到的 <code>i</code>。
          </p>
          <button class="detail-jump" type="button" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
            {{ moreOpen ? '收起提示' : '再提示一步' }}
          </button>
          <p v-if="moreOpen" class="demo-more-panel">
            试着打印第一轮的 <code>i</code>，对照题目里第 1 位应减去的数。
          </p>
        </section>
        <section id="demoPanel-why" role="tabpanel" aria-labelledby="demoTab-why" :hidden="active !== 1">
          <h4>{{ fixed ? '第 3 行已从 1 开始计数' : '第 3 行可能少算了一位' }}</h4>
          <p>
            <code>enumerate(s)</code> 默认从 0 开始。第一轮减去 0，密文
            <code>I</code> 就原样输出了，后面每个字符也都少减了 1。
          </p>
          <p v-if="fixed" class="change-note">改成 <code>enumerate(s, start=1)</code> 后，样例输出为 <code>{{ output }}</code>。</p>
          <p v-else><b>怎么验证</b>　只输入 <code>I</code>，检查输出能否还原成 <code>H</code>。</p>
          <button class="detail-jump" type="button" :aria-pressed="fixed" @click="moreOpen = !moreOpen">
            {{ fixed ? '对照原代码' : '查看参考修改 →' }}
          </button>
        </section>
        <section id="demoPanel-check" role="tabpanel" aria-labelledby="demoTab-check" :hidden="active !== 2">
          <h4>这次解决了下标起点的问题</h4>
          <p>
            加入 <code>start=1</code> 后，每次减去的数都和字符位置一致。整串只遍历一次，时间和额外空间都是
            <code>O(n)</code>。
          </p>
          <p>在题目页记录「已解决」后，可以请 AI 总结突破，再把自己确认的关键思路写进复盘。</p>
          <a class="detail-jump" href="/tools/mistakes/index.html">去错题本看记录 →</a>
        </section>
      </div>
      <a class="continue" href="/problems/algorithm/q.html?id=269&amp;lang=python"
        >在《数据加密》里自己试试 →</a
      >
    </section>
  </div>
</template>

<style scoped>
.tutor {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: var(--portal-surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}
.tutor > section {
  min-width: 0;
  padding: clamp(20px, 2.25vw, 34px);
}
.heading,
.result,
.io,
.heading h3 {
  display: flex;
  align-items: center;
  gap: 9px;
}
.heading,
.io {
  justify-content: space-between;
  flex-wrap: wrap;
}
.heading h3 {
  font-size: 21px;
  margin: 0;
}
.heading span,
.io {
  font-size: 13px;
  color: var(--muted);
}
.tutor p {
  margin: 12px 0;
  font-size: 15px;
  line-height: 1.75;
  color: var(--portal-text);
}
.tutor code {
  font: 14px/1.7 var(--mono);
}
.snippet {
  padding: 12px 0;
  background: var(--portal-code);
  border-radius: 6px;
  color: #fffdf6;
  counter-reset: line;
}
.snippet code {
  display: block;
  padding: 2px 8px 2px 42px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  position: relative;
}
.snippet code::before {
  counter-increment: line;
  content: counter(line);
  position: absolute;
  left: 15px;
  color: #afbad9;
}
.suspect {
  background: #6f4236;
  box-shadow: inset 3px 0 #ff9554;
}
.corrected {
  background: #1a514c;
  box-shadow: inset 3px 0 #78dfb5;
}
.corrected mark {
  background: transparent;
  color: #a6ffcf;
  font-weight: 700;
}
.io {
  margin: 16px 0 10px;
}
.io code {
  color: var(--ink);
  margin-left: 4px;
}
.result {
  font-size: 14px;
  color: var(--portal-warm);
  border-top: 1px solid var(--line);
  padding-top: 12px;
}
.result code {
  margin-left: auto;
}
.passed {
  color: light-dark(#176044, var(--ok));
}
.tutor .change-note {
  color: light-dark(#176044, var(--ok));
}
.advice {
  border-left: 1px solid var(--line);
  display: flex;
  flex-direction: column;
}
.advice h3,
.continue {
  color: var(--accent);
}
.choices {
  display: flex;
  gap: 4px;
  margin: 16px 0 2px;
  border-bottom: 1px solid var(--line);
}
.choices button {
  padding: 9px 14px;
  font-size: 14px;
  font-weight: 600;
  border-radius: 5px 5px 0 0;
  color: var(--muted);
}
.choices button:hover {
  color: var(--accent);
  background: var(--portal-accent-soft);
}
.choices button[aria-selected='true'] {
  color: var(--accent);
  background: var(--portal-accent-soft);
  box-shadow: inset 0 -2px var(--accent);
}
h4 {
  margin: 20px 0 10px;
  font-size: 19px;
}
.demo-answer-stack {
  flex: 1;
  padding-bottom: 12px;
}
.continue {
  padding-top: 14px;
  border-top: 1px solid var(--line);
  font-size: 15px;
  font-weight: 600;
}
@media (prefers-reduced-motion: no-preference) {
  .snippet code,
  .result,
  .choices button {
    transition:
      background-color 0.2s,
      color 0.2s,
      box-shadow 0.2s;
  }
  .continue {
    transition: padding-left 0.2s;
  }
  .continue:hover {
    padding-left: 4px;
  }
}
@media (max-width: 820px) {
  .tutor {
    grid-template-columns: minmax(0, 1fr);
  }
  .advice {
    border: 0;
    border-top: 1px solid var(--line);
  }
}
@media (max-width: 540px) {
  .tutor > section {
    padding: 16px;
  }
  .choices button {
    flex: 1;
    font-size: 13px;
    padding-inline: 1px;
  }
  .tutor code {
    font-size: 12px;
  }
  .snippet code {
    padding-left: 27px;
  }
  .snippet code::before {
    left: 9px;
  }
  .tutor p {
    font-size: 14px;
  }
  .heading span {
    font-size: 12px;
  }
}
</style>
