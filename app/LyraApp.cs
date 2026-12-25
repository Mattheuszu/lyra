using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

// Lyra app: the character sheet in its own window, with read-only PC checks on top.
// Everything here only reads information. Checks marked (admin) need Windows rights:
// Windows asks with a UAC prompt, once per run (the report asks once for all admin checks).
class LyraApp : Form
{
    const string NoSheetPage =
        "<body style='background:#0e0c16;color:#e0def4;font:16px Consolas,monospace;padding:40px'>" +
        "<h2 style='color:#c4a7e7'>No character sheet is connected</h2>" +
        "<p>The buttons above work without it.</p>" +
        "<p>To show a sheet here, put its https address on the first line of <b>" + SheetUrl.FileName + "</b> " +
        "next to LyraApp.exe, then press Reload sheet.</p></body>";

    static readonly string[,] Checks =
    {
        // title, command, needs admin (true/false as text)
        { "Defender status", "Get-MpComputerStatus | Format-List AMServiceEnabled,AntivirusEnabled,RealTimeProtectionEnabled | Out-String", "no" },
        { "BitLocker", "Get-BitLockerVolume | Format-Table MountPoint,VolumeStatus,ProtectionStatus -AutoSize | Out-String -Width 200", "yes" },
        { "Disk health", "Get-PhysicalDisk | Get-StorageReliabilityCounter | Format-List DeviceId,Temperature,Wear,ReadErrorsTotal | Out-String", "yes" },
        { "Exclusions", "(Get-MpPreference).ExclusionPath | Out-String", "yes" },
        { "Motherboard", "Get-CimInstance Win32_BaseBoard | Format-List Manufacturer,Product,Version | Out-String", "no" },
        { "CPU", "Get-CimInstance Win32_Processor | Format-List Name,NumberOfCores,NumberOfLogicalProcessors,MaxClockSpeed,LoadPercentage | Out-String", "no" },
        { "RAM", "Get-CimInstance Win32_PhysicalMemory | Format-Table Manufacturer,PartNumber,Capacity,Speed,ConfiguredClockSpeed -AutoSize | Out-String -Width 200", "no" },
        { "GPU", "Get-CimInstance Win32_VideoController | Format-List Name,DriverVersion,DriverDate,CurrentHorizontalResolution,CurrentVerticalResolution,Status | Out-String", "no" },
        { "Drives", "Get-CimInstance Win32_DiskDrive | Format-Table Model,Size,InterfaceType,Status -AutoSize | Out-String -Width 200", "no" },
        { "Memory use", "Get-CimInstance Win32_OperatingSystem | Format-List TotalVisibleMemorySize,FreePhysicalMemory,LastBootUpTime | Out-String", "no" },
    };

    TextBox output;
    WebView2 web;

    public LyraApp()
    {
        Text = "Lyra";
        Width = 1200;
        Height = 820;
        BackColor = Color.FromArgb(14, 12, 22);

        output = new TextBox();
        output.Dock = DockStyle.Bottom;
        output.Height = 330;
        output.Multiline = true;
        output.ReadOnly = true;
        output.ScrollBars = ScrollBars.Vertical;
        output.BackColor = Color.FromArgb(8, 7, 13);
        output.ForeColor = Color.FromArgb(156, 207, 216);
        output.BorderStyle = BorderStyle.None;
        output.Font = new Font("Consolas", 11);
        output.Text = "PS C:\\Lyra> ready. Press a button above.";

        FlowLayoutPanel bar = new FlowLayoutPanel();
        bar.Dock = DockStyle.Top;
        bar.Height = 100;
        bar.Padding = new Padding(8);
        bar.BackColor = Color.FromArgb(22, 20, 34);

        AddButton(bar, "Report + AI prompt", BuildPrompt);
        // Two grouped buttons: one for hardware (rows 4-9), one for security (rows 0-3, one UAC prompt).
        AddButton(bar, "Hardware", () => RunGroup("Hardware", 4, 9));
        AddButton(bar, "Security (admin)", () => RunGroup("Security", 0, 3));
        AddButton(bar, "Wi-Fi report (admin)", RunWifiReport);
        AddButton(bar, "Internet speed", RunSpeedTest);
        AddButton(bar, "Empty Recycle Bin", RunEmptyRecycleBin);
        AddButton(bar, "Antivirus scan", RunAntivirusScan);
        AddButton(bar, "Reload sheet", OpenSheet);

        web = new WebView2();
        web.Dock = DockStyle.Fill;
        Load += async (s, e) =>
        {
            await web.EnsureCoreWebView2Async(null);
            OpenSheet();
        };

        // Order matters for docking: bottom and top first, the sheet fills the rest.
        Controls.Add(web);
        Controls.Add(bar);
        Controls.Add(output);

    }

    void OpenSheet()
    {
        if (web.CoreWebView2 == null) return;
        string url = SheetUrl.Read();
        if (url != null) web.CoreWebView2.Navigate(url);
        else web.CoreWebView2.NavigateToString(NoSheetPage);
    }

    void AddButton(FlowLayoutPanel bar, string label, Action action)
    {
        Button b = new Button();
        b.Text = label;
        b.Width = 150;
        b.Height = 36;
        b.FlatStyle = FlatStyle.Flat;
        b.FlatAppearance.BorderColor = Color.FromArgb(49, 116, 143);
        b.BackColor = Color.FromArgb(31, 29, 46);
        b.ForeColor = Color.FromArgb(196, 167, 231);
        b.Font = new Font("Consolas", 9);
        b.TextAlign = ContentAlignment.MiddleCenter;
        b.Click += (s, e) => action();
        bar.Controls.Add(b);
    }

    // Collects the read-only report, puts it into a ready prompt and copies that to the clipboard.
    // Nothing is sent anywhere: the user reads the prompt and pastes it into an agent themselves.
    void BuildPrompt()
    {
        output.Text = "Collecting the report ... (10-30 seconds)";
        Application.DoEvents();
        string text;
        if (!PcReport.TryCollect(out text))
        {
            output.Text = "No report\r\n\r\n" + text;
            return;
        }
        string prompt = PcReport.ToPrompt(text);
        string status = "Prompt copied. Paste it into any AI agent.";
        try
        {
            Clipboard.SetDataObject(prompt, true, 10, 100);
        }
        catch (System.Runtime.InteropServices.ExternalException)
        {
            status = "The clipboard is busy. Select the text below the line and copy it yourself.";
        }
        output.Text = status + "\r\nRead it first: it lists your programs and local IP addresses.\r\n" +
            "----------------------------------------\r\n" + prompt;
    }

    // Antivirus scan: never runs by itself. It starts only after a Yes in the dialog below.
    void RunAntivirusScan()
    {
        DialogResult answer = MessageBox.Show(
            "Start a Microsoft Defender quick scan now?\r\n\r\nIt can take several minutes and needs administrator rights.",
            "Lyra · Antivirus scan",
            MessageBoxButtons.YesNo,
            MessageBoxIcon.Question);
        if (answer != DialogResult.Yes)
        {
            output.Text = "Antivirus scan cancelled.";
            return;
        }
        output.Text = "Running Defender quick scan ... (this can take several minutes)";
        Application.DoEvents();
        string text = RunElevated(new[] {
            Tuple.Create("Antivirus quick scan", "Start-MpScan -ScanType QuickScan | Out-Null; Get-MpThreatDetection | Format-List InitialDetectionTime,ThreatID,ActionSuccess | Out-String")
        });
        output.Text = text.Trim();
    }

    // Wi-Fi report: Windows writes a detailed HTML report (networks, signal, connection history).
    // It needs administrator rights, so it is started through the same UAC path as the other admin checks.
    void RunWifiReport()
    {
        RunOne("Wi-Fi report",
            "netsh wlan show wlanreport | Out-Null; $f = 'C:\\ProgramData\\Microsoft\\Windows\\WlanReport\\wlan-report-latest.html'; " +
            "if (Test-Path $f) { 'Report saved: ' + $f + ' (open it in a browser)' } else { 'No Wi-Fi report was created. Is a Wi-Fi adapter present?' }",
            true);
    }

    // Internet speed: downloads 10 MB from Cloudflare's test server (the data is thrown away, nothing is saved)
    // and pings 1.1.1.1. Needs no admin rights. Upload is not measured.
    void RunSpeedTest()
    {
        output.Text = "Running internet speed test ... (about 10-20 seconds)";
        Application.DoEvents();
        string cmd = "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; " +
            "$sw = [Diagnostics.Stopwatch]::StartNew(); $wc = New-Object Net.WebClient; " +
            "$data = $wc.DownloadData('https://speed.cloudflare.com/__down?bytes=10000000'); $sw.Stop(); " +
            "$mbit = $data.Length * 8 / 1000000 / $sw.Elapsed.TotalSeconds; " +
            "'Download: {0:N1} Mbit/s ({1:N1} MB in {2:N1} s)' -f $mbit, ($data.Length / 1000000), $sw.Elapsed.TotalSeconds; " +
            "$ping = Test-Connection -ComputerName 1.1.1.1 -Count 4 -ErrorAction SilentlyContinue | Measure-Object -Property ResponseTime -Average; " +
            "if ($ping.Count -gt 0) { 'Ping to 1.1.1.1: {0:N0} ms (average of 4)' -f $ping.Average } else { 'Ping to 1.1.1.1: no reply' }";
        output.Text = "Internet speed\r\n\r\n" + RunNormal(cmd).Trim();
    }

    // Empties the Recycle Bin. This is permanent: it shows the item count and only runs after a Yes.
    void RunEmptyRecycleBin()
    {
        output.Text = "Counting Recycle Bin items ...";
        Application.DoEvents();
        string count = RunNormal("(New-Object -ComObject Shell.Application).Namespace(10).Items().Count").Trim();
        DialogResult answer = MessageBox.Show(
            "Permanently empty the Recycle Bin?\r\n\r\nItems in it now: " + count + "\r\n\r\nDeleted files cannot be restored after this.",
            "Lyra · Empty Recycle Bin",
            MessageBoxButtons.YesNo,
            MessageBoxIcon.Warning);
        if (answer != DialogResult.Yes)
        {
            output.Text = "Recycle Bin not emptied (cancelled).";
            return;
        }
        output.Text = "Emptying Recycle Bin ...";
        Application.DoEvents();
        output.Text = "Recycle Bin\r\n\r\n" + RunNormal("Clear-RecycleBin -Force -ErrorAction SilentlyContinue; 'Recycle Bin emptied.'").Trim();
    }

    // Runs one check and shows the result in the output box.
    void RunOne(string title, string cmd, bool admin)
    {
        output.Text = "Running: " + title + " ...";
        Application.DoEvents();
        string text = admin ? RunElevated(new[] { Tuple.Create(title, cmd) }) : RunNormal(cmd);
        output.Text = title + "\r\n" + text.Trim();
    }

    // Runs a range of checks: normal ones directly, admin ones together in one elevated run (one UAC prompt).
    void RunGroup(string group, int from, int to)
    {
        output.Text = "Running " + group + " ...";
        Application.DoEvents();
        StringBuilder sb = new StringBuilder();
        var adminChecks = new System.Collections.Generic.List<Tuple<string, string>>();
        for (int i = from; i <= to; i++)
        {
            if (Checks[i, 2] == "yes")
            {
                adminChecks.Add(Tuple.Create(Checks[i, 0], Checks[i, 1]));
            }
            else
            {
                sb.AppendLine("=== " + Checks[i, 0] + " ===");
                sb.AppendLine(RunNormal(Checks[i, 1]).Trim());
                sb.AppendLine();
            }
        }
        if (adminChecks.Count > 0) sb.Append(RunElevated(adminChecks.ToArray()));
        output.Text = group + "\r\n\r\n" + sb.ToString().Trim();
    }

    // Runs every check and shows the report. A text file is saved to the Desktop only when save is true.
    void RunAll(bool save)
    {
        output.Text = "Running all checks ... (Windows may ask for administrator rights once)";
        Application.DoEvents();

        StringBuilder report = new StringBuilder();
        report.AppendLine("Lyra PC report");
        report.AppendLine("Created: " + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"));
        report.AppendLine();

        var adminChecks = new System.Collections.Generic.List<Tuple<string, string>>();
        for (int i = 0; i < Checks.GetLength(0); i++)
        {
            if (Checks[i, 2] == "yes") adminChecks.Add(Tuple.Create(Checks[i, 0], Checks[i, 1]));
        }
        for (int i = 0; i < Checks.GetLength(0); i++)
        {
            if (Checks[i, 2] != "no") continue;
            report.AppendLine("=== " + Checks[i, 0] + " ===");
            report.AppendLine(RunNormal(Checks[i, 1]).Trim());
            report.AppendLine();
        }
        string elevated = RunElevated(adminChecks.ToArray());
        report.Append(elevated);

        if (save)
        {
            string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                "Lyra_report_" + DateTime.Now.ToString("yyyyMMdd_HHmm") + ".txt");
            File.WriteAllText(file, report.ToString(), Encoding.UTF8);
            output.Text = "Report saved: " + file + "\r\n\r\n" + report.ToString().Trim();
        }
        else
        {
            output.Text = report.ToString().Trim();
        }
    }

    static string RunNormal(string cmd)
    {
        try
        {
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = "powershell.exe";
            psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -Command \"" + cmd + "\"";
            psi.RedirectStandardOutput = true;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            using (Process p = Process.Start(psi))
            {
                string text = p.StandardOutput.ReadToEnd();
                p.WaitForExit();
                return string.IsNullOrWhiteSpace(text) ? "(no output)" : text;
            }
        }
        catch (Exception ex)
        {
            return "error: " + ex.Message;
        }
    }

    // Writes a small read-only script, runs it elevated once (one UAC prompt),
    // and returns the text it wrote. Each section is labelled with its title.
    static string RunElevated(Tuple<string, string>[] checks)
    {
        if (checks.Length == 0) return "";
        string dir = Path.GetTempPath();
        string id = Guid.NewGuid().ToString("N");
        string script = Path.Combine(dir, "lyra_admin_" + id + ".ps1");
        string result = Path.Combine(dir, "lyra_admin_" + id + ".txt");

        StringBuilder ps = new StringBuilder();
        ps.AppendLine("$out = '" + result + "'");
        ps.AppendLine("Set-Content -Path $out -Value '' -Encoding utf8");
        foreach (Tuple<string, string> c in checks)
        {
            ps.AppendLine("Add-Content -Path $out -Value '=== " + c.Item1 + " (admin) ===' -Encoding utf8");
            ps.AppendLine("try { $r = & { " + c.Item2 + " }; if ($r) { $r | Out-String | Add-Content -Path $out -Encoding utf8 } else { Add-Content -Path $out -Value '(no output)' -Encoding utf8 } } catch { Add-Content -Path $out -Value ('error: ' + $_.Exception.Message) -Encoding utf8 }");
            ps.AppendLine("Add-Content -Path $out -Value '' -Encoding utf8");
        }
        File.WriteAllText(script, ps.ToString(), Encoding.UTF8);

        try
        {
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = "powershell.exe";
            psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + script + "\"";
            psi.Verb = "runas";
            psi.UseShellExecute = true;
            psi.WindowStyle = ProcessWindowStyle.Hidden;
            using (Process p = Process.Start(psi))
            {
                p.WaitForExit();
            }
        }
        catch (System.ComponentModel.Win32Exception)
        {
            return "(administrator rights were not granted; admin checks skipped)\r\n";
        }
        finally
        {
            try { File.Delete(script); } catch { }
        }

        string text = File.Exists(result) ? File.ReadAllText(result, Encoding.UTF8) : "(no result file was written)";
        try { File.Delete(result); } catch { }
        return text;
    }

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.Run(new LyraApp());
    }
}
