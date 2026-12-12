using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

// Lyra · PC info: one window that collects a read-only overview of this PC.
// The PowerShell script is embedded in the program (LyraInfo.ps1). It changes nothing and needs no admin rights.
class LyraInfo : Form
{
    TextBox output;
    Button collect;
    Button save;
    string lastReport = "";

    public LyraInfo()
    {
        Text = "Lyra · PC info";
        Width = 960;
        Height = 760;
        BackColor = Color.FromArgb(14, 12, 22);

        output = new TextBox();
        output.Dock = DockStyle.Fill;
        output.Multiline = true;
        output.ReadOnly = true;
        output.ScrollBars = ScrollBars.Vertical;
        output.BackColor = Color.FromArgb(8, 7, 13);
        output.ForeColor = Color.FromArgb(156, 207, 216);
        output.BorderStyle = BorderStyle.None;
        output.Font = new Font("Consolas", 10);
        output.Text = "Press 'Collect info' to read the PC overview. Nothing is changed.";

        FlowLayoutPanel bar = new FlowLayoutPanel();
        bar.Dock = DockStyle.Top;
        bar.Height = 60;
        bar.Padding = new Padding(8);
        bar.BackColor = Color.FromArgb(22, 20, 34);

        collect = AddButton(bar, "Collect info", Collect);
        save = AddButton(bar, "Save report", Save);

        Controls.Add(output);
        Controls.Add(bar);
    }

    Button AddButton(FlowLayoutPanel bar, string label, Action action)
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
        b.Click += (s, e) => action();
        bar.Controls.Add(b);
        return b;
    }

    void Collect()
    {
        output.Text = "Collecting ... (10-30 seconds)";
        Application.DoEvents();
        lastReport = RunScript();
        output.Text = lastReport;
    }

    // Saves the last report as a text file on the Desktop. Only runs after a button press.
    void Save()
    {
        if (lastReport.Length == 0)
        {
            output.Text = "Collect the info first, then save.";
            return;
        }
        string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            "Lyra_PC_info_" + DateTime.Now.ToString("yyyyMMdd_HHmm") + ".txt");
        File.WriteAllText(file, lastReport, Encoding.UTF8);
        output.Text = "Saved: " + file + "\r\n\r\n" + lastReport;
    }

    // Runs the embedded script with PowerShell and returns what it printed.
    static string RunScript()
    {
        try
        {
            string script;
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("LyraInfo.ps1"))
            using (StreamReader r = new StreamReader(s, Encoding.UTF8))
            {
                script = r.ReadToEnd();
            }
            string encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(script));

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = "powershell.exe";
            psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -EncodedCommand " + encoded;
            psi.RedirectStandardOutput = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            using (Process p = Process.Start(psi))
            {
                string text = p.StandardOutput.ReadToEnd();
                p.WaitForExit();
                return "Lyra · PC info\r\n" + text.Trim();
            }
        }
        catch (Exception ex)
        {
            return "error: " + ex.Message;
        }
    }

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.Run(new LyraInfo());
    }
}
