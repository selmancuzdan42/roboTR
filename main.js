// main.js - Electron ana süreç
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require("electron");
const fs = require("fs");
const path = require("path");
const { execFile, spawn } = require("child_process");
const os = require("os");
const ORNEKLER = require("./ornekler.js"); // üst menüdeki hazır örnekler

// Paketlenmiş .deb'de arduino-cli gömülü gelir (resources/); geliştirmede PATH'ten
const ARDUINO_CLI = app.isPackaged
  ? path.join(process.resourcesPath, "arduino-cli")
  : "arduino-cli";

let monitorProc = null; // canlı seri monitör süreci

// Monitörü kapat VE portun gerçekten serbest kalmasını bekle (yoksa upload "port busy" alır)
function monitorDurdur() {
  return new Promise((resolve) => {
    if (!monitorProc) return resolve();
    const p = monitorProc; monitorProc = null;
    let bitti = false;
    const tamam = () => { if (!bitti) { bitti = true; resolve(); } };
    p.once("close", tamam);
    try { p.kill(); } catch { return tamam(); }
    setTimeout(tamam, 900); // süreç kapanmazsa üst sınır
  });
}

// arduino-cli'yi çalıştıran ortak sarmalayıcı
function arduinoCli(args) {
  return new Promise((resolve) => {
    execFile(ARDUINO_CLI, args, { maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err && err.code === "ENOENT") {
        resolve({ ok: false, bulunamadi: true, hata: "arduino-cli kurulu değil" });
      } else if (err) {
        resolve({ ok: false, hata: (stderr || err.message), stdout });
      } else {
        resolve({ ok: true, stdout });
      }
    });
  });
}

// Kurulabilir tüm çekirdekler — kullanıcı açılışta seçer
const TUM_CORE = [
  ["Arduino (Uno / Nano / Mega)", "arduino:avr"],
  ["Deneyap (Kart 1A / Mini)", "deneyap:esp32"],
  ["ESP32", "esp32:esp32"],
  ["ESP8266 (NodeMCU)", "esp8266:esp8266"],
];
const BOARD_URLS = [
  "https://raw.githubusercontent.com/deneyapkart/deneyapkart-arduino-core/master/package_deneyapkart_index.json",
  "https://espressif.github.io/arduino-esp32/package_esp32_index.json",
  "https://arduino.esp8266.com/stable/package_esp8266com_index.json",
];

// Kullanıcının eklediği ek board URL'lerini config'ten oku (sabit BOARD_URLS hariç)
async function ekUrlleriOku() {
  const r = await arduinoCli(["config", "get", "board_manager.additional_urls", "--format", "json"]);
  let hepsi = [];
  try { const j = JSON.parse(r.stdout || "[]"); if (Array.isArray(j)) hepsi = j; } catch {}
  return hepsi.filter((u) => u && !BOARD_URLS.includes(u));
}

// config'e URL'leri yaz: sabit BOARD_URLS her zaman dahil + kullanıcınınkiler
async function urlleriYaz(ekUrller) {
  const hepsi = [...new Set([...BOARD_URLS, ...ekUrller.filter(Boolean)])];
  return arduinoCli(["config", "set", "board_manager.additional_urls", ...hepsi]);
}

// arduino-cli config'e board manager URL'lerini ekle (idempotent)
async function cliSetup() {
  const v = await arduinoCli(["version"]);
  if (!v.ok) return;
  await arduinoCli(["config", "init"]); // zaten varsa hata verir, önemsiz
  // mevcut kullanıcı URL'lerini koru, sabitleri garanti et
  const ek = await ekUrlleriOku();
  await urlleriYaz(ek);
  // index'i arka planda güncelle (await yok) — "esp" gibi aramalar için index hazır olsun
  arduinoCli(["core", "update-index"]);
}

async function kuruluCoreIdler() {
  const r = await arduinoCli(["core", "list", "--format", "json"]);
  if (!r.ok) return [];
  try {
    const cj = JSON.parse(r.stdout || "[]");
    const arr = Array.isArray(cj) ? cj : (cj.platforms || []);
    return arr.map((c) => c.id || c.ID).filter(Boolean);
  } catch { return []; }
}

function pencereOlustur() {
  const win = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#1e1e1e",
    icon: path.join(__dirname, "docs", "logo.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // preload'un transpiler.js'i require edebilmesi için
    },
  });
  menuKur(win);
  win.loadFile("index.html");
}

// Üst menü çubuğu — "Örnekler" menüsü (Arduino IDE Examples gibi) + Görünüm
function menuKur(win) {
  const ornekMenu = Object.entries(ORNEKLER).map(([kategori, liste]) => ({
    label: kategori,
    submenu: liste.map(([ad, kod]) => ({
      label: ad,
      click: () => win.webContents.send("ornek-yukle", { ad, kod }),
    })),
  }));
  const template = [
    {
      label: "Dosya",
      submenu: [
        { label: "Aç (.tr)", accelerator: "CmdOrCtrl+O", click: () => win.webContents.send("menu-ac") },
        { type: "separator" },
        { role: "quit", label: "Çıkış" },
      ],
    },
    { label: "Örnekler", submenu: ornekMenu },
    {
      label: "Görünüm",
      submenu: [
        { role: "reload", label: "Yenile" },
        { type: "separator" },
        { role: "resetZoom", label: "Yakınlaştırmayı Sıfırla" },
        { role: "zoomIn", label: "Yakınlaştır" },
        { role: "zoomOut", label: "Uzaklaştır" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Tam Ekran" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// --- güncelleme kontrolü: GitHub Releases'taki son sürümü mevcutla karşılaştır ---
const SURUM_API = "https://api.github.com/repos/selmancuzdan42/roboTR/releases/latest";
const SURUM_SAYFA = "https://github.com/selmancuzdan42/roboTR/releases/latest";

// "0.1.10" > "0.1.9" doğru çıksın diye parça parça sayısal karşılaştır (a > b ise 1)
function surumKarsilastir(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

// Açılıştan birkaç saniye sonra sessizce bakar; internet yoksa hiçbir şey yapmaz.
function guncellemeKontrol(win) {
  const https = require("https");
  const istek = https.get(SURUM_API, { headers: { "User-Agent": "RoboTR-IDE" } }, (res) => {
    let d = "";
    res.on("data", (c) => (d += c));
    res.on("end", () => {
      try {
        const uzak = String(JSON.parse(d).tag_name || "").replace(/^v/, "");
        if (uzak && surumKarsilastir(uzak, app.getVersion()) > 0 && win && !win.isDestroyed())
          win.webContents.send("guncelleme-var", { surum: uzak, url: SURUM_SAYFA });
      } catch {}
    });
  });
  istek.on("error", () => {});
  istek.setTimeout(8000, () => istek.destroy());
}

// güvenlik: renderer yalnızca kendi repo sayfamızı açtırabilir
ipcMain.handle("link-ac", (_e, url) => {
  if (typeof url === "string" && url.startsWith("https://github.com/selmancuzdan42/"))
    return shell.openExternal(url);
});

app.whenReady().then(() => {
  pencereOlustur();
  cliSetup();
  setTimeout(() => guncellemeKontrol(BrowserWindow.getAllWindows()[0]), 3000);
});

app.on("window-all-closed", () => {
  monitorDurdur();
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) pencereOlustur();
});

// --- Eskizlerim (sketchbook): ~/RoboTR altındaki .tr dosyaları ---
const SKETCHBOOK = path.join(os.homedir(), "RoboTR");
function sketchbookHazirla() { try { fs.mkdirSync(SKETCHBOOK, { recursive: true }); } catch {} }

ipcMain.handle("sketchbook-yol", () => SKETCHBOOK);
ipcMain.handle("sketchbook-liste", () => {
  sketchbookHazirla();
  try {
    return fs.readdirSync(SKETCHBOOK)
      .filter((f) => f.toLowerCase().endsWith(".tr"))
      .map((f) => {
        const tam = path.join(SKETCHBOOK, f);
        let tarih = 0; try { tarih = fs.statSync(tam).mtimeMs; } catch {}
        return { ad: f, yol: tam, tarih };
      })
      .sort((a, b) => b.tarih - a.tarih);
  } catch { return []; }
});
ipcMain.handle("sketchbook-oku", (_e, yol) => {
  try { return { ok: true, icerik: fs.readFileSync(yol, "utf-8") }; }
  catch (e) { return { ok: false, hata: e.message }; }
});
ipcMain.handle("sketchbook-yeni", (_e, sablon) => {
  sketchbookHazirla();
  // çakışmayan bir ad bul: eskiz, eskiz_1, eskiz_2 ...
  let i = 0, yol;
  do { yol = path.join(SKETCHBOOK, "eskiz" + (i ? "_" + i : "") + ".tr"); i++; }
  while (fs.existsSync(yol));
  try { fs.writeFileSync(yol, sablon || "# Yeni eskiz\n", "utf-8"); return { ok: true, yol, ad: path.basename(yol) }; }
  catch (e) { return { ok: false, hata: e.message }; }
});
ipcMain.handle("sketchbook-klasor-ac", () => { sketchbookHazirla(); return shell.openPath(SKETCHBOOK); });
ipcMain.handle("sketchbook-rename", (_e, { yol, yeniAd }) => {
  try {
    let ad = String(yeniAd || "").replace(/[/\\]/g, "_").trim();
    if (!ad) return { ok: false, hata: "Ad boş olamaz" };
    if (!ad.toLowerCase().endsWith(".tr")) ad += ".tr";
    const yeniYol = path.join(path.dirname(yol), ad);
    if (yeniYol !== yol) {
      if (fs.existsSync(yeniYol)) return { ok: false, hata: "Bu isimde bir çalışma zaten var" };
      fs.renameSync(yol, yeniYol);
    }
    return { ok: true, yol: yeniYol, ad };
  } catch (e) { return { ok: false, hata: e.message }; }
});

// --- dosya kaydet ---
ipcMain.handle("kaydet", async (_e, { icerik, varsayilanAd, uzanti, baslik }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: baslik,
    defaultPath: varsayilanAd,
    filters: [{ name: uzanti.toUpperCase(), extensions: [uzanti] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, icerik, "utf-8");
  return filePath;
});

// --- dosya aç ---
ipcMain.handle("ac", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Türkçe kod aç",
    filters: [{ name: "RoboTR", extensions: ["tr"] }, { name: "Tümü", extensions: ["*"] }],
    properties: ["openFile"],
  });
  if (canceled || !filePaths.length) return null;
  return { yol: filePaths[0], icerik: fs.readFileSync(filePaths[0], "utf-8") };
});

// --- arduino-cli köprüleri ---
ipcMain.handle("ar-version",     ()        => arduinoCli(["version"]));
ipcMain.handle("ar-bagli",       ()        => arduinoCli(["board", "list", "--format", "json"]));
ipcMain.handle("ar-board-listall", ()      => arduinoCli(["board", "listall", "--format", "json"]));
ipcMain.handle("ar-core-list",   ()        => arduinoCli(["core", "list", "--format", "json"]));
ipcMain.handle("ar-lib-list",    ()        => arduinoCli(["lib", "list", "--format", "json"]));
ipcMain.handle("ar-lib-search",  (_e, q)   => arduinoCli(["lib", "search", q, "--format", "json"]));
ipcMain.handle("ar-lib-install", (_e, isim) => arduinoCli(["lib", "install", isim]));
ipcMain.handle("ar-lib-uninstall", (_e, isim) => arduinoCli(["lib", "uninstall", isim]));
ipcMain.handle("ar-core-update",  ()       => arduinoCli(["core", "update-index"]));
ipcMain.handle("ar-core-install", async (_e, id) => {
  const win = BrowserWindow.getAllWindows()[0];
  const yaz = (s) => { if (win && !win.isDestroyed()) win.webContents.send("kurulum-veri", s); };
  return arduinoCliStream(["core", "install", id], yaz); // \r progress canlı akar
});
ipcMain.handle("ar-core-search",  (_e, q)  => arduinoCli(["core", "search", q, "--format", "json"]));
ipcMain.handle("ar-urls-get",     ()       => ekUrlleriOku());
ipcMain.handle("ar-urls-set", async (_e, ekUrller) => {
  const w = await urlleriYaz(ekUrller || []);
  if (!w.ok) return w;
  return arduinoCli(["core", "update-index"]); // yeni URL'lerin index'ini çek
});

// Türkçe koddan üretilen Arduino kodunu geçici sketch klasörüne yaz
function geciciSketch(kod) {
  const dir = path.join(os.tmpdir(), "robotr_sketch");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "robotr_sketch.ino"), kod, "utf-8");
  return dir;
}
// üretilen koddaki #include'lara göre gereken Arduino kütüphanesi
const LIB_ESLEME = { "LiquidCrystal.h": "LiquidCrystal", "Servo.h": "Servo" };

async function kuruluLibAdlari() {
  const r = await arduinoCli(["lib", "list", "--format", "json"]);
  if (!r.ok) return new Set();
  try {
    const j = JSON.parse(r.stdout || "{}");
    return new Set((j.installed_libraries || []).map((l) => (l.library || l).name));
  } catch { return new Set(); }
}

// kuruluysa atla, değilse kurmayı dene; kurulamayan kütüphane adlarını döndür
async function eksikKutuphaneler(kod) {
  const kurulu = await kuruluLibAdlari();
  const eksik = [];
  for (const [header, lib] of Object.entries(LIB_ESLEME)) {
    if (kod.includes("<" + header + ">") && !kurulu.has(lib)) {
      const r = await arduinoCli(["lib", "install", lib]);
      if (!r.ok) eksik.push(lib);
    }
  }
  return eksik;
}

function kutuphaneHatasi(eksik) {
  return {
    ok: false,
    hata: `Gerekli kütüphane kurulu değil ve indirilemedi: ${eksik.join(", ")}.\n` +
      `İnternet/Zapret'i kontrol et ya da sol menüden Kütüphane Yöneticisi'nde bu kütüphaneyi arayıp kur.`,
  };
}

ipcMain.handle("ar-compile", async (_e, { fqbn, kod }) => {
  const eksik = await eksikKutuphaneler(kod);
  if (eksik.length) return kutuphaneHatasi(eksik);
  return arduinoCli(["compile", "--fqbn", fqbn, geciciSketch(kod)]);
});
// esptool compression bazı ESP flash çiplerinde yüklemeyi yarıda kesiyor.
// Çözüm: upload pattern'ini platform.txt'ten okuyup sıkıştırmayı kapat.
//  - ESP8266 (upload.py): write_flash -> write_flash --no-compress
//  - ESP32 / Deneyap (esptool): -z (compress) -> -u (no-compress)
function noCompressProps(fqbn) {
  let coreDir, prop, donustur;
  if (fqbn.startsWith("esp8266:")) {
    coreDir = "esp8266/hardware/esp8266";
    prop = "tools.esptool.upload.pattern";
    donustur = (p) => (p.includes("--no-compress") ? null : p.replace("write_flash", "write_flash --no-compress"));
  } else if (fqbn.startsWith("esp32:")) {
    coreDir = "esp32/hardware/esp32";
    prop = "tools.esptool_py.upload.pattern_args";
    donustur = (p) => (p.includes(" -u ") ? null : p.replace(" -z ", " -u "));
  } else if (fqbn.startsWith("deneyap:")) {
    coreDir = "deneyap/hardware/esp32";
    prop = "tools.esptool_py.upload.pattern_args";
    donustur = (p) => (p.includes(" -u ") ? null : p.replace(" -z ", " -u "));
  } else {
    return [];
  }
  try {
    const base = path.join(os.homedir(), ".arduino15/packages", coreDir);
    // sayısal sıralama: "10.0.0" > "9.0.0" (alfabetik sort 9'u seçerdi)
    const surum = fs.readdirSync(base).filter((d) => /^\d/.test(d))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();
    const pt = fs.readFileSync(path.join(base, surum, "platform.txt"), "utf8");
    const satir = pt.split(/\r?\n/).find((l) => l.startsWith(prop + "="));
    if (!satir) return [];
    const deger = donustur(satir.slice(prop.length + 1));
    if (!deger) return [];
    return ["--upload-property", prop + "=" + deger];
  } catch { return []; }
}

// arduino-cli'yi canlı (stream) çalıştır; her çıktı parçası onVeri ile gönderilir
function arduinoCliStream(args, onVeri) {
  return new Promise((resolve) => {
    let p;
    try { p = spawn(ARDUINO_CLI, args); }
    catch (e) { return resolve({ ok: false, hata: e.message }); }
    let buf = "";
    const gonder = (d) => { const s = d.toString(); buf += s; onVeri(s); };
    p.stdout.on("data", gonder);
    p.stderr.on("data", gonder);
    p.on("error", (e) => resolve({ ok: false, hata: e.message, stdout: buf }));
    p.on("close", (code) =>
      resolve({ ok: code === 0, stdout: buf, hata: code === 0 ? "" : "Yükleme başarısız (çıkış kodu " + code + ")" }));
  });
}

// Upload çıktısında esptool/avrdude fatal hatası varsa, arduino-cli çıkış kodu 0 dönse bile
// yüklemeyi BAŞARISIZ say (yanlış "yüklendi" raporunu önler).
function yuklemeSonucu(r) {
  if (r.ok && /A fatal .*error occurred|could not open port|Device or resource busy|Timed out waiting|Failed to|programmer is not responding/i.test(r.stdout || "")) {
    return { ok: false, stdout: r.stdout, hata: "Yükleme tamamlanamadı: kart/port meşgul ya da bağlantı koptu.\nSeri monitörü kapatıp kabloyu kontrol edip tekrar dene." };
  }
  return r;
}

ipcMain.handle("ar-upload", async (_e, { fqbn, port, kod }) => {
  await monitorDurdur();              // seri monitör/çiziciyi kapat ve portun serbest kalmasını BEKLE
  await new Promise((r) => setTimeout(r, 300)); // OS portu tam bıraksın
  const win = BrowserWindow.getAllWindows()[0];
  const yaz = (s) => { if (win && !win.isDestroyed()) win.webContents.send("upload-veri", s); };
  const eksik = await eksikKutuphaneler(kod);
  if (eksik.length) return kutuphaneHatasi(eksik);
  const sketchDir = geciciSketch(kod);
  const ekstra = noCompressProps(fqbn);
  if (ekstra.length) {
    // compile --upload, --upload-property kabul etmiyor → derle + ayrı yükle (no-compress)
    const buildDir = path.join(os.tmpdir(), "robotr_build");
    yaz("⚙ Derleniyor…\n");
    const c = await arduinoCli(["compile", "--fqbn", fqbn, "--output-dir", buildDir, sketchDir]);
    if (!c.ok) {
      yaz("✗ Derleme hatası:\n" + (c.hata || ""));
      // tam metin yukarıda akıtıldı; kısa özet döndür, ipucu üretimi için detayı ayrıca taşı
      return { ok: false, hata: "Derleme başarısız — yukarıdaki hatayı düzeltip tekrar dene.", hataDetay: c.hata, stdout: c.stdout };
    }
    yaz("⬇ Karta yükleniyor (" + port + ")…\n");
    return yuklemeSonucu(await arduinoCliStream(["upload", "--fqbn", fqbn, "-p", port, "--input-dir", buildDir, ...ekstra, sketchDir], yaz));
  }
  yaz("⚙ Derleniyor ve karta yükleniyor (" + port + ")…\n");
  return yuklemeSonucu(await arduinoCliStream(["compile", "--fqbn", fqbn, "--upload", "-p", port, sketchDir], yaz));
});

// --- canlı seri monitör (arduino-cli monitor) ---
ipcMain.handle("monitor-baslat", async (_e, { port, baud }) => {
  await monitorDurdur(); // eski monitör tam kapansın (port serbest)
  try {
    monitorProc = spawn(ARDUINO_CLI, ["monitor", "-p", port, "--config", "baudrate=" + (baud || 9600)]);
  } catch (err) {
    return { ok: false, hata: err.message };
  }
  const win = BrowserWindow.getAllWindows()[0];
  const gonder = (d) => { if (win && !win.isDestroyed()) win.webContents.send("monitor-veri", d.toString()); };
  monitorProc.stdout.on("data", gonder);
  monitorProc.stderr.on("data", gonder);
  monitorProc.on("error", (e) => gonder("[hata] " + e.message + "\n"));
  monitorProc.on("close", () => {
    if (win && !win.isDestroyed()) win.webContents.send("monitor-kapandi");
    monitorProc = null;
  });
  return { ok: true };
});
ipcMain.handle("monitor-durdur", async () => { await monitorDurdur(); return { ok: true }; });

// --- sistem hazırlığı (Linux): seri port izni + Deneyap esptool'un pyserial bağımlılığı ---
// Pardus/Debian gibi temiz makinelerde kullanıcı dialout grubunda olmaz ve pyserial kurulu
// gelmez; bu ikisi olmadan Deneyap'a yükleme yapılamaz. pkexec ile bir kez kalıcı çözülür.
const UDEV_KURAL = "/etc/udev/rules.d/99-robotr-serial.rules";

function pyserialVarMi() {
  return new Promise((res) => execFile("python3", ["-c", "import serial"], (e) => res(!e)));
}
function kullaniciGruplari() {
  return new Promise((res) => execFile("id", ["-nG"], (e, out) => res(e ? [] : out.trim().split(/\s+/))));
}

ipcMain.handle("sistem-durum", async () => {
  if (process.platform !== "linux") return { gerekli: false };
  const pyserial = await pyserialVarMi();
  const gruplar = await kullaniciGruplari();
  const portErisim = gruplar.includes("dialout") || fs.existsSync(UDEV_KURAL);
  return { gerekli: !pyserial || !portErisim, pyserial, portErisim };
});

ipcMain.handle("sistem-hazirla", async () => {
  if (process.platform !== "linux") return { ok: true };
  const kullanici = os.userInfo().username;
  // udev kuralı portu anında 0666 yapar (relogin gerekmez); dialout + pyserial kalıcı yedek.
  const script = [
    `cat > ${UDEV_KURAL} <<'EOF'`,
    'KERNEL=="ttyUSB*", MODE="0666"',
    'KERNEL=="ttyACM*", MODE="0666"',
    "EOF",
    "udevadm control --reload-rules || true",
    "udevadm trigger || true",
    `usermod -aG dialout ${kullanici} || true`,
    "if command -v apt-get >/dev/null 2>&1; then apt-get install -y python3-serial || true; fi",
    'python3 -c "import serial" 2>/dev/null || pip3 install --break-system-packages pyserial 2>/dev/null || pip3 install pyserial 2>/dev/null || true',
  ].join("\n");
  return new Promise((resolve) => {
    execFile("pkexec", ["bash", "-c", script], { maxBuffer: 8 * 1024 * 1024 }, (err, _out, stderr) => {
      if (err && err.code === "ENOENT") return resolve({ ok: false, hata: "pkexec bulunamadı (polkit gerekli)" });
      if (err && (err.code === 126 || err.code === 127)) return resolve({ ok: false, iptal: true, hata: "İzin verilmedi" });
      if (err) return resolve({ ok: false, hata: stderr || err.message });
      resolve({ ok: true });
    });
  });
});

// ilk açılış durumu: cli var mı, zorunlu eksikler, opsiyonel durumu
ipcMain.handle("ar-durum", async () => {
  const v = await arduinoCli(["version"]);
  if (!v.ok) return { cliVar: false };
  await cliSetup();
  const idler = await kuruluCoreIdler();
  return {
    cliVar: true,
    kartlar: TUM_CORE.map(([ad, id]) => ({ ad, id, kurulu: idler.includes(id) })),
  };
});
