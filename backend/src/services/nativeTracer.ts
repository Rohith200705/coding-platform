import { execFile } from 'child_process';
import { promisify } from 'util';
import { access, mkdir, readdir, readFile, unlink, writeFile } from 'fs/promises';
import { delimiter as pathDelimiter, dirname, join } from 'path';
import { tmpdir } from 'os';
import { randomBytes } from 'crypto';
import type { TraceStep } from './visualizationService';

const execFileAsync = promisify(execFile);

export interface NativeTraceResult {
  trace: TraceStep[];
  error?: string;
  truncated?: boolean;
}

const UNBUFFER_HEADER = [
  '#include <stdio.h>',
  '#ifdef __cplusplus',
  'extern "C" {',
  '#endif',
  '__attribute__((constructor)) static void abtalks_unbuffer_stdio(void) {',
  '    setvbuf(stdout, 0, _IONBF, 0);',
  '    setvbuf(stderr, 0, _IONBF, 0);',
  '}',
  '#ifdef __cplusplus',
  '}',
  '#endif',
  '',
].join('\n');

const STEP_LIMIT = 500;
const MAX_EXEC_STEPS = 3000;
const COMPILE_TIMEOUT_MS = 15000;
const GDB_TIMEOUT_MS = 12000;
const MAX_BUFFER = 8 * 1024 * 1024;

/* ------------------------------------------------------------------ */
/* Toolchain discovery: env vars -> PATH -> WinGet -> common folders   */
/* ------------------------------------------------------------------ */

type ToolName = 'gcc' | 'g++' | 'gdb';

const ENV_KEYS: Record<ToolName, string> = {
  gcc: 'GCC_CMD',
  'g++': 'GPP_CMD',
  gdb: 'GDB_CMD',
};

const toolCache = new Map<ToolName, string | null>();

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function findOnPath(command: string): Promise<string | null> {
  try {
    if (process.platform === 'win32') {
      const { stdout } = await execFileAsync('where', [command], {
        timeout: 5000,
        windowsHide: true,
      });
      const first = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)[0];
      return first || null;
    }
    // POSIX: `command -v` is a shell builtin, so this works even when the
    // `which` binary is absent (e.g. slim Docker images).
    const { stdout } = await execFileAsync('sh', ['-c', `command -v "${command}"`], {
      timeout: 5000,
    });
    const first = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)[0];
    return first || null;
  } catch {
    return null;
  }
}

async function candidateBinDirs(): Promise<string[]> {
  const bins: string[] = [];
  const add = (dir: string) => {
    if (dir && !bins.includes(dir)) bins.push(dir);
  };

  // winget portable installs (WinLibs MinGW) live under
  // %LOCALAPPDATA%\Microsoft\WinGet\Packages\<package>\mingw64\bin
  const wingetRoot = process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages')
    : null;
  if (wingetRoot) {
    try {
      const entries = await readdir(wingetRoot);
      for (const entry of entries) {
        if (!/winlibs|mingw/i.test(entry)) continue;
        add(join(wingetRoot, entry, 'mingw64', 'bin'));
        try {
          const nested = await readdir(join(wingetRoot, entry));
          for (const sub of nested) {
            add(join(wingetRoot, entry, sub, 'mingw64', 'bin'));
          }
        } catch {
          // not a directory — skip
        }
      }
    } catch {
      // no winget packages folder — skip
    }
  }

  add('C:\\msys64\\mingw64\\bin');
  add('C:\\msys64\\ucrt64\\bin');
  add('C:\\MinGW\\bin');
  add('C:\\TDM-GCC-64\\bin');

  return bins;
}

async function resolveTool(tool: ToolName): Promise<string | null> {
  const cached = toolCache.get(tool);
  if (cached !== undefined) return cached;

  const executable = process.platform === 'win32' ? `${tool}.exe` : tool;
  let found: string | null = null;

  const fromEnv = process.env[ENV_KEYS[tool]];
  if (fromEnv && (await fileExists(fromEnv))) {
    found = fromEnv;
  }

  if (!found) {
    const onPath = await findOnPath(tool);
    if (onPath && (await fileExists(onPath))) found = onPath;
  }

  if (!found) {
    for (const bin of await candidateBinDirs()) {
      const candidate = join(bin, executable);
      if (await fileExists(candidate)) {
        found = candidate;
        break;
      }
    }
  }

  toolCache.set(tool, found);
  return found;
}

/** Exposed for health/diagnostics endpoints and tests. */
export async function getNativeToolchain(): Promise<{ compiler: string | null; gdb: string | null }> {
  return {
    compiler: (await resolveTool('gcc')) || (await resolveTool('g++')),
    gdb: await resolveTool('gdb'),
  };
}

/** Invalidate cached discovery (used after installing tools). */
export function resetToolchainCache(): void {
  toolCache.clear();
}

/* ------------------------------------------------------------------ */
/* GDB Python tracer                                                   */
/* ------------------------------------------------------------------ */

/**
 * Runs inside gdb. Steps through the program, recording one step per source
 * line of the user's file — the C equivalent of Python's sys.settrace hook.
 * Paths are substituted before the script is written.
 */
const GDB_TRACER_PY = `
import gdb
import json
import os

SOURCE = __SOURCE__
INPUT = __INPUT__
OUTPUT = __OUTPUT__
RESULT = __RESULT__
EXE = __EXE__
LIMIT = __STEP_LIMIT__
MAX_EXEC = __MAX_EXEC__

result = {"trace": [], "error": None, "truncated": False}

def dump():
    try:
        with open(RESULT, "w", encoding="utf-8") as handle:
            json.dump(result, handle, ensure_ascii=False)
    except Exception:
        pass

def norm(path):
    try:
        return os.path.normcase(os.path.abspath(path))
    except Exception:
        return path

SOURCE_NORM = norm(SOURCE)

def read_output():
    try:
        with open(OUTPUT, "r", encoding="utf-8", errors="replace") as handle:
            return handle.read()[:100000]
    except Exception:
        return ""

def fmt(value, depth=0):
    try:
        if value.is_optimized_out:
            return "<optimized out>"
        vtype = value.type
        if vtype is None:
            return "<no type>"
        vtype = vtype.strip_typedefs()
        code = vtype.code
        if code == gdb.TYPE_CODE_BOOL:
            return bool(value)
        if code in (gdb.TYPE_CODE_INT, gdb.TYPE_CODE_ENUM, gdb.TYPE_CODE_CHAR):
            number = int(value)
            if code == gdb.TYPE_CODE_CHAR and 32 <= number < 127:
                return "'%s' (%d)" % (chr(number), number)
            return number
        if code == gdb.TYPE_CODE_FLT:
            return float(value)
        if code == gdb.TYPE_CODE_PTR:
            address = int(value)
            if address == 0:
                return "NULL"
            try:
                target = vtype.target()
                if target is not None and target.strip_typedefs().code == gdb.TYPE_CODE_CHAR:
                    text = value.string(encoding="utf-8", errors="replace", length=64)
                    return '0x%x -> "%s"' % (address, text)
            except Exception:
                pass
            return "0x%x" % address
        if code == gdb.TYPE_CODE_ARRAY:
            if depth >= 3:
                return "<max depth>"
            try:
                low, high = int(vtype.range[0]), int(vtype.range[1])
                count = high - low + 1
                items = [fmt(value[index], depth + 1) for index in range(min(count, 30))]
                if count > 30:
                    items.append("...")
                return items
            except Exception:
                return "<array>"
        if code in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION):
            if depth >= 3:
                return "<max depth>"
            fields = {}
            try:
                for index, field in enumerate(vtype.fields()):
                    if index >= 30:
                        fields["..."] = "..."
                        break
                    if field.name is None:
                        continue
                    try:
                        fields[field.name] = fmt(value[field.name], depth + 1)
                    except Exception:
                        fields[field.name] = "<unavailable>"
                return fields
            except Exception:
                return "<" + str(vtype) + ">"
        if code == gdb.TYPE_CODE_STRING:
            try:
                return value.string(encoding="utf-8", errors="replace", length=200)
            except Exception:
                pass
        return "<" + str(vtype) + ">"
    except Exception:
        return "<error>"

def collect_variables(frame):
    variables = {}
    try:
        block = frame.block()
        while block is not None:
            for symbol in block:
                try:
                    if not (symbol.is_variable or symbol.is_argument):
                        continue
                except Exception:
                    continue
                name = symbol.name
                if not name or name in variables:
                    continue
                try:
                    variables[name] = fmt(symbol.value(frame))
                except Exception:
                    variables[name] = "<unavailable>"
            block = block.superblock
    except Exception:
        pass
    return variables

def function_name(frame):
    try:
        name = frame.name() or "?"
    except Exception:
        name = "?"
    return name.split("(")[0].split(" [")[0].strip() or "?"

source_lines = []
try:
    with open(SOURCE, "r", encoding="utf-8", errors="replace") as handle:
        source_lines = handle.read().splitlines()
except Exception:
    pass

def record(frame, line):
    text = source_lines[line - 1].strip() if 0 < line <= len(source_lines) else ""
    variables = collect_variables(frame)
    structures = dict((key, val) for key, val in variables.items() if isinstance(val, (list, dict)))
    result["trace"].append({
        "step": len(result["trace"]) + 1,
        "line": int(line),
        "function": function_name(frame),
        "variables": variables,
        "structures": structures,
        "expression": text,
        "output": read_output(),
    })

def sal_of(frame):
    try:
        return frame.find_sal()
    except Exception:
        return None

def in_source(frame):
    try:
        sal = sal_of(frame)
        if not sal or not sal.symtab or not sal.line or sal.line <= 0:
            return None
        if norm(sal.symtab.filename) != SOURCE_NORM:
            return None
        return int(sal.line)
    except Exception:
        return None

def stop_reason():
    # "step" output does not carry signal text (it goes to gdb's console),
    # so ask gdb directly where the inferior stopped.
    try:
        info = gdb.execute("info program", to_string=True)
    except Exception:
        return None
    for line in info.splitlines():
        if "stopped with signal" in line:
            return line.strip()
    return None

try:
    gdb.execute("set pagination off")
    gdb.execute("set confirm off")
    gdb.execute('file "' + EXE + '"')
    gdb.execute("break main")
    gdb.execute('run < "' + INPUT + '" > "' + OUTPUT + '"')
except gdb.error as exc:
    message = str(exc)
    result["error"] = message.splitlines()[0] if message else "could not start program"
    dump()
    raise SystemExit

# Record the position the program stopped at BEFORE the first step, so the
# first statement of main is not skipped.
try:
    frame = gdb.selected_frame()
    line = in_source(frame)
    if line:
        record(frame, line)
except Exception:
    pass

executed = 0
last_recorded = None
if result["trace"]:
    last_recorded = (result["trace"][-1]["line"], result["trace"][-1]["function"])

try:
    while len(result["trace"]) < LIMIT and executed < MAX_EXEC:
        executed += 1
        try:
            output = gdb.execute("step", to_string=True)
        except gdb.error as exc:
            message = str(exc)
            low = message.lower()
            # Normal termination paths: inferior gone, or no frame left to
            # step from. Anything else is a real failure worth reporting.
            if "not being run" in low or "exit" in low or "no frame" in low:
                break
            result["error"] = message.splitlines()[0] if message else "execution stopped"
            break

        low = output.lower()
        if "received signal" in low:
            result["error"] = output.strip().splitlines()[0] if output.strip() else "program stopped by signal"
            try:
                frame = gdb.selected_frame()
                line = in_source(frame)
                if line and (line, function_name(frame)) != last_recorded:
                    record(frame, line)
            except Exception:
                pass
            break
        if "exited" in low:
            break

        # The signal message never reaches "output" (empty string on gdb 18),
        # so check where the inferior actually stopped.
        reason = stop_reason()
        if reason:
            result["error"] = reason
            try:
                frame = gdb.selected_frame()
                line = in_source(frame)
                if line and (line, function_name(frame)) != last_recorded:
                    record(frame, line)
            except Exception:
                pass
            break

        try:
            frame = gdb.selected_frame()
            line = in_source(frame)
            if line is None:
                continue
            key = (line, function_name(frame))
            if key == last_recorded:
                continue
            last_recorded = key
            record(frame, line)
        except gdb.error as exc:
            message = str(exc)
            if message and not result["error"]:
                result["error"] = message.splitlines()[0]
            break
        except Exception:
            continue

    if len(result["trace"]) >= LIMIT or executed >= MAX_EXEC:
        result["truncated"] = True
        if result["trace"]:
            tail = result["trace"][-1]
            tail["expression"] = (tail.get("expression") or "") + " (trace limit reached)"
except Exception as exc:
    result["error"] = str(exc)
finally:
    dump()
`;

function buildTracerScript(paths: {
  source: string;
  input: string;
  output: string;
  result: string;
  exe: string;
}): string {
  // Forward slashes work for every API involved (gdb, Windows, Python) and
  // avoid backslash-escape problems inside the gdb command file.
  const q = (value: string) => JSON.stringify(value.replace(/\\/g, '/'));
  return GDB_TRACER_PY.replace('__SOURCE__', q(paths.source))
    .replace('__INPUT__', q(paths.input))
    .replace('__OUTPUT__', q(paths.output))
    .replace('__RESULT__', q(paths.result))
    .replace('__EXE__', q(paths.exe))
    .replace('__STEP_LIMIT__', String(STEP_LIMIT))
    .replace('__MAX_EXEC__', String(MAX_EXEC_STEPS));
}

function buildGdbScript(tracerPath: string): string {
  const quoted = JSON.stringify(tracerPath.replace(/\\/g, '/'));
  return [
    'set pagination off',
    'set confirm off',
    'set python print-stack full',
    'python',
    `exec(compile(open(${quoted}, encoding="utf-8").read(), "tracer.py", "exec"))`,
    'end',
    '',
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export async function traceNative(
  code: string,
  language: string,
  input: string,
): Promise<NativeTraceResult> {
  const isCpp = language === 'cpp';
  const compiler = await resolveTool(isCpp ? 'g++' : 'gcc');
  const gdb = await resolveTool('gdb');

  if (!compiler || !gdb) {
    throw new Error(
      'C/C++ visualization requires gcc and gdb. Install them with: winget install BrechtSanders.WinLibs.POSIX.UCRT',
    );
  }

  const directory = join(tmpdir(), 'abtalks-exec');
  await mkdir(directory, { recursive: true });

  const id = randomBytes(8).toString('hex');
  const sourcePath = join(directory, `${id}.${isCpp ? 'cpp' : 'c'}`);
  const inputPath = join(directory, `${id}.input.txt`);
  const outputPath = join(directory, `${id}.output.txt`);
  const exePath = join(directory, `${id}.exe`);
  const tracerPath = join(directory, `${id}-tracer.py`);
  const scriptPath = join(directory, `${id}.gdb`);
  const resultPath = join(directory, `${id}.result.json`);
  const unbufferHeaderPath = join(directory, `${id}-unbuf.h`);
  const tempFiles = [sourcePath, inputPath, outputPath, exePath, tracerPath, scriptPath, resultPath, unbufferHeaderPath];

  // The inferior is spawned by gdb, so it inherits gdb's environment.
  // Prepend the toolchain bin dir so C++ programs find libstdc++ DLLs even
  // when gcc was never added to the system PATH.
  const toolchainBin = dirname(compiler);
  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${toolchainBin}${pathDelimiter}${process.env.PATH || ''}`,
  };

  try {
    await Promise.all([
      writeFile(sourcePath, code, 'utf-8'),
      writeFile(inputPath, input, 'utf-8'),
      // Windows fully-buffers stdout when it is redirected to a file, so
      // captured program output would only flush at exit (or never on a
      // crash). Force line buffering from a constructor injected at compile
      // time — transparent to the user's code.
      writeFile(unbufferHeaderPath, UNBUFFER_HEADER, 'utf-8'),
      writeFile(
        tracerPath,
        buildTracerScript({
          source: sourcePath,
          input: inputPath,
          output: outputPath,
          result: resultPath,
          exe: exePath,
        }),
        'utf-8',
      ),
      writeFile(scriptPath, buildGdbScript(tracerPath), 'utf-8'),
    ]);

    // 1. Compile with debug info (-g, no optimisation so every variable
    //    stays inspectable; -w keeps compiler warnings out of the error path).
    //    The -include header forces unbuffered stdio so gdb redirection
    //    captures output as it is produced.
    try {
      await execFileAsync(
        compiler,
        ['-g', '-O0', '-w', '-include', unbufferHeaderPath, '-o', exePath, sourcePath],
        {
          cwd: directory,
          timeout: COMPILE_TIMEOUT_MS,
          windowsHide: true,
          maxBuffer: MAX_BUFFER,
          env: childEnv,
        },
      );
    } catch (error) {
      const stderr =
        error && typeof (error as { stderr?: unknown }).stderr === 'string'
          ? ((error as { stderr: string }).stderr as string)
          : '';
      const message = stderr.trim().split(/\r?\n/).slice(0, 6).join('\n');
      throw new Error(
        `Compilation failed:\n${message || (error instanceof Error ? error.message : String(error))}`,
      );
    }

    // 2. Run under gdb with the line tracer. gdb may exit non-zero even on
    //    success (e.g. the traced program crashed), so result.json wins.
    try {
      await execFileAsync(gdb, ['-batch', '-nx', '-x', scriptPath], {
        cwd: directory,
        timeout: GDB_TIMEOUT_MS,
        windowsHide: true,
        maxBuffer: MAX_BUFFER,
        env: childEnv,
      });
    } catch (error) {
      if (!(await fileExists(resultPath))) {
        const stderr =
          error && typeof (error as { stderr?: unknown }).stderr === 'string'
            ? ((error as { stderr: string }).stderr as string)
            : '';
        const stdout =
          error && typeof (error as { stdout?: unknown }).stdout === 'string'
            ? ((error as { stdout: string }).stdout as string)
            : '';
        const detail = (stderr || stdout).trim().split(/\r?\n/).slice(-4).join('\n');
        throw new Error(
          `Could not generate execution trace: ${
            detail || (error instanceof Error ? error.message : String(error))
          }`,
        );
      }
    }

    // 3. Collect the trace the Python tracer wrote.
    if (!(await fileExists(resultPath))) {
      throw new Error('Could not generate execution trace: gdb produced no output.');
    }
    const raw = await readFile(resultPath, 'utf-8');
    const parsed = JSON.parse(raw) as NativeTraceResult;
    if (!Array.isArray(parsed.trace)) parsed.trace = [];
    return parsed;
  } finally {
    await Promise.all(tempFiles.map((file) => unlink(file).catch(() => undefined)));
  }
}
