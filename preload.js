// preload.js - güvenli köprü (contextIsolation:true)
// Renderer'da Node yok; çeviri ve dosya işlemleri buradan window.robotr ile sunulur.
const { contextBridge, ipcRenderer } = require("electron");
const path = require("path");
const { cevir, CeviriHatasi } = require(path.join(__dirname, "transpiler.js"));

contextBridge.exposeInMainWorld("robotr", {
  // Türkçe kodu Arduino'ya çevir; hata sınıfını taşıyamayız, {ok,...} döndür
  cevir(kaynak) {
    try {
      return { ok: true, kod: cevir(kaynak) };
    } catch (e) {
      const msg = (e instanceof CeviriHatasi) ? e.message : "Beklenmedik hata: " + e.message;
      return { ok: false, hata: msg };
    }
  },
  ac: () => ipcRenderer.invoke("ac"),
  kaydet: (opt) => ipcRenderer.invoke("kaydet", opt),
  kokDizin: __dirname, // Monaco worker'ının mutlak yolu için
  // Eskizlerim (sketchbook)
  sketchbookYol: () => ipcRenderer.invoke("sketchbook-yol"),
  sketchbookListe: () => ipcRenderer.invoke("sketchbook-liste"),
  sketchbookOku: (yol) => ipcRenderer.invoke("sketchbook-oku", yol),
  sketchbookYeni: (sablon) => ipcRenderer.invoke("sketchbook-yeni", sablon),
  sketchbookKlasorAc: () => ipcRenderer.invoke("sketchbook-klasor-ac"),
  sketchbookRename: (opt) => ipcRenderer.invoke("sketchbook-rename", opt),
});

// arduino-cli köprüsü (kart + kütüphane yöneticisi)
contextBridge.exposeInMainWorld("arduino", {
  version: () => ipcRenderer.invoke("ar-version"),
  bagliKartlar: () => ipcRenderer.invoke("ar-bagli"),
  boardListall: () => ipcRenderer.invoke("ar-board-listall"),
  coreList: () => ipcRenderer.invoke("ar-core-list"),
  libList: () => ipcRenderer.invoke("ar-lib-list"),
  libAra: (q) => ipcRenderer.invoke("ar-lib-search", q),
  libKur: (isim) => ipcRenderer.invoke("ar-lib-install", isim),
  libKaldir: (isim) => ipcRenderer.invoke("ar-lib-uninstall", isim),
  durum: () => ipcRenderer.invoke("ar-durum"),
  sistemDurum: () => ipcRenderer.invoke("sistem-durum"),
  sistemHazirla: () => ipcRenderer.invoke("sistem-hazirla"),
  coreGuncelle: () => ipcRenderer.invoke("ar-core-update"),
  coreKur: (id) => ipcRenderer.invoke("ar-core-install", id),
  coreAra: (q) => ipcRenderer.invoke("ar-core-search", q),
  urlGet: () => ipcRenderer.invoke("ar-urls-get"),
  urlSet: (urls) => ipcRenderer.invoke("ar-urls-set", urls),
  derle: (opt) => ipcRenderer.invoke("ar-compile", opt),
  yukle: (opt) => ipcRenderer.invoke("ar-upload", opt),
});

// canlı seri monitör köprüsü
contextBridge.exposeInMainWorld("seri", {
  baslat: (opt) => ipcRenderer.invoke("monitor-baslat", opt),
  durdur: () => ipcRenderer.invoke("monitor-durdur"),
  onVeri: (cb) => ipcRenderer.on("monitor-veri", (_e, d) => cb(d)),
  onKapandi: (cb) => ipcRenderer.on("monitor-kapandi", () => cb()),
});

// canlı yükleme çıktısı köprüsü
contextBridge.exposeInMainWorld("yukleme", {
  onVeri: (cb) => ipcRenderer.on("upload-veri", (_e, s) => cb(s)),
});

// canlı çekirdek kurulum ilerlemesi köprüsü
contextBridge.exposeInMainWorld("kurulum", {
  onVeri: (cb) => ipcRenderer.on("kurulum-veri", (_e, s) => cb(s)),
});

// güncelleme bildirimi köprüsü (yeni sürüm varsa main haber verir)
contextBridge.exposeInMainWorld("guncelleme", {
  onVar: (cb) => ipcRenderer.on("guncelleme-var", (_e, d) => cb(d)),
  ac: (url) => ipcRenderer.invoke("link-ac", url),
});

// üst menü köprüsü (Örnekler menüsü + Dosya>Aç)
contextBridge.exposeInMainWorld("menu", {
  onOrnek: (cb) => ipcRenderer.on("ornek-yukle", (_e, d) => cb(d)),
  onAc: (cb) => ipcRenderer.on("menu-ac", () => cb()),
});
