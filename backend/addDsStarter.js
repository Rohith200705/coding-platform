const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'src', 'seed', 'ds-problems.json');
const problems = JSON.parse(fs.readFileSync(file, 'utf-8'));

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

for (const p of problems) {
  const input = clean(p.inputDescription);
  const output = clean(p.outputDescription);
  const inComment = input ? `Input: ${input}` : '';
  const outComment = output ? `Output: ${output}` : '';
  const comments = [inComment, outComment].filter(Boolean);

  p.starterCode = {
    python: [
      'import sys',
      '',
      ...comments.map((c) => `# ${c}`),
      '',
      'data = sys.stdin.read().split()',
      '# Write your solution here',
      '',
    ].join('\n'),
    c: [
      '#include <stdio.h>',
      '',
      ...comments.map((c) => `// ${c}`),
      '',
      'int main() {',
      '    // Write your solution here',
      '    return 0;',
      '}',
      '',
    ].join('\n'),
    cpp: [
      '#include <iostream>',
      '#include <vector>',
      '#include <string>',
      'using namespace std;',
      '',
      ...comments.map((c) => `// ${c}`),
      '',
      'int main() {',
      '    // Write your solution here',
      '    return 0;',
      '}',
      '',
    ].join('\n'),
    java: [
      'import java.util.Scanner;',
      '',
      ...comments.map((c) => `// ${c}`),
      '',
      'public class Main {',
      '    public static void main(String[] args) {',
      '        Scanner sc = new Scanner(System.in);',
      '        // Write your solution here',
      '        sc.close();',
      '    }',
      '}',
      '',
    ].join('\n'),
    javascript: [
      'const readline = require("readline");',
      'const rl = readline.createInterface({ input: process.stdin });',
      '',
      ...comments.map((c) => `// ${c}`),
      '',
      'rl.on("line", (line) => {',
      '  // Write your solution here',
      '  rl.close();',
      '});',
      '',
    ].join('\n'),
  };
}

fs.writeFileSync(file, JSON.stringify(problems, null, 2) + '\n', 'utf-8');
console.log(`Added starter code to ${problems.length} data-structure problems (python, c, cpp, java, javascript)`);
