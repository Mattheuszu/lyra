using System;
using System.Diagnostics;
using System.IO;

// Opens Lyra's character sheet in its own app window.
// 1. Brave app window (the app installed from Brave, if present).
// 2. Edge or Chrome in app mode.
// 3. The default browser as a last resort.
// The sheet lives on claude.ai and reads its live data from there.
class Lyra
{
    const string Url = "https://claude.ai/artifact/GuNfsPgSiDsZNYZq6Zh3TL";

    static void Main()
    {
        // Brave's installed "Claude" app starts at claude.ai, not at this page,
        // so open the page directly in a Brave app window instead.
        string brave = @"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe";
        if (File.Exists(brave))
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = brave,
                Arguments = "--app=" + Url,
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
                    Arguments = "--app=" + Url,
                    UseShellExecute = false
                });
                return;
            }
        }

        Process.Start(new ProcessStartInfo { FileName = Url, UseShellExecute = true });
    }
}
