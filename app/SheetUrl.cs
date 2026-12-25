using System;
using System.IO;

// The address of the character sheet is personal, so it is not in the code.
// It is the first line of lyra-sheet.txt, next to the program. The file is optional and ignored by git.
static class SheetUrl
{
    public const string FileName = "lyra-sheet.txt";

    // Returns the address, or null when the file is missing or does not hold an https address.
    public static string Read()
    {
        string file = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, FileName);
        try
        {
            string[] lines = File.ReadAllLines(file);
            Uri uri;
            if (lines.Length > 0 && Uri.TryCreate(lines[0].Trim(), UriKind.Absolute, out uri) && uri.Scheme == Uri.UriSchemeHttps)
                return uri.AbsoluteUri;
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return null;
    }
}
