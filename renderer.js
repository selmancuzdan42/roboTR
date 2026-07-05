// renderer.js - arayüz mantığı (contextIsolation:true)
// Node yok: çeviri/dosya işlemleri window.robotr (preload) üzerinden.
// require/define global'leri = Monaco loader.js (AMD), temiz yüklenir.

// [etiket, eklenecek snippet, açıklama]
//   snippet'teki ${1:x} alanları eklenince SEÇİLİ gelir → öğrenci Tab'la gezip doldurur
//   açıklama: komutun ne yaptığını öğrenciye anlatır
const PALET = {
  "LED'ler": [
    ["LED tanımla", "led tanımla ${1:led1} = ${2:13}", "LED'i bir pine bağla (örn. 13)"],
    ["LED yak", "${1:led1} yan", "LED'i aç"],
    ["LED söndür", "${1:led1} sön", "LED'i kapat"],
  ],
  "LCD'ler": [
    ["LCD tanımla", "lcd tanımla ${1:ekran} = 12,11,5,4,3,2", "LCD ekranı 6 pine bağla"],
    ["LCD'ye yaz", '${1:ekran} yaz "${2:Merhaba}"', "Ekrana yazı yazdır"],
    ["İmleç git", "${1:ekran} imleç ${2:0} ${3:1}", "Yazma konumunu değiştir (sütun, satır)"],
    ["LCD temizle", "${1:ekran} temizle", "Ekranı boşalt"],
  ],
  "Motorlar": [
    ["Motor tanımla", "motor tanımla ${1:motorSag} = ${2:5}, ${3:6}, ${4:9}", "DC motoru bağla (yön1, yön2, hız)"],
    ["İleri", "${1:motorSag} ilerle ${2:255}", "İleri git (hız 0-255)"],
    ["Geri", "${1:motorSag} geri ${2:255}", "Geri git (hız 0-255)"],
    ["Dur", "${1:motorSag} dur", "Motoru durdur"],
  ],
  "Servo": [
    ["Servo tanımla", "servo tanımla ${1:kol} = ${2:9}", "Servo motoru bir pine bağla"],
    ["Açıya dön", "${1:kol} dön ${2:90}", "Belirtilen açıya dön (0-180)"],
  ],
  "Buzzer": [
    ["Buzzer tanımla", "buzzer tanımla ${1:zil} = ${2:8}", "Buzzer'ı bir pine bağla"],
    ["Öt (frekans)", "${1:zil} öt ${2:1000}", "Ses çıkar (frekans, Hz)"],
    ["Sus", "${1:zil} sus", "Sesi kes"],
  ],
  "Butonlar": [
    ["Buton tanımla", "buton tanımla ${1:buton1} = ${2:2}", "Butonu bir pine bağla"],
    ["Basınca (koşul)", "eğer ${1:buton1} == 1", "Butona basılıysa çalışır"],
    ["Buton değerini al", "${1:deger} = ${2:buton1}", "Buton durumunu değişkene al (0/1)"],
  ],
  "Analog": [
    ["Potansiyometre tanımla", "pot tanımla ${1:pot1} = ${2:A0}", "Potansiyometreyi analog pine bağla"],
    ["Pot değerini al", "${1:deger} = ${2:pot1}", "Pot değerini al (0-1023)"],
    ["Şu değerden büyükse", "eğer ${1:pot1} > ${2:250}", "Değer büyükse çalışır"],
    ["Ölçekle (map)", "ölçekle ${1:deger} 0 1023 0 255", "Aralığı dönüştür (0-1023 → 0-255)"],
    ["LED parlaklık (PWM)", "${1:led1} parlak ${2:128}", "LED'i kısık/parlak yak (0-255)"],
  ],
  "Sensörler": [
    ["Mesafe (HC-SR04) tanımla", "mesafe tanımla ${1:mesafe1} = ${2:9}, ${3:8}", "Mesafe sensörünü bağla (trig, echo)"],
    ["Yakınsa (koşul)", "eğer ${1:mesafe1} < ${2:20}", "Engel yakınsa çalışır (cm)"],
    ["Mesafe değerini al", "${1:deger} = ${2:mesafe1}", "Ölçülen mesafeyi al (cm)"],
  ],
  "RGB LED": [
    ["RGB tanımla", "rgb tanımla ${1:rgb1} = ${2:9}, ${3:10}, ${4:11}", "RGB LED'i bağla (kırmızı, yeşil, mavi)"],
    ["Renk ver (R G B)", "${1:rgb1} renk ${2:255} ${3:0} ${4:0}", "Renk ayarla (her biri 0-255)"],
  ],
  "Değişken & Koşul": [
    ["Sayı tanımla", "sayı ${1:deger} = ${2:0}", "Bir sayı değişkeni oluştur"],
    ["Değer ata", "${1:deger} = ${2:oku pot1}", "Değişkene yeni değer koy"],
    ["Rastgele sayı", "${1:deger} = rastgele ${2:2} ${3:7}", "İki sayı arası rastgele üret"],
    ["Eğer (koşul)", "eğer ${1:deger} > ${2:200}", "Koşul doğruysa çalışır (genelde büyükse)"],
    ["Değilse eğer", "değilse eğer ${1:deger} > ${2:100}", "Önceki tutmazsa başka koşul dene"],
    ["Değilse", "değilse", "Hiçbiri tutmazsa çalışır"],
    ["Blok bitir", "bitir", "eğer / tekrarla bloğunu kapat"],
  ],
  "Seri Monitör": [
    ["Seri başlat", "seri başlat", "Bilgisayarla haberleşmeyi aç"],
    ["Seri başlat (hız)", "seri başlat(${1:115200})", "Belirli hızda başlat (baud)"],
    ["Metin yaz (satır atla)", 'seri yaz "${1:Merhaba}"', "Yazı gönder, sonra alt satıra geç"],
    ["Yazdır (satır atlamaz)", 'seri yazdır "${1:deger: }"', "Yazı gönder, aynı satırda kal"],
    ["Değer yaz", "seri yaz ${1:deger}", "Bir değişkenin değerini göster"],
    ["Buton değeri yaz", "seri yaz oku ${1:buton1}", "Buton durumunu ekrana yaz"],
  ],
  "Kontrol": [
    ["Bekle (ms)", "bekle ${1:1000}", "Belirtilen süre dur (1000 = 1 saniye)"],
    ["Tekrarla", "tekrarla ${1:3}", "İçindekini belirtilen kez tekrarla"],
    ["Blok bitir", "bitir", "tekrarla / eğer bloğunu kapat"],
    ["Yorum", "# ${1:açıklama}", "Çalışmayan not satırı"],
  ],
};

const ORNEK = `# RoboTR örnek - potla LED kontrolü + seri monitör
sayı deger
pot tanımla pot1 = A0
led tanımla led1 = 13
seri başlat

deger = oku pot1
deger = ölçekle deger 0 1023 0 255
seri yaz deger

eğer deger > 200
    led1 yan
değilse
    led1 sön
bitir
`;

// Kart Yöneticisi'nde kurulabilir çekirdekler
const KURULABILIR = [
  ["Arduino AVR (Uno/Nano/Mega)", "arduino:avr"],
  ["Deneyap (Kart/1A/Mini)", "deneyap:esp32"],
  ["ESP32", "esp32:esp32"],
  ["ESP8266", "esp8266:esp8266"],
];
// çekirdek id -> kategori adı (board selector optgroup başlıkları)
const CORE_AD = {
  "arduino:avr": "Arduino AVR",
  "deneyap:esp32": "Deneyap",
  "esp32:esp32": "ESP32",
  "esp8266:esp8266": "ESP8266",
};

// Board dropdown'da option value = FQBN (sabit fallback + board listall ile dinamik)
function aktifFqbn() {
  return document.getElementById("kartSec").value;
}

// Dropdown'u kurulu çekirdeklerdeki TÜM kartlarla doldur (Arduino IDE gibi kategorize)
async function boardSelectorDoldur() {
  const sel = document.getElementById("kartSec");
  const onceki = sel.value;
  const r = await window.arduino.boardListall();
  if (!r.ok) return; // arduino-cli yok -> sabit liste kalsın
  let boards;
  try { boards = JSON.parse(r.stdout || "{}").boards || []; } catch { return; }
  if (!boards.length) return;
  // Aynı isimli kartları tekille — Deneyap kartları hem deneyap:esp32 hem esp32:esp32
  // core'unda var; Deneyap'ın resmi core'unu tercih et.
  const adMap = {};
  boards.forEach((b) => {
    if (!b.fqbn) return;
    const m = adMap[b.name];
    if (!m || (b.fqbn.startsWith("deneyap:") && !m.fqbn.startsWith("deneyap:"))) adMap[b.name] = b;
  });
  boards = Object.values(adMap);
  const gruplar = {};
  boards.forEach((b) => {
    if (!b.fqbn) return;
    const core = b.fqbn.split(":").slice(0, 2).join(":");
    (gruplar[core] = gruplar[core] || []).push(b);
  });
  sel.innerHTML = "";
  Object.keys(gruplar).sort().forEach((core) => {
    const og = document.createElement("optgroup");
    og.label = CORE_AD[core] || core;
    gruplar[core].sort((a, b) => a.name.localeCompare(b.name)).forEach((b) => {
      const o = document.createElement("option");
      o.value = b.fqbn;
      o.textContent = b.name;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  if ([...sel.querySelectorAll("option")].some((o) => o.value === onceki)) sel.value = onceki;
}

// Otomatik tamamlama önerileri: [tetik, snippet, açıklama]  ($1,$2.. = Tab ile gezilen alanlar)
const ONERILER = [
  ["led tanımla", "led tanımla ${1:led1} = ${2:13}", "LED pinini tanımla"],
  ["yan", "${1:led1} yan", "LED yak"],
  ["sön", "${1:led1} sön", "LED söndür"],
  ["parlak", "${1:led1} parlak ${2:128}", "LED parlaklık (PWM 0-255)"],
  ["buton tanımla", "buton tanımla ${1:buton1} = ${2:2}", "Buton pini"],
  ["pot tanımla", "pot tanımla ${1:pot1} = ${2:A0}", "Potansiyometre"],
  ["motor tanımla", "motor tanımla ${1:motorSag} = ${2:5}, ${3:6}, ${4:9}", "Motor (yön1, yön2, hız)"],
  ["ilerle", "${1:motorSag} ilerle ${2:255}", "Motor ileri"],
  ["geri", "${1:motorSag} geri ${2:255}", "Motor geri"],
  ["dur", "${1:motorSag} dur", "Motor dur"],
  ["servo tanımla", "servo tanımla ${1:kol} = ${2:9}", "Servo motor"],
  ["dön", "${1:kol} dön ${2:90}", "Servo açıya dön"],
  ["buzzer tanımla", "buzzer tanımla ${1:zil} = ${2:8}", "Buzzer"],
  ["öt", "${1:zil} öt ${2:1000}", "Buzzer öt (frekans)"],
  ["sus", "${1:zil} sus", "Buzzer sus"],
  ["lcd tanımla", "lcd tanımla ${1:ekran} = 12,11,5,4,3,2", "LCD ekran"],
  ["yaz", '${1:ekran} yaz "${2:Merhaba}"', "LCD'ye yaz"],
  ["imleç", "${1:ekran} imleç ${2:0} ${3:1}", "LCD imleç konumu"],
  ["temizle", "${1:ekran} temizle", "LCD temizle"],
  ["mesafe tanımla", "mesafe tanımla ${1:mesafe1} = ${2:9}, ${3:8}", "Mesafe sensörü (trig, echo)"],
  ["rgb tanımla", "rgb tanımla ${1:rgb1} = ${2:9}, ${3:10}, ${4:11}", "RGB LED (R, G, B)"],
  ["renk", "${1:rgb1} renk ${2:255} ${3:0} ${4:0}", "RGB renk ver"],
  ["sayı", "sayı ${1:deger} = ${2:0}", "Değişken tanımla"],
  ["eğer", "eğer ${1:deger} > ${2:200}", "Koşul (eğer)"],
  ["eğer buton basınca", "eğer ${1:buton1} == 1", "Butona basınca"],
  ["eğer pot büyükse", "eğer ${1:pot1} > ${2:250}", "Pot değeri büyükse"],
  ["eğer mesafe yakınsa", "eğer ${1:mesafe1} < ${2:20}", "Mesafe yakınsa"],
  ["değilse eğer", "değilse eğer ${1:deger} > ${2:100}", "Koşul (değilse eğer)"],
  ["değilse", "değilse", "Koşul (değilse)"],
  ["bitir", "bitir", "Blok kapat"],
  ["tekrarla", "tekrarla ${1:3}", "Döngü"],
  ["bekle", "bekle ${1:1000}", "Bekle (ms)"],
  ["oku", "oku ${1:pot1}", "Analog/buton/mesafe oku"],
  ["ölçekle", "ölçekle ${1:deger} 0 1023 0 255", "Değer ölçekle (map)"],
  ["rastgele", "rastgele ${1:2} ${2:7}", "Rastgele sayı"],
  ["seri başlat", "seri başlat", "Seri haberleşmeyi başlat"],
  ["seri yaz", 'seri yaz "${1:Merhaba}"', "Seri monitöre yaz (satır atlar)"],
  ["seri yazdır", 'seri yazdır "${1:deger: }"', "Seri monitöre yaz (satır atlamaz)"],
];

let editor = null;
let arduinoEditor = null;
let aktifDosya = null;

// Accordion: kategori başlığına tıkla -> o grup açılır, diğerleri kapanır
function paletiKur() {
  const liste = document.getElementById("paletListe");
  liste.innerHTML = "";
  for (const [kategori, ogeler] of Object.entries(PALET)) {
    const bas = document.createElement("button");
    bas.className = "palet-kategori";
    bas.innerHTML = "<span class='ok'>▸</span>" + kategori;

    const grup = document.createElement("div");
    grup.className = "palet-grup";
    ogeler.forEach(([etiket, metin, aciklama]) => {
      const b = document.createElement("button");
      b.className = "palet-btn";
      b.innerHTML = "<span class='pb-ad'>" + esc(etiket) + "</span>" +
        (aciklama ? "<span class='pb-ack'>" + esc(aciklama) + "</span>" : "");
      b.title = metin.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d+/g, ""); // önizleme (placeholder'sız)
      b.onclick = () => komutEkle(metin);
      grup.appendChild(b);
    });

    bas.onclick = () => {
      const acikti = grup.classList.contains("acik");
      liste.querySelectorAll(".palet-grup").forEach((g) => g.classList.remove("acik"));
      liste.querySelectorAll(".palet-kategori .ok").forEach((o) => (o.textContent = "▸"));
      if (!acikti) {
        grup.classList.add("acik");
        bas.querySelector(".ok").textContent = "▾";
      }
    };

    liste.appendChild(bas);
    liste.appendChild(grup);
  }
  // ilk kategori açık başlasın
  const ilkGrup = liste.querySelector(".palet-grup");
  if (ilkGrup) {
    ilkGrup.classList.add("acik");
    liste.querySelector(".palet-kategori .ok").textContent = "▾";
  }
}

function komutEkle(snippet) {
  if (!editor) return;
  editor.focus();
  // Snippet modu: ${1:deger} gibi alanlar seçili gelir, öğrenci Tab'la gezip doldurur
  const ctrl = editor.getContribution("snippetController2");
  if (ctrl && typeof ctrl.insert === "function") {
    ctrl.insert(snippet + "\n");
  } else {
    // yedek: placeholder'ları temizleyip düz ekle
    const duz = snippet.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d+/g, "");
    const sec = editor.getSelection();
    editor.executeEdits("palet", [{ range: sec, text: duz + "\n", forceMoveMarkers: true }]);
  }
  editor.focus();
}

// Monaco worker'ını mutlak yoldan yükle. Yol ANA thread'de bir kez hesaplanıp
// closure'a gömülür; getWorkerUrl worker'da window'a dokunmaz (orada window yok).
const WORKER_BASE = encodeURI(
  "file://" + ((window.robotr && window.robotr.kokDizin) || "").replace(/\\/g, "/") +
  "/node_modules/monaco-editor/min"
);
self.MonacoEnvironment = {
  getWorkerUrl: function () {
    return "data:text/javascript;charset=utf-8," + encodeURIComponent(
      "self.MonacoEnvironment={baseUrl:'" + WORKER_BASE + "/'};" +
      "importScripts('" + WORKER_BASE + "/vs/base/worker/workerMain.js');"
    );
  },
};

// Monaco yükle (Node yok -> require = AMD loader; relative yol file:// ile çözülür)
require.config({ paths: { vs: "node_modules/monaco-editor/min/vs" } });
require(["vs/editor/editor.main"], function () {
  monaco.languages.register({ id: "robotr" });
  // Türkçe karakterleri kelime parçası say (yoksa "tanım" -> "tan"+"ı"+"m" bölünür, öneri çalışmaz)
  monaco.languages.setLanguageConfiguration("robotr", {
    wordPattern: /[A-Za-z0-9_çğıöşüÇĞİÖŞÜ]+/,
  });
  // Kelime tabanlı eşleme (cases): Türkçe harfle başlayan komutlarda ("ölçekle", "öt")
  // regex \b çalışmaz; kelimeyi bütün yakalayıp listeden eşlemek hepsini doğru renklendirir.
  monaco.languages.setMonarchTokensProvider("robotr", {
    anahtar: [
      "led", "buton", "pot", "motor", "servo", "buzzer", "lcd", "rgb", "mesafe",
      "tanımla", "sayı", "seri", "eğer", "değilse", "tekrarla", "bitir", "bekle",
      "oku", "ölçekle", "rastgele",
    ],
    komut: [
      "yan", "sön", "parlak", "ilerle", "geri", "dur", "dön", "öt", "sus",
      "yaz", "yazdır", "imleç", "temizle", "renk", "başlat",
    ],
    tokenizer: {
      root: [
        [/#.*$/, "comment"],
        [/"[^"]*"?/, "string"],
        [/\d+/, "number"],
        [/[A-Za-zçğıöşüÇĞİÖŞÜ_][A-Za-z0-9çğıöşüÇĞİÖŞÜ_]*/, {
          cases: { "@anahtar": "keyword", "@komut": "keyword.command", "@default": "identifier" },
        }],
      ],
    },
  });
  // otomatik tamamlama (yazarken öneri, Tab ile kabul + alanlar arası gez)
  monaco.languages.registerCompletionItemProvider("robotr", {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
        startColumn: word.startColumn, endColumn: word.endColumn,
      };
      return {
        suggestions: ONERILER.map(([label, insert, detay]) => ({
          label, detail: detay,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: insert,
          insertTextRules: monaco.languages.CompletionItemInsertTextRules.InsertAsSnippet,
          range,
        })),
      };
    },
  });

  monaco.editor.defineTheme("robotr-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "569cd6", fontStyle: "bold" },
      { token: "keyword.command", foreground: "4ec9b0", fontStyle: "bold" },
      { token: "number", foreground: "b5cea8" },
      { token: "string", foreground: "ce9178" },
      { token: "comment", foreground: "6a9955", fontStyle: "italic" },
    ],
    colors: { "editor.background": "#1e1e1e" },
  });

  editor = monaco.editor.create(document.getElementById("editor"), {
    value: ORNEK,
    language: "robotr",
    theme: "robotr-dark",
    fontSize: 15,
    fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
    minimap: { enabled: false },
    automaticLayout: true,
    scrollBeyondLastLine: false,
    tabSize: 4,
    tabCompletion: "on",                 // Tab ile öneriyi kabul et
    quickSuggestions: { other: true, comments: false, strings: false },
    suggestOnTriggerCharacters: true,
    wordBasedSuggestions: false,         // sadece bizim komut önerileri çıksın
  });

  editor.onDidChangeCursorPosition((e) => {
    document.getElementById("durumKonum").textContent =
      `satır ${e.position.lineNumber}, sütun ${e.position.column}`;
  });

  // canlı hata kontrolü: her değişiklikten 400ms sonra (aktif sekmenin modeline işler)
  editor.onDidChangeModelContent(canliKontrolPlanla);

  // sağ panel: üretilen Arduino kodu (salt okunur)
  arduinoEditor = monaco.editor.create(document.getElementById("arduinoEditor"), {
    value: "// 'Doğrula'ya basınca Arduino kodu burada görünür. Elle de düzenleyebilirsin.",
    language: "cpp",
    theme: "robotr-dark",
    readOnly: false,
    fontSize: 14,
    fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
    minimap: { enabled: false },
    automaticLayout: true,
    scrollBeyondLastLine: false,
  });

  // ilk sekme = editör'ün başlangıç modeli
  sekmeler.push({ id: ++_sekmeSayac, ad: "robot.tr", yol: null, model: editor.getModel(), arduinoIcerik: "" });
  aktifSekmeId = _sekmeSayac;
  sekmeBarCiz();

  paletiKur();
  baglantilariKur();
  canliKontrol();
  durum("Hazır. Kod yaz, ✓ Doğrula'ya bas.");
  console.log("ROBOTR_OK: hazir, satir=" + editor.getModel().getLineCount() +
    ", robotr=" + (typeof window.robotr) + ", kok=" + (window.robotr && window.robotr.kokDizin));
  boardSelectorDoldur();
  kurulumSihirbazi();
});

function durum(mesaj, tur = "") {
  const el = document.getElementById("durumMesaj");
  el.textContent = mesaj;
  el.className = tur;
}

// ---- Canlı hata kontrolü ----
// Yazmayı bıraktıktan kısa süre sonra kod çevrilir; hata varsa ilgili satırın altı
// kırmızı çizilir, üzerine gelince Türkçe açıklama görünür. Kod düzelince işaret silinir.
let _canliZamanlayici = null;
function canliKontrol() {
  if (!editor || typeof monaco === "undefined") return;
  const model = editor.getModel();
  if (!model) return;
  const r = window.robotr.cevir(model.getValue());
  if (r.ok) { monaco.editor.setModelMarkers(model, "robotr", []); return; }
  const m = (r.hata || "").match(/Satır (\d+)/);
  const no = Math.min(m ? parseInt(m[1], 10) : 1, model.getLineCount());
  monaco.editor.setModelMarkers(model, "robotr", [{
    severity: monaco.MarkerSeverity.Error,
    message: r.hata,
    startLineNumber: no,
    startColumn: 1,
    endLineNumber: no,
    endColumn: Math.max(model.getLineLength(no) + 1, 2),
  }]);
}
function canliKontrolPlanla() {
  clearTimeout(_canliZamanlayici);
  _canliZamanlayici = setTimeout(canliKontrol, 400);
}

function konsolYaz(metin, hata = false) {
  const k = document.getElementById("konsol");
  k.textContent = metin;
  k.className = hata ? "hata" : "";
}
function konsolTemizle() {
  const k = document.getElementById("konsol");
  k.textContent = "";
  k.className = "";
}
function konsolEkle(metin, hata = false) {
  const k = document.getElementById("konsol");
  k.textContent += metin;
  if (hata) k.className = "hata";
  k.scrollTop = k.scrollHeight;
}

// sadece çeviri (.ino Kaydet için) — Arduino kodunu sağ panele yazar
// Sağ Arduino paneli: Doğrula'ya basınca açılır, × ile kapanır. Görünürlük SEKME BAŞINA tutulur.
function sagPanelDom(goster) {
  document.getElementById("sagEditor").classList.toggle("gizli", !goster);
  document.getElementById("gutterY").classList.toggle("gizli", !goster);
  const ed = goster ? arduinoEditor : editor;
  if (ed) setTimeout(() => ed.layout(), 0);
}
function arduinoPaneliGoster() { const s = aktifSekme(); if (s) s.arduinoGoster = true; sagPanelDom(true); }
function arduinoPaneliGizle() { const s = aktifSekme(); if (s) s.arduinoGoster = false; sagPanelDom(false); }

function cevirCalistir() {
  const r = window.robotr.cevir(editor.getValue());
  arduinoPaneliGoster();
  if (r.ok) { arduinoEditor.setValue(r.kod); uretilenKaydet(r.kod); durum("✓ Çeviri başarılı.", "ok"); return r.kod; }
  arduinoEditor.setValue("// HATA: " + r.hata);
  durum("✗ " + r.hata, "hata");
  return null;
}

// ---- Türkçe derleme hatası açıklayıcı ----
// arduino-cli/g++ hata duvarından en sık kalıpları yakalayıp öğrenciye tek satır
// Türkçe ipucu verir. Sıra önemli: özel kalıplar genel olanlardan önce denenir.
const DERLEME_IPUCLARI = [
  [/No module named 'serial'/i,
    () => "pyserial eksik. Doğrula'ya yeniden bas — tek seferlik kurulum penceresi açılacak."],
  [/platform not installed|Platform .* not found/i,
    () => "Seçili kartın çekirdeği kurulu değil. Sol menüden Kart Yöneticisi'ni açıp kur."],
  [/\.h: No such file or directory/,
    () => "Gerekli kütüphane bulunamadı. Sol menüden Kütüphane Yöneticisi ile kur (internet gerekir)."],
  [/'(D\d+)' was not declared/,
    (m) => `'${m[1]}' pin adı bu kartta yok — D1, D2 gibi adlar ESP8266 içindir. Bu kart için sayı kullan (örn. 13).`],
  [/redefinition of '([^']+)'/,
    (m) => `'${m[1]}' iki kez tanımlanmış. Aynı adı yalnızca bir kez tanımla.`],
  [/'([^']+)' was not declared in this scope/,
    (m) => `'${m[1]}' diye bir isim tanınmadı. Yazımı kontrol et; metin yazdırmak istiyorsan tırnak içine al ("...").`],
  [/stray '\\\d+' in program/,
    () => 'Arduino tarafına Türkçe karakterli bir isim gitmiş. Metinleri tırnak içine al ("..."), isimlerde Türkçe karakter kullanma.'],
  [/no matching function for call to '([^']+)'/,
    (m) => `'${m[1]}' çağrısındaki değer sayısı ya da türü uygun değil.`],
  [/expected ';' before/,
    () => "Bir satır sonu hatalı (';' eksik). Sağ paneldeki Arduino kodunu elle düzenlediysen o satıra bak."],
  [/expected '\)'|expected '\('/,
    () => "Parantez eksik ya da fazla."],
  [/will not fit in region|Sketch too big|text section exceeds available space/i,
    () => "Kod bu kartın hafızasına sığmıyor. Kodu küçült ya da daha büyük hafızalı bir kart seç."],
];
function derlemeIpucu(hata) {
  for (const [re, fn] of DERLEME_IPUCLARI) {
    const m = (hata || "").match(re);
    if (m) return fn(m);
  }
  return "";
}

// ✓ Doğrula: Türkçe -> Arduino (sağ panel) + gerçek arduino-cli derleme (alt konsol)
async function dogrula() {
  const cev = window.robotr.cevir(editor.getValue());
  arduinoPaneliGoster();                    // Doğrula'ya basıldı → sağ panel açılsın
  if (!cev.ok) {
    arduinoEditor.setValue("// ÇEVİRİ HATASI\n// " + cev.hata);
    konsolYaz("✗ " + cev.hata, true);
    durum("✗ " + cev.hata, "hata");
    return null;
  }
  arduinoEditor.setValue(cev.kod);          // sağ panel = üretilen Arduino kodu
  uretilenKaydet(cev.kod);
  seriSekmeGec("cikti");
  const v = await window.arduino.version();
  if (!v.ok) { konsolYaz("✓ Çeviri tamam. (arduino-cli yok, derleme atlandı)"); durum("✓ Çeviri tamam", "ok"); return cev.kod; }
  if (!(await sistemHazirGaranti(aktifFqbn()))) return cev.kod; // Deneyap/ESP izin/pyserial
  konsolYaz("⚙ Derleniyor… (" + aktifFqbn() + ")");
  const r = await window.arduino.derle({ fqbn: aktifFqbn(), kod: cev.kod });
  if (r.ok) { konsolYaz("✓ DERLEME BAŞARILI\n" + (r.stdout || "")); durum("✓ Derleme başarılı", "ok"); }
  else {
    const ipucu = derlemeIpucu(r.hata);
    konsolYaz("✗ DERLEME HATASI\n" + (ipucu ? "💡 " + ipucu + "\n\n" : "") + (r.hata || ""), true);
    durum("✗ Derleme hatası", "hata");
  }
  return cev.kod;
}

// Sağ panele yazılan otomatik üretilmiş kodu sekmede sakla.
// yukle() bununla karşılaştırır: panel elle düzenlenmiş mi, yoksa eski üretim mi ayırt edilir.
function uretilenKaydet(kod) {
  const s = aktifSekme();
  if (s) s.arduinoUretilen = kod;
}

// ▶ Yükle: çevir + derle + karta gönder (bağlı kartın portuna)
async function yukle() {
  arduinoPaneliGoster(); // yükleme = Arduino kodu üretildi, panel görünsün
  // Sağ paneli kullanıcı ELLE düzenlediyse onu yükle; düzenlemediyse Türkçe koddan
  // TAZE üret. (Eskiden panelde eski Doğrula çıktısı varsa o yükleniyordu —
  // öğrencinin Türkçe kodda yaptığı son değişiklik karta gitmiyordu.)
  const s = aktifSekme();
  let arduinoKod = arduinoEditor.getValue();
  const elleDuzenlendi = arduinoKod.includes("void setup") &&
    arduinoKod !== (s ? s.arduinoUretilen : undefined);
  if (!elleDuzenlendi) {
    const cev = window.robotr.cevir(editor.getValue());
    if (!cev.ok) { arduinoEditor.setValue("// HATA: " + cev.hata); konsolYaz("✗ " + cev.hata, true); durum("✗ " + cev.hata, "hata"); return; }
    arduinoKod = cev.kod; arduinoEditor.setValue(arduinoKod);
    uretilenKaydet(cev.kod);
  }
  const v = await window.arduino.version();
  if (!v.ok) { durum("✗ arduino-cli kurulu değil", "hata"); konsolYaz("arduino-cli kurulu değil.", true); return; }
  const port = await bagliPortBul();
  if (!port) { durum("✗ Bağlı port yok — USB'yi kontrol et", "hata"); konsolYaz("Hiç seri port yok. Kartı USB'ye tak.", true); return; }
  if (!(await sistemHazirGaranti(aktifFqbn()))) return; // Deneyap/ESP izin/pyserial
  seriSekmeGec("cikti");   // çıktı sekmesine geç (seri monitörü durdurur, portu serbest bırakır)
  konsolTemizle();         // canlı akış dolduracak
  durum("Karta yükleniyor: " + port + " …");
  const r = await window.arduino.yukle({ fqbn: aktifFqbn(), port, kod: arduinoKod });
  if (r.ok) { konsolEkle("\n✓ KARTA YÜKLENDİ (" + port + ")"); durum("✓ Yüklendi: " + port, "ok"); }
  else {
    const ipucu = derlemeIpucu(r.hataDetay || r.hata || r.stdout || "");
    konsolEkle("\n" + (ipucu ? "💡 " + ipucu + "\n" : "") + "✗ " + (r.hata || "Yükleme başarısız"), true);
    durum("✗ Yükleme hatası", "hata");
  }
}

// Deneyap/ESP derleme+yükleme öncesi pyserial + seri port iznini garanti et.
// (Deneyap/ESP hem compile hem upload'da python esptool çağırır → pyserial şart.)
// Gerekliyse pkexec ile bir kez kurar; kullanıcı izin vermezse false döner → işlem durdurulur.
async function sistemHazirGaranti(fqbn) {
  if (!/^(deneyap|esp32|esp8266):/.test(fqbn || "")) return true;
  let sd;
  try { sd = await window.arduino.sistemDurum(); } catch { return true; }
  if (!sd || !sd.gerekli) return true;
  // Tam ekran, kapatılamaz bilgilendirme — kullanıcı bekler, başka butona basamaz.
  modalGoster("Bir kez kurulum yapılıyor",
    "Deneyap kartı için gerekli izin ve <code>pyserial</code> kuruluyor.<br><br>" +
    "<b>Birazdan sistem şifren sorulacak.</b> Açılan kutuya şifreni gir.<br>" +
    "Bu yalnızca ilk seferde olur — sonra bir daha sorulmaz." +
    "<div id='kurulumBar'><div id='kurulumBarDolu' class='belirsiz'></div></div>" +
    "<div id='kurulumBilgi'>izin bekleniyor…</div>");
  durum("Kart erişim izni hazırlanıyor…");
  let hr;
  try { hr = await window.arduino.sistemHazirla(); } catch (e) { hr = { ok: false, hata: e.message }; }
  if (!hr.ok) {
    modalIcerikYaz("İzin " + (hr.iptal ? "verilmedi" : "tamamlanamadı") + ".<br>" +
      "<span class='kucuk'>" + esc(hr.hata || "") + "</span><br><br>" +
      "Deneyap'a derleme/yükleme için bu izin gerekli. Tekrar denemek için yeniden Doğrula'ya bas.");
    modalButonlar([["Kapat", "ikincil", modalKapat]]);
    durum("✗ Sistem izni gerekli", "hata");
    return false;
  }
  modalKapat();
  konsolYaz("✓ İzin hazır, devam ediliyor…");
  return true;
}

// ---- Çoklu sekme (her sekme = bir .tr çalışması) ----
// Her sekme kendi Monaco modelini (içerik + geri-al geçmişi) ve Arduino çıktısını tutar.
let sekmeler = [];          // { id, ad, yol, model, arduinoIcerik }
let aktifSekmeId = null;
let _sekmeSayac = 0;

function aktifSekme() { return sekmeler.find((s) => s.id === aktifSekmeId); }

function sekmeBarCiz() {
  const bar = document.getElementById("sekmeler");
  if (!bar) return;
  bar.innerHTML = "";
  sekmeler.forEach((s) => {
    const d = document.createElement("div");
    d.className = "sekme" + (s.id === aktifSekmeId ? " aktif" : "");
    const ad = document.createElement("span");
    ad.className = "sekme-ad"; ad.textContent = s.ad;
    ad.title = "Tıkla: geç · Çift tıkla: yeniden adlandır";
    ad.onclick = () => sekmeGec(s.id);
    ad.ondblclick = (e) => { e.stopPropagation(); sekmeAdiDuzenle(s, ad); };
    const kapat = document.createElement("span");
    kapat.className = "sekme-kapat"; kapat.textContent = "×"; kapat.title = "Kapat";
    kapat.onclick = (e) => { e.stopPropagation(); sekmeKapat(s.id); };
    d.appendChild(ad); d.appendChild(kapat);
    bar.appendChild(d);
  });
  const yeni = document.createElement("div");
  yeni.className = "sekme-yeni"; yeni.textContent = "+"; yeni.title = "Yeni çalışma";
  yeni.onclick = () => sekmeEkle("robot.tr", ORNEK, null);
  bar.appendChild(yeni);
}

function sekmeGec(id) {
  const s = sekmeler.find((x) => x.id === id);
  if (!s) return;
  const onceki = aktifSekme();
  if (onceki && arduinoEditor) onceki.arduinoIcerik = arduinoEditor.getValue(); // sağ paneli sakla
  aktifSekmeId = id;
  aktifDosya = s.yol;
  editor.setModel(s.model);
  if (arduinoEditor) arduinoEditor.setValue(s.arduinoIcerik || "// 'Doğrula'ya basınca Arduino kodu burada görünür. Elle de düzenleyebilirsin.");
  sagPanelDom(!!s.arduinoGoster); // bu sekmenin panel durumunu uygula
  sekmeBarCiz();
  canliKontrol(); // yeni sekmenin hatası varsa hemen işaretle
  editor.focus();
}

// Yeni sekme aç (varsa zaten açık dosyayı tekrar açmaz, ona geçer)
function sekmeEkle(ad, icerik, yol) {
  if (yol) {
    const mevcut = sekmeler.find((s) => s.yol === yol);
    if (mevcut) { sekmeGec(mevcut.id); return mevcut; }
  }
  const model = monaco.editor.createModel(icerik != null ? icerik : ORNEK, "robotr");
  const s = { id: ++_sekmeSayac, ad: ad || "robot.tr", yol: yol || null, model, arduinoIcerik: "" };
  sekmeler.push(s);
  sekmeGec(s.id);
  return s;
}

function sekmeKapat(id) {
  const i = sekmeler.findIndex((x) => x.id === id);
  if (i < 0) return;
  sekmeler[i].model.dispose();
  sekmeler.splice(i, 1);
  if (!sekmeler.length) { sekmeEkle("robot.tr", ORNEK, null); return; } // en az bir sekme kalsın
  if (aktifSekmeId === id) sekmeGec(sekmeler[Math.max(0, i - 1)].id);
  else sekmeBarCiz();
}

// Sekme adını çift tıklayınca inline düzenle (kaydedilmiş dosyaysa diskte de yeniden adlandırır)
function sekmeAdiDuzenle(s, adEl) {
  const inp = document.createElement("input");
  inp.className = "sekme-ad-input";
  inp.value = s.ad.replace(/\.tr$/i, "");
  adEl.replaceWith(inp);
  inp.focus(); inp.select();
  let kapandi = false;
  const bitir = async (kaydet) => {
    if (kapandi) return; kapandi = true;
    const yeni = inp.value.trim();
    if (kaydet && yeni && (yeni + ".tr") !== s.ad && yeni !== s.ad) {
      if (s.yol) {
        const r = await window.robotr.sketchbookRename({ yol: s.yol, yeniAd: yeni });
        if (r.ok) {
          s.yol = r.yol; s.ad = r.ad;
          if (aktifSekmeId === s.id) aktifDosya = r.yol;
          const ep = document.querySelector(".panel-ic[data-panel='eskiz']");
          if (ep && !ep.classList.contains("gizli")) eskizDoldur();
          durum("Yeniden adlandırıldı: " + r.ad, "ok");
        } else durum("✗ " + (r.hata || "Yeniden adlandırılamadı"), "hata");
      } else {
        s.ad = yeni.toLowerCase().endsWith(".tr") ? yeni : yeni + ".tr";
      }
    }
    sekmeBarCiz();
  };
  inp.onblur = () => bitir(true);
  inp.onkeydown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); bitir(true); }
    else if (e.key === "Escape") { e.preventDefault(); bitir(false); }
  };
}

// Aktif sekmenin adını/yolunu güncelle (kaydetten sonra) ve sekme barını tazele
function aktifSekmeGuncelle(ad, yol) {
  const s = aktifSekme();
  if (!s) return;
  if (ad) s.ad = ad;
  if (yol !== undefined) s.yol = yol;
  sekmeBarCiz();
}

// Türkçe (.tr) dosya aç — toolbar butonu + Dosya menüsü ortak kullanır
async function dosyaAc() {
  const sonuc = await window.robotr.ac();
  if (!sonuc) return;
  const ad = sonuc.yol.split("/").pop();
  sekmeEkle(ad, sonuc.icerik, sonuc.yol); // yeni sekmede aç (zaten açıksa ona geçer)
  durum("Açıldı: " + ad);
}

// Üst menüdeki "Örnekler"den seçilen kodu yeni sekmede aç
function ornekYukle({ ad, kod }) {
  if (!editor) return;
  sekmeEkle(ad + " (örnek)", kod, null);
  durum("Örnek yüklendi: " + ad + " — düzenleyip Ctrl+S ile Çalışmalarım'a kaydet", "ok");
}

// İşlem sürerken Doğrula/Yükle'yi kilitle (art arda / çift tıklama engeli)
function butonlariKilitle(kilit) {
  const a = document.getElementById("btnCevir"), b = document.getElementById("btnYukle");
  if (a) a.disabled = kilit;
  if (b) b.disabled = kilit;
  // seri portu açan sekmeler yükleme sürerken pasif görünsün
  document.querySelectorAll('.ksekme[data-sekme="seri"], .ksekme[data-sekme="cizici"]')
    .forEach((s) => s.classList.toggle("kilitli", kilit));
}
let _mesgul = false;
async function mesgulSar(fn) {
  if (_mesgul) return; // zaten bir derleme/yükleme sürüyor
  _mesgul = true; butonlariKilitle(true);
  try { await fn(); } finally { _mesgul = false; butonlariKilitle(false); }
}

function baglantilariKur() {
  document.getElementById("btnCevir").onclick = () => mesgulSar(dogrula);
  document.getElementById("btnYukle").onclick = () => mesgulSar(yukle);

  // activity bar geçişleri
  document.querySelectorAll(".act").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".act").forEach((a) => a.classList.remove("aktif"));
      btn.classList.add("aktif");
      const hedef = btn.dataset.panel;
      document.querySelectorAll(".panel-ic").forEach((p) => {
        p.classList.toggle("gizli", p.dataset.panel !== hedef);
      });
      if (hedef === "kart") { kartPaneliDoldur(); urlYukle(); }
      if (hedef === "kutuphane") libKuruluDoldur();
      if (hedef === "eskiz") eskizDoldur();
    };
  });

  document.getElementById("kartYenile").onclick = kartPaneliDoldur;

  // --- Çalışmalarım (sketchbook) ---
  document.getElementById("eskizYeni").onclick = () => {
    sekmeEkle("robot.tr", ORNEK, null);
    durum("Yeni çalışma — Ctrl+S ile Çalışmalarım'a kaydet", "ok");
  };
  document.getElementById("eskizKlasor").onclick = () => window.robotr.sketchbookKlasorAc();

  // --- ek kart URL'leri (Arduino IDE "Additional Boards Manager URLs" karşılığı) ---
  document.getElementById("urlKaydet").onclick = async () => {
    const ta = document.getElementById("urlAlan");
    const urls = ta.value.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const btn = document.getElementById("urlKaydet");
    btn.textContent = "kaydediliyor…"; btn.disabled = true;
    durum("Kart URL'leri kaydediliyor, index güncelleniyor…");
    const r = await window.arduino.urlSet(urls);
    btn.textContent = "Kaydet ve güncelle"; btn.disabled = false;
    durum(r.ok ? "✓ URL'ler kaydedildi, kart listesi güncellendi" : "✗ Hata (Zapret?): " + (r.hata || ""), r.ok ? "ok" : "hata");
    if (r.ok) { urlYukle(); kartPaneliDoldur(); }
  };
  document.getElementById("libArama").addEventListener("keydown", (e) => {
    if (e.key === "Enter") libAramaYap(e.target.value.trim());
  });
  document.getElementById("coreArama").addEventListener("keydown", (e) => {
    if (e.key === "Enter") coreAramaYap(e.target.value.trim());
  });

  // --- seri monitör (sekmeye basınca otomatik başlar) ---
  document.querySelectorAll(".ksekme").forEach((s) => {
    s.onclick = () => seriSekmeGec(s.dataset.sekme);
  });
  document.getElementById("btnSeri").onclick = () => seriSekmeGec("seri");
  document.getElementById("btnSeriTemizle").onclick = () => {
    document.getElementById("seriMonitor").textContent = "";
    ciziciSifirla();
  };
  window.seri.onVeri((d) => {
    const sm = document.getElementById("seriMonitor");
    sm.textContent += d;
    // uzun oturumda sınırsız büyümesin (arayüz yavaşlar) — son ~150 bin karakteri tut
    if (sm.textContent.length > 200000) sm.textContent = sm.textContent.slice(-150000);
    // "Oto. kaydır" tiki açıksa en alta in; kapalıysa kullanıcı serbestçe gezsin
    const oto = document.getElementById("otoKaydir");
    if (!oto || oto.checked) sm.scrollTop = sm.scrollHeight;
    ciziciVeriEkle(d); // aynı veriyi grafiğe de işle
  });
  window.seri.onKapandi(() => { const sd = document.getElementById("seriDurum"); if (sd) sd.textContent = "kapandı"; });

  // canlı yükleme çıktısı (alt konsol anlık anlık dolar)
  window.yukleme.onVeri((s) => konsolEkle(s));

  // çekirdek indirme ilerlemesi (modal progress bar + yüzde + hız)
  window.kurulum.onVeri(kurulumIlerleme);

  splitterKur();

  // kart takılınca/çıkınca otomatik algıla (2.5 sn'de bir port kontrolü)
  setInterval(portKontrol, 2500);
  portKontrol();

  // board seçimi
  const kartSec = document.getElementById("kartSec");
  kartSec.onchange = () => durum("Kart seçildi: " + kartSec.value, "ok");

  // port seçimi (2+ kart bağlıysa kullanıcı seçer)
  const portSec = document.getElementById("portSec");
  if (portSec) portSec.onchange = () => { if (portSec.value) durum("Port seçildi: " + portSec.value, "ok"); };
  portSecDoldur();

  // .ino kaydet
  document.getElementById("btnIno").onclick = async () => {
    // sağ paneldeki Arduino kodunu kaydet (elle düzenlenmiş olabilir); boşsa önce üret
    let kod = arduinoEditor.getValue();
    if (!kod.includes("void setup")) { kod = cevirCalistir(); if (!kod) return; }
    const yol = await window.robotr.kaydet({
      icerik: kod, varsayilanAd: "robot.ino",
      uzanti: "ino", baslik: "Arduino kodunu kaydet",
    });
    if (yol) durum("Arduino kodu kaydedildi: " + yol.split("/").pop(), "ok");
  };

  // aç
  document.getElementById("btnAc").onclick = dosyaAc;

  // Üst menü: Örnekler (kod yükle) + Dosya>Aç
  window.menu.onOrnek(ornekYukle);
  window.menu.onAc(dosyaAc);

  // yeni sürüm bildirimi: sağ üstte kalıcı düğme + durum mesajı
  window.guncelleme.onVar(({ surum, url }) => {
    const sag = document.querySelector("#toolbar .sag");
    if (!sag || sag.querySelector(".guncelleme-btn")) return;
    const b = document.createElement("button");
    b.className = "guncelleme-btn";
    b.textContent = "⬆ Yeni sürüm: v" + surum;
    b.title = "İndirme sayfasını aç";
    b.onclick = () => window.guncelleme.ac(url);
    sag.insertBefore(b, sag.firstChild);
    durum("Yeni sürüm çıktı: v" + surum + " — sağ üstten indirebilirsin", "ok");
  });

  // pencere boyutlanınca seri çiziciyi yeniden çiz
  window.addEventListener("resize", () => ciziciCiz());

  // sağ Arduino panelini × ile gizle
  const arduinoKapat = document.getElementById("arduinoKapat");
  if (arduinoKapat) arduinoKapat.onclick = arduinoPaneliGizle;

  // Ctrl+S -> .tr kaydet (yeni dosyalarda Çalışmalarım klasörünü öner)
  window.addEventListener("keydown", async (e) => {
    if (e.ctrlKey && e.key === "s") {
      e.preventDefault();
      const vad = aktifDosya || ((await window.robotr.sketchbookYol()) + "/robot.tr");
      const yol = await window.robotr.kaydet({
        icerik: editor.getValue(), varsayilanAd: vad,
        uzanti: "tr", baslik: "Türkçe kodu kaydet",
      });
      if (yol) {
        aktifDosya = yol;
        aktifSekmeGuncelle(yol.split("/").pop(), yol); // sekme adını/yolunu güncelle
        durum("Kaydedildi: " + yol.split("/").pop(), "ok");
        const ep = document.querySelector(".panel-ic[data-panel='eskiz']");
        if (ep && !ep.classList.contains("gizli")) eskizDoldur();
      }
    }
  });
}

// ---- arduino-cli panelleri ----
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

const CLI_YOK = "<div class='yan-bos'>arduino-cli bulunamadı.<br>Terminalde kur:<br><code>sudo pacman -S arduino-cli</code></div>";

async function kartPaneliDoldur() {
  const el = document.getElementById("kartListe");
  el.innerHTML = "<div class='yan-bos'>yükleniyor…</div>";
  const v = await window.arduino.version();
  if (!v.ok) { el.innerHTML = CLI_YOK; return; }

  let html = "<div class='yan-grup'>BAĞLI KARTLAR</div>";
  const b = await window.arduino.bagliKartlar();
  try {
    const j = JSON.parse(b.stdout || "{}");
    const portlar = j.detected_ports || [];
    if (!portlar.length) html += "<div class='yan-bos'>takılı kart yok</div>";
    else portlar.forEach((p) => {
      const mb = p.matching_boards && p.matching_boards[0];
      if (mb)
        html += `<div class='yan-oge'><b>${esc(mb.name)}</b><div class='kucuk'>${esc(p.port.address)} · ${esc(mb.fqbn)}</div></div>`;
      else
        html += `<div class='yan-oge'><b>Tanınmayan kart</b><div class='kucuk'>${esc(p.port.address)} — kart tipini üstteki menüden seç</div></div>`;
    });
  } catch { html += "<div class='yan-bos'>kart bilgisi okunamadı</div>"; }

  // kurulu çekirdek id'leri + yapımcısı (maintainer)
  const kurulu = new Set();
  const coreYapan = {};
  const c = await window.arduino.coreList();
  try {
    const cj = JSON.parse(c.stdout || "[]");
    const arr = Array.isArray(cj) ? cj : (cj.platforms || []);
    arr.forEach((co) => { const id = co.id || co.ID; kurulu.add(id); coreYapan[id] = co.maintainer || ""; });
  } catch {}

  // Yalnızca KURULU çekirdekleri göster (kurulmamışların uzun "Kur" listesi kafa karıştırıyordu).
  // Yeni kart kurmak isteyen üstteki "çekirdek ara" kutusundan ekleyebilir.
  html += "<div class='yan-grup'>ÇEKİRDEKLER</div>";
  const kurulular = KURULABILIR.filter(([, id]) => kurulu.has(id));
  if (!kurulular.length) html += "<div class='yan-bos'>kurulu çekirdek yok.<br>Yukarıdan arayıp kurabilirsin.</div>";
  else kurulular.forEach(([ad, id]) => {
    const yapan = coreYapan[id];
    html += `<div class='yan-oge'><b>${esc(ad)}</b>` +
      (yapan ? `<span class='yapan'> · ${esc(yapan)}</span>` : "") +
      `<div class='kucuk'>${id}</div>` +
      "<span class='kucuk' style='color:var(--yesil)'>✓ kurulu</span></div>";
  });
  html += "<button class='yan-btn tam' id='coreGuncelleBtn'>↻ Çekirdek listesini güncelle</button>";

  el.innerHTML = html;

  document.getElementById("coreGuncelleBtn").onclick = async () => {
    durum("Çekirdek listesi güncelleniyor…");
    const r = await window.arduino.coreGuncelle();
    durum(r.ok ? "✓ Liste güncellendi" : "✗ Güncelleme hatası (Zapret?)", r.ok ? "ok" : "hata");
    kartPaneliDoldur();
  };
  el.querySelectorAll(".corekur").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      btn.textContent = "kuruluyor…"; btn.disabled = true;
      durum("Çekirdek kuruluyor: " + id + " (büyük indirme, Zapret açık olsun)…");
      const r = await window.arduino.coreKur(id);
      durum(r.ok ? "✓ Kuruldu: " + id : "✗ Hata: " + (r.hata || ""), r.ok ? "ok" : "hata");
      kartPaneliDoldur();
    };
  });
}

async function libKuruluDoldur() {
  const el = document.getElementById("libListe");
  el.innerHTML = "<div class='yan-bos'>yükleniyor…</div>";
  const v = await window.arduino.version();
  if (!v.ok) { el.innerHTML = CLI_YOK; return; }
  const r = await window.arduino.libList();
  try {
    const j = JSON.parse(r.stdout || "{}");
    const libs = j.installed_libraries || [];
    if (!libs.length) { el.innerHTML = "<div class='yan-bos'>kurulu kütüphane yok.<br>Yukarıdan arayıp kurabilirsin.</div>"; return; }
    el.innerHTML = "<div class='yan-grup'>KURULU</div>" + libs.map((l) => {
      const lib = l.library || l;
      const yapan = lib.author || lib.maintainer || "";
      return `<div class='yan-oge'><b>${esc(lib.name)}</b> <span class='kucuk'>${esc(lib.version || "")}</span>` +
        (yapan ? `<div class='yapan'>${esc(yapan)}</div>` : "") +
        `<button class='yan-btn libkaldir' data-isim="${esc(lib.name)}" title="Kaldır">✕ Kaldır</button></div>`;
    }).join("");
    el.querySelectorAll(".libkaldir").forEach((btn) => {
      btn.onclick = async () => {
        const isim = btn.dataset.isim;
        btn.textContent = "kaldırılıyor…"; btn.disabled = true;
        durum("Kütüphane kaldırılıyor: " + isim + " …");
        const r = await window.arduino.libKaldir(isim);
        durum(r.ok ? "✓ Kaldırıldı: " + isim : "✗ Kaldırılamadı: " + (r.hata || ""), r.ok ? "ok" : "hata");
        libKuruluDoldur();
      };
    });
  } catch { el.innerHTML = "<div class='yan-bos'>okunamadı</div>"; }
}

// Ek kart URL'lerini textarea'ya yükle (config'te kayıtlı kullanıcı URL'leri)
async function urlYukle() {
  const ta = document.getElementById("urlAlan");
  if (!ta) return;
  try { const urls = await window.arduino.urlGet(); ta.value = (urls || []).join("\n"); } catch {}
}

// ---- Çalışmalarım (sketchbook) ----
function eskizTarih(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  const saat = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return "bugün " + saat;
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }) + " " + saat;
}

async function eskizDoldur() {
  const el = document.getElementById("eskizListe");
  el.innerHTML = "<div class='yan-bos'>yükleniyor…</div>";
  let liste = [];
  try { liste = await window.robotr.sketchbookListe(); } catch {}
  if (!liste.length) {
    el.innerHTML = "<div class='yan-bos'>henüz çalışma yok.<br>+ Yeni çalışma ile başla,<br>Ctrl+S ile kaydet.</div>";
    return;
  }
  el.innerHTML = liste.map((s) =>
    `<div class='yan-oge eskiz-oge' data-yol="${esc(s.yol)}" title="${esc(s.yol)}">` +
    `<b>${esc(s.ad.replace(/\.tr$/i, ""))}</b><div class='kucuk'>${eskizTarih(s.tarih)}</div></div>`).join("");
  el.querySelectorAll(".eskiz-oge").forEach((o) => {
    o.onclick = async () => {
      const r = await window.robotr.sketchbookOku(o.dataset.yol);
      if (!r.ok) { durum("✗ Açılamadı: " + (r.hata || ""), "hata"); return; }
      const ad = o.dataset.yol.split("/").pop();
      sekmeEkle(ad, r.icerik, o.dataset.yol); // yeni sekmede aç (zaten açıksa ona geçer)
      durum("Açıldı: " + ad, "ok");
    };
  });
}

// ---- ilk açılış kurulum sihirbazı ----
function modalGoster(baslik, icerikHtml) {
  document.getElementById("modalBaslik").textContent = baslik;
  document.getElementById("modalIcerik").innerHTML = icerikHtml;
  document.getElementById("modalButonlar").innerHTML = "";
  document.getElementById("modalArka").classList.remove("gizli");
}
function modalIcerikYaz(html) { document.getElementById("modalIcerik").innerHTML = html; }
function modalButonlar(liste) {
  const c = document.getElementById("modalButonlar");
  c.innerHTML = "";
  liste.forEach(([metin, sinif, fn]) => {
    const b = document.createElement("button");
    b.className = "modal-btn " + (sinif || "");
    b.textContent = metin;
    b.onclick = fn;
    c.appendChild(b);
  });
}
function modalKapat() { document.getElementById("modalArka").classList.add("gizli"); }

async function kurulumSihirbazi() {
  const d = await window.arduino.durum();

  if (!d.cliVar) {
    modalGoster("arduino-cli gerekli",
      "Kart yükleme ve kütüphane özellikleri için <b>arduino-cli</b> kurulu olmalı.<br><br>" +
      "Terminalde:<br><code>sudo pacman -S arduino-cli</code><br><br>" +
      "Kurduktan sonra uygulamayı yeniden başlat.");
    modalButonlar([["Tamam", "ikincil", modalKapat]]);
    return;
  }

  const kartlar = d.kartlar || [];

  // 1) DENEYAP otomatik kurulur (eksikse, sormadan — ana hedef kart)
  const deneyap = kartlar.find((k) => k.id === "deneyap:esp32");
  if (deneyap && !deneyap.kurulu) {
    modalGoster("Deneyap çekirdeği kuruluyor",
      "Deneyap kartları için gerekli çekirdek indiriliyor.<br>" +
      "<b>Bu yalnızca ilk açılışta bir kez olur.</b> İnternet hızına göre birkaç dakika sürebilir — " +
      "pencereyi kapatma, donmuş değil." +
      "<div id='kurulumBar'><div id='kurulumBarDolu'></div></div><div id='kurulumBilgi'>başlıyor…</div>" +
      "<span class='kucuk'>GitHub'dan iniyor. Lütfen Bekle!</span>");
    kurulumHizReset();
    await window.arduino.coreGuncelle();
    const r = await window.arduino.coreKur("deneyap:esp32");
    if (!r.ok) {
      modalIcerikYaz("Deneyap kurulamadı:<br><span class='kucuk'>" + esc(r.hata || "") +
        "</span><br><br>Zapret açıkken yeniden başlatınca tekrar denenir.");
      modalButonlar([["Kapat", "ikincil", modalKapat]]);
      return;
    }
    boardSelectorDoldur(); // Deneyap kartları dropdown'a düşsün
  }

  // Diğer kartlar (ESP32/ESP8266/Arduino) artık SORULMAZ — gerekirse kullanıcı
  // Kart Yöneticisi'nden ekler. Deneyap zaten otomatik kuruldu, gerisi gereksiz soru.
  modalKapat();
  durum("Hazır ✓", "ok");
}

// Sistem izinleri (seri port + pyserial) eksikse bir kez pkexec ile kalıcı çözer.
// Sihirbazın sonunda çağrılır; gerek yoksa sadece modalı kapatır.
async function sistemHazirlikKontrol() {
  let d;
  try { d = await window.arduino.sistemDurum(); } catch { modalKapat(); return; }
  if (!d || !d.gerekli) { modalKapat(); return; }

  modalGoster("Son adım: kart erişim izni",
    "Kartlara yükleme yapabilmek için <b>bir kez</b> sistem izni gerekiyor:" +
    "<br>• USB port erişimi" + (d.pyserial ? "" : "<br>• Deneyap için gerekli <code>pyserial</code>") +
    "<br><br>Onaylayınca sistem şifren sorulacak. Bu yalnızca ilk kurulumda gerekir, " +
    "bir daha sorulmaz.");
  modalButonlar([
    ["İzin ver ve hazırla", "", async () => {
      modalIcerikYaz("İzin uygulanıyor… birazdan şifre kutusu açılır." +
        "<div id='kurulumBar'><div id='kurulumBarDolu' style='width:60%'></div></div>" +
        "<div id='kurulumBilgi'>bekleniyor…</div>");
      const r = await window.arduino.sistemHazirla();
      if (r.ok) {
        modalIcerikYaz("✓ Hazır! Artık kartlara yükleme yapabilirsin.");
        modalButonlar([["Tamam", "", modalKapat]]);
        durum("Sistem hazır ✓", "ok");
      } else {
        modalIcerikYaz((r.iptal ? "İzin verilmedi." : "İzin tamamlanamadı:") +
          "<br><span class='kucuk'>" + esc(r.hata || "") + "</span><br><br>" +
          "İzin vermeden de kullanabilirsin ama Deneyap'a yükleme çalışmayabilir. " +
          "Sonra tekrar denemek için uygulamayı yeniden başlat.");
        modalButonlar([["Kapat", "ikincil", modalKapat]]);
        durum("Sistem izni atlandı", "");
      }
    }],
    ["Şimdi değil", "ikincil", modalKapat],
  ]);
}

// --- çekirdek indirme ilerlemesi ---
// arduino-cli "<paket> 5.2 MiB / 50 MiB  10%" satırlarını (\r) parse eder
let _kByte = 0, _kZaman = 0;
function kurulumHizReset() { _kByte = 0; _kZaman = 0; }
function kurulumIlerleme(s) {
  const son = s.split(/[\r\n]/).filter(Boolean).pop() || "";
  const m = son.match(/([\d.]+\s*[KMGT]?i?B)\s*\/\s*([\d.]+\s*[KMGT]?i?B)\s+([\d.]+)\s*%/);
  if (!m) return;
  const indirilen = m[1].trim(), toplam = m[2].trim(), yuzde = parseFloat(m[3]);
  const bar = document.getElementById("kurulumBarDolu");
  const bilgi = document.getElementById("kurulumBilgi");
  if (bar) bar.style.width = yuzde + "%";
  const simdi = Date.now(), byte = byteCevir(indirilen);
  let hiz = "";
  if (_kZaman && simdi > _kZaman && byte >= _kByte) {
    const bps = (byte - _kByte) / ((simdi - _kZaman) / 1000);
    if (bps > 0) hiz = "  •  " + hizFormat(bps);
  }
  _kByte = byte; _kZaman = simdi;
  if (bilgi) bilgi.textContent = `${indirilen} / ${toplam}  •  %${yuzde.toFixed(0)}${hiz}`;
}
function byteCevir(str) {
  const m = str.match(/([\d.]+)\s*([KMGT]?)i?B/);
  if (!m) return 0;
  const c = { "": 1, K: 1024, M: 1048576, G: 1073741824 }[m[2]] || 1;
  return parseFloat(m[1]) * c;
}
function hizFormat(bps) {
  if (bps > 1048576) return (bps / 1048576).toFixed(1) + " MB/s";
  if (bps > 1024) return (bps / 1024).toFixed(0) + " KB/s";
  return Math.round(bps) + " B/s";
}

// --- sürüklenebilir panel ayraçları ---
function splitterKur() {
  // yatay ayraç: sol/sağ editör genişliği
  const gy = document.getElementById("gutterY");
  const sol = document.getElementById("solEditor");
  const bolme = document.getElementById("editorBolme");
  gy.addEventListener("mousedown", (e) => {
    e.preventDefault();
    const baslaX = e.clientX, solGen = sol.getBoundingClientRect().width, toplam = bolme.getBoundingClientRect().width;
    document.body.style.cursor = "col-resize";
    const hareket = (ev) => {
      const yeni = Math.max(180, Math.min(toplam - 180, solGen + (ev.clientX - baslaX)));
      sol.style.flex = "0 0 " + yeni + "px";
    };
    const birak = () => {
      document.removeEventListener("mousemove", hareket);
      document.removeEventListener("mouseup", birak);
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", hareket);
    document.addEventListener("mouseup", birak);
  });

  // dikey ayraç: alt konsol yüksekliği
  const gd = document.getElementById("gutterD");
  const konsol = document.getElementById("konsolBolum");
  gd.addEventListener("mousedown", (e) => {
    e.preventDefault();
    const baslaY = e.clientY, konYuk = konsol.getBoundingClientRect().height;
    document.body.style.cursor = "row-resize";
    const hareket = (ev) => {
      konsol.style.height = Math.max(80, Math.min(640, konYuk - (ev.clientY - baslaY))) + "px";
    };
    const birak = () => {
      document.removeEventListener("mousemove", hareket);
      document.removeEventListener("mouseup", birak);
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", hareket);
    document.addEventListener("mouseup", birak);
  });
}

// --- seri monitör yardımcıları ---
// Seri sekmesine geçince otomatik başlar; Çıktı'ya geçince durur (port serbest kalır).
function seriSekmeGec(hangi) {
  // Derleme/yükleme sürerken seri portu açan sekmelere geçme — esptool ile çakışır,
  // yükleme yarıda kesilir. Çıktı sekmesinde kal, iş bitince serbest.
  if (_mesgul && (hangi === "seri" || hangi === "cizici")) {
    durum("Yükleme sürüyor — bitince Seri Monitör/Çizici açılabilir", "hata");
    return;
  }
  document.querySelectorAll(".ksekme").forEach((s) => s.classList.toggle("aktif", s.dataset.sekme === hangi));
  document.getElementById("konsol").classList.toggle("gizli", hangi !== "cikti");
  document.getElementById("seriMonitor").classList.toggle("gizli", hangi !== "seri");
  document.getElementById("seriCiziciSar").classList.toggle("gizli", hangi !== "cizici");
  // Seri Monitör ve Seri Çizici aynı veri akışını (port) kullanır
  const seriAcik = hangi === "seri" || hangi === "cizici";
  document.getElementById("seriKontrol").classList.toggle("acik", seriAcik);
  if (hangi === "cizici") ciziciSifirla();
  if (seriAcik) seriBaslat();
  else seriDurdur();
}

// ---- Seri Çizici (Serial Plotter) ----
// Karttan gelen satırlardaki sayılar zaman ekseninde canlı çizilir.
// Bir satırda birden fazla sayı varsa her biri ayrı renk çizgi olur.
const CIZICI_RENK = ["#2dd4bf", "#fbbf24", "#f87171", "#a78bfa", "#60a5fa"];
const CIZICI_MAX = 240; // ekranda tutulan nokta sayısı (kayan pencere)
let _ciziciBuf = "";
let _seriler = []; // [{ veri:[...], renk }]

function ciziciSifirla() {
  _ciziciBuf = "";
  _seriler = [];
  ciziciCiz();
}

function ciziciVeriEkle(d) {
  _ciziciBuf += d;
  const satirlar = _ciziciBuf.split(/\r?\n/);
  _ciziciBuf = satirlar.pop(); // son yarım satır tamponda kalsın
  let degisti = false;
  for (const s of satirlar) {
    const sayilar = (s.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => isFinite(n));
    if (!sayilar.length) continue;
    sayilar.forEach((v, i) => {
      if (!_seriler[i]) _seriler[i] = { veri: [], renk: CIZICI_RENK[i % CIZICI_RENK.length] };
      _seriler[i].veri.push(v);
      if (_seriler[i].veri.length > CIZICI_MAX) _seriler[i].veri.shift();
    });
    degisti = true;
  }
  if (degisti) ciziciCiz();
}

function ciziciCiz() {
  const cv = document.getElementById("seriCizici");
  const sar = document.getElementById("seriCiziciSar");
  if (!cv || !sar || sar.classList.contains("gizli")) return;
  const w = cv.width = sar.clientWidth;
  const h = cv.height = sar.clientHeight;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  // tüm serilerin min/max'ı (ortak Y ekseni)
  let min = Infinity, max = -Infinity, nokta = 0;
  _seriler.forEach((s) => s.veri.forEach((v) => { if (v < min) min = v; if (v > max) max = v; nokta++; }));
  if (!nokta) {
    ctx.fillStyle = "#5b7270"; ctx.font = "12px monospace";
    ctx.fillText("Veri bekleniyor… (kart 'seri yaz <değer>' ile sayı göndersin)", 12, h / 2);
    return;
  }
  if (min === max) { min -= 1; max += 1; }
  const pad = 22;
  const xOf = (i, n) => pad + (w - pad - 8) * (n <= 1 ? 0 : i / (n - 1));
  const yOf = (v) => h - pad - (h - 2 * pad) * (v - min) / (max - min);

  // yatay ızgara + min/orta/max etiketleri
  ctx.strokeStyle = "#243534"; ctx.lineWidth = 1;
  ctx.fillStyle = "#5b7270"; ctx.font = "10px monospace";
  [0, 0.5, 1].forEach((t) => {
    const v = min + (max - min) * t, y = yOf(v);
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - 8, y); ctx.stroke();
    ctx.fillText(v.toFixed(0), 2, y - 2);
  });

  // çizgiler
  _seriler.forEach((s) => {
    if (!s.veri.length) return;
    ctx.strokeStyle = s.renk; ctx.lineWidth = 1.6; ctx.beginPath();
    s.veri.forEach((v, i) => {
      const px = xOf(i, s.veri.length), py = yOf(v);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.stroke();
    // son değeri renkli yaz (sağ üst, seri sırasına göre)
    const idx = _seriler.indexOf(s);
    ctx.fillStyle = s.renk; ctx.font = "11px monospace";
    ctx.fillText(String(s.veri[s.veri.length - 1]), w - 70, 14 + idx * 14);
  });
}

// Toolbar'daki port seçicide kullanıcının seçtiği port (boşsa null)
function aktifPort() {
  const sel = document.getElementById("portSec");
  return sel && sel.value ? sel.value : null;
}

async function bagliPortBul() {
  // 1) Kullanıcı port seçtiyse ona saygı duy (2+ kart senaryosu)
  const secili = aktifPort();
  if (secili) return secili;
  // 2) Seçim yoksa otomatik bul (tek kart senaryosu)
  try {
    const b = await window.arduino.bagliKartlar();
    const j = JSON.parse(b.stdout || "{}");
    const portlar = j.detected_ports || [];
    const eslesen = portlar.find((x) => x.matching_boards && x.matching_boards.length);
    const seri = portlar.find((x) => x.port && x.port.protocol === "serial");
    const sec = eslesen || seri;
    return sec ? sec.port.address : null;
  } catch { return null; }
}

// Toolbar port seçiciyi bağlı seri portlarla doldur (mevcut seçimi korur)
async function portSecDoldur() {
  const sel = document.getElementById("portSec");
  if (!sel) return;
  const onceki = sel.value;
  let portlar = [];
  try {
    const b = await window.arduino.bagliKartlar();
    const j = JSON.parse(b.stdout || "{}");
    portlar = (j.detected_ports || []).filter((p) => p.port && p.port.protocol === "serial");
  } catch {}
  if (!portlar.length) { sel.innerHTML = "<option value=''>port yok</option>"; return; }
  sel.innerHTML = portlar.map((p) => {
    const adr = p.port.address;
    const mb = p.matching_boards && p.matching_boards[0];
    const etiket = mb ? `${mb.name} · ${adr}` : adr;
    return `<option value="${esc(adr)}">${esc(etiket)}</option>`;
  }).join("");
  // önceki seçim hâlâ takılıysa koru; değilse ilk port otomatik seçili kalır
  if (portlar.some((p) => p.port.address === onceki)) sel.value = onceki;
}

async function seriBaslat() {
  const sd = document.getElementById("seriDurum");
  const port = await bagliPortBul();
  if (!port) { if (sd) sd.textContent = "kart yok — USB'yi kontrol et"; return; }
  // baud'u koddan otomatik al ("seri başlat [baud]") — çöp karakteri önler
  // ASCII toleransı: "seri baslat 115200" yazan da doğru baud alsın
  const m = editor.getValue().match(/seri ba[şs]lat\s*\(?\s*(\d+)/);
  const baud = m ? m[1] : "9600";
  document.getElementById("seriMonitor").textContent += `\n--- ${port} @ ${baud} baud ---\n`;
  const r = await window.seri.baslat({ port, baud });
  if (sd) sd.textContent = r.ok ? "🟢 " + port + " @ " + baud : "başlatılamadı: " + (r.hata || "");
}

async function seriDurdur() {
  await window.seri.durdur();
  const sd = document.getElementById("seriDurum");
  if (sd) sd.textContent = "durduruldu";
}

// Kart takılma/çıkma otomatik algılama
let _sonPortImza = null;
async function portKontrol() {
  let imza = "";
  try {
    const b = await window.arduino.bagliKartlar();
    if (!b.ok) return;
    const j = JSON.parse(b.stdout || "{}");
    imza = (j.detected_ports || []).map((p) => p.port.address).join(",");
  } catch { return; }
  if (imza === _sonPortImza) return;
  const ilkTarama = _sonPortImza === null;
  _sonPortImza = imza;
  // kart paneli açıksa listeyi tazele
  const kartPanel = document.querySelector(".panel-ic[data-panel='kart']");
  if (kartPanel && !kartPanel.classList.contains("gizli")) kartPaneliDoldur();
  portSecDoldur(); // toolbar port seçiciyi güncel tut
  if (!ilkTarama) durum(imza ? "🔌 Kart algılandı: " + imza : "Kart çıkarıldı", imza ? "ok" : "");
}

// Kart Yöneticisi'nde çekirdek arama (arduino-cli core search)
async function coreAramaYap(q) {
  const el = document.getElementById("kartListe");
  if (!q) return kartPaneliDoldur();
  el.innerHTML = "<div class='yan-bos'>aranıyor…</div>";
  const r = await window.arduino.coreAra(q);
  if (!r.ok) { el.innerHTML = CLI_YOK; return; }
  try {
    const j = JSON.parse(r.stdout || "{}");
    const plats = (j.platforms || []).slice(0, 30);
    if (!plats.length) { el.innerHTML = "<div class='yan-bos'>sonuç yok.<br>Kart listesi güncel değilse ↻ Yenile'ye bas;<br>özel kart için aşağıdan URL ekle.</div>"; return; }
    el.innerHTML = "<div class='yan-grup'>SONUÇLAR (" + plats.length + ")</div>" + plats.map((p) => {
      const id = p.id || p.ID || "";
      const ver = p.latest_version || (typeof p.latest === "string" ? p.latest : "");
      let ad = id;
      if (p.releases && ver && p.releases[ver] && p.releases[ver].name) ad = p.releases[ver].name;
      else if (p.name) ad = p.name;
      return `<div class='yan-oge'><b>${esc(ad)}</b><div class='kucuk'>${esc(id)} ${esc(ver)}</div>` +
        `<button class='yan-btn corekur' data-id="${esc(id)}">Kur</button></div>`;
    }).join("");
    el.querySelectorAll(".corekur").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.id;
        btn.textContent = "kuruluyor…"; btn.disabled = true;
        durum("Çekirdek kuruluyor: " + id + " (büyük indirme, Zapret açık olsun)…");
        const res = await window.arduino.coreKur(id);
        btn.textContent = res.ok ? "✓ kuruldu" : "✗ hata";
        durum(res.ok ? "✓ Kuruldu: " + id : "✗ Hata: " + (res.hata || ""), res.ok ? "ok" : "hata");
      };
    });
  } catch { el.innerHTML = "<div class='yan-bos'>okunamadı</div>"; }
}

async function libAramaYap(q) {
  const el = document.getElementById("libListe");
  if (!q) return libKuruluDoldur();
  el.innerHTML = "<div class='yan-bos'>aranıyor…</div>";
  const r = await window.arduino.libAra(q);
  if (!r.ok) { el.innerHTML = CLI_YOK; return; }
  try {
    const j = JSON.parse(r.stdout || "{}");
    const libs = (j.libraries || []).slice(0, 30);
    if (!libs.length) { el.innerHTML = "<div class='yan-bos'>sonuç yok</div>"; return; }
    el.innerHTML = "<div class='yan-grup'>SONUÇLAR (" + libs.length + ")</div>" + libs.map((l) => {
      const ver = l.latest ? l.latest.version : "";
      const cumle = l.latest && l.latest.sentence ? l.latest.sentence : "";
      return `<div class='yan-oge'>
        <b>${esc(l.name)}</b> <span class='kucuk'>${esc(ver)}</span>
        <div class='kucuk'>${esc(cumle)}</div>
        <button class='yan-btn libkur' data-isim="${esc(l.name)}">Kur</button>
      </div>`;
    }).join("");
    el.querySelectorAll(".libkur").forEach((btn) => {
      btn.onclick = async () => {
        const isim = btn.dataset.isim;
        btn.textContent = "kuruluyor…"; btn.disabled = true;
        durum("Kütüphane kuruluyor: " + isim);
        const res = await window.arduino.libKur(isim);
        btn.textContent = res.ok ? "✓ kuruldu" : "✗ hata";
        durum(res.ok ? "Kuruldu: " + isim : "Kurulum hatası: " + (res.hata || ""), res.ok ? "ok" : "hata");
      };
    });
  } catch { el.innerHTML = "<div class='yan-bos'>okunamadı</div>"; }
}
