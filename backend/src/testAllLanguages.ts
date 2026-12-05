/**
 * Comprehensive compiler + visualization check for every supported language.
 * Run: npx tsx src/testAllLanguages.ts
 */
import { runConsole, runExecution } from './services/codeExecutionService';
import { generateExecutionTrace } from './services/visualizationService';

interface LangCase {
  language: string;
  code: string;
  input?: string;
  expectedOutput: string;
}

const consoleCases: LangCase[] = [
  {
    language: 'python',
    code: 'name = input()\nprint(f"Hello, {name}!")\n',
    input: 'World',
    expectedOutput: 'Hello, World!',
  },
  {
    language: 'c',
    code: '#include <stdio.h>\nint main(){ int a; if(scanf("%d",&a)==1) printf("Double=%d", a*2); return 0; }\n',
    input: '21',
    expectedOutput: 'Double=42',
  },
  {
    language: 'cpp',
    code: '#include <iostream>\nint main(){ int a; std::cin >> a; std::cout << "Triple=" << a*3; return 0; }\n',
    input: '14',
    expectedOutput: 'Triple=42',
  },
  {
    language: 'java',
    code: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int a = sc.nextInt();\n    System.out.print("Quad=" + a * 4);\n  }\n}\n',
    input: '10',
    expectedOutput: 'Quad=40',
  },
  {
    language: 'javascript',
    code: 'const readline = require("readline");\nconst rl = readline.createInterface({ input: process.stdin });\nrl.on("line", (l) => { console.log("Echo=" + l.trim()); rl.close(); });\n',
    input: 'hello',
    expectedOutput: 'Echo=hello',
  },
  // Theory languages should return status "theory"
  { language: 'html', code: '<h1>hi</h1>', expectedOutput: '' },
  { language: 'css', code: 'h1 { color: red; }', expectedOutput: '' },
  { language: 'react', code: 'export default () => <h1>hi</h1>;', expectedOutput: '' },
  { language: 'typescript', code: 'const x: number = 1; console.log(x);', expectedOutput: '' },
];

const executionCases: LangCase[] = [
  {
    language: 'python',
    code: 'a, b = map(int, input().split())\nprint(a + b)\n',
    input: '19 23',
    expectedOutput: '42',
  },
  {
    language: 'c',
    code: '#include <stdio.h>\nint main(){ int a,b; if(scanf("%d %d",&a,&b)==2) printf("%d", a+b); return 0; }\n',
    input: '19 23',
    expectedOutput: '42',
  },
  {
    language: 'cpp',
    code: '#include <iostream>\nint main(){ int a,b; std::cin >> a >> b; std::cout << a + b; return 0; }\n',
    input: '19 23',
    expectedOutput: '42',
  },
  {
    language: 'java',
    code: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int a = sc.nextInt();\n    int b = sc.nextInt();\n    System.out.print(a + b);\n  }\n}\n',
    input: '19 23',
    expectedOutput: '42',
  },
  {
    language: 'javascript',
    code: 'const readline = require("readline");\nconst rl = readline.createInterface({ input: process.stdin });\nconst lines = [];\nrl.on("line", (l) => lines.push(l));\nrl.on("close", () => {\n  const [a, b] = lines[0].trim().split(/\\s+/).map(Number);\n  console.log(a + b);\n});\n',
    input: '19 23',
    expectedOutput: '42',
  },
];

const visualizeCases: LangCase[] = [
  {
    language: 'python',
    code: 'total = 0\nfor i in range(1, 5):\n    total += i\nprint(total)\n',
    expectedOutput: '',
  },
  {
    language: 'c',
    code: '#include <stdio.h>\nint main(){\n  int total = 0;\n  for (int i = 1; i < 5; i++) total += i;\n  printf("%d", total);\n  return 0;\n}\n',
    expectedOutput: '',
  },
  {
    language: 'cpp',
    code: '#include <iostream>\nint main(){\n  int total = 0;\n  for (int i = 1; i < 5; i++) total += i;\n  std::cout << total;\n  return 0;\n}\n',
    expectedOutput: '',
  },
  {
    language: 'java',
    code: 'public class Main {\n  public static void main(String[] args) {\n    int total = 0;\n    for (int i = 1; i < 5; i++) total += i;\n    System.out.print(total);\n  }\n}\n',
    expectedOutput: '',
  },
  {
    language: 'javascript',
    code: 'let total = 0;\nfor (let i = 1; i < 5; i++) total += i;\nconsole.log(total);\n',
    expectedOutput: '',
  },
];

const pad = (s: string, n: number) => s.padEnd(n);

async function testConsole() {
  console.log('\n========== 1. CONSOLE / COMPILER CHECK (runConsole) ==========');
  for (const c of consoleCases) {
    const started = Date.now();
    const r = await runConsole(c.code, c.language, c.input ?? '');
    const ms = Date.now() - started;
    let verdict: string;
    if (c.expectedOutput === '') {
      verdict = r.status === 'theory' ? 'PASS (theory)' : `FAIL (expected theory status, got ${r.status})`;
    } else if (r.status === 'ok' && r.stdout === c.expectedOutput) {
      verdict = 'PASS';
    } else {
      verdict = `FAIL (status=${r.status})`;
    }
    console.log(
      `[${verdict}] ${pad(c.language, 12)} ${String(ms).padStart(5)}ms  stdout=${JSON.stringify(r.stdout)}${r.stderr ? `  stderr=${JSON.stringify(r.stderr.slice(0, 200))}` : ''}`
    );
  }
}

async function testExecution() {
  console.log('\n========== 2. TEST-CASE EXECUTION CHECK (runExecution) ==========');
  for (const c of executionCases) {
    const started = Date.now();
    const r = await runExecution(c.code, c.language, [{ input: c.input ?? '', expected: c.expectedOutput }]);
    const ms = Date.now() - started;
    const verdict = r.status === 'accepted' && r.passed === 1 ? 'PASS' : `FAIL (${r.status}, ${r.passed}/${r.total})`;
    console.log(`[${verdict}] ${pad(c.language, 12)} ${String(ms).padStart(5)}ms`);
    if (r.status !== 'accepted') {
      const tr = r.testResults[0];
      if (tr) console.log(`           expected=${JSON.stringify(tr.expected)} actual=${JSON.stringify(tr.actual.slice(0, 300))}`);
      if (r.compileOutput) console.log(`           compile=${JSON.stringify(r.compileOutput.slice(0, 300))}`);
      if (r.stderr) console.log(`           stderr=${JSON.stringify(r.stderr.slice(0, 300))}`);
    }
  }
}

async function testVisualization() {
  console.log('\n========== 3. VISUALIZATION CHECK (generateExecutionTrace) ==========');
  for (const c of visualizeCases) {
    const started = Date.now();
    try {
      const r = await generateExecutionTrace(c.code, c.language, '');
      const ms = Date.now() - started;
      const steps = Array.isArray(r.trace) ? r.trace.length : 0;
      const verdict = steps > 0 ? 'PASS' : `FAIL (0 steps${r.error ? `, error: ${r.error}` : ''})`;
      console.log(`[${verdict}] ${pad(c.language, 12)} ${String(ms).padStart(5)}ms  steps=${steps}`);
      if (steps > 0) {
        const s = r.trace[0];
        console.log(`           first step: line=${s.line} expr=${JSON.stringify((s.expression || '').slice(0, 60))} vars=${JSON.stringify(s.variables).slice(0, 120)}`);
        const last = r.trace[steps - 1];
        console.log(`           last  step: line=${last.line} expr=${JSON.stringify((last.expression || '').slice(0, 60))} output=${JSON.stringify((last.output || '').slice(0, 60))}`);
      }
      if (r.error) console.log(`           trace error: ${r.error}`);
    } catch (err: any) {
      const ms = Date.now() - started;
      console.log(`[FAIL] ${pad(c.language, 12)} ${String(ms).padStart(5)}ms  threw: ${err?.message || err}`);
    }
  }
}

async function main() {
  await testConsole();
  await testExecution();
  await testVisualization();
  console.log('\nDone.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
