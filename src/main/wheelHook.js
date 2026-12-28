// Ctrl+wheel from any window (Windows), while click-through is on: the wheel
// goes to the window underneath then (a game; only the mouse's moves reach
// Tessel), so a small helper watches the system's mouse. With Ctrl held, a
// wheel notch is Tessel's (onStep 'more' up, 'less' down) and the window
// underneath does not get it (a game would also change weapons). Started with
// click-through, stopped with it; the helper quits by itself when Tessel's end
// of its input closes, so a crashed Tessel never leaves it taking the wheel.

// The helper: PowerShell with a low-level mouse hook in C#. "ready" once the
// hook is set, then "more" / "less" per notch.
export const WHEEL_HOOK_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class TesselWheel {
  delegate IntPtr Proc(int code, IntPtr wParam, IntPtr lParam);
  [StructLayout(LayoutKind.Sequential)] struct MouseInfo { public int x, y; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct Msg { public IntPtr hwnd; public uint message; public IntPtr wParam, lParam; public uint time; public int x, y; }
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, Proc fn, IntPtr module, uint thread);
  [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hook);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
  [DllImport("user32.dll")] static extern int GetMessage(out Msg msg, IntPtr hwnd, uint min, uint max);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string name);
  static readonly Proc proc = OnMouse;
  static IntPtr hook = IntPtr.Zero;
  static IntPtr OnMouse(int code, IntPtr wParam, IntPtr lParam) {
    if (code >= 0 && wParam.ToInt32() == 0x020A && (GetAsyncKeyState(0x11) & 0x8000) != 0) {
      MouseInfo info = (MouseInfo)Marshal.PtrToStructure(lParam, typeof(MouseInfo));
      short delta = (short)((info.data >> 16) & 0xFFFF);
      if (delta != 0) {
        Console.Out.WriteLine(delta > 0 ? "more" : "less");
        Console.Out.Flush();
        return new IntPtr(1);
      }
    }
    return CallNextHookEx(hook, code, wParam, lParam);
  }
  public static void Run() {
    Thread watch = new Thread(() => { while (Console.In.ReadLine() != null) { } Environment.Exit(0); });
    watch.IsBackground = true;
    watch.Start();
    hook = SetWindowsHookEx(14, proc, GetModuleHandle(null), 0);
    if (hook == IntPtr.Zero) { Console.Out.WriteLine("failed " + Marshal.GetLastWin32Error()); Console.Out.Flush(); return; }
    Console.Out.WriteLine("ready");
    Console.Out.Flush();
    Msg msg;
    while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) { }
    UnhookWindowsHookEx(hook);
  }
}
'@
[TesselWheel]::Run()
`

// PowerShell's -EncodedCommand: the script as UTF-16LE in base64.
export function encodedCommand(script = WHEEL_HOOK_SCRIPT) {
  return Buffer.from(script, 'utf16le').toString('base64')
}

export function createWheelHook({ spawn, onStep, log = () => {}, platform = process.platform, systemRoot = process.env.SystemRoot || 'C:\\Windows' }) {
  let child = null
  function stop() {
    if (!child) return
    const c = child
    child = null
    try {
      c.stdin.end()
    } catch {
      // already gone
    }
    try {
      c.kill()
    } catch {
      // already gone
    }
  }
  // -> whether a helper runs now (Windows only).
  function start() {
    if (child) return true
    if (platform !== 'win32') return false
    const exe = `${systemRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`
    let c
    try {
      c = spawn(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodedCommand()], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    } catch (err) {
      log('warn', `wheel helper did not start: ${err && err.message}`) // i18n-ignore
      return false
    }
    child = c
    // Closing the input of a helper that just died: an 'error' nobody listens to
    // would be an uncaught one in the main process.
    if (c.stdin && c.stdin.on) c.stdin.on('error', () => {})
    let rest = ''
    c.stdout.setEncoding('utf8')
    c.stdout.on('data', (text) => {
      rest += text
      const lines = rest.split(/\r?\n/)
      rest = lines.pop()
      for (const line of lines) {
        const word = line.trim()
        if (word === 'more' || word === 'less') onStep(word)
        else if (word === 'ready') log('info', 'wheel helper: Ctrl+wheel is Tessel\'s while click-through is on') // i18n-ignore
        else if (word) log('warn', `wheel helper: ${word}`) // i18n-ignore
      }
    })
    // PowerShell's progress records (#< CLIXML) are no news.
    if (c.stderr) c.stderr.on('data', (text) => {
      const said = String(text).trim()
      if (said && !/CLIXML|^<Objs/.test(said)) log('warn', `wheel helper: ${said.slice(0, 300)}`) // i18n-ignore
    })
    c.on('error', (err) => {
      log('warn', `wheel helper: ${err && err.message}`) // i18n-ignore
      if (child === c) child = null
    })
    c.on('exit', () => {
      if (child === c) child = null
    })
    return true
  }
  return { start, stop, running: () => !!child }
}
