/**
 * End-to-end API test: logs in, then exercises /api/code/console,
 * /api/code/run and /api/code/visualize for every language.
 * Run: node scripts/apiTest.mjs   (from repo root or frontend dir)
 */

const API = process.env.API_URL || 'http://localhost:5000';

const languages = ['python', 'c', 'cpp', 'java', 'javascript'];

const consoleSnippets = {
  python: { code: 'print("console-python-ok")', input: '' },
  c: { code: '#include <stdio.h>\nint main(){ printf("console-c-ok"); return 0; }', input: '' },
  cpp: { code: '#include <iostream>\nint main(){ std::cout << "console-cpp-ok"; return 0; }', input: '' },
  java: {
    code: 'public class Main { public static void main(String[] a) { System.out.print("console-java-ok"); } }',
    input: '',
  },
  javascript: { code: 'console.log("console-js-ok");', input: '' },
};

// Solutions for the data-structure day 1 challenge (reverse an array),
// matching the test cases stored in the database.
const runSnippets = {
  python: {
    code: 'import sys\ndata = sys.stdin.read().split()\nn = int(data[0])\narr = list(map(int, data[1:1+n]))\nprint(" ".join(map(str, reversed(arr))))\n',
  },
  c: {
    code: '#include <stdio.h>\n#include <stdlib.h>\nint main(){ int n; if(scanf("%d",&n)!=1) return 0; int* a=(int*)malloc(n*sizeof(int)); for(int i=0;i<n;i++) scanf("%d",&a[i]); for(int i=n-1;i>=0;i--){ printf("%d", a[i]); if(i) putchar(\' \'); } free(a); return 0; }\n',
  },
  cpp: {
    code: '#include <iostream>\n#include <vector>\nusing namespace std;\nint main(){ int n; if(!(cin>>n)) return 0; vector<int> a(n); for(int i=0;i<n;i++) cin>>a[i]; for(int i=n-1;i>=0;i--) cout<<a[i]<<(i?" ":""); return 0; }\n',
  },
  java: {
    code: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    int[] a = new int[n];\n    for (int i = 0; i < n; i++) a[i] = sc.nextInt();\n    StringBuilder sb = new StringBuilder();\n    for (int i = n - 1; i >= 0; i--) { sb.append(a[i]); if (i > 0) sb.append(" "); }\n    System.out.print(sb);\n  }\n}\n',
  },
  javascript: {
    code: 'const readline = require("readline");\nconst rl = readline.createInterface({ input: process.stdin });\nconst lines = [];\nrl.on("line", (l) => lines.push(l));\nrl.on("close", () => {\n  const n = parseInt(lines[0], 10);\n  const arr = lines[1].trim().split(/\\s+/).slice(0, n);\n  console.log(arr.reverse().join(" "));\n});\n',
  },
};

const vizSnippets = {
  python: 'total = 0\nfor i in range(1, 5):\n    total += i\nprint(total)\n',
  c: '#include <stdio.h>\nint main(){\n  int total = 0;\n  for (int i = 1; i < 5; i++) total += i;\n  printf("%d", total);\n  return 0;\n}\n',
  cpp: '#include <iostream>\nint main(){\n  int total = 0;\n  for (int i = 1; i < 5; i++) total += i;\n  std::cout << total;\n  return 0;\n}\n',
  java: 'public class Main { public static void main(String[] args) { int total = 0; for (int i = 1; i < 5; i++) total += i; System.out.print(total); } }',
  javascript: 'let total = 0;\nfor (let i = 1; i < 5; i++) total += i;\nconsole.log(total);',
};

async function req(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

const pad = (s, n) => String(s).padEnd(n);

async function main() {
  console.log(`API base: ${API}`);

  const health = await req('/api/health');
  console.log(`[health] ${health.status} ${JSON.stringify(health.json)}`);
  if (health.status !== 200) throw new Error('Backend not reachable');

  // 1. Login as the seeded demo user
  const login = await req('/api/auth/login', {
    method: 'POST',
    body: { identifier: 'rohith@abtalks.dev', password: 'password123' },
  });
  if (login.status !== 200) {
    console.error('Login failed:', login.status, JSON.stringify(login.json));
    process.exit(1);
  }
  const token = login.json.token || login.json.data?.token;
  console.log(`[login] OK (${login.status}), token acquired=${!!token}\n`);

  // 2. Fetch challenges to obtain ids + slugs per course
  const challenges = await req('/api/challenges', { token });
  const list = challenges.json?.challenges || challenges.json?.data || challenges.json || [];
  const byCourse = {};
  for (const ch of list) {
    if (!byCourse[ch.course]) byCourse[ch.course] = ch;
  }
  console.log('Challenges loaded:', list.length, '| courses:', Object.keys(byCourse).join(', '), '\n');

  // 3. CONSOLE endpoint (raw execution)
  console.log('========== POST /api/code/console ==========');
  for (const lang of languages) {
    const s = consoleSnippets[lang];
    const r = await req('/api/code/console', { method: 'POST', token, body: { code: s.code, language: lang, input: s.input } });
    const result = r.json?.result;
    const ok = r.status === 200 && result && (result.status === 'ok' || result.status === 'theory');
    const detail = result ? `status=${result.status} stdout=${JSON.stringify(result.stdout)}${result.stderr ? ` stderr=${JSON.stringify(result.stderr.slice(0, 160))}` : ''}` : JSON.stringify(r.json);
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${pad(lang, 11)} http=${r.status} ${detail}`);
  }

  // 4. RUN endpoint (test-case judging)
  console.log('\n========== POST /api/code/run ==========');
  for (const lang of languages) {
    const s = runSnippets[lang];
    const challenge = byCourse['data-structure'] || byCourse['python'];
    if (!challenge) { console.log(`[SKIP] ${lang}: no challenge available`); continue; }
    const r = await req('/api/code/run', {
      method: 'POST',
      token,
      body: { code: s.code, language: lang, challengeId: challenge._id },
    });
    const result = r.json?.result;
    const ok = r.status === 200 && result && result.status === 'accepted';
    const detail = result
      ? `status=${result.status} passed=${result.passed}/${result.total}${result.testResults?.[0] && !result.testResults[0].passed ? ` actual=${JSON.stringify(String(result.testResults[0].actual).slice(0, 120))}` : ''}`
      : JSON.stringify(r.json);
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${pad(lang, 11)} http=${r.status} ${detail}`);
  }

  // 5. VISUALIZE endpoint (step-by-step trace)
  console.log('\n========== POST /api/code/visualize ==========');
  for (const lang of languages) {
    // visualize needs a real challenge slug; python day 1 works for any language tab
    const challenge = byCourse['python'] || byCourse['data-structure'];
    const r = await req('/api/code/visualize', {
      method: 'POST',
      token,
      body: { code: vizSnippets[lang], language: lang, challengeSlug: challenge?.slug || 'hello-world' },
    });
    const steps = Array.isArray(r.json?.trace) ? r.json.trace.length : 0;
    const ok = r.status === 200 && steps > 0;
    const detail = ok
      ? `steps=${steps} firstLine=${r.json.trace[0].line} lastOutput=${JSON.stringify(String(r.json.trace[steps - 1].output || '').slice(0, 40))}`
      : `http=${r.status} ${JSON.stringify(r.json)?.slice(0, 200)}`;
    console.log(`[${ok ? 'PASS' : 'FAIL'}] ${pad(lang, 11)} ${detail}`);
  }

  console.log('\nDone.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
