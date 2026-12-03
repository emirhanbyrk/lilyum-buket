# Lilyum Buketleri

Kodla çizilen, animasyonlu lilyum buketleri. Saf HTML + CSS + JavaScript; build adımı veya bağımlılık yok.

| Dosya | İçerik |
|---|---|
| `index.html` | Ana sayfa (buket kartları), `manifest.json` + ikonlarla "Ana ekrana ekle" desteği |
| `zarif.html` | **Zarif Lilyum**: SVG, beyaz Casa Blanca lilyumları, çizim/açılma animasyonu |
| `harf.html` | **Harf Lilyumları**: Canvas, karakterlerden oluşan karışık buket, dokununca dağılır |
| `lily.js` | Ortak çiçek geometrisi: `drawLily` (lilyum), `drawLilyLeaf`, `drawDaisy`, `drawRose`, `drawGyp` |

## Yerelde açma

```bash
python -m http.server 8080
```
Tarayıcıda `http://localhost:8080` adresini açın. Telefondan açmak için bilgisayarla aynı Wi-Fi'ye bağlanıp
`http://BILGISAYARIN-IP-ADRESI:8080` adresine girin (IP: Windows'ta `ipconfig`).

## Ayarlar (her sayfanın en üstündeki `CONFIG`)

- **Lilyum türü/rengi**: `zarif.html` → `palette: 'casablanca'`; `harf.html` → `mix: [...]` listesi.
  Türler: `stargazer`, `casablanca`, `asya`, `kirmizi`, `bordo` (renkleri `lily.js` içindeki `PALETTES`'te).
- **Sayılar**: `lilyCount`, `budCount`, `daisyCount`, `roseCount`, `gypCount`.
- **Yeni buket**: `seed` değerini değiştirin (aynı seed hep aynı buketi üretir).
- **Hız**: `speed` (2 = iki kat hızlı).

## Yeni buket sayfası eklemek

1. `zarif.html` ya da `harf.html` dosyasını kopyalayıp yeniden adlandırın (ör. `pembe.html`).
2. `CONFIG`'i değiştirin (ör. `palette: 'stargazer'`, başka bir `seed`).
3. `index.html` içine yeni bir `<a class="card" href="pembe.html">…</a>` kartı ekleyin.

Yeni bir lilyum rengi için `lily.js` → `PALETTES` içine bir satır ekleyin.

## Siteyi güncellemek (GitHub Pages)

```bash
git add .
git commit -m "Buketi güncelle"
git push
```
Bir iki dakika içinde `https://KULLANICI.github.io/lilyum-buket/` güncellenir.
