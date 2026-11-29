# JSX runtime gotchas (ts-liveview)

Three mistakes that look correct, type-check, and then fail at render time. Each was found while reviewing an
external submission against this repo (2026-11-30); all three cost someone an hour of debugging.

The rule of thumb: this JSX is **not** React. Children are compiled to `[tag, attrs, children]` tuples, and a child
that is a bare array is read as "the first element is the node list".

## 1. `{items.map(...)}` as a child — use `mapArray`

```tsx
// wrong: renders the tag name as text, then throws
<ul>{labels.map(label => <li>{label.name}</li>)}</ul>

// right
import { mapArray } from '../components/fragment.js'
<ul>{mapArray(labels, label => <li>{label.name}</li>)}</ul>
```

**What you see:** a literal `div`/`option` in the page followed by
`TypeError: Cannot read properties of undefined (reading 'map')`, or `writeNodeList(undefined)`. The page stops at
that point — everything after it never renders.

**The alternative is valid but not recommended:** `{[items.map(fn)]}` — wrapping the array in another array
makes it a Fragment, and `fragment.ts:26` documents it as working the same without an import. It does work, but it
is worse in practice: the outer brackets read as a typo to anyone who has not hit this trap, a formatter or a
"clean up" edit will happily remove them, and it diverges from the repo's own convention — 37 files import
`mapArray`, so reviewers and code assistants pattern-match against that form. Prefer `mapArray`; reserve the
wrapped form for a throwaway snippet where importing is genuinely awkward.

Documented at `server/app/components/fragment.ts:26`. `docs/developer-guide.md` covers `mapArray` too — this file
exists for the two rules below, which it does not.

## 2. There is no `innerHTML` prop

```tsx
// wrong: the writer emits it as a literal attribute; the element stays empty
<script id="bootData" type="application/json"
        innerHTML={JSON.stringify(data)}></script>

// right: raw text child
<script id="bootData" type="application/json">
  {['raw', JSON.stringify(data).replace(/</g, '\\u003c')]}
</script>
```

**What you see:** nothing. The HTML contains `<script id="bootData" type="application/json" innerHTML="…">` — the
payload sits in an attribute the browser ignores, so `document.getElementById('bootData').textContent` is `''`,
and any client code that guards with `if (!el.textContent) return` exits **silently**: no canvas, no widgets, no
console error. If a client-rendered page is blank while its JS parses fine, inspect the boot-data element first.

## 3. `Script(/* js */ \`…\`)` is a template literal

```tsx
// wrong: \' is consumed by the template literal → the emitted script is a syntax error
Script(/* js */ `el.innerHTML = '<div class=\\'row\\'></div>'`)

// right: double-escape, or avoid quotes that need escaping
Script(/* js */ `el.innerHTML = "<div class='row'></div>"`)
```

**What you see:** the whole inline `<script>` fails to parse, so **every** function it defines is missing —
`typeof window.someHandler === "undefined"`, event handlers do nothing, and there is no error in the server log.
`node --check` on the emitted script finds it in one second; do that whenever a page's JS "doesn't run".

## Checklist when a page renders blank or partial

1. Any bare `array.map(...)` in the JSX? → `mapArray`.
2. Any `innerHTML` on an element? → raw text child.
3. Any quoted string inside `Script(\`…\`)`? → `node --check` the emitted script.
4. Still blank? Check the boot-data element's `textContent` in devtools before reading client code.
