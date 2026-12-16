# Resizes the window in front: size.ps1 <w> <h> | max
param($w, $h)
Add-Type @'
using System; using System.Runtime.InteropServices;
public class Wn { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }
'@
[Wn]::SetProcessDPIAware() | Out-Null
$hw = [Wn]::GetForegroundWindow()
if ($w -eq 'max') { [Wn]::ShowWindow($hw, 3) | Out-Null } else { [Wn]::ShowWindow($hw, 9) | Out-Null; Start-Sleep -Milliseconds 300; [Wn]::MoveWindow($hw, 40, 40, [int]$w, [int]$h, $true) | Out-Null }
