// Navigateur maison - outils Windows (chargé par Add-Type dans PowerShell 5.1, C# 5)
// - DefinirAppIdRaccourci : écrit System.AppUserModel.ID dans un raccourci .lnk
// - AppliquerAuxFenetres  : donne aux fenêtres du navigateur le même AppUserModelID,
//   l'icône maison (barre de titre, Alt+Tab) et les infos de relance (épinglage),
//   pour que la barre des tâches regroupe les fenêtres sous l'icône du raccourci.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

namespace NavigateurMaison
{
    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    public struct CleProp
    {
        public Guid fmtid;
        public uint pid;
        public CleProp(Guid f, uint p) { fmtid = f; pid = p; }
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct VariantProp
    {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr p;
        [FieldOffset(16)] public IntPtr reserve;
    }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMagasinProp
    {
        [PreserveSig] int GetCount(out uint n);
        [PreserveSig] int GetAt(uint i, out CleProp cle);
        [PreserveSig] int GetValue(ref CleProp cle, out VariantProp v);
        [PreserveSig] int SetValue(ref CleProp cle, ref VariantProp v);
        [PreserveSig] int Commit();
    }

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    public class LienShell { }

    public static class Outils
    {
        static readonly Guid FMT = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
        const uint PID_RELANCE_CMD = 2, PID_RELANCE_ICONE = 3, PID_RELANCE_NOM = 4, PID_ID = 5;

        delegate bool RappelFenetre(IntPtr h, IntPtr l);

        [DllImport("shell32.dll")]
        static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IMagasinProp magasin);
        [DllImport("ole32.dll")]
        static extern int PropVariantClear(ref VariantProp v);
        [DllImport("user32.dll")]
        static extern bool EnumWindows(RappelFenetre rappel, IntPtr l);
        [DllImport("user32.dll")]
        static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")]
        static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")]
        static extern IntPtr GetWindow(IntPtr h, uint cmd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        static extern IntPtr LoadImage(IntPtr hinst, string nom, uint type, int cx, int cy, uint options);
        [DllImport("user32.dll")]
        static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);

        static void EcrireTexte(IMagasinProp m, uint pid, string valeur)
        {
            CleProp cle = new CleProp(FMT, pid);
            VariantProp v = new VariantProp();
            v.vt = 31; // VT_LPWSTR
            v.p = Marshal.StringToCoTaskMemUni(valeur);
            try
            {
                int hr = m.SetValue(ref cle, ref v);
                if (hr != 0) Marshal.ThrowExceptionForHR(hr);
            }
            finally { PropVariantClear(ref v); }
        }

        public static void DefinirAppIdRaccourci(string cheminLnk, string appId)
        {
            LienShell lien = new LienShell();
            try
            {
                IPersistFile fichier = (IPersistFile)lien;
                fichier.Load(cheminLnk, 2); // STGM_READWRITE
                IMagasinProp m = (IMagasinProp)lien;
                EcrireTexte(m, PID_ID, appId);
                int hr = m.Commit();
                if (hr != 0) Marshal.ThrowExceptionForHR(hr);
                fichier.Save(cheminLnk, true);
            }
            finally { Marshal.ReleaseComObject(lien); }
        }

        public static int AppliquerAuxFenetres(int[] pids, string appId, string icone, string commandeRelance, string nomRelance)
        {
            HashSet<uint> ensemble = new HashSet<uint>();
            foreach (int p in pids) ensemble.Add((uint)p);
            List<IntPtr> fenetres = new List<IntPtr>();
            RappelFenetre rappel = delegate (IntPtr h, IntPtr l)
            {
                uint pid;
                GetWindowThreadProcessId(h, out pid);
                if (ensemble.Contains(pid) && IsWindowVisible(h) && GetWindow(h, 4) == IntPtr.Zero)
                {
                    StringBuilder sb = new StringBuilder(256);
                    GetClassName(h, sb, 256);
                    if (sb.ToString().StartsWith("Chrome_WidgetWin")) fenetres.Add(h);
                }
                return true;
            };
            EnumWindows(rappel, IntPtr.Zero);
            GC.KeepAlive(rappel);

            IntPtr grande = IntPtr.Zero, petite = IntPtr.Zero;
            if (!String.IsNullOrEmpty(icone))
            {
                grande = LoadImage(IntPtr.Zero, icone, 1, 32, 32, 0x10); // IMAGE_ICON, LR_LOADFROMFILE
                petite = LoadImage(IntPtr.Zero, icone, 1, 16, 16, 0x10);
            }
            Guid iid = typeof(IMagasinProp).GUID;
            int n = 0;
            foreach (IntPtr h in fenetres)
            {
                try
                {
                    IMagasinProp m;
                    if (SHGetPropertyStoreForWindow(h, ref iid, out m) == 0 && m != null)
                    {
                        try
                        {
                            if (!String.IsNullOrEmpty(commandeRelance))
                            {
                                EcrireTexte(m, PID_RELANCE_CMD, commandeRelance);
                                EcrireTexte(m, PID_RELANCE_NOM, nomRelance);
                            }
                            if (!String.IsNullOrEmpty(icone)) EcrireTexte(m, PID_RELANCE_ICONE, icone);
                            EcrireTexte(m, PID_ID, appId); // l'identifiant en dernier
                        }
                        finally { Marshal.ReleaseComObject(m); }
                    }
                    if (grande != IntPtr.Zero) SendMessage(h, 0x80, new IntPtr(1), grande); // WM_SETICON, ICON_BIG
                    if (petite != IntPtr.Zero) SendMessage(h, 0x80, IntPtr.Zero, petite);   // ICON_SMALL
                    n++;
                }
                catch (Exception) { }
            }
            return n;
        }
    }
}
