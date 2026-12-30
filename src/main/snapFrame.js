// The see-through window and Windows' snap layouts (the bar at the top of the
// screen while a window is dragged, Win+arrows, the maximize button's menu).
// Windows only offers them to a window with a sizing frame and a caption, and
// Electron takes both away from a transparent one. A helper gives them back,
// once, after the window is made. Nothing of them shows: the page still covers
// the whole window, frame included, and Windows is told first to draw nothing
// of the frame itself: it painted a grey ground under the whole page, and the
// window could no longer be seen through.
// Also from there: Electron "maximizes" a transparent window by giving it the
// size of the screen, and dragging it then moved a window as large as the
// screen. It is made really maximized, so a drag brings it back to its own size.
// The other way, the title bar's restore button only gives a transparent window
// its former size, which does nothing to one Windows maximized (dragged to the
// top of the screen): Windows is asked to restore it (follow).
import { createPsHelper } from './psHelper'

// order: 'Give' (the frame) or 'Restore'. hwnd: Tessel's window, a decimal
// number. width, height: its own size, when it is not maximized (as
// BrowserWindow counts, before the screen's scale).
export function snapFrameScript(order, hwnd, { width = 1280, height = 800 } = {}) {
  if (order !== 'Give' && order !== 'Restore') throw new Error('not an order') // i18n-ignore
  if (!/^\d{1,20}$/.test(String(hwnd))) throw new Error('not a window')
  if (![width, height].every((n) => Number.isInteger(n) && n > 0 && n < 100000)) throw new Error('not a size')
  return String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class TesselSnap {
  [StructLayout(LayoutKind.Sequential)] struct Rect { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] struct Monitor { public int size; public Rect all, work; public uint flags; }
  [StructLayout(LayoutKind.Sequential)] struct Placement { public int length, flags, show, minX, minY, maxX, maxY; public Rect normal; }
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int how);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", SetLastError = true)] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll", SetLastError = true)] static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Rect r);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref Monitor i);
  [DllImport("user32.dll")] static extern bool GetWindowPlacement(IntPtr h, ref Placement p);
  [DllImport("user32.dll")] static extern bool SetWindowPlacement(IntPtr h, ref Placement p);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int size);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int size);
  const int STYLE = -16, FRAME = 0x00C40000; // WS_CAPTION | WS_THICKFRAME
  // Not moved, resized, raised or activated: its frame is only read again.
  static void Style(IntPtr h, int style) {
    SetWindowLong(h, STYLE, style);
    SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0037);
  }
  public static string Give(IntPtr h, int width, int height) {
    if (!IsWindow(h)) return "gone";
    int never = 1, drawn; // DWMWA_NCRENDERING_POLICY (2): DWMNCRP_DISABLED
    if (DwmSetWindowAttribute(h, 2, ref never, 4) != 0) return "refused: the frame would show";
    int before = GetWindowLong(h, STYLE);
    Style(h, before | FRAME);
    if ((GetWindowLong(h, STYLE) & FRAME) != FRAME) return "refused";
    // Drawn all the same (DWMWA_NCRENDERING_ENABLED): seeing through comes first.
    if (DwmGetWindowAttribute(h, 1, out drawn, 4) != 0 || drawn != 0) { Style(h, before); return "undone: the frame showed"; }
    Rect at;
    Placement p;
    Rect w;
    // Only while it is the window in use: maximizing one raises it.
    if (!IsZoomed(h) && GetForegroundWindow() == h && Own(h, width, height, out p, out w) && GetWindowRect(h, out at) && at.l == w.l && at.t == w.t && at.r == w.r && at.b == w.b) {
      p.show = 3; // SW_SHOWMAXIMIZED
      SetWindowPlacement(h, ref p);
    }
    return "framed";
  }
  public static string Restore(IntPtr h, int width, int height) {
    Placement p;
    Rect w;
    if (!IsZoomed(h)) return "restored";
    if (Own(h, width, height, out p, out w)) SetWindowPlacement(h, ref p);
    // Not by its placement: Tessel's window was left hidden (tried).
    ShowWindowAsync(h, 9); // SW_RESTORE
    return "restored";
  }
  // Where the window goes when it is not maximized; its own size, in the middle,
  // when what Windows kept is as large as the screen (Electron's maximizing).
  static bool Own(IntPtr h, int width, int height, out Placement p, out Rect work) {
    double scale = 1;
    // The screen's real pixels (Windows 10 1703 and later).
    try { SetThreadDpiAwarenessContext(new IntPtr(-4)); scale = GetDpiForWindow(h) / 96.0; } catch (EntryPointNotFoundException) { }
    p = new Placement();
    p.length = Marshal.SizeOf(typeof(Placement));
    Monitor m = new Monitor();
    m.size = Marshal.SizeOf(typeof(Monitor));
    bool known = GetMonitorInfo(MonitorFromWindow(h, 2), ref m);
    work = m.work;
    if (!known || !GetWindowPlacement(h, ref p)) return false;
    int wide = work.r - work.l, high = work.b - work.t;
    if (p.normal.r - p.normal.l < wide || p.normal.b - p.normal.t < high) return true;
    width = Math.Min((int)(width * scale), wide);
    height = Math.Min((int)(height * scale), high);
    // Counted from the work area's corner, not the screen's.
    p.normal.l = m.all.l + (wide - width) / 2;
    p.normal.t = m.all.t + (high - height) / 2;
    p.normal.r = p.normal.l + width;
    p.normal.b = p.normal.t + height;
    return true;
  }
}
'@
[Console]::Out.WriteLine([TesselSnap]::${order}([IntPtr]::new(${hwnd}), ${width}, ${height}))
`
}

// windowId(): Tessel's window; size: its own, not maximized.
// -> start(): gives the window its frame; follow(win): its restore button works
// however it was maximized.
export function createSnapFrame({ windowId, size, log = () => {}, ...rest }) {
  const onWord = (word) => {
    if (word === 'framed') log('info', 'snap helper: the see-through window can be snapped') // i18n-ignore
    else if (word !== 'restored') log('warn', `snap helper: ${word.slice(0, 200)}`) // i18n-ignore
  }
  const helper = (order) => createPsHelper({ ...rest, log, name: 'snap helper', script: () => snapFrameScript(order, windowId(), size), onWord })
  const frame = helper('Give')
  const restore = helper('Restore')
  function follow(win) {
    // Back from the taskbar is a 'restore' too, and may well be maximized.
    let minimized = false
    win.on('minimize', () => (minimized = true))
    win.on('restore', () => {
      const fromTaskbar = minimized
      minimized = false
      if (!fromTaskbar && !win.isDestroyed() && win.isMaximized()) restore.start()
    })
  }
  return { start: frame.start, running: frame.running, follow }
}
