import { execFile } from 'child_process';
import { promisify } from 'util';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomBytes } from 'crypto';
import { PYTHON_CMD } from './codeExecutionService';
import { traceNative } from './nativeTracer';
import { traceJava } from './javaTracer';

export interface TraceStep {
  step: number;
  line: number;
  function: string;
  variables: Record<string, unknown>;
  structures: Record<string, unknown>;
  expression?: string;
  value?: unknown;
  output: string;
}

interface PythonTraceResult {
  trace: TraceStep[];
  error?: string;
}

const execFileAsync = promisify(execFile);
const TRACE_TIMEOUT_MS = 5000;
const TRACE_MAX_BUFFER = 4 * 1024 * 1024;

const pythonTraceRunner = String.raw`
import contextlib
import io
import json
import sys

source_path, input_path = sys.argv[1], sys.argv[2]
with open(source_path, encoding="utf-8") as source_file:
    source = source_file.read()
with open(input_path, encoding="utf-8") as input_file:
    program_input = input_file.read()

class CappedOutput(io.TextIOBase):
    limit = 100000
    encoding = "utf-8"

    def __init__(self):
        self.parts = []
        self.length = 0

    def write(self, text):
        remaining = self.limit - self.length
        if remaining > 0:
            part = text[:remaining]
            self.parts.append(part)
            self.length += len(part)
        return len(text)

    def getvalue(self):
        return "".join(self.parts)

output = CappedOutput()
trace = []
trace_limit = 500
truncated = False

def snapshot(value, depth=0):
    if value is None or isinstance(value, (bool, int, str)):
        return value[:500] if isinstance(value, str) else value
    if isinstance(value, float):
        return value if value == value and abs(value) != float("inf") else str(value)
    if depth >= 3:
        return "<max depth>"
    if isinstance(value, (list, tuple)):
        items = [snapshot(item, depth + 1) for item in value[:30]]
        if len(value) > 30:
            items.append("...")
        return items
    if isinstance(value, dict):
        result = {}
        for key, item in list(value.items())[:30]:
            safe_key = key[:100] if isinstance(key, str) else str(key) if isinstance(key, (int, float, bool)) else "<" + type(key).__name__ + ">"
            result[safe_key] = snapshot(item, depth + 1)
        if len(value) > 30:
            result["..."] = "..."
        return result
    return "<" + type(value).__name__ + ">"

def capture(frame, event, argument):
    global truncated
    if frame.f_code.co_filename != source_path:
        return None
    if event not in ("line", "return"):
        return capture
    if len(trace) >= trace_limit:
        truncated = True
        sys.settrace(None)
        return None

    line = frame.f_lineno
    if event == "return":
        expression = "Return from " + frame.f_code.co_name
        value = snapshot(argument)
    else:
        lines = source.splitlines()
        expression = lines[line - 1].strip() if 0 < line <= len(lines) else ""
        value = None

    variables = {
        key: snapshot(item)
        for key, item in frame.f_locals.items()
        if not key.startswith("__")
    }
    trace.append({
        "step": len(trace) + 1,
        "line": line,
        "function": frame.f_code.co_name,
        "variables": variables,
        "structures": {
            key: item for key, item in variables.items()
            if isinstance(item, (list, dict))
        },
        "expression": expression or ("Return from " + frame.f_code.co_name),
        "value": value,
        "output": output.getvalue()[:100000],
    })
    return capture

runtime_error = None
original_stdin = sys.stdin
try:
    sys.stdin = io.StringIO(program_input)
    namespace = {"__name__": "__main__", "__file__": source_path}
    with contextlib.redirect_stdout(output):
        sys.settrace(capture)
        exec(compile(source, source_path, "exec"), namespace, namespace)
except BaseException as error:
    runtime_error = type(error).__name__ + ": " + str(error)
finally:
    sys.settrace(None)
    sys.stdin = original_stdin

if truncated and trace:
    trace[-1]["expression"] += " (trace limit reached)"

print(json.dumps({"trace": trace, "error": runtime_error}, allow_nan=False))
`;

async function tracePython(code: string, input: string): Promise<PythonTraceResult> {
  const directory = join(tmpdir(), 'abtalks-exec');
  await mkdir(directory, { recursive: true });

  const id = randomBytes(8).toString('hex');
  const sourcePath = join(directory, `${id}.py`);
  const inputPath = join(directory, `${id}.input`);
  const runnerPath = join(directory, `${id}-trace.py`);

  try {
    await Promise.all([
      writeFile(sourcePath, code, 'utf-8'),
      writeFile(inputPath, input, 'utf-8'),
      writeFile(runnerPath, pythonTraceRunner, 'utf-8'),
    ]);

    const { stdout } = await execFileAsync(
      PYTHON_CMD,
      [runnerPath, sourcePath, inputPath],
      {
        cwd: directory,
        timeout: TRACE_TIMEOUT_MS,
        maxBuffer: TRACE_MAX_BUFFER,
        windowsHide: true,
      }
    );

    return JSON.parse(stdout) as PythonTraceResult;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not generate execution trace: ${message}`);
  } finally {
    await Promise.all(
      [sourcePath, inputPath, runnerPath].map((path) =>
        unlink(path).catch(() => undefined)
      )
    );
  }
}

export const generateExecutionTrace = async (
  code: string,
  language: string,
  input = ''
): Promise<PythonTraceResult> => {
  if (language === 'python') {
    return tracePython(code, input);
  }
  if (language === 'c' || language === 'cpp') {
    // GDB line tracer (gcc -g + gdb batch mode) — see nativeTracer.ts
    return traceNative(code, language, input);
  }
  if (language === 'java') {
    // JDI line tracer (breakpoints on every source line) — see javaTracer.ts
    return traceJava(code, input);
  }

  throw new Error(
    'Step-by-step execution visualization currently supports Python, C, C++ and Java.'
  );
};
