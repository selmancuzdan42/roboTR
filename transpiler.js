// transpiler.js - RoboTR: Türkçe robotik kodu -> Arduino C++
// Tek-map mimarisi: nesneler[ad]={tip}; değişken + koşul + analog G/Ç destekli.

class CeviriHatasi extends Error {}

// Türkçe ifadeyi Arduino ifadesine çevir (sıra önemli):
//   ölçekle X a b c d -> map(X,a,b,c,d)
//   oku P -> analogRead(P) (pot/analog) veya digitalRead(P) (buton)
//   operatör / sayı / "metin" / değişken adı -> aynen
function ifadeCevir(ifade, nesneler, no) {
  let s = ifade.trim();
  if (/^".*"$/.test(s)) return s; // saf metin
  s = s.replace(/ölçekle\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)/g, "map($1, $2, $3, $4, $5)");
  // 5 değer eşleşmediyse "ölçekle" kelimesi kaldı demektir -> eksik kullanım
  if (/ölçekle\b/.test(s)) // baştaki \b ö (ASCII dışı) ile çalışmaz; sondaki yeterli
    throw new CeviriHatasi(`Satır ${no}: 'ölçekle' 5 değer ister: ölçekle <değer> <girişMin> <girişMax> <çıkışMin> <çıkışMax>. Örn: ölçekle deger 0 1023 0 255`);
  s = s.replace(/rastgele\s+(\S+)\s+(\S+)/g, "random($1, $2)");
  if (/\brastgele\b/.test(s))
    throw new CeviriHatasi(`Satır ${no}: 'rastgele' 2 değer ister: rastgele <alt> <üst>. Örn: rastgele 2 7`);
  s = s.replace(/\boku\s+/g, ""); // "oku" opsiyonel — girişler zaten otomatik okunur
  // tanımlı giriş adları (buton/pot/mesafe) -> okuma fonksiyonu.
  // Tek geçişli alternation: üretilen digitalRead(x) içindeki x tekrar sarmalanmaz.
  const girisler = Object.keys(nesneler).filter((ad) =>
    ["buton", "pot", "mesafe"].includes(nesneler[ad].tip));
  if (girisler.length) {
    const re = new RegExp(`\\b(${girisler.join("|")})\\b`, "g");
    s = s.replace(re, (_mm, ad) => {
      const n = nesneler[ad];
      if (n.tip === "buton") return `digitalRead(${ad})`;
      if (n.tip === "mesafe") return `mesafeOku(${n.trig}, ${n.echo})`;
      return `analogRead(${ad})`;
    });
  }
  return s;
}

// koşul ifadesi: tek '=' (yaygın hata) -> '==' (>= <= == != korunur), sonra ifadeCevir
function kosulCevir(kosul, nesneler, no) {
  return ifadeCevir(kosul.replace(/([^<>=!])=([^=])/g, "$1==$2"), nesneler, no);
}

// Türkçe karakter toleransı: kullanıcı ASCII yazarsa (sayi->sayı) komut yine tanınır.
// Sadece komut anahtar kelimeleri normalize edilir (\b ile değişken adları korunur).
// Tırnak içi (metin) DOKUNULMAZ — "sayi: " yazan öğrencinin metni değişmemeli.
function trNormalize(satir) {
  return satir.split('"').map((parca, i) => (i % 2) ? parca : parca
    .replace(/\bsayi\b/g, "sayı")
    .replace(/\beger\b/g, "eğer")
    .replace(/\bdegilse\b/g, "değilse")
    .replace(/\bolcekle\b/g, "ölçekle")
    .replace(/\btanimla\b/g, "tanımla")
    .replace(/\bbaslat\b/g, "başlat")
    .replace(/\bimlec\b/g, "imleç")
    .replace(/\byazdir\b/g, "yazdır")
    .replace(/\btekrarla\b/g, "tekrarla")
  ).join('"');
}

// Yorumu at ama tırnak içindeki # işaretine dokunma ('seri yaz "kanal #3"' bozulmasın)
function yorumsuz(satir) {
  let icinde = false, out = "";
  for (const ch of satir) {
    if (ch === '"') icinde = !icinde;
    if (ch === "#" && !icinde) break;
    out += ch;
  }
  return out;
}

function cevir(kaynak) {
  const satirlar = [];
  kaynak.split(/\r?\n/).forEach((ham, idx) => {
    const s = trNormalize(yorumsuz(ham).trim());
    if (s) satirlar.push([idx + 1, s]);
  });

  const includes = new Set();   // #include satırları
  const nesneler = {};          // ad -> { tip }  (led/buton/buzzer/servo/motor/lcd/pot)
  const degiskenler = new Set();// sayı ile tanımlı değişkenler
  const sabitler = [];          // const int pin'ler
  const globals = [];           // Servo/LiquidCrystal nesneleri + int değişkenler
  const setupSatir = [];
  const loopSatir = [];
  const bloklar = [];           // açık blok yığını: "for" | "if"
  let girinti = 1;
  let mesafeHelperGerek = false; // ultrasonik kullanılırsa mesafeOku() gömülür

  const ekle = (kod) => loopSatir.push("  ".repeat(girinti) + kod);

  // Aynı ad iki kez tanımlanırsa C++ "redefinition" hatası yerine anlaşılır Türkçe hata ver
  const adKontrol = (no, ad) => {
    if (nesneler[ad] || degiskenler.has(ad))
      throw new CeviriHatasi(`Satır ${no}: '${ad}' zaten tanımlı — aynı ad iki kez kullanılamaz. Farklı bir ad seç.`);
  };

  for (const [no, satir] of satirlar) {
    let m;

    // ---------- TANIMLAR ----------
    if ((m = satir.match(/^led tanımla (\w+)\s*=\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "led" };
      sabitler.push(`const int ${m[1]} = ${m[2]};`);
      setupSatir.push(`  pinMode(${m[1]}, OUTPUT);`);
      continue;
    }
    if ((m = satir.match(/^buton tanımla (\w+)\s*=\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "buton" };
      sabitler.push(`const int ${m[1]} = ${m[2]};`);
      setupSatir.push(`  pinMode(${m[1]}, INPUT);`);
      continue;
    }
    if ((m = satir.match(/^pot tanımla (\w+)\s*=\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "pot" };
      sabitler.push(`const int ${m[1]} = ${m[2]};`);
      continue; // analog giriş, pinMode gerekmez
    }
    if ((m = satir.match(/^mesafe tanımla (\w+)\s*=\s*([DA]?\d+)\s*,\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "mesafe", trig: m[2], echo: m[3] };
      setupSatir.push(`  pinMode(${m[2]}, OUTPUT);`);
      setupSatir.push(`  pinMode(${m[3]}, INPUT);`);
      mesafeHelperGerek = true;
      continue; // HC-SR04: trig, echo
    }
    if ((m = satir.match(/^rgb tanımla (\w+)\s*=\s*([DA]?\d+)\s*,\s*([DA]?\d+)\s*,\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "rgb" };
      sabitler.push(`const int ${m[1]}_r = ${m[2]}, ${m[1]}_g = ${m[3]}, ${m[1]}_b = ${m[4]};`);
      for (const p of [`${m[1]}_r`, `${m[1]}_g`, `${m[1]}_b`]) setupSatir.push(`  pinMode(${p}, OUTPUT);`);
      continue; // kırmızı, yeşil, mavi pinleri
    }
    if ((m = satir.match(/^buzzer tanımla (\w+)\s*=\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "buzzer" };
      sabitler.push(`const int ${m[1]} = ${m[2]};`);
      setupSatir.push(`  pinMode(${m[1]}, OUTPUT);`);
      continue;
    }
    if ((m = satir.match(/^servo tanımla (\w+)\s*=\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "servo" };
      includes.add("#include <Servo.h>");
      globals.push(`Servo ${m[1]};`);
      setupSatir.push(`  ${m[1]}.attach(${m[2]});`);
      continue;
    }
    if ((m = satir.match(/^motor tanımla (\w+)\s*=\s*([DA]?\d+)\s*,\s*([DA]?\d+)\s*,\s*([DA]?\d+)$/))) {
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "motor" };
      sabitler.push(`const int ${m[1]}_1 = ${m[2]}, ${m[1]}_2 = ${m[3]}, ${m[1]}_h = ${m[4]};`);
      for (const p of [`${m[1]}_1`, `${m[1]}_2`, `${m[1]}_h`]) setupSatir.push(`  pinMode(${p}, OUTPUT);`);
      continue;
    }
    if ((m = satir.match(/^lcd tanımla (\w+)\s*=\s*([\dDA,\s]+)$/))) {
      const pinler = m[2].split(",").map((x) => x.trim()).filter(Boolean);
      if (pinler.length !== 6)
        throw new CeviriHatasi(`Satır ${no}: lcd 6 pin ister (rs,en,d4,d5,d6,d7). Örn: lcd tanımla ekran = 12,11,5,4,3,2`);
      adKontrol(no, m[1]);
      nesneler[m[1]] = { tip: "lcd" };
      includes.add("#include <LiquidCrystal.h>");
      globals.push(`LiquidCrystal ${m[1]}(${pinler.join(", ")});`);
      setupSatir.push(`  ${m[1]}.begin(16, 2);`);
      continue;
    }
    if ((m = satir.match(/^sayı (\w+)(?:\s*=\s*(.+))?$/))) {
      adKontrol(no, m[1]);
      degiskenler.add(m[1]);
      globals.push(`int ${m[1]}${m[2] ? " = " + ifadeCevir(m[2], nesneler, no) : ""};`);
      continue;
    }

    // ---------- SERİ MONİTÖR ----------
    if ((m = satir.match(/^seri başlat\s*\(?\s*(\d+)?\s*\)?$/))) {
      setupSatir.push(`  Serial.begin(${m[1] || "9600"});`);
      continue;
    }
    if ((m = satir.match(/^seri yazdır (.+)$/))) { ekle(`Serial.print(${ifadeCevir(m[1], nesneler, no)});`); continue; }
    if ((m = satir.match(/^seri yaz (.+)$/))) { ekle(`Serial.println(${ifadeCevir(m[1], nesneler, no)});`); continue; }

    // ---------- BEKLE ----------
    if ((m = satir.match(/^bekle (\d+)$/))) { ekle(`delay(${m[1]});`); continue; }

    // ---------- DÖNGÜ / KOŞUL ----------
    if ((m = satir.match(/^tekrarla (\d+)$/))) {
      ekle(`for (int i = 0; i < ${m[1]}; i++) {`); bloklar.push({ tip: "for", no }); girinti++; continue;
    }
    if ((m = satir.match(/^değilse eğer (.+)$/))) {
      if (!bloklar.length || bloklar[bloklar.length - 1].tip !== "if")
        throw new CeviriHatasi(`Satır ${no}: 'değilse eğer' bir 'eğer' bloğu içinde olmalı.`);
      girinti--; ekle(`} else if (${kosulCevir(m[1], nesneler, no)}) {`); girinti++; continue;
    }
    if ((m = satir.match(/^eğer (.+)$/))) {
      ekle(`if (${kosulCevir(m[1], nesneler, no)}) {`); bloklar.push({ tip: "if", no }); girinti++; continue;
    }
    if (satir === "değilse") {
      if (!bloklar.length || bloklar[bloklar.length - 1].tip !== "if")
        throw new CeviriHatasi(`Satır ${no}: 'değilse' bir 'eğer' bloğu içinde olmalı.`);
      girinti--; ekle("} else {"); girinti++; continue;
    }
    if (satir === "bitir") {
      if (!bloklar.length) throw new CeviriHatasi(`Satır ${no}: fazladan 'bitir' var.`);
      bloklar.pop(); girinti--; ekle("}"); continue;
    }

    // ---------- ATAMA (x = ifade) ----------
    if ((m = satir.match(/^(\w+)\s*=\s*(.+)$/))) {
      if (degiskenler.has(m[1])) { ekle(`${m[1]} = ${ifadeCevir(m[2], nesneler, no)};`); continue; }
      if (nesneler[m[1]])
        throw new CeviriHatasi(`Satır ${no}: '${m[1]}' bir bileşendir, ona değer atanamaz. ` +
          `Değer saklamak için "sayı <ad>" ile değişken tanımla.`);
      throw new CeviriHatasi(`Satır ${no}: '${m[1]}' tanımlı değil. Önce "sayı ${m[1]}" ile tanımla.`);
    }

    // ---------- YAYGIN HATALAR ----------
    // "led tanımla ışık = 13" gibi: ad Türkçe karakterli ya da pin hatalı → tanım kuralları eşleşmez
    if (/^(led|buton|pot|motor|servo|buzzer|lcd|rgb|mesafe) tanımla /.test(satir))
      throw new CeviriHatasi(`Satır ${no}: tanım yazımı hatalı. Ad yalnızca İngilizce harf/rakam/altçizgi ` +
        `olabilir (ışık→isik) ve pin numarası gerekir. Örn: "led tanımla isik = 13".`);
    if (/^sayı\s/.test(satir))
      throw new CeviriHatasi(`Satır ${no}: değişken yazımı hatalı. Ad İngilizce harf/rakam/altçizgi olmalı ` +
        `(ışık→isik). Örn: "sayı deger = 0".`);
    if (/^tanımla\b/.test(satir))
      throw new CeviriHatasi(`Satır ${no}: tür eksik. "<tür> tanımla ..." yaz ` +
        `(led/buton/pot/servo/buzzer/lcd/motor/rgb/mesafe). Örn: "buton tanımla ${satir.split(/\s+/)[1] || "x"} = 2".`);
    if (/^oku\b/.test(satir))
      throw new CeviriHatasi(`Satır ${no}: "oku" tek başına kullanılamaz. ` +
        `Bir değişkene ata ("x = ${satir}") ya da koşulda kullan ("eğer ${satir} > 0").`);

    // ---------- NESNE EYLEM ----------
    const parts = satir.split(/\s+/);
    const ad = parts[0];
    const nes = nesneler[ad];
    if (!nes) {
      if (parts.length > 1)
        throw new CeviriHatasi(`Satır ${no}: '${ad}' tanımlı değil. Önce tanımla ` +
          `(örn: "led tanımla ${ad} = 13" veya "sayı ${ad} = 0").`);
      throw new CeviriHatasi(`Satır ${no}: bilinmeyen komut: '${satir}'`);
    }
    // eylem konumunda Türkçe karakter toleransı (değişken adlarını bozmaz)
    const e = (parts[1] || "").replace(/^son$/, "sön").replace(/^ot$/, "öt").replace(/^don$/, "dön");

    if (nes.tip === "led") {
      if (e === "yan") ekle(`digitalWrite(${ad}, HIGH);`);
      else if (e === "sön") ekle(`digitalWrite(${ad}, LOW);`);
      else if (e === "parlak") {
        const v = parts.slice(2).join(" ");
        if (!v) throw new CeviriHatasi(`Satır ${no}: 'parlak' için değer gerekli (0-255 sayı veya bir değişken).`);
        ekle(`analogWrite(${ad}, ${ifadeCevir(v, nesneler, no)});`);
      } else throw new CeviriHatasi(`Satır ${no}: led için bilinmeyen komut '${e}'. (yan/sön/parlak)`);

    } else if (nes.tip === "motor") {
      if (e === "dur") ekle(`analogWrite(${ad}_h, 0);`);
      else if (e === "ilerle" || e === "geri") {
        if (parts.length < 3 || !/^\d+$/.test(parts[2]))
          throw new CeviriHatasi(`Satır ${no}: '${e}' için hız değeri (0-255) gerekli.`);
        if (e === "ilerle")
          ekle(`digitalWrite(${ad}_1, HIGH); digitalWrite(${ad}_2, LOW); analogWrite(${ad}_h, ${parts[2]});`);
        else
          ekle(`digitalWrite(${ad}_1, LOW); digitalWrite(${ad}_2, HIGH); analogWrite(${ad}_h, ${parts[2]});`);
      } else throw new CeviriHatasi(`Satır ${no}: motor için bilinmeyen komut '${e}'. (ilerle/geri/dur)`);

    } else if (nes.tip === "servo") {
      if (e === "dön") {
        if (!/^\d+$/.test(parts[2] || "")) throw new CeviriHatasi(`Satır ${no}: servo 'dön' için açı (0-180) gerekli.`);
        ekle(`${ad}.write(${parts[2]});`);
      } else throw new CeviriHatasi(`Satır ${no}: servo için bilinmeyen komut '${e}'. (dön)`);

    } else if (nes.tip === "buzzer") {
      if (e === "öt") {
        if (!/^\d+$/.test(parts[2] || "")) throw new CeviriHatasi(`Satır ${no}: buzzer 'öt' için frekans gerekli.`);
        ekle(`tone(${ad}, ${parts[2]});`);
      } else if (e === "sus") ekle(`noTone(${ad});`);
      else throw new CeviriHatasi(`Satır ${no}: buzzer için bilinmeyen komut '${e}'. (öt/sus)`);

    } else if (nes.tip === "lcd") {
      if (e === "yaz") {
        const arg = satir.match(/^\w+ yaz (.+)$/);
        if (!arg) throw new CeviriHatasi(`Satır ${no}: lcd 'yaz' için metin gerekli. Örn: ${ad} yaz "Merhaba"`);
        ekle(`${ad}.print(${ifadeCevir(arg[1], nesneler, no)});`);
      } else if (e === "temizle") ekle(`${ad}.clear();`);
      else if (e === "imleç") {
        if (!/^\d+$/.test(parts[2] || "") || !/^\d+$/.test(parts[3] || ""))
          throw new CeviriHatasi(`Satır ${no}: imleç için sütun ve satır gerekli. Örn: ${ad} imleç 0 1`);
        ekle(`${ad}.setCursor(${parts[2]}, ${parts[3]});`);
      } else throw new CeviriHatasi(`Satır ${no}: lcd için bilinmeyen komut '${e}'. (yaz/temizle/imleç)`);

    } else if (nes.tip === "rgb") {
      if (e === "renk") {
        if (![parts[2], parts[3], parts[4]].every((x) => /^\d+$/.test(x || "")))
          throw new CeviriHatasi(`Satır ${no}: renk için 3 değer gerekli (0-255). Örn: ${ad} renk 255 0 0`);
        ekle(`analogWrite(${ad}_r, ${parts[2]}); analogWrite(${ad}_g, ${parts[3]}); analogWrite(${ad}_b, ${parts[4]});`);
      } else throw new CeviriHatasi(`Satır ${no}: rgb için bilinmeyen komut '${e}'. (renk)`);

    } else if (nes.tip === "buton" || nes.tip === "pot" || nes.tip === "mesafe") {
      throw new CeviriHatasi(`Satır ${no}: '${ad}' bir giriştir; değerini "oku ${ad}" ile al ` +
        `(örn: "eğer oku ${ad} > 500" veya "x = oku ${ad}").`);

    } else {
      throw new CeviriHatasi(`Satır ${no}: '${ad}' için işlem yok.`);
    }
  }

  if (bloklar.length) {
    const b = bloklar[bloklar.length - 1];
    throw new CeviriHatasi(`Satır ${b.no}: bu '${b.tip === "if" ? "eğer" : "tekrarla"}' bloğu kapatılmamış — 'bitir' eklemeyi unutma.`);
  }

  const out = [];
  if (includes.size) out.push(...includes, "");
  out.push("// === RoboTR tarafından otomatik üretildi ===");
  if (sabitler.length) out.push(...sabitler);
  if (globals.length) out.push(...globals);
  if (mesafeHelperGerek) {
    out.push("",
      "long mesafeOku(int trig, int echo) {",
      "  digitalWrite(trig, LOW); delayMicroseconds(2);",
      "  digitalWrite(trig, HIGH); delayMicroseconds(10);",
      "  digitalWrite(trig, LOW);",
      "  return pulseIn(echo, HIGH) * 0.034 / 2;",
      "}");
  }
  out.push("", "void setup() {", ...setupSatir, "}", "", "void loop() {", ...loopSatir, "}");
  return out.join("\n") + "\n";
}

module.exports = { cevir, CeviriHatasi };
