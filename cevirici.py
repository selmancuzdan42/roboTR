#!/usr/bin/env python3
"""
RoboTR - Türkçe Robotik Kodlama Dili -> Arduino çevirici (MVP)

Kullanım:
    python cevirici.py ornek.tr        ->  ornek.ino üretir

Desteklenen komutlar (v0.1):
    led tanımla AD = PIN
    motor tanımla AD = YON1, YON2, HIZ
    AD yan / AD sön                  (led)
    AD ilerle HIZ / AD geri HIZ / AD dur   (motor, HIZ: 0-255)
    bekle MILISANIYE
    tekrarla N ... bitir
    # ile başlayan satırlar yorumdur
"""
import sys
import re
from pathlib import Path


class CeviriHatasi(Exception):
    """Öğrencinin koddaki hatasını satır numarasıyla bildirmek için."""
    pass


def temizle(satirlar):
    """Yorumları (#) ve boş satırları at; (satir_no, metin) listesi döndür."""
    sonuc = []
    for i, ham in enumerate(satirlar, start=1):
        s = ham.split("#")[0].strip()
        if s:
            sonuc.append((i, s))
    return sonuc


def cevir(kaynak):
    satirlar = temizle(kaynak.splitlines())

    ledler = {}      # ad -> pin
    motorlar = {}    # ad -> (yon1, yon2, hiz)
    setup_satirlari = []
    loop_satirlari = []

    girinti = 1      # loop içi girinti (tekrarla blokları için)

    def ekle(kod):
        loop_satirlari.append("  " * girinti + kod)

    for no, satir in satirlar:
        # --- TANIMLAR ---
        m = re.match(r"led tanımla (\w+)\s*=\s*(\d+)$", satir)
        if m:
            ad, pin = m.group(1), int(m.group(2))
            ledler[ad] = pin
            setup_satirlari.append(f"  pinMode({ad}, OUTPUT);")
            continue

        m = re.match(r"motor tanımla (\w+)\s*=\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)$", satir)
        if m:
            ad = m.group(1)
            motorlar[ad] = (m.group(2), m.group(3), m.group(4))
            for p in (f"{ad}_1", f"{ad}_2", f"{ad}_h"):
                setup_satirlari.append(f"  pinMode({p}, OUTPUT);")
            continue

        # --- BEKLE ---
        m = re.match(r"bekle (\d+)$", satir)
        if m:
            ekle(f"delay({m.group(1)});")
            continue

        # --- TEKRARLA / BİTİR ---
        m = re.match(r"tekrarla (\d+)$", satir)
        if m:
            ekle(f"for (int i = 0; i < {m.group(1)}; i++) {{")
            girinti += 1
            continue

        if satir == "bitir":
            girinti -= 1
            if girinti < 1:
                raise CeviriHatasi(f"Satır {no}: fazladan 'bitir' var.")
            ekle("}")
            continue

        # --- NESNE EYLEM (led / motor) ---
        parcalar = satir.split()
        ad = parcalar[0]

        if ad in ledler:
            eylem = parcalar[1] if len(parcalar) > 1 else ""
            if eylem == "yan":
                ekle(f"digitalWrite({ad}, HIGH);")
            elif eylem == "sön":
                ekle(f"digitalWrite({ad}, LOW);")
            else:
                raise CeviriHatasi(f"Satır {no}: led için bilinmeyen komut '{eylem}'. (yan/sön)")
            continue

        if ad in motorlar:
            eylem = parcalar[1] if len(parcalar) > 1 else ""
            if eylem == "dur":
                ekle(f"analogWrite({ad}_h, 0);")
            elif eylem in ("ilerle", "geri"):
                if len(parcalar) < 3 or not parcalar[2].isdigit():
                    raise CeviriHatasi(f"Satır {no}: '{eylem}' için hız değeri (0-255) gerekli.")
                hiz = parcalar[2]
                if eylem == "ilerle":
                    ekle(f"digitalWrite({ad}_1, HIGH); digitalWrite({ad}_2, LOW); analogWrite({ad}_h, {hiz});")
                else:
                    ekle(f"digitalWrite({ad}_1, LOW); digitalWrite({ad}_2, HIGH); analogWrite({ad}_h, {hiz});")
            else:
                raise CeviriHatasi(f"Satır {no}: motor için bilinmeyen komut '{eylem}'. (ilerle/geri/dur)")
            continue

        raise CeviriHatasi(f"Satır {no}: tanımsız nesne ya da bilinmeyen komut: '{satir}'")

    if girinti != 1:
        raise CeviriHatasi("Eksik 'bitir' var - bir 'tekrarla' bloğu kapatılmamış.")

    # --- pin sabitlerini üret ---
    sabitler = []
    for ad, pin in ledler.items():
        sabitler.append(f"const int {ad} = {pin};")
    for ad, (p1, p2, ph) in motorlar.items():
        sabitler.append(f"const int {ad}_1 = {p1}, {ad}_2 = {p2}, {ad}_h = {ph};")

    cikti = ["// === RoboTR tarafından otomatik üretildi ==="]
    cikti += sabitler
    cikti.append("")
    cikti.append("void setup() {")
    cikti += setup_satirlari
    cikti.append("}")
    cikti.append("")
    cikti.append("void loop() {")
    cikti += loop_satirlari
    cikti.append("}")
    return "\n".join(cikti) + "\n"


def main():
    if len(sys.argv) != 2:
        print("Kullanım: python cevirici.py <dosya.tr>")
        sys.exit(1)

    girdi = Path(sys.argv[1])
    if not girdi.exists():
        print(f"Hata: '{girdi}' bulunamadı.")
        sys.exit(1)

    try:
        arduino = cevir(girdi.read_text(encoding="utf-8"))
    except CeviriHatasi as e:
        print(f"❌ {e}")
        sys.exit(1)

    cikti = girdi.with_suffix(".ino")
    cikti.write_text(arduino, encoding="utf-8")
    print(f"✅ {girdi.name} -> {cikti.name} üretildi.")


if __name__ == "__main__":
    main()
