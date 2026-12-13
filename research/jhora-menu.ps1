# Drives a running Jagannatha Hora window through its native Win32 menu by
# posting WM_COMMAND - no keystrokes, no focus stealing. Used to pull JHora's
# own calculations out as an oracle for the reimplementation.
#   powershell -File research/jhora-menu.ps1 -Menu "Edit" -Item "complete calculations"
param(
  [string]$Menu = "Edit",
  [string]$Item = "complete"
)
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class W32 {
  [DllImport("user32.dll")] public static extern IntPtr GetMenu(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetMenuItemCount(IntPtr hMenu);
  [DllImport("user32.dll")] public static extern IntPtr GetSubMenu(IntPtr hMenu, int nPos);
  [DllImport("user32.dll")] public static extern uint GetMenuItemID(IntPtr hMenu, int nPos);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetMenuString(IntPtr hMenu, uint uIDItem, StringBuilder lpString, int cchMax, uint flags);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
  public static string Text(IntPtr hMenu, int pos) {
    var sb = new StringBuilder(256);
    GetMenuString(hMenu, (uint)pos, sb, 256, 0x400);
    return sb.ToString();
  }
}
"@
$p = Get-Process jhora -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $p) { throw "jhora not running" }
$hwnd = $p.MainWindowHandle
$hmenu = [W32]::GetMenu($hwnd)
$top = [W32]::GetMenuItemCount($hmenu)
$editPos = -1
for ($i = 0; $i -lt $top; $i++) {
  $t = [W32]::Text($hmenu, $i)
  if ($t -like "*$Menu*") { $editPos = $i; break }
}
if ($editPos -lt 0) { throw "menu '$Menu' not found" }
$sub = [W32]::GetSubMenu($hmenu, $editPos)
$n = [W32]::GetMenuItemCount($sub)
$cmd = $null
for ($i = 0; $i -lt $n; $i++) {
  $t = [W32]::Text($sub, $i)
  if ($t -like "*$Item*") { $cmd = [W32]::GetMenuItemID($sub, $i); Write-Host "item: '$t' id=$cmd"; break }
}
if (-not $cmd) { throw "item '$Item' not found" }
[W32]::PostMessage($hwnd, 0x111, [IntPtr]$cmd, [IntPtr]::Zero) | Out-Null
Write-Host "posted WM_COMMAND $cmd"
