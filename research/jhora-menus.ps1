# Lists Jagannatha Hora's top-level menus and their items (Win32 menu API).
#   powershell -File research/jhora-menus.ps1
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class W32M {
  [DllImport("user32.dll")] public static extern IntPtr GetMenu(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetMenuItemCount(IntPtr hMenu);
  [DllImport("user32.dll")] public static extern IntPtr GetSubMenu(IntPtr hMenu, int nPos);
  [DllImport("user32.dll")] public static extern uint GetMenuItemID(IntPtr hMenu, int nPos);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetMenuString(IntPtr hMenu, uint uIDItem, StringBuilder lpString, int cchMax, uint flags);
  public static string Text(IntPtr hMenu, int pos) {
    var sb = new StringBuilder(256);
    GetMenuString(hMenu, (uint)pos, sb, 256, 0x400);
    return sb.ToString();
  }
}
"@
$p = Get-Process jhora -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $p) { throw "jhora not running" }
$hmenu = [W32M]::GetMenu($p.MainWindowHandle)
for ($i = 0; $i -lt [W32M]::GetMenuItemCount($hmenu); $i++) {
  $t = [W32M]::Text($hmenu, $i)
  Write-Host "== [$i] $t"
  $sub = [W32M]::GetSubMenu($hmenu, $i)
  if ($sub -ne [IntPtr]::Zero) {
    for ($j = 0; $j -lt [W32M]::GetMenuItemCount($sub); $j++) {
      $it = [W32M]::Text($sub, $j)
      $id = [W32M]::GetMenuItemID($sub, $j)
      if ($it) { Write-Host ("   [{0}] {1}  id={2}" -f $j, $it, $id) }
    }
  }
}
