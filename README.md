# Lilyum Buketleri

Kodla çizilen, animasyonlu lilyum buketleri. Saf HTML + CSS + JavaScript; build adımı veya bağımlılık yok.

| Dosya | İçerik |
|---|---|
| `index.html` | **Zarif Lilyum** (açılış sayfası): SVG, beyaz Casa Blanca lilyumları, çizim/açılma animasyonu. Sol üstteki buton harf sayfasına geçer |
| `harf.html` | **Harf Lilyumları**: Canvas, "beyza" harflerinden oluşan karışık buket ve altında harflerden "Beyza" yazısı; dokununca dağılır |
| `lily.js` | Ortak çiçek geometrisi: `drawLily` (lilyum), `drawLilyLeaf`, `drawDaisy`, `drawRose`, `drawGyp` |

## Yerelde açma

```bash
python -m http.server 8080
```
Tarayıcıda `http://localhost:8080` adresini açın. Telefondan açmak için bilgisayarla aynı Wi-Fi'ye bağlanıp
`http://BILGISAYARIN-IP-ADRESI:8080` adresine girin (IP: Windows'ta `ipconfig`).

## Ayarlar (her sayfanın en üstündeki `CONFIG`)

- **Lilyum türü/rengi**: `index.html` → `palette: 'casablanca'`; `harf.html` → `mix: [...]` listesi.
  Türler: `stargazer`, `casablanca`, `asya`, `kirmizi`, `bordo` (renkleri `lily.js` içindeki `PALETTES`'te).
- **Sayılar**: `lilyCount`, `budCount`, `daisyCount`, `roseCount`, `gypCount`.
- **Yeni buket**: `seed` değerini değiştirin (aynı seed hep aynı buketi üretir).
- **Hız**: `speed` (2 = iki kat hızlı).
- **Harfler ve isim**: `harf.html` → `word: 'beyza'` (buketin harfleri), `name: 'Beyza'` (alttaki yazı, boş bırakılırsa yazılmaz).

## Yeni buket sayfası eklemek

1. `index.html` ya da `harf.html` dosyasını kopyalayıp yeniden adlandırın (ör. `pembe.html`).
2. `CONFIG`'i değiştirin (ör. `palette: 'stargazer'`, başka bir `seed`).
3. Sol üstteki butona benzer bir bağlantı ekleyin: `<a class="back" href="pembe.html">Pembe</a>`.

Yeni bir lilyum rengi için `lily.js` → `PALETTES` içine bir satır ekleyin.

## Siteyi güncellemek (GitHub Pages)

```bash
git add .
git commit -m "Buketi güncelle"
git push
```
Bir iki dakika içinde `https://KULLANICI.github.io/lilyum-buket/` güncellenir.
