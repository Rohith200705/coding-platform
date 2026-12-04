import mongoose from 'mongoose';
import dns from 'dns';
import { env } from './config/env';
import { Challenge } from './models/Challenge';
import { runExecution } from './services/codeExecutionService';

// Local resolver refuses SRV queries; use Google DNS (mirrors config/db.ts).
dns.setServers(['8.8.8.8', '8.8.4.4']);

interface Case {
  course: string;
  day: number;
  language: string;
  code: string;
  /** 'accepted' = must pass every test, 'runs' = must compile & run (any verdict) */
  expect?: 'accepted' | 'runs';
}

const solutions: Case[] = [
  // python course (python / javascript / cpp tabs)
  { course: 'python', day: 1, language: 'python', code: 'print("Hello, World!")\n' },
  { course: 'python', day: 1, language: 'javascript', code: 'console.log("Hello, World!");\n' },
  { course: 'python', day: 1, language: 'cpp', code: '#include <iostream>\nint main(){ std::cout << "Hello, World!"; return 0; }\n' },

  // c course
  { course: 'c', day: 1, language: 'c', code: '#include <stdio.h>\nint main(){ printf("Hello, World!"); return 0; }\n' },

  // cpp course
  { course: 'cpp', day: 1, language: 'cpp', code: '#include <iostream>\nint main(){ std::cout << "Hello, World!"; return 0; }\n' },

  // java course
  {
    course: 'java', day: 1, language: 'java',
    code: 'public class Main {\n  public static void main(String[] args) {\n    System.out.print("Hello, World!");\n  }\n}\n',
  },

  // web course: theory languages auto-pass, javascript actually executes
  { course: 'web', day: 1, language: 'html', code: '<!DOCTYPE html>\n<html><body><h1>Hello</h1></body></html>\n' },
  { course: 'web', day: 25, language: 'javascript', code: 'console.log("variables declared");\n' },

  // data-structure course (all 5 languages it offers)
  {
    course: 'data-structure', day: 1, language: 'python',
    code: 'import sys\ndata = sys.stdin.read().split()\nn = int(data[0])\narr = list(map(int, data[1:1+n]))\nprint(" ".join(map(str, reversed(arr))))\n',
  },
  {
    course: 'data-structure', day: 1, language: 'c',
    code: '#include <stdio.h>\n#include <stdlib.h>\nint main(){ int n; if(scanf("%d",&n)!=1) return 0; int* a=(int*)malloc(n*sizeof(int)); for(int i=0;i<n;i++) scanf("%d",&a[i]); for(int i=n-1;i>=0;i--){ printf("%d", a[i]); if(i) putchar(\' \'); } free(a); return 0; }\n',
  },
  {
    course: 'data-structure', day: 1, language: 'cpp',
    code: '#include <iostream>\n#include <vector>\nusing namespace std;\nint main(){ int n; if(!(cin>>n)) return 0; vector<int> a(n); for(int i=0;i<n;i++) cin>>a[i]; for(int i=n-1;i>=0;i--) cout<<a[i]<<(i?" ":""); return 0; }\n',
  },
  {
    course: 'data-structure', day: 1, language: 'java',
    code: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    int[] a = new int[n];\n    for (int i = 0; i < n; i++) a[i] = sc.nextInt();\n    StringBuilder sb = new StringBuilder();\n    for (int i = n - 1; i >= 0; i--) { sb.append(a[i]); if (i > 0) sb.append(" "); }\n    System.out.print(sb);\n  }\n}\n',
  },
  {
    course: 'data-structure', day: 1, language: 'javascript',
    code: 'const readline = require("readline");\nconst rl = readline.createInterface({ input: process.stdin });\nconst lines = [];\nrl.on("line", (l) => lines.push(l));\nrl.on("close", () => {\n  const n = parseInt(lines[0], 10);\n  const arr = lines[1].trim().split(/\\s+/).slice(0, n);\n  console.log(arr.reverse().join(" "));\n});\n',
  },
];

// The shipped starter code itself must compile/run in the editor for every course.
const starters: Case[] = [
  { course: 'python', day: 5, language: 'python', code: '# Write your solution here\n', expect: 'runs' },
  { course: 'c', day: 5, language: 'c', code: '#include <stdio.h>\n\nint main() {\n    // Write your solution here\n    return 0;\n}\n', expect: 'runs' },
  { course: 'cpp', day: 5, language: 'cpp', code: '#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}\n', expect: 'runs' },
  { course: 'java', day: 5, language: 'java', code: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your solution here\n        sc.close();\n    }\n}\n', expect: 'runs' },
  { course: 'web', day: 1, language: 'html', code: '<!DOCTYPE html>\n<html><body><h1>My Page</h1></body></html>\n', expect: 'runs' },
];

async function main() {
  await mongoose.connect(env.MONGODB_URI);

  let pass = 0;
  let fail = 0;

  const runCase = async (c: Case) => {
    const expect = c.expect ?? 'accepted';
    const challenge = (await Challenge.findOne({ course: c.course, day: c.day }).lean()) as any;
    if (!challenge) {
      console.log(`[FAIL] ${c.course} day ${c.day} (${c.language}): challenge not found`);
      fail++;
      return;
    }
    const testCases = challenge.testCases.map((tc: any) => ({
      input: tc.input,
      expected: tc.expectedOutput,
    }));

    const started = Date.now();
    const result = await runExecution(c.code, c.language, testCases, c.course);
    const ms = Date.now() - started;

    const hardFailure = ['compilation_error', 'runtime_error', 'timeout'].includes(result.status);
    const ok = expect === 'accepted' ? result.status === 'accepted' : !hardFailure;
    if (ok) pass++; else fail++;

    const label = expect === 'accepted' ? 'solution' : 'starter ';
    console.log(
      `[${ok ? 'PASS' : 'FAIL'}] ${label} ${c.course.padEnd(14)} day ${String(c.day).padStart(2)} ${c.language.padEnd(10)} -> ${result.status} (${result.passed}/${result.total}) ${ms}ms`
    );
    if (!ok) {
      console.log(`         compile: ${result.compileOutput || '-'}`);
      console.log(`         stderr : ${result.stderr || '-'}`);
      const first = result.testResults[0];
      if (first) console.log(`         expected="${first.expected}" actual="${first.actual}"`);
    }
  };

  console.log('== Solutions (must pass all test cases) ==');
  for (const c of solutions) await runCase(c);
  console.log('== Starter code (must compile and run) ==');
  for (const c of starters) await runCase(c);

  console.log('');
  console.log(`Compiler check: ${pass} passed, ${fail} failed`);
  await mongoose.disconnect();
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
