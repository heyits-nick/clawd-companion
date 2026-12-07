// Watches top-level windows + AC power, prints one JSON event per line. C# 5 (built-in csc).
// Rects are physical px [l,t,r,b]; Electron converts to DIP. Exits when stdin closes.
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

static class WinWatch
{
    delegate void WinEventProc(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint thread, uint time);
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct SPS { public byte AC, Flag, Pct, Saver; public int Life, Full; }
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr hmod, WinEventProc proc, uint pid, uint tid, uint flags);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int idx);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder sb, int max);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int v, int size);
    [DllImport("kernel32.dll")] static extern bool GetSystemPowerStatus(out SPS s);
    delegate IntPtr KbProc(int code, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, KbProc p, IntPtr mod, uint tid);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int code, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string name);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    static KbProc kbProc; // static so the GC never collects the callback
    static int lastKeyTick;
    static string lastExe = "";
    // Only reports THAT a key was pressed, never which key.
    static IntPtr OnKey(int code, IntPtr w, IntPtr l)
    {
        if (code >= 0 && (w.ToInt32() == 0x100 || w.ToInt32() == 0x104) && Environment.TickCount - lastKeyTick > 40)
        { lastKeyTick = Environment.TickCount; outw.WriteLine("{\"t\":\"key\"}"); }
        return CallNextHookEx(IntPtr.Zero, code, w, l);
    }
    static void Foreground(IntPtr h)
    {
        uint pid; GetWindowThreadProcessId(h, out pid);
        if (pid == parentPid || pid == selfPid || pid == 0) return;
        string exe = ""; try { exe = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch (Exception) { }
        if (exe.Length > 0 && exe != lastExe) { lastExe = exe; outw.WriteLine("{\"t\":\"foreground\",\"exe\":\"" + Esc(exe) + "\"}"); }
    }

    class Info { public RECT r; public string title; }
    static readonly Dictionary<IntPtr, Info> cache = new Dictionary<IntPtr, Info>();
    static WinEventProc proc; // static so the GC never collects the callback
    static EnumProc enumProc;
    static TextWriter outw; // synchronized: the stdin thread writes too
    static uint parentPid, selfPid;
    static IntPtr sizing = IntPtr.Zero;
    static int lastAc = -1;

    static string Esc(string s)
    {
        var sb = new StringBuilder();
        foreach (char c in s) { if (c == '"' || c == '\\') sb.Append('\\').Append(c); else if (c < 32) sb.Append(' '); else sb.Append(c); }
        return sb.ToString();
    }
    static void Emit(string t, IntPtr h, RECT r, string title)
    {
        outw.WriteLine("{\"t\":\"" + t + "\",\"hwnd\":" + h.ToInt64() + ",\"rect\":[" + r.L + "," + r.T + "," + r.R + "," + r.B + "],\"title\":\"" + Esc(title ?? "") + "\"}");
    }
    static bool Rect(IntPtr h, out RECT r)
    {
        if (DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(RECT))) == 0 && r.R > r.L) return true;
        return GetWindowRect(h, out r);
    }
    static string Title(IntPtr h) { var sb = new StringBuilder(256); GetWindowText(h, sb, 256); return sb.ToString(); }
    static bool IsApp(IntPtr h)
    {
        if (!IsWindowVisible(h) || GetAncestor(h, 2) != h || GetWindow(h, 4) != IntPtr.Zero) return false;
        if ((GetWindowLong(h, -20) & 0x80) != 0) return false; // tool window
        int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return false;
        uint pid; GetWindowThreadProcessId(h, out pid); if (pid == parentPid || pid == selfPid) return false;
        return Title(h).Length > 0;
    }
    static void Track(IntPtr h)
    {
        if (IsIconic(h) || !IsApp(h)) return;
        RECT r; if (!Rect(h, out r) || r.R - r.L < 120 || r.B - r.T < 80) return;
        Info i; if (!cache.TryGetValue(h, out i)) { i = new Info(); cache[h] = i; }
        i.r = r; i.title = Title(h);
    }
    static void OnEvent(IntPtr hook, uint ev, IntPtr h, int idObject, int idChild, uint thread, uint time)
    {
        try
        {
            if (h == IntPtr.Zero || idObject != 0 || idChild != 0) return;
            Info i;
            switch (ev)
            {
                case 0x0003: Track(h); Foreground(h); break;
                case 0x0017: case 0x8002: case 0x800C: Track(h); break; // minimize-end, show, name
                case 0x000A: // move/size start
                    Track(h);
                    if (cache.TryGetValue(h, out i)) { sizing = h; Emit("movesize_start", h, i.r, i.title); }
                    break;
                case 0x000B: // move/size end
                    if (sizing == h) { RECT r; Rect(h, out r); Emit("movesize_end", h, r, ""); sizing = IntPtr.Zero; }
                    Track(h); break;
                case 0x0016: // minimize start: use the rect from before it shrank
                    if (cache.TryGetValue(h, out i)) Emit("minimize", h, i.r, i.title);
                    break;
                case 0x8001: case 0x8003: // destroy / hide
                    if (cache.TryGetValue(h, out i) && !IsIconic(h)) { cache.Remove(h); Emit("close", h, i.r, i.title); }
                    break;
                case 0x800B: // location change
                    if (h == sizing) { RECT r; if (Rect(h, out r)) Emit("movesize", h, r, ""); }
                    else if (cache.ContainsKey(h)) Track(h);
                    break;
            }
        }
        catch (Exception) { }
    }
    // Sends Ctrl+D (Claude's own dictation shortcut) only if the Claude app is the foreground window right now.
    static void Dictate()
    {
        uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid);
        string exe = ""; try { exe = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch (Exception) { }
        bool ok = exe == "claude";
        if (ok) { keybd_event(0x11, 0, 0, UIntPtr.Zero); keybd_event(0x44, 0, 0, UIntPtr.Zero); keybd_event(0x44, 0, 2, UIntPtr.Zero); keybd_event(0x11, 0, 2, UIntPtr.Zero); }
        outw.WriteLine("{\"t\":\"dictate\",\"ok\":" + (ok ? "true" : "false") + "}");
    }
    static void Power()
    {
        SPS s; if (!GetSystemPowerStatus(out s) || s.AC > 1) return;
        if (s.AC != lastAc) { lastAc = s.AC; outw.WriteLine("{\"t\":\"power\",\"ac\":" + (s.AC == 1 ? "true" : "false") + "}"); }
    }

    [STAThread]
    static void Main(string[] a)
    {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (Exception) { }
        if (a.Length > 0) uint.TryParse(a[0], out parentPid);
        selfPid = (uint)System.Diagnostics.Process.GetCurrentProcess().Id;
        var sw = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)); sw.AutoFlush = true;
        outw = TextWriter.Synchronized(sw);
        enumProc = (h, l) => { Track(h); return true; };
        EnumWindows(enumProc, IntPtr.Zero);
        proc = OnEvent;
        uint[][] ranges = { new uint[] { 0x0003, 0x0003 }, new uint[] { 0x000A, 0x000B }, new uint[] { 0x0016, 0x0017 }, new uint[] { 0x8001, 0x8003 }, new uint[] { 0x800B, 0x800C } };
        foreach (var r in ranges) SetWinEventHook(r[0], r[1], IntPtr.Zero, proc, 0, 0, 0x0002); // OUTOFCONTEXT | SKIPOWNPROCESS
        kbProc = OnKey; SetWindowsHookEx(13, kbProc, GetModuleHandle(null), 0); // WH_KEYBOARD_LL
        var timer = new System.Windows.Forms.Timer();
        timer.Interval = 700; timer.Tick += (s, e) => Power(); timer.Start(); Power();
        var th = new Thread(() => { try { string l; while ((l = Console.In.ReadLine()) != null) if (l.Trim() == "dictate") Dictate(); } catch (Exception) { } Environment.Exit(0); });
        th.IsBackground = true; th.Start();
        outw.WriteLine("{\"t\":\"ready\",\"windows\":" + cache.Count + "}");
        Application.Run();
    }
}
