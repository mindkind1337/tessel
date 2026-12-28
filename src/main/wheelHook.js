// Ctrl+wheel from any window (Windows), while click-through is on: the wheel
// goes to the window underneath then (a game; only the mouse's moves reach
// Tessel), so a small helper watches the system's mouse. With Ctrl held, a
// wheel notch is Tessel's (onStep 'more' up, 'less' down) and the window
// underneath does not get it (a game would also change weapons). Started with
// click-through, stopped with it; the helper quits by itself when Tessel's end
// of its input closes, so a crashed Tessel never leaves it taking the wheel.
import { createPsHelper } from './psHelper'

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

export function createWheelHook({ onStep, log = () => {}, ...rest }) {
  return createPsHelper({
    ...rest,
    log,
    name: 'wheel helper',
    script: () => WHEEL_HOOK_SCRIPT,
    onWord: (word) => {
      if (word === 'more' || word === 'less') onStep(word)
      else log('warn', `wheel helper: ${word}`) // i18n-ignore
    }
  })
}
