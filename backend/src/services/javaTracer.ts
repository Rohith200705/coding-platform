import { execFile } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';
import { mkdir, readFile, rm, stat, writeFile } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomBytes } from 'crypto';
import { JAVA_HOME } from './codeExecutionService';
import type { TraceStep } from './visualizationService';

const execFileAsync = promisify(execFile);

export interface JavaTraceResult {
  trace: TraceStep[];
  error?: string;
  truncated?: boolean;
}

const STEP_LIMIT = 500;
// The tracer gives up (and marks the trace truncated) after this long, so an
// infinite loop still returns a usable trace instead of hanging the request.
const TRACE_BUDGET_MS = 12000;
const COMPILE_TIMEOUT_MS = 15000;
const TRACE_TIMEOUT_MS = 30000;
const HELPER_COMPILE_TIMEOUT_MS = 20000;
const MAX_BUFFER = 8 * 1024 * 1024;

function toolPath(name: string): string {
  if (JAVA_HOME) {
    const base = join(JAVA_HOME, 'bin', name);
    return process.platform === 'win32' ? `${base}.exe` : base;
  }
  return name;
}

const JAVAC = toolPath('javac');
const JAVA = toolPath('java');

function extractClassName(code: string): string {
  const publicClass = code.match(/\bpublic\s+class\s+(\w+)/);
  if (publicClass) return publicClass[1];
  const anyClass = code.match(/\bclass\s+(\w+)/);
  if (anyClass) return anyClass[1];
  return 'Main';
}

/* ------------------------------------------------------------------ */
/* JDI tracer helper                                                   */
/* ------------------------------------------------------------------ */

/**
 * A small Java program compiled once on first use. It launches the user's
 * program as a JDWP debuggee, installs a breakpoint on every source line of
 * the user's classes, and records one trace step per hit — the Java
 * equivalent of Python's sys.settrace hook and the C gdb tracer.
 *
 * Written as String.raw so backslashes survive into the .java source.
 * (No backticks or `${` sequences allowed inside.)
 */
const HELPER_SOURCE = String.raw`import com.sun.jdi.*;
import com.sun.jdi.connect.AttachingConnector;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

public class JavaTraceRunner {
    static final int OUTPUT_LIMIT = 100000;

    static final List<String> steps = new ArrayList<String>();
    static final StringBuilder outputBuf = new StringBuilder();
    static String error = null;
    static boolean truncated = false;

    static final Set<String> userClasses = new HashSet<String>();
    static final Set<Location> breakpointLocations = new HashSet<Location>();
    static EventRequestManager erm = null;
    static String[] sourceLines = new String[0];
    static int stepLimit = 500;
    static String lastKey = null;
    // JDWP handshake: the debuggee prints the port it listens on (to stdout
    // on some JDKs, stderr on others) before it starts running user code.
    static final int[] jdwpPort = new int[] { -1 };
    static final CountDownLatch jdwpReady = new CountDownLatch(1);

    static boolean tryParseBanner(String line) {
        if (line != null && line.contains("Listening for transport dt_socket at address:")) {
            try {
                jdwpPort[0] = Integer.parseInt(line.substring(line.lastIndexOf(':') + 1).trim());
            } catch (NumberFormatException ignored) {
            }
            jdwpReady.countDown();
            return true;
        }
        return false;
    }

    public static void main(String[] args) {
        String resultPath = args[3];
        try {
            run(args);
        } catch (Throwable t) {
            if (error == null) {
                error = "tracer failure: " + t;
            }
        } finally {
            writeResult(resultPath);
        }
    }

    static void run(String[] args) throws Exception {
        String classesDir = args[0];
        String mainClass = args[1];
        String inputPath = args[2];
        stepLimit = Integer.parseInt(args[4]);
        long budget = Long.parseLong(args[5]);
        String sourcePath = args[6];

        try {
            sourceLines = Files.readAllLines(Paths.get(sourcePath), StandardCharsets.UTF_8).toArray(new String[0]);
        } catch (IOException ignored) {
        }

        collectClasses(Paths.get(classesDir), Paths.get(classesDir), userClasses);
        if (userClasses.isEmpty()) {
            error = "no compiled classes found";
            return;
        }

        String javaExe = System.getProperty("java.home") + File.separator + "bin" + File.separator + "java";
        Process spawned;
        try {
            ProcessBuilder pb = new ProcessBuilder(
                    javaExe,
                    "-agentlib:jdwp=transport=dt_socket,server=y,suspend=y,address=127.0.0.1:0",
                    "-cp", classesDir, mainClass);
            pb.redirectInput(new File(inputPath));
            pb.redirectErrorStream(false);
            spawned = pb.start();
        } catch (IOException e) {
            error = "could not start the Java runtime: " + e.getMessage();
            return;
        }

        final Process debuggee = spawned;

        // The banner is the first line on one of the two streams; scan both.
        Thread outReader = new Thread(new Runnable() {
            public void run() {
                try {
                    InputStream in = debuggee.getInputStream();
                    byte[] buf = new byte[4096];
                    StringBuilder head = new StringBuilder();
                    boolean headDone = false;
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        String chunk = new String(buf, 0, n, StandardCharsets.UTF_8);
                        if (headDone) {
                            appendOutput(chunk);
                            continue;
                        }
                        head.append(chunk);
                        int nl = head.indexOf("\n");
                        if (nl >= 0) {
                            String first = head.substring(0, nl);
                            String rest = head.substring(nl + 1);
                            headDone = true;
                            if (!tryParseBanner(first)) {
                                appendOutput(first + "\n");
                            }
                            if (rest.length() > 0) {
                                appendOutput(rest);
                            }
                        } else if (head.length() > 512) {
                            // Far too long to be the JDWP banner: plain output.
                            headDone = true;
                            appendOutput(head.toString());
                            head.setLength(0);
                        }
                    }
                    if (!headDone && head.length() > 0 && !tryParseBanner(head.toString())) {
                        appendOutput(head.toString());
                    }
                    in.close();
                } catch (IOException ignored) {
                } finally {
                    // Unblock the main thread if the debuggee dies before
                    // any banner appeared.
                    jdwpReady.countDown();
                }
            }
        });
        Thread errReader = new Thread(new Runnable() {
            public void run() {
                try {
                    BufferedReader r = new BufferedReader(new InputStreamReader(debuggee.getErrorStream(), StandardCharsets.UTF_8));
                    String line;
                    while ((line = r.readLine()) != null) {
                        if (!tryParseBanner(line)) {
                            appendOutput(line + "\n");
                        }
                    }
                    r.close();
                } catch (IOException ignored) {
                } finally {
                    jdwpReady.countDown();
                }
            }
        });
        outReader.setDaemon(true);
        errReader.setDaemon(true);
        outReader.start();
        errReader.start();

        VirtualMachine vm = null;
        try {
            boolean ready = jdwpReady.await(10, TimeUnit.SECONDS);
            if (!ready || jdwpPort[0] < 0) {
                // Give the debuggee a moment to finish exiting so a program
                // that died before the JDWP banner is reported correctly.
                debuggee.waitFor(1500, TimeUnit.MILLISECONDS);
                if (!debuggee.isAlive()) {
                    error = "could not run the program: " + outputSnapshot().trim();
                } else {
                    error = "could not start the Java debugger";
                }
                return;
            }

            vm = attach("127.0.0.1", String.valueOf(jdwpPort[0]));
            erm = vm.eventRequestManager();

            // Fire once per user class as it is loaded, so breakpoints can be
            // placed on every executable source line.
            ClassPrepareRequest cpr = erm.createClassPrepareRequest();
            for (String cn : userClasses) {
                cpr.addClassFilter(cn);
            }
            cpr.setSuspendPolicy(EventRequest.SUSPEND_ALL);
            cpr.enable();

            // Catch exceptions that escape the program so they can be
            // reported as the trace error (like a Python traceback).
            ExceptionRequest exr = erm.createExceptionRequest(null, false, true);
            exr.setSuspendPolicy(EventRequest.SUSPEND_ALL);
            exr.enable();

            vm.resume();

            long start = System.currentTimeMillis();
            boolean finished = false;
            while (!finished) {
                if (System.currentTimeMillis() - start > budget) {
                    truncated = true;
                    break;
                }

                EventSet set = null;
                try {
                    set = vm.eventQueue().remove(200);
                } catch (VMDisconnectedException vde) {
                    break;
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                } catch (Exception other) {
                    break;
                }
                if (set == null) {
                    continue;
                }

                boolean dying = false;
                for (Event e : set) {
                    if (e instanceof VMDeathEvent || e instanceof VMDisconnectEvent) {
                        dying = true;
                    } else if (e instanceof ClassPrepareEvent) {
                        installBreakpoints(((ClassPrepareEvent) e).referenceType());
                    } else if (e instanceof BreakpointEvent) {
                        record((BreakpointEvent) e);
                        if (steps.size() >= stepLimit) {
                            truncated = true;
                            finished = true;
                        }
                    } else if (e instanceof ExceptionEvent) {
                        handleError((ExceptionEvent) e);
                        finished = true;
                    }
                }
                try {
                    set.resume();
                } catch (Exception ignored) {
                }
                if (dying) {
                    break;
                }
            }
        } finally {
            try {
                if (vm != null) {
                    vm.dispose();
                }
            } catch (Exception ignored) {
            }
            try {
                if (debuggee.isAlive()) {
                    debuggee.destroy();
                }
                if (!debuggee.waitFor(2, TimeUnit.SECONDS)) {
                    debuggee.destroyForcibly();
                }
            } catch (Exception ignored) {
            }
        }
    }

    static VirtualMachine attach(String host, String port) throws Exception {
        // The socket connector was renamed across JDK versions
        // (SocketAttachingConnector -> SocketAttach), so identify it by its
        // arguments instead of by name.
        AttachingConnector connector = null;
        for (AttachingConnector c : Bootstrap.virtualMachineManager().attachingConnectors()) {
            Map<String, Connector.Argument> args = c.defaultArguments();
            if (args.containsKey("hostname") && args.containsKey("port")) {
                connector = c;
                break;
            }
        }
        if (connector == null) {
            throw new RuntimeException("JDWP socket connector is not available");
        }
        Map<String, Connector.Argument> arguments = connector.defaultArguments();
        arguments.get("hostname").setValue(host);
        arguments.get("port").setValue(port);
        return connector.attach(arguments);
    }

    static void collectClasses(Path dir, Path root, Set<String> out) throws IOException {
        DirectoryStream<Path> stream;
        try {
            stream = Files.newDirectoryStream(dir);
        } catch (IOException e) {
            return;
        }
        try {
            for (Path p : stream) {
                if (Files.isDirectory(p)) {
                    collectClasses(p, root, out);
                } else {
                    String name = p.getFileName().toString();
                    if (name.endsWith(".class")) {
                        String rel = root.relativize(p).toString().replace(File.separatorChar, '.');
                        rel = rel.substring(0, rel.length() - ".class".length());
                        if (!rel.equals("module-info") && !rel.endsWith("package-info")) {
                            out.add(rel);
                        }
                    }
                }
            }
        } finally {
            stream.close();
        }
    }

    static void installBreakpoints(ReferenceType rt) {
        try {
            // ReferenceType.allLineLocations() is portable across JDK
            // versions (Method.lineTable() was removed in newer JDKs).
            List<Location> locations;
            try {
                locations = rt.allLineLocations();
            } catch (AbsentInformationException e) {
                return;
            }
            for (Location loc : locations) {
                if (!breakpointLocations.add(loc)) {
                    continue;
                }
                try {
                    BreakpointRequest br = erm.createBreakpointRequest(loc);
                    br.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                    br.enable();
                } catch (Exception ignored) {
                }
            }
        } catch (Exception ignored) {
        }
    }

    static void record(BreakpointEvent ev) {
        try {
            Location loc = ev.location();
            int line = loc.lineNumber();
            if (line < 0) {
                return;
            }
            String method = loc.method().name();
            ThreadReference thread = ev.thread();

            LinkedHashMap<String, Object> variables = new LinkedHashMap<String, Object>();
            try {
                StackFrame frame = thread.frame(0);
                try {
                    for (LocalVariable lv : frame.visibleVariables()) {
                        variables.put(lv.name(), snapshot(frame.getValue(lv), 0));
                    }
                } catch (AbsentInformationException ignored) {
                }
                ObjectReference thisObj = frame.thisObject();
                if (thisObj != null) {
                    try {
                        for (Field f : thisObj.referenceType().visibleFields()) {
                            String name = f.name();
                            if (!variables.containsKey(name)) {
                                variables.put(name, snapshot(thisObj.getValue(f), 0));
                            }
                        }
                    } catch (Exception ignored) {
                    }
                }
            } catch (Exception ignored) {
            }

            // Static fields of the class the line belongs to. (Avoids
            // ReferenceType.staticFields(), which newer JDKs removed.)
            try {
                ReferenceType rt = loc.declaringType();
                List<Field> statics = new ArrayList<Field>();
                for (Field f : rt.fields()) {
                    if (f.isStatic()) {
                        statics.add(f);
                    }
                }
                if (!statics.isEmpty()) {
                    Map<Field, Value> values = rt.getValues(statics);
                    for (Field f : statics) {
                        String name = f.name();
                        if (!variables.containsKey(name)) {
                            variables.put(name, snapshot(values.get(f), 0));
                        }
                    }
                }
            } catch (Exception ignored) {
            }

            String output = outputSnapshot();
            String expression = (line >= 1 && line <= sourceLines.length) ? sourceLines[line - 1].trim() : "";

            // Several bytecodes map to the same source line; collapse repeats
            // only when nothing observable changed.
            String key = line + "\u0001" + method + "\u0001" + json(variables) + "\u0001" + output;
            if (key.equals(lastKey)) {
                return;
            }
            lastKey = key;

            LinkedHashMap<String, Object> structures = new LinkedHashMap<String, Object>();
            for (Map.Entry<String, Object> en : variables.entrySet()) {
                Object v = en.getValue();
                if (v instanceof List || v instanceof Map) {
                    structures.put(en.getKey(), v);
                }
            }

            LinkedHashMap<String, Object> step = new LinkedHashMap<String, Object>();
            step.put("step", steps.size() + 1);
            step.put("line", line);
            step.put("function", method);
            step.put("variables", variables);
            step.put("structures", structures);
            step.put("expression", expression);
            step.put("output", output);
            steps.add(json(step));
        } catch (Exception ignored) {
        }
    }

    // ReferenceType.field(String) was renamed fieldByName(String) in newer
    // JDKs; scanning allFields() works on every version.
    static Field findField(ReferenceType rt, String name) {
        try {
            for (Field f : rt.allFields()) {
                if (f.name().equals(name)) {
                    return f;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    static void handleError(ExceptionEvent ev) {
        try {
            ObjectReference exObj = ev.exception();
            String exClass = exObj.referenceType().name();
            String message = "";
            try {
                Field dm = findField(exObj.referenceType(), "detailMessage");
                if (dm != null) {
                    Value mv = exObj.getValue(dm);
                    if (mv instanceof StringReference) {
                        message = ((StringReference) mv).value();
                    }
                }
            } catch (Exception ignored) {
            }
            error = exClass + (message == null || message.isEmpty() ? "" : ": " + message);
        } catch (Exception e) {
            error = "runtime exception";
        }
    }

    static Object snapshot(Value v, int depth) {
        if (v == null) {
            return null;
        }
        if (v instanceof StringReference) {
            String s = ((StringReference) v).value();
            return s.length() > 500 ? s.substring(0, 500) : s;
        }
        if (v instanceof PrimitiveValue) {
            PrimitiveValue p = (PrimitiveValue) v;
            String type = p.type().name();
            if ("boolean".equals(type)) {
                return p.booleanValue() ? Boolean.TRUE : Boolean.FALSE;
            }
            if ("char".equals(type)) {
                return String.valueOf(p.charValue());
            }
            if ("byte".equals(type)) {
                return (int) p.byteValue();
            }
            if ("short".equals(type)) {
                return (int) p.shortValue();
            }
            if ("int".equals(type)) {
                return p.intValue();
            }
            if ("long".equals(type)) {
                return p.longValue();
            }
            if ("float".equals(type)) {
                float f = p.floatValue();
                if (Float.isNaN(f)) {
                    return "NaN";
                }
                if (Float.isInfinite(f)) {
                    return f > 0 ? "Infinity" : "-Infinity";
                }
                return (double) f;
            }
            if ("double".equals(type)) {
                double d = p.doubleValue();
                if (Double.isNaN(d)) {
                    return "NaN";
                }
                if (Double.isInfinite(d)) {
                    return d > 0 ? "Infinity" : "-Infinity";
                }
                return d;
            }
            return p.toString();
        }
        if (v instanceof ArrayReference) {
            if (depth >= 3) {
                return "<max depth>";
            }
            ArrayReference arr = (ArrayReference) v;
            List<Value> values = arr.getValues();
            List<Object> items = new ArrayList<Object>();
            int count = Math.min(values.size(), 30);
            for (int i = 0; i < count; i++) {
                items.add(snapshot(values.get(i), depth + 1));
            }
            if (values.size() > 30) {
                items.add("...");
            }
            return items;
        }
        if (v instanceof ObjectReference) {
            ObjectReference obj = (ObjectReference) v;
            String cls = obj.referenceType().name();
            if (cls.startsWith("java.lang.")) {
                String simple = cls.substring("java.lang.".length());
                if ("Integer".equals(simple) || "Long".equals(simple) || "Short".equals(simple)
                        || "Byte".equals(simple) || "Double".equals(simple) || "Float".equals(simple)
                        || "Boolean".equals(simple) || "Character".equals(simple)) {
                    try {
                        Field vf = findField(obj.referenceType(), "value");
                        if (vf != null) {
                            return snapshot(obj.getValue(vf), depth);
                        }
                    } catch (Exception ignored) {
                    }
                    return "<" + simple + ">";
                }
                return "<" + simple + ">";
            }
            if (cls.startsWith("java.") || cls.startsWith("javax.") || cls.startsWith("jdk.")
                    || cls.startsWith("sun.")) {
                int dot = cls.lastIndexOf('.');
                return "<" + (dot >= 0 ? cls.substring(dot + 1) : cls) + ">";
            }
            if (depth >= 3) {
                return "<max depth>";
            }
            try {
                LinkedHashMap<String, Object> fields = new LinkedHashMap<String, Object>();
                fields.put("__class__", cls);
                for (Field f : obj.referenceType().visibleFields()) {
                    try {
                        fields.put(f.name(), snapshot(obj.getValue(f), depth + 1));
                    } catch (Exception e) {
                        fields.put(f.name(), "<unavailable>");
                    }
                }
                return fields;
            } catch (Exception e) {
                return "<" + cls + ">";
            }
        }
        return "<unknown>";
    }

    static synchronized void appendOutput(String s) {
        if (outputBuf.length() >= OUTPUT_LIMIT) {
            return;
        }
        String piece = s;
        if (outputBuf.length() + piece.length() > OUTPUT_LIMIT) {
            piece = piece.substring(0, OUTPUT_LIMIT - outputBuf.length());
        }
        outputBuf.append(piece);
    }

    static synchronized String outputSnapshot() {
        return outputBuf.toString();
    }

    static String json(Object o) {
        if (o == null) {
            return "null";
        }
        if (o instanceof String) {
            return jsonStr((String) o);
        }
        if (o instanceof Number || o instanceof Boolean) {
            return o.toString();
        }
        if (o instanceof Map) {
            StringBuilder sb = new StringBuilder("{");
            boolean first = true;
            for (Map.Entry<?, ?> en : ((Map<?, ?>) o).entrySet()) {
                if (!first) {
                    sb.append(',');
                }
                first = false;
                sb.append(json(String.valueOf(en.getKey())));
                sb.append(':');
                sb.append(json(en.getValue()));
            }
            return sb.append('}').toString();
        }
        if (o instanceof List) {
            StringBuilder sb = new StringBuilder("[");
            boolean first = true;
            for (Object x : (List<?>) o) {
                if (!first) {
                    sb.append(',');
                }
                first = false;
                sb.append(json(x));
            }
            return sb.append(']').toString();
        }
        return jsonStr(String.valueOf(o));
    }

    static String jsonStr(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"') {
                sb.append("\\\"");
            } else if (c == '\\') {
                sb.append("\\\\");
            } else if (c == '\n') {
                sb.append("\\n");
            } else if (c == '\r') {
                sb.append("\\r");
            } else if (c == '\t') {
                sb.append("\\t");
            } else if (c < 0x20) {
                sb.append(String.format("\\u%04x", (int) c));
            } else {
                sb.append(c);
            }
        }
        return sb.append('"').toString();
    }

    static void writeResult(String resultPath) {
        try {
            StringBuilder sb = new StringBuilder();
            sb.append("{\"trace\":[");
            for (int i = 0; i < steps.size(); i++) {
                if (i > 0) {
                    sb.append(',');
                }
                sb.append(steps.get(i));
            }
            sb.append("],\"error\":");
            sb.append(error == null ? "null" : json(error));
            sb.append(",\"truncated\":");
            sb.append(truncated ? "true" : "false");
            sb.append('}');
            Files.write(Paths.get(resultPath), sb.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignored) {
        }
    }
}
`;

const HELPER_DIR = join(tmpdir(), 'abtalks-java-helper');
let helperPromise: Promise<string> | null = null;

/** Compiles the JDI tracer helper once and caches it across requests. */
function ensureHelper(): Promise<string> {
  if (!helperPromise) {
    helperPromise = (async () => {
      await mkdir(HELPER_DIR, { recursive: true });
      const sourcePath = join(HELPER_DIR, 'JavaTraceRunner.java');
      const classPath = join(HELPER_DIR, 'JavaTraceRunner.class');

      // Recompile when the helper source changed since the last compile
      // (content or mtime — a failed compile must not leave a stale class).
      const sourceStat = await stat(sourcePath).catch(() => null);
      const classStat = await stat(classPath).catch(() => null);
      let needsCompile = !classStat || !sourceStat || sourceStat.mtimeMs > classStat.mtimeMs;
      const existing = await readFile(sourcePath, 'utf-8').catch(() => null);
      if (existing !== HELPER_SOURCE) needsCompile = true;

      if (needsCompile) {
        await writeFile(sourcePath, HELPER_SOURCE, 'utf-8');
        try {
          await execFileAsync(JAVAC, ['-nowarn', '-g', '-d', HELPER_DIR, sourcePath], {
            timeout: HELPER_COMPILE_TIMEOUT_MS,
            windowsHide: true,
            maxBuffer: MAX_BUFFER,
          });
        } catch (error) {
          const stderr = (error as { stderr?: string })?.stderr || '';
          const detail = stderr.trim().split(/\r?\n/).slice(0, 6).join('\n');
          throw new Error(
            `Could not prepare the Java tracer (is a JDK with javac installed?): ${
              detail || (error instanceof Error ? error.message : String(error))
            }`,
          );
        }
      }
      return HELPER_DIR;
    })();
    // Allow a later request to retry after a failed compilation.
    helperPromise.catch(() => {
      helperPromise = null;
    });
  }
  return helperPromise;
}

export async function traceJava(code: string, input: string): Promise<JavaTraceResult> {
  const helperDir = await ensureHelper();

  const directory = join(tmpdir(), 'abtalks-exec');
  await mkdir(directory, { recursive: true });
  const id = randomBytes(8).toString('hex');
  const workDir = join(directory, `java-${id}`);
  const classesDir = join(workDir, 'classes');
  const className = extractClassName(code);
  const sourcePath = join(workDir, `${className}.java`);
  const inputPath = join(workDir, 'input.txt');
  const resultPath = join(workDir, 'result.json');

  await mkdir(classesDir, { recursive: true });

  try {
    await writeFile(sourcePath, code, 'utf-8');
    await writeFile(inputPath, input, 'utf-8');

    // 1. Compile with -g so JDI can map bytecodes back to source lines and
    //    read local variables (line tables and variable tables need debug info).
    try {
      await execFileAsync(JAVAC, ['-encoding', 'UTF-8', '-g', '-d', classesDir, sourcePath], {
        cwd: workDir,
        timeout: COMPILE_TIMEOUT_MS,
        windowsHide: true,
        maxBuffer: MAX_BUFFER,
      });
    } catch (error) {
      const stderr = (error as { stderr?: string })?.stderr || '';
      const message = stderr.trim().split(/\r?\n/).slice(0, 8).join('\n');
      throw new Error(
        `Compilation failed:\n${message || (error instanceof Error ? error.message : String(error))}`,
      );
    }

    // 2. Run the tracer helper. It writes result.json itself, so a helper
    //    that fails before writing anything is reported as a trace failure.
    try {
      await execFileAsync(
        JAVA,
        [
          '-cp',
          helperDir,
          'JavaTraceRunner',
          classesDir,
          className,
          inputPath,
          resultPath,
          String(STEP_LIMIT),
          String(TRACE_BUDGET_MS),
          sourcePath,
        ],
        {
          cwd: workDir,
          timeout: TRACE_TIMEOUT_MS,
          windowsHide: true,
          maxBuffer: MAX_BUFFER,
        },
      );
    } catch (error) {
      if (!existsSync(resultPath)) {
        const stderr = (error as { stderr?: string })?.stderr || '';
        const stdout = (error as { stdout?: string })?.stdout || '';
        const detail = (stderr || stdout).trim().split(/\r?\n/).slice(-4).join('\n');
        throw new Error(
          `Could not generate execution trace: ${
            detail || (error instanceof Error ? error.message : String(error))
          }`,
        );
      }
    }

    // 3. Collect the trace the helper wrote.
    if (!existsSync(resultPath)) {
      throw new Error('Could not generate execution trace: no output was produced.');
    }
    const parsed = JSON.parse(await readFile(resultPath, 'utf-8')) as JavaTraceResult;
    if (!Array.isArray(parsed.trace)) parsed.trace = [];
    return parsed;
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
