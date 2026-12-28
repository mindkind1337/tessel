// The pinned window, against a window that covers it (a game that keeps itself
// on top): a helper looks at the window in front and says "under" when that one
// lies over Tessel; Tessel then takes its place again.
// Taking it again at an interval, whatever was in front, also covered the
// screenshot tool (its own full-screen window) and other programs' menus.
import { createPsHelper } from './psHelper'

// Windows' own surfaces and screenshot tools: they may lie over Tessel
// (how the process's name starts).
export const MAY_COVER = ['SnippingTool', 'ScreenClippingHost', 'ScreenSketch', 'ShellExperienceHost', 'StartMenuExperienceHost', 'SearchHost', 'SearchApp', 'SearchUI', 'TextInputHost', 'LockApp', 'explorer', 'consent', 'PowerToys', 'ShareX', 'Greenshot', 'Lightshot', 'Flameshot', 'PicPick', 'snagit']

// hwnd: Tessel's window, a decimal number.
export function pinWatchScript(hwnd, mayCover = MAY_COVER) {
  if (!/^\d{1,20}$/.test(String(hwnd))) throw new Error('not a window')
  return String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class TesselPin {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rect r);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] struct Rect { public int l, t, r, b; }
  // The process of the window in front when that window lies over this one;
  // 0 otherwise.
  public static uint Over(IntPtr mine) {
    IntPtr front = GetForegroundWindow();
    if (front == IntPtr.Zero || front == mine) return 0;
    uint pid, own;
    GetWindowThreadProcessId(front, out pid);
    GetWindowThreadProcessId(mine, out own);
    if (pid == own) return 0;
    Rect a, b;
    if (!GetWindowRect(front, out a) || !GetWindowRect(mine, out b)) return 0;
    if (a.l >= b.r || b.l >= a.r || a.t >= b.b || b.t >= a.b) return 0;
    int n = 0;
    for (IntPtr h = GetWindow(mine, 3); h != IntPtr.Zero && n < 2000; h = GetWindow(h, 3), n++) if (h == front) return pid;
    return 0;
  }
  // All of the loop is here, not in PowerShell: a command it loads while the
  // input is being read on the other thread could wait for ever.
  public static void Run(IntPtr mine, string[] may) {
    Thread watch = new Thread(() => { while (Console.In.ReadLine() != null) { } Environment.Exit(0); });
    watch.IsBackground = true;
    Console.Out.WriteLine("ready");
    Console.Out.Flush();
    watch.Start();
    while (IsWindow(mine)) {
      uint pid = Over(mine);
      if (pid != 0 && !MayCover(pid, may)) {
        Console.Out.WriteLine("under");
        Console.Out.Flush();
      }
      Thread.Sleep(400);
    }
  }
  static bool MayCover(uint pid, string[] may) {
    string name;
    try { name = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName; } catch { return true; }
    foreach (string m in may) if (name.StartsWith(m, StringComparison.OrdinalIgnoreCase)) return true;
    return false;
  }
}
'@
[TesselPin]::Run([IntPtr]::new(${hwnd}), @(${mayCover.map((n) => `'${n}'`).join(', ')}))
`
}

// windowId(): Tessel's window; onUnder(): one that keeps itself on top covers it.
export function createPinWatch({ windowId, onUnder, ...rest }) {
  return createPsHelper({ ...rest, name: 'pin helper', script: () => pinWatchScript(windowId()), onWord: (word) => word === 'under' && onUnder() })
}
