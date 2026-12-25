using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

// Opens Lyra's character sheet in its own app window.
// 1. Brave app window (the app installed from Brave, if present).
// 2. Edge or Chrome in app mode.
// 3. The default browser as a last resort.
// The sheet lives on claude.ai and reads its live data from there.
class Lyra
{
    static void Main()
    {
        string url = SheetUrl.Read();
        if (url == null)
        {
            MessageBox.Show(
                "No character sheet is connected.\r\n\r\nPut its https address on the first line of " +
                SheetUrl.FileName + " next to Lyra.exe.", "Lyra");
            return;
        }

        // Brave's installed "Claude" app starts at claude.ai, not at this page,
        // so open the page directly in a Brave app window instead.
        string brave = @"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe";
        if (File.Exists(brave))
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = brave,
                Arguments = "--app=" + url,
                UseShellExecute = false
            });
            return;
        }

        string[] candidates =
        {
            @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Google\Chrome\Application\chrome.exe",
            @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
        };

        foreach (string path in candidates)
        {
            if (File.Exists(path))
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = path,
                    Arguments = "--app=" + url,
                    UseShellExecute = false
                });
                return;
            }
        }

        Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
    }
}
