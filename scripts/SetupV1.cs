using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace NavigateurMaisonSetupV1
{
    public class SetupForm : Form
    {
        private const string MAGIC = "NAVMV1OK";
        private TextBox txtDossier;
        private Button btnParcourir;
        private CheckBox chkLancer;
        private ProgressBar barre;
        private Label lblStatut;
        private TextBox txtLog;
        private Button btnInstaller;
        private Button btnFermer;
        private bool enCours = false;

        public SetupForm()
        {
            Text = "Navigateur Maison — Installation V1";
            ClientSize = new Size(620, 460);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(15, 18, 24);
            ForeColor = Color.FromArgb(231, 233, 234);
            Font = new Font("Segoe UI", 9.5f);

            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            var lblTitre = new Label
            {
                Text = "Navigateur Maison — Édition V1",
                Font = new Font("Segoe UI", 16f, FontStyle.Bold),
                ForeColor = Color.White,
                Location = new Point(22, 18),
                AutoSize = true
            };
            Controls.Add(lblTitre);

            var lblSous = new Label
            {
                Text = "Ungoogled Chromium · Modules maison · Tampermonkey + scripts · AdGuard · 1Password · CyberGhost",
                Font = new Font("Segoe UI", 8.8f),
                ForeColor = Color.FromArgb(148, 163, 184),
                Location = new Point(24, 52),
                AutoSize = true
            };
            Controls.Add(lblSous);

            var lblDest = new Label
            {
                Text = "Dossier d'installation :",
                Location = new Point(24, 88),
                AutoSize = true,
                ForeColor = Color.FromArgb(203, 213, 225)
            };
            Controls.Add(lblDest);

            string defaut = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "NavigateurMaison"
            );

            txtDossier = new TextBox
            {
                Text = defaut,
                Location = new Point(24, 112),
                Size = new Size(468, 26),
                BackColor = Color.FromArgb(24, 29, 38),
                ForeColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle
            };
            Controls.Add(txtDossier);

            btnParcourir = new Button
            {
                Text = "Parcourir…",
                Location = new Point(502, 110),
                Size = new Size(94, 28),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(36, 44, 58),
                ForeColor = Color.White,
                Cursor = Cursors.Hand
            };
            btnParcourir.FlatAppearance.BorderColor = Color.FromArgb(71, 85, 105);
            btnParcourir.Click += (s, e) =>
            {
                using (var dlg = new FolderBrowserDialog())
                {
                    dlg.Description = "Choisir le dossier d'installation de Navigateur Maison V1";
                    dlg.SelectedPath = txtDossier.Text;
                    if (dlg.ShowDialog() == DialogResult.OK && !string.IsNullOrWhiteSpace(dlg.SelectedPath))
                    {
                        string choisi = dlg.SelectedPath;
                        if (!choisi.EndsWith("NavigateurMaison", StringComparison.OrdinalIgnoreCase))
                            choisi = Path.Combine(choisi, "NavigateurMaison");
                        txtDossier.Text = choisi;
                    }
                }
            };
            Controls.Add(btnParcourir);

            chkLancer = new CheckBox
            {
                Text = "Lancer Navigateur Maison automatiquement à la fin de l'installation",
                Checked = true,
                Location = new Point(24, 150),
                AutoSize = true,
                ForeColor = Color.FromArgb(226, 232, 240)
            };
            Controls.Add(chkLancer);

            lblStatut = new Label
            {
                Text = "Prêt à installer. Aucun droit administrateur requis.",
                Location = new Point(24, 184),
                Size = new Size(572, 20),
                ForeColor = Color.FromArgb(56, 189, 248)
            };
            Controls.Add(lblStatut);

            barre = new ProgressBar
            {
                Location = new Point(24, 208),
                Size = new Size(572, 20),
                Minimum = 0,
                Maximum = 100,
                Value = 0
            };
            Controls.Add(barre);

            txtLog = new TextBox
            {
                Location = new Point(24, 240),
                Size = new Size(572, 156),
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BackColor = Color.FromArgb(10, 13, 18),
                ForeColor = Color.FromArgb(186, 200, 218),
                Font = new Font("Consolas", 8.5f),
                BorderStyle = BorderStyle.FixedSingle
            };
            Controls.Add(txtLog);

            btnInstaller = new Button
            {
                Text = "Installer V1",
                Location = new Point(372, 410),
                Size = new Size(124, 34),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(29, 155, 240),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnInstaller.FlatAppearance.BorderSize = 0;
            btnInstaller.Click += async (s, e) => await LancerInstallation();
            Controls.Add(btnInstaller);

            btnFermer = new Button
            {
                Text = "Fermer",
                Location = new Point(506, 410),
                Size = new Size(90, 34),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(36, 44, 58),
                ForeColor = Color.White,
                Cursor = Cursors.Hand
            };
            btnFermer.FlatAppearance.BorderColor = Color.FromArgb(71, 85, 105);
            btnFermer.Click += (s, e) => { if (!enCours) Close(); };
            Controls.Add(btnFermer);
        }

        private void Log(string msg)
        {
            if (InvokeRequired) { Invoke(new Action(() => Log(msg))); return; }
            txtLog.AppendText(msg + Environment.NewLine);
        }

        private void SetStatut(string msg, int pct)
        {
            if (InvokeRequired) { Invoke(new Action(() => SetStatut(msg, pct))); return; }
            lblStatut.Text = msg;
            if (pct >= 0 && pct <= 100) barre.Value = pct;
        }

        private long TrouverOffsetPayload(FileStream fs)
        {
            if (fs.Length < 16) return -1;
            fs.Seek(-16, SeekOrigin.End);
            byte[] footer = new byte[16];
            fs.Read(footer, 0, 16);
            string tag = Encoding.ASCII.GetString(footer, 8, 8);
            if (tag != MAGIC) return -1;
            long offset = BitConverter.ToInt64(footer, 0);
            if (offset <= 0 || offset >= fs.Length - 16) return -1;
            return offset;
        }

        private async Task LancerInstallation()
        {
            if (enCours) return;
            string dest = (txtDossier.Text ?? "").Trim();
            if (string.IsNullOrWhiteSpace(dest))
            {
                MessageBox.Show("Veuillez choisir un dossier d'installation valide.", "Navigateur Maison V1", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            enCours = true;
            btnInstaller.Enabled = false;
            btnParcourir.Enabled = false;
            txtDossier.Enabled = false;
            btnFermer.Enabled = false;
            txtLog.Clear();

            string exePath = Application.ExecutablePath;
            string tempZip = Path.Combine(Path.GetTempPath(), "NavigateurMaison-V1-" + Guid.NewGuid().ToString("N") + ".zip");

            try
            {
                await Task.Run(() =>
                {
                    SetStatut("Étape 1/3 : Lecture du package intégré V1…", 4);
                    Log("[1/3] Préparation de l'extraction vers : " + dest);
                    Directory.CreateDirectory(dest);

                    using (var fs = new FileStream(exePath, FileMode.Open, FileAccess.Read, FileShare.Read))
                    {
                        long offset = TrouverOffsetPayload(fs);
                        if (offset < 0)
                            throw new InvalidDataException("Archive V1 introuvable ou corrompue dans l'exécutable.");

                        long payloadLen = fs.Length - 16 - offset;
                        fs.Seek(offset, SeekOrigin.Begin);
                        using (var outFs = new FileStream(tempZip, FileMode.Create, FileAccess.Write, FileShare.None))
                        {
                            byte[] buf = new byte[1024 * 1024];
                            long restant = payloadLen;
                            long copie = 0;
                            while (restant > 0)
                            {
                                int n = fs.Read(buf, 0, (int)Math.Min(buf.Length, restant));
                                if (n <= 0) break;
                                outFs.Write(buf, 0, n);
                                restant -= n;
                                copie += n;
                                int p = 4 + (int)((copie * 18) / Math.Max(1, payloadLen));
                                SetStatut("Étape 1/3 : Préparation des fichiers…", p);
                            }
                        }
                    }

                    SetStatut("Étape 1/3 : Extraction de Chromium, Tor, WireGuard, modules et extensions Web Store…", 24);
                    using (var archive = ZipFile.OpenRead(tempZip))
                    {
                        int total = Math.Max(1, archive.Entries.Count);
                        int fait = 0;
                        string destFull = Path.GetFullPath(dest).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;

                        foreach (var entry in archive.Entries)
                        {
                            string rel = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                            string cible = Path.GetFullPath(Path.Combine(dest, rel));
                            if (!cible.StartsWith(destFull, StringComparison.OrdinalIgnoreCase))
                                continue;

                            if (string.IsNullOrEmpty(entry.Name))
                            {
                                Directory.CreateDirectory(cible);
                            }
                            else
                            {
                                Directory.CreateDirectory(Path.GetDirectoryName(cible));
                                entry.ExtractToFile(cible, true);
                            }
                            fait++;
                            if (fait % 25 == 0 || fait == total)
                            {
                                int p = 24 + (int)((fait * 46) / total);
                                SetStatut(string.Format("Étape 1/3 : Extraction ({0}/{1} fichiers)…", fait, total), p);
                            }
                        }
                        Log(string.Format("[OK] {0} fichiers extraits avec succès.", total));
                    }

                    SetStatut("Étape 2/3 : Configuration Python, service local et raccourcis…", 72);
                    Log("[2/3] Lancement de scripts\\install.ps1 (création venv, jeton DPAPI, service et raccourcis)…");

                    string psExe = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), @"WindowsPowerShell\v1.0\powershell.exe");
                    string installPs1 = Path.Combine(dest, @"scripts\install.ps1");

                    var psi = new ProcessStartInfo
                    {
                        FileName = psExe,
                        Arguments = string.Format("-NoProfile -ExecutionPolicy Bypass -File \"{0}\" -SansPause -SansTest", installPs1),
                        WorkingDirectory = dest,
                        UseShellExecute = false,
                        RedirectStandardOutput = true,
                        RedirectStandardError = true,
                        CreateNoWindow = true,
                        StandardOutputEncoding = Encoding.UTF8,
                        StandardErrorEncoding = Encoding.UTF8
                    };

                    using (var proc = new Process { StartInfo = psi })
                    {
                        proc.OutputDataReceived += (s, ev) => { if (!string.IsNullOrEmpty(ev.Data)) Log(ev.Data); };
                        proc.ErrorDataReceived += (s, ev) => { if (!string.IsNullOrEmpty(ev.Data)) Log("[INFO] " + ev.Data); };
                        proc.Start();
                        proc.BeginOutputReadLine();
                        proc.BeginErrorReadLine();
                        proc.WaitForExit();
                        if (proc.ExitCode != 0)
                            throw new Exception("Le script d'installation a renvoyé le code " + proc.ExitCode + ". Consulte le journal ci-dessus.");
                    }

                    SetStatut("Étape 3/3 : Installation de Navigateur Maison V1 terminée !", 100);
                    Log("[3/3] ✅ Installation V1 terminée avec succès !");
                });

                lblStatut.ForeColor = Color.FromArgb(52, 211, 153);
                btnInstaller.Text = "Terminé ✔";

                if (chkLancer.Checked)
                {
                    string lanceurExe = Path.Combine(dest, "NavigateurWin.exe");
                    string lanceurPs1 = Path.Combine(dest, @"scripts\lancer.ps1");
                    if (File.Exists(lanceurExe))
                    {
                        Process.Start(new ProcessStartInfo { FileName = lanceurExe, WorkingDirectory = dest, UseShellExecute = true });
                    }
                    else if (File.Exists(lanceurPs1))
                    {
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = "powershell.exe",
                            Arguments = string.Format("-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{0}\"", lanceurPs1),
                            WorkingDirectory = dest,
                            UseShellExecute = true
                        });
                    }
                }
            }
            catch (Exception ex)
            {
                lblStatut.ForeColor = Color.FromArgb(248, 113, 113);
                SetStatut("Erreur pendant l'installation : " + ex.Message, 0);
                Log("[ERREUR] " + ex.Message);
                MessageBox.Show("Erreur pendant l'installation :\n\n" + ex.Message, "Navigateur Maison V1", MessageBoxButtons.OK, MessageBoxIcon.Error);
                btnInstaller.Enabled = true;
                btnParcourir.Enabled = true;
                txtDossier.Enabled = true;
            }
            finally
            {
                try { if (File.Exists(tempZip)) File.Delete(tempZip); } catch { }
                enCours = false;
                btnFermer.Enabled = true;
            }
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm());
        }
    }
}
