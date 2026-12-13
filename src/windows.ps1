param(
    [Parameter(Mandatory=$true)][ValidateSet('Open','Focus')][string]$Action,
    [Parameter(Mandatory=$true)][string]$Value
)
$ErrorActionPreference = 'Stop'
if ($Action -eq 'Open') {
    $uri = [Uri]::new($Value, [UriKind]::Absolute)
    if ($uri.Scheme -notin @('http','https') -or -not $uri.Host -or $uri.UserInfo) {
        throw 'Expected a plain HTTP or HTTPS URL.'
    }
    # Pass a URI directly to the Windows shell association, never to cmd.exe.
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $uri.AbsoluteUri
    $start.UseShellExecute = $true
    $process = [Diagnostics.Process]::Start($start)
    if ($null -ne $process) { $process.Dispose() }
    Write-Output 'opened'
    exit 0
}

$names = @($Value.Split('|') | Select-Object -Unique)
if ($names.Count -lt 1 -or $names.Count -gt 12) { throw 'Invalid process name list.' }
foreach ($name in $names) {
    if ($name -notmatch '^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,63}$') { throw 'Invalid process name.' }
}

Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

public static class DshWindowFocus {
    [StructLayout(LayoutKind.Sequential)]
    private struct FLASHWINFO {
        public uint cbSize;
        public IntPtr hwnd;
        public uint dwFlags;
        public uint uCount;
        public uint dwTimeout;
    }
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr hwnd, int nCmdShow);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsWindow(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool FlashWindowEx(ref FLASHWINFO info);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint id);
    [DllImport("user32.dll")] private static extern IntPtr GetAncestor(IntPtr hWnd, uint flags);

    private static bool SameApplicationWindow(IntPtr a, IntPtr b) {
        if (a == IntPtr.Zero || b == IntPtr.Zero) return false;
        return a == b || GetAncestor(a, 3) == GetAncestor(b, 3);
    }
    public static string BringBack(string[] names) {
        IntPtr target = IntPtr.Zero;
        uint targetPid = 0;
        int ownSession;
        using (Process self = Process.GetCurrentProcess()) ownSession = self.SessionId;
        foreach (string name in names) {
            var candidates = Process.GetProcessesByName(name);
            foreach (var p in candidates) {
                using (p) {
                    try {
                        IntPtr hwnd = p.MainWindowHandle;
                        if (p.SessionId != ownSession || hwnd == IntPtr.Zero || !IsWindow(hwnd))
                            continue;
                        if (SameApplicationWindow(GetForegroundWindow(), hwnd)) {
                            // Dispose remaining handles even on the fast path.
                            foreach (var other in candidates) if (!Object.ReferenceEquals(other,p)) other.Dispose();
                            return "focused";
                        }
                        if (target == IntPtr.Zero) {
                            target = hwnd;
                            targetPid = (uint)p.Id;
                        }
                    } catch (InvalidOperationException) {
                        // Process may have exited during enumeration.
                    } catch (System.ComponentModel.Win32Exception) {
                        // Not accessible in this desktop session.
                    }
                }
            }
        }
        uint actualPid;
        if (target == IntPtr.Zero || GetWindowThreadProcessId(target,out actualPid) == 0 || actualPid != targetPid)
            return "not-found";
        if (IsIconic(target)) {
            ShowWindowAsync(target,9);   // SW_RESTORE, only if minimized
            for (int i=0; i<8 && IsIconic(target); i++) Thread.Sleep(30);
        }
        SetForegroundWindow(target);
        for (int i=0; i<6; i++) {
            if (SameApplicationWindow(GetForegroundWindow(),target)) return "focused";
            Thread.Sleep(35);
        }
        FLASHWINFO f = new FLASHWINFO {
            cbSize=(uint)Marshal.SizeOf(typeof(FLASHWINFO)), hwnd=target,
            dwFlags=2, uCount=5, dwTimeout=0   // FLASHW_TRAY
        };
        FlashWindowEx(ref f);
        return "flashed";
    }
}
'@
[DshWindowFocus]::BringBack([string[]]$names)
