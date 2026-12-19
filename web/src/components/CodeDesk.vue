<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { basicSetup } from 'codemirror';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { EditorState, Prec } from '@codemirror/state';
import { indentWithTab } from '@codemirror/commands';
import { completeFromList } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { python } from '@codemirror/lang-python';
import { setDiagnostics } from '@codemirror/lint';
import type { Language } from '../records/practice';
const props = defineProps<{
  value: string;
  lang: Language;
  marks: { line: number; reason: string; actual?: boolean }[];
}>();
const emit = defineEmits<{ change: [code: string]; run: []; locate: [line: number] }>();
const root = ref<HTMLElement>();
let view: EditorView;
const words = {
  cpp: 'int return vector string long cout cin include main sort',
  c: 'int return long printf scanf include main',
  python: 'print input range int list str map len sorted',
  java: 'public class static void String System Scanner main return',
  csharp: 'using namespace class static void int string Console WriteLine ReadLine public private for while',
};
// CSS switches the syntax palette in place, keeping selection and undo state.
const highlighting = syntaxHighlighting(HighlightStyle.define([
  { tag: tags.keyword, color: 'light-dark(#770088, #d6adff)' },
  { tag: [tags.string, tags.regexp], color: 'light-dark(#aa1111, #a4dfaf)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'light-dark(#116644, #ffbd87)' },
  { tag: [tags.typeName, tags.className], color: 'light-dark(#008855, #80ddd5)' },
  { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: 'var(--accent)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
]));
function state() {
  const syntax = props.lang === 'python' ? python() : props.lang === 'java' ? java() : cpp();
  return EditorState.create({
    doc: props.value,
    extensions: [
      basicSetup,
      highlighting,
      syntax,
      placeholder('在这里写代码，或从上方插入模板…'),
      syntax.language.data.of({ autocomplete: completeFromList(words[props.lang].split(' ')) }),
      EditorView.contentAttributes.of({ 'aria-label': '编写代码', spellcheck: 'false' }),
      Prec.highest(
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              emit('run');
              return true;
            },
          },
        ]),
      ),
      keymap.of([indentWithTab]),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) emit('change', u.state.doc.toString());
      }),
      EditorView.domEventHandlers({
        click: (e, v) => {
          const pos = v.posAtCoords({ x: e.clientX, y: e.clientY });
          if (pos != null) {
            const line = v.state.doc.lineAt(pos).number;
            if (props.marks.some((m) => m.line === line)) emit('locate', line);
          }
        },
      }),
    ],
  });
}
onMounted(() => (view = new EditorView({ parent: root.value, state: state() })));
onBeforeUnmount(() => view?.destroy());
watch(
  () => props.lang,
  () => view.setState(state()),
);
watch(
  () => props.value,
  (v) => {
    if (v !== view.state.doc.toString())
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v } });
  },
);
watch(
  () => props.marks,
  (marks) =>
    view.dispatch(
      setDiagnostics(
        view.state,
        marks.flatMap((m) => {
          if (m.line < 1 || m.line > view.state.doc.lines) return [];
          const { from, to } = view.state.doc.line(m.line);
          return [
            {
              from,
              to,
              severity: m.actual ? ('error' as const) : ('warning' as const),
              message: m.reason,
              source: m.actual ? 'Python' : 'AI 推测',
            },
          ];
        }),
      ),
    ),
);
function jump(n: number) {
  if (n > view.state.doc.lines) return;
  const { from, to } = view.state.doc.line(n);
  view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true });
  view.focus();
}
defineExpose({ jump });
</script>
<template><div ref="root" class="pd-editor" /></template>
