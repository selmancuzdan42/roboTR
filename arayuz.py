#!/usr/bin/env python3
"""
RoboTR - Türkçe Robotik Kodlama Dili (arayüz)

Arduino IDE benzeri modern arayüz:
  - üstte teal araç çubuğu (flat ikon butonlar)
  - solda komut paleti
  - ortada satır numaralı kod editörü (koyu tema)
  - altta konsol paneli (üretilen Arduino kodu + mesajlar)

Çalıştırma:  python arayuz.py
Gereksinim:  python3-tk  (Pardus/Debian:  sudo apt install python3-tk)
"""
import os
import sys
import tkinter as tk
from tkinter import filedialog, messagebox, font

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cevirici import cevir, CeviriHatasi


# --- Arduino IDE esinli renk paleti ---
ARKA        = "#1e1e1e"
PANEL       = "#252526"
PANEL_KOYU  = "#1a1a1a"
TEAL        = "#00878f"
TEAL_HOVER  = "#00a4ae"
TEAL_KOYU   = "#006970"
TURUNCU     = "#e47128"
TURUNCU_HOV = "#f0833a"
YAZI        = "#d4d4d4"
SOLUK       = "#6e7681"
KONSOL_FG   = "#4ec9b0"
OK_YESIL    = "#4ec9b0"
HATA_KIRMIZI= "#f44747"
CIZGI       = "#333333"

PALET = {
    "Tanımlar": [
        ("LED tanımla",   "led tanımla led1 = 13"),
        ("Motor tanımla", "motor tanımla motorSag = 5, 6, 9"),
    ],
    "Çıkışlar": [
        ("LED yak",     "led1 yan"),
        ("LED söndür",  "led1 sön"),
        ("Motor ileri", "motorSag ilerle 255"),
        ("Motor geri",  "motorSag geri 255"),
        ("Motor dur",   "motorSag dur"),
    ],
    "Kontrol": [
        ("Bekle (ms)", "bekle 1000"),
        ("Tekrarla",   "tekrarla 3"),
        ("Blok bitir", "bitir"),
        ("Yorum",      "# açıklama"),
    ],
}

ORNEK_KOD = """# RoboTR örnek - 3 kez yanıp sön, sonra ileri git
led tanımla led1 = 13
motor tanımla motorSag = 5, 6, 9
motor tanımla motorSol = 7, 8, 10

tekrarla 3
    led1 yan
    bekle 200
    led1 sön
    bekle 200
bitir

motorSag ilerle 255
motorSol ilerle 255
bekle 1000
motorSag dur
motorSol dur
"""


class SatirNumarasi(tk.Canvas):
    """Editörün soluna senkron satır numarası çizer."""
    def __init__(self, ebeveyn, editor, **kw):
        super().__init__(ebeveyn, width=46, bg=PANEL_KOYU, highlightthickness=0, **kw)
        self.editor = editor

    def yenile(self, *_):
        self.delete("all")
        i = self.editor.index("@0,0")
        while True:
            bilgi = self.editor.dlineinfo(i)
            if bilgi is None:
                break
            y = bilgi[1]
            no = i.split(".")[0]
            self.create_text(38, y, anchor="ne", text=no,
                             fill=SOLUK, font=("TkFixedFont", 11))
            i = self.editor.index(f"{i}+1line")


class RoboTRArayuz:
    def __init__(self, kok):
        self.kok = kok
        self.kok.title("RoboTR — Türkçe Robotik Kodlama")
        self.kok.geometry("1120x720")
        self.kok.configure(bg=ARKA)
        self.dosya_yolu = None
        self.son_cikti = ""

        self.mono = font.nametofont("TkFixedFont").copy()
        self.mono.configure(size=11)

        self._arac_cubugu()
        self._govde()
        self._durum_cubugu()

        self.editor.insert("1.0", ORNEK_KOD)
        self.kok.after(80, self.satirno.yenile)
        self._durum("Hazır. Kod yaz, ÇEVİR'e bas.", "bilgi")

    # ---------- buton fabrikaları ----------
    def _arac_btn(self, ebeveyn, metin, komut, vurgu=False):
        bg = TURUNCU if vurgu else TEAL
        hbg = TURUNCU_HOV if vurgu else TEAL_HOVER
        b = tk.Button(ebeveyn, text=metin, command=komut, bg=bg, fg="white",
                      relief="flat", bd=0, padx=15, pady=9, cursor="hand2",
                      activebackground=hbg, activeforeground="white",
                      font=("TkDefaultFont", 10, "bold"))
        b.bind("<Enter>", lambda e: b.config(bg=hbg))
        b.bind("<Leave>", lambda e: b.config(bg=bg))
        b.pack(side="left", padx=(0, 6))
        return b

    def _palet_btn(self, ebeveyn, etiket, metin):
        b = tk.Button(ebeveyn, text="  " + etiket, anchor="w", command=lambda: self.komut_ekle(metin),
                      bg=PANEL, fg=YAZI, relief="flat", bd=0, padx=8, pady=6, cursor="hand2",
                      activebackground=TEAL_KOYU, activeforeground="white",
                      font=("TkDefaultFont", 9))
        b.bind("<Enter>", lambda e: b.config(bg=TEAL_KOYU, fg="white"))
        b.bind("<Leave>", lambda e: b.config(bg=PANEL, fg=YAZI))
        b.pack(fill="x", pady=1)
        return b

    # ---------- üst araç çubuğu ----------
    def _arac_cubugu(self):
        cubuk = tk.Frame(self.kok, bg=TEAL_KOYU)
        cubuk.pack(side="top", fill="x")
        ic = tk.Frame(cubuk, bg=TEAL_KOYU)
        ic.pack(side="left", padx=10, pady=8)

        self._arac_btn(ic, "▶  ÇEVİR", self.cevir_calistir, vurgu=True)
        self._arac_btn(ic, "▼  .ino Kaydet", self.ino_kaydet)
        tk.Frame(ic, bg=TEAL, width=2, height=26).pack(side="left", padx=8, fill="y")
        self._arac_btn(ic, "📂  Aç", self.dosya_ac)
        self._arac_btn(ic, "💾  Kaydet", self.dosya_kaydet)
        self._arac_btn(ic, "📄  Örnek", self.ornek_yukle)

        tk.Label(cubuk, text="RoboTR", bg=TEAL_KOYU, fg="white",
                 font=("TkDefaultFont", 13, "bold")).pack(side="right", padx=16)

    # ---------- gövde ----------
    def _govde(self):
        govde = tk.Frame(self.kok, bg=ARKA)
        govde.pack(side="top", fill="both", expand=True)

        # sol komut paleti
        palet = tk.Frame(govde, bg=PANEL, width=185)
        palet.pack(side="left", fill="y")
        palet.pack_propagate(False)
        tk.Label(palet, text="KOMUTLAR", bg=PANEL, fg=SOLUK,
                 font=("TkDefaultFont", 9, "bold")).pack(anchor="w", padx=10, pady=(12, 4))
        for kategori, ogeler in PALET.items():
            tk.Label(palet, text=kategori.upper(), bg=PANEL, fg=TEAL,
                     font=("TkDefaultFont", 8, "bold")).pack(anchor="w", padx=10, pady=(10, 2))
            for etiket, metin in ogeler:
                self._palet_btn(palet, etiket, metin)

        # sağ taraf: editör (üst) + konsol (alt), dikey ayarlanabilir
        sag = tk.Frame(govde, bg=ARKA)
        sag.pack(side="left", fill="both", expand=True)

        bolme = tk.PanedWindow(sag, orient="vertical", bg=ARKA, bd=0,
                               sashwidth=6, sashrelief="flat")
        bolme.pack(fill="both", expand=True)

        # --- editör bloğu ---
        ed_blok = tk.Frame(bolme, bg=ARKA)
        baslik1 = tk.Frame(ed_blok, bg=PANEL_KOYU)
        baslik1.pack(side="top", fill="x")
        tk.Label(baslik1, text="  Türkçe Kod  (.tr)", bg=PANEL_KOYU, fg=YAZI,
                 font=("TkDefaultFont", 9, "bold")).pack(side="left", pady=5)

        ed_govde = tk.Frame(ed_blok, bg=ARKA)
        ed_govde.pack(fill="both", expand=True)
        self.editor = tk.Text(ed_govde, wrap="none", undo=True, font=self.mono,
                              bg="#252526", fg=YAZI, insertbackground="white",
                              relief="flat", bd=0, padx=8, pady=6,
                              selectbackground=TEAL_KOYU, tabs=("1c"))
        self.satirno = SatirNumarasi(ed_govde, self.editor)
        kaydir1 = tk.Scrollbar(ed_govde, command=self._editor_kaydir)
        self.editor.configure(yscrollcommand=lambda *a: (kaydir1.set(*a), self.satirno.yenile()))
        self.satirno.pack(side="left", fill="y")
        kaydir1.pack(side="right", fill="y")
        self.editor.pack(side="left", fill="both", expand=True)
        for olay in ("<KeyRelease>", "<ButtonRelease-1>", "<Configure>", "<MouseWheel>"):
            self.editor.bind(olay, self.satirno.yenile)
        bolme.add(ed_blok, height=400)

        # --- konsol bloğu ---
        kon_blok = tk.Frame(bolme, bg=ARKA)
        baslik2 = tk.Frame(kon_blok, bg=PANEL_KOYU)
        baslik2.pack(side="top", fill="x")
        tk.Label(baslik2, text="  Arduino Çıktısı  (.ino)", bg=PANEL_KOYU, fg=YAZI,
                 font=("TkDefaultFont", 9, "bold")).pack(side="left", pady=5)

        kon_govde = tk.Frame(kon_blok, bg=ARKA)
        kon_govde.pack(fill="both", expand=True)
        self.konsol = tk.Text(kon_govde, wrap="none", font=self.mono, state="disabled",
                            bg=PANEL_KOYU, fg=KONSOL_FG, relief="flat", bd=0, padx=8, pady=6)
        kaydir2 = tk.Scrollbar(kon_govde, command=self.konsol.yview)
        self.konsol.configure(yscrollcommand=kaydir2.set)
        kaydir2.pack(side="right", fill="y")
        self.konsol.pack(side="left", fill="both", expand=True)
        bolme.add(kon_blok, height=220)

    def _editor_kaydir(self, *args):
        self.editor.yview(*args)
        self.satirno.yenile()

    # ---------- alt durum ----------
    def _durum_cubugu(self):
        cubuk = tk.Frame(self.kok, bg=PANEL_KOYU)
        cubuk.pack(side="bottom", fill="x")
        self.durum_etiket = tk.Label(cubuk, text="", bg=PANEL_KOYU, fg=YAZI,
                                     anchor="w", font=("TkDefaultFont", 9), padx=10, pady=4)
        self.durum_etiket.pack(side="left")

    def _durum(self, mesaj, tur="bilgi"):
        renk = {"bilgi": YAZI, "ok": OK_YESIL, "hata": HATA_KIRMIZI}.get(tur, YAZI)
        self.durum_etiket.configure(text=mesaj, fg=renk)

    # ---------- işlevler ----------
    def komut_ekle(self, metin):
        self.editor.insert("insert", metin + "\n")
        self.satirno.yenile()
        self.editor.focus_set()

    def cevir_calistir(self):
        kaynak = self.editor.get("1.0", "end-1c")
        try:
            arduino = cevir(kaynak)
        except CeviriHatasi as e:
            self._konsol_yaz(str(e), hata=True)
            self._durum(f"❌ {e}", "hata")
            self.son_cikti = ""
            return
        except Exception as e:
            self._konsol_yaz(f"Beklenmedik hata: {e}", hata=True)
            self._durum(f"❌ Beklenmedik hata: {e}", "hata")
            self.son_cikti = ""
            return
        self.son_cikti = arduino
        self._konsol_yaz(arduino)
        self._durum("✅ Çeviri başarılı. '.ino Kaydet' ile dışa aktarabilirsin.", "ok")

    def _konsol_yaz(self, metin, hata=False):
        self.konsol.configure(state="normal")
        self.konsol.delete("1.0", "end")
        self.konsol.insert("1.0", metin)
        self.konsol.configure(state="disabled", fg=(HATA_KIRMIZI if hata else KONSOL_FG))

    def dosya_ac(self):
        yol = filedialog.askopenfilename(
            title="Türkçe kod aç", filetypes=[("RoboTR", "*.tr"), ("Tümü", "*.*")])
        if not yol:
            return
        with open(yol, encoding="utf-8") as f:
            self.editor.delete("1.0", "end")
            self.editor.insert("1.0", f.read())
        self.dosya_yolu = yol
        self.satirno.yenile()
        self._durum(f"Açıldı: {os.path.basename(yol)}", "bilgi")

    def dosya_kaydet(self):
        yol = self.dosya_yolu or filedialog.asksaveasfilename(
            title="Türkçe kodu kaydet", defaultextension=".tr",
            filetypes=[("RoboTR", "*.tr")])
        if not yol:
            return
        with open(yol, "w", encoding="utf-8") as f:
            f.write(self.editor.get("1.0", "end-1c"))
        self.dosya_yolu = yol
        self._durum(f"Kaydedildi: {os.path.basename(yol)}", "ok")

    def ino_kaydet(self):
        self.cevir_calistir()
        if not self.son_cikti:
            return
        baslangic = "robot.ino"
        if self.dosya_yolu:
            baslangic = os.path.splitext(os.path.basename(self.dosya_yolu))[0] + ".ino"
        yol = filedialog.asksaveasfilename(
            title="Arduino kodunu kaydet", defaultextension=".ino",
            initialfile=baslangic, filetypes=[("Arduino", "*.ino")])
        if not yol:
            return
        with open(yol, "w", encoding="utf-8") as f:
            f.write(self.son_cikti)
        self._durum(f"Arduino kodu kaydedildi: {os.path.basename(yol)}", "ok")

    def ornek_yukle(self):
        if messagebox.askyesno("Örnek Yükle", "Mevcut kodun üzerine örnek yüklensin mi?"):
            self.editor.delete("1.0", "end")
            self.editor.insert("1.0", ORNEK_KOD)
            self.satirno.yenile()
            self._durum("Örnek kod yüklendi.", "bilgi")


def main():
    kok = tk.Tk()
    RoboTRArayuz(kok)
    kok.mainloop()


if __name__ == "__main__":
    main()
