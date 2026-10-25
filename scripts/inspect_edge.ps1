Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Diagnostics;
using System.Runtime.InteropServices;

public class EdgeInspector {
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);

    public static void Inspect(int targetPid) {
        EnumWindows(delegate(IntPtr h, IntPtr l) {
            if (!IsWindowVisible(h)) return true;
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            string proc = "";
            try { proc = Process.GetProcessById((int)pid).ProcessName; } catch {}
            if (proc.Equals("msedge", StringComparison.OrdinalIgnoreCase)) {
                StringBuilder title = new StringBuilder(256);
                GetWindowText(h, title, 256);
                StringBuilder cls = new StringBuilder(256);
                GetClassName(h, cls, 256);
                Console.WriteLine("HWND: {0}, PID: {1}, Class: {2}, Title: '{3}'", h, pid, cls.ToString(), title.ToString());
            }
            return true;
        }, IntPtr.Zero);
    }
}
'@

$edge = Start-Process msedge.exe -ArgumentList "--app=http://127.0.0.1:9999/", "--new-window" -PassThru
Start-Sleep -Seconds 2
[EdgeInspector]::Inspect($edge.Id)
Start-Sleep -Seconds 1
Stop-Process -Id $edge.Id -ErrorAction SilentlyContinue
Get-Process msedge | Where-Object { $_.MainWindowTitle -like "*127.0.0.1*" } | Stop-Process -ErrorAction SilentlyContinue
