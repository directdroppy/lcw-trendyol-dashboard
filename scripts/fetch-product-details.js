require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ HATA: Supabase bilgileri bulunamadı!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Proxy listesini yükle
let PROXY_LIST = [];
let currentProxyIndex = 0;

function loadProxies() {
  try {
    const proxyFile = path.join(__dirname, '..', 'proxies.txt');
    const content = fs.readFileSync(proxyFile, 'utf-8');
    PROXY_LIST = content.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        const [host, port, username, password] = line.split(':');
        return { host, port: parseInt(port), username, password };
      });
    console.log(`✅ ${PROXY_LIST.length} proxy yüklendi\n`);
  } catch (error) {
    console.log('⚠️  Proxy dosyası bulunamadı, proxy olmadan devam ediliyor...\n');
    PROXY_LIST = [];
  }
}

// Rotating proxy seç
function getNextProxy() {
  if (PROXY_LIST.length === 0) return null;
  const proxy = PROXY_LIST[currentProxyIndex];
  currentProxyIndex = (currentProxyIndex + 1) % PROXY_LIST.length;
  return proxy;
}

// HTTP GET fonksiyonu (Proxy destekli)
function fetchHTML(url, useProxy = true) {
  return new Promise((resolve, reject) => {
    const proxy = useProxy ? getNextProxy() : null;
    const urlObj = new URL(url);

    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'
    };

    // Proxy kullanılıyorsa - CONNECT tunnel kullan
    if (proxy) {
      const connectOptions = {
        host: proxy.host,
        port: proxy.port,
        method: 'CONNECT',
        path: `${urlObj.hostname}:443`,
        headers: {
          'Proxy-Authorization': 'Basic ' + Buffer.from(`${proxy.username}:${proxy.password}`).toString('base64'),
          'Host': `${urlObj.hostname}:443`
        }
      };

      const connectReq = http.request(connectOptions);

      connectReq.on('connect', (res, socket) => {
        if (res.statusCode === 200) {
          // Tunnel kuruldu, şimdi HTTPS isteği yap
          const httpsOptions = {
            socket: socket,
            hostname: urlObj.hostname,
            path: urlObj.pathname + urlObj.search,
            method: 'GET',
            headers: headers
          };

          const httpsReq = https.request(httpsOptions, (httpsRes) => {
            let data = '';
            httpsRes.on('data', (chunk) => { data += chunk; });
            httpsRes.on('end', () => {
              if (httpsRes.statusCode === 200) {
                resolve(data);
              } else {
                reject(new Error(`HTTP ${httpsRes.statusCode}`));
              }
            });
          });

          httpsReq.on('error', reject);
          httpsReq.setTimeout(30000, () => {
            httpsReq.destroy();
            reject(new Error('Timeout'));
          });
          httpsReq.end();

        } else {
          reject(new Error(`Proxy CONNECT failed: ${res.statusCode}`));
        }
      });

      connectReq.on('error', reject);
      connectReq.setTimeout(30000, () => {
        connectReq.destroy();
        reject(new Error('Proxy connection timeout'));
      });
      connectReq.end();

    } else {
      // Proxy yok - doğrudan HTTPS isteği
      const options = {
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname + urlObj.search,
        method: 'GET',
        headers: headers
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          if (res.statusCode === 200) {
            resolve(data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}`));
          }
        });
      });

      req.on('error', reject);
      req.setTimeout(30000, () => {
        req.destroy();
        reject(new Error('Timeout'));
      });
      req.end();
    }
  });
}

// JavaScript değişkenini çıkar
function extractJSVariable(html, varName) {
  // var optimizedDetailModel = {...}; formatını ara
  const varPattern = `var\\s+${varName}\\s*=\\s*`;
  const startIndex = html.search(new RegExp(varPattern, 'i'));

  if (startIndex === -1) return null;

  // Başlangıç pozisyonunu bul
  const jsonStart = html.indexOf('{', startIndex);
  if (jsonStart === -1) return null;

  // Balanced brackets ile JSON'un sonunu bul
  let depth = 0;
  let jsonEnd = jsonStart;

  for (let i = jsonStart; i < html.length; i++) {
    if (html[i] === '{') depth++;
    if (html[i] === '}') {
      depth--;
      if (depth === 0) {
        jsonEnd = i + 1;
        break;
      }
    }
  }

  const jsonStr = html.substring(jsonStart, jsonEnd);

  try {
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error(`   ❌ ${varName} parse hatası:`, e.message);
    return null;
  }
}

// Kategori dizisinden cinsiyet bilgisini çıkar
function extractGender(categories) {
  if (!categories || categories.length === 0) return null;
  const firstCat = typeof categories[0] === 'string' ? categories[0].toLowerCase() : '';
  if (!firstCat) return null;
  if (firstCat.includes('kadın')) return 'Kadın';
  if (firstCat.includes('erkek')) return 'Erkek';
  if (firstCat.includes('çocuk')) return 'Çocuk';
  if (firstCat.includes('bebek')) return 'Bebek';
  return null;
}

// Beden stok verilerini JSONB formatına dönüştür
function formatSizeStock(productSizes) {
  if (!productSizes || productSizes.length === 0) return null;

  const sizeData = {};
  productSizes.forEach(size => {
    const sizeName = size.Size?.Value || 'unknown';
    sizeData[sizeName] = {
      stok: size.Stock || 0,
      satin_alinabilir: size.IsPurchasable || false,
      is_allocated: size.IsAllocatedStok || false,
      size_id: size.Size?.SizeId,
      product_id: size.ProductId,
      display_order: size.Size?.DisplayOrder
    };
  });

  return sizeData;
}

// HTML etiketlerini temizle ve düz metin döndür
function stripHtml(html) {
  if (!html) return null;
  return html
    .replace(/<li>/gi, '\n• ')      // <li> etiketlerini bullet point'e çevir
    .replace(/<\/li>/gi, '')        // Kapanış etiketlerini kaldır
    .replace(/<br\s*\/?>/gi, '\n')  // <br> etiketlerini yeni satıra çevir
    .replace(/<[^>]*>/g, '')        // Diğer tüm HTML etiketlerini kaldır
    .replace(/\n\s*\n/g, '\n')      // Birden fazla boş satırı tek satıra indir
    .replace(/\s+/g, ' ')           // Birden fazla boşluğu tek boşluğa indir
    .trim();                        // Baştaki ve sondaki boşlukları kaldır
}

// Görselleri JSONB formatına dönüştür
function formatImages(pictures) {
  if (!pictures || pictures.length === 0) return null;

  return pictures.map((pic, index) => ({
    sira: index,
    url: pic.ExtraLargeImage || pic.LargeImage || pic.MediumImage,
    medium: pic.MediumImage,
    large: pic.LargeImage,
    is_default: index === 0
  }));
}

// Ürün detaylarını parse et ve Supabase formatına çevir
function parseProductData(html, url) {
  const optimized = extractJSVariable(html, 'optimizedDetailModel');
  const cart = extractJSVariable(html, 'cartOperationViewModel');

  if (!optimized || !cart) {
    throw new Error('JavaScript değişkenleri bulunamadı');
  }

  const option = optimized.Option || {};
  const priceInfo = optimized.PriceInfo || {};
  const modelInfo = optimized.ModelInfo || {};
  const optionView = optimized.OptionView || {};

  // Breadcrumb'dan kategori
  const breadcrumb = optimized.BreadcrumbList || [];
  const kategori = breadcrumb.map(b => b.BreadCrumbTextKeyword || b.Name).filter(Boolean);

  // Malzeme bilgisi
  const malzeme = option.Compositions ?
    Object.entries(option.Compositions).map(([k, v]) => `${k}: ${v}`).join(', ') :
    null;

  // Bakım talimatları
  const bakim = option.OptionCareInstructions ?
    option.OptionCareInstructions.map(c => c.CareInstructionDescription).join(', ') :
    null;

  return {
    lcw_url: url,
    lcw_urun_kodu: optionView.OzelKodRenkKod || modelInfo.OzelKod1 || null,
    baslik: optimized.PageTitle || null,
    kategori: kategori.length > 0 ? kategori : null,
    renk: option.MainColorName || null,
    cinsiyet: extractGender(kategori),

    bedenler_stok: formatSizeStock(cart.ProductSizes),

    aciklama: stripHtml(optimized.ModelDescription),
    malzeme: malzeme,
    yikama_talimatlari: bakim,

    urun_ozellikleri: {
      kalip: option.OptionSpecialProperty || null,
      kumas: optimized.PropertyValue ? optimized.PropertyValue.find(p => p.Name === 'Kumaş')?.Value : null,
      desen: optimized.PropertyValue ? optimized.PropertyValue.find(p => p.Name === 'Desen')?.Value : null,
      yaka: optimized.PropertyValue ? optimized.PropertyValue.find(p => p.Name === 'Yaka')?.Value : null,
      kol_boyu: optimized.PropertyValue ? optimized.PropertyValue.find(p => p.Name === 'Kol Boyu')?.Value : null,
      marka: optimized.BrandPropertyDescription || null
    },

    resimler: formatImages(option.Pictures),

    lcw_fiyat: priceInfo.Price || null,
    liste_fiyati: priceInfo.Price || null,

    stokta_var: cart.IsInStock || false,
    aktif: true,

    son_stok_kontrolu: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

// Tek ürün işle (retry mekanizmalı)
async function processProductWithRetry(url, maxRetries = 5) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // HTML'i çek (her denemede farklı proxy)
      const html = await fetchHTML(url);

      // Parse et
      const productData = parseProductData(html, url);

      // Veritabanına kaydet
      const { error } = await supabase
        .from('urunler')
        .update(productData)
        .eq('lcw_url', url);

      if (error) {
        throw new Error(`DB: ${error.message}`);
      }

      // Başarılı
      return {
        success: true,
        url,
        title: productData.baslik,
        price: productData.lcw_fiyat,
        attempts: attempt
      };

    } catch (error) {
      lastError = error.message;
      if (attempt < maxRetries) {
        // Retry yapılacak, kısa bekle
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }

  // Tüm denemeler başarısız
  return {
    success: false,
    url,
    error: lastError,
    attempts: maxRetries
  };
}

// Batch paralel işleme
async function processBatch(urls, batchIndex, totalBatches) {
  console.log(`\n📦 BATCH ${batchIndex}/${totalBatches} - ${urls.length} ürün işleniyor...`);

  const promises = urls.map(url => processProductWithRetry(url));
  const results = await Promise.all(promises);

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`\n✅ Batch ${batchIndex} tamamlandı:`);
  console.log(`   ✅ Başarılı: ${successful.length}`);
  console.log(`   ❌ Başarısız: ${failed.length}`);

  if (successful.length > 0) {
    console.log(`\n   📝 Son başarılı ürünler:`);
    successful.slice(-3).forEach(r => {
      console.log(`      • ${r.title} - ${r.price} TL (${r.attempts} deneme)`);
    });
  }

  if (failed.length > 0) {
    console.log(`\n   ❌ Başarısız ürünler:`);
    failed.slice(0, 3).forEach(r => {
      console.log(`      • ${r.url.slice(-30)} - ${r.error}`);
    });
    if (failed.length > 3) {
      console.log(`      ... ve ${failed.length - 3} ürün daha`);
    }
  }

  return results;
}

// Ana fonksiyon - Sürekli çalışır, tüm ürünler bitene kadar
async function main() {
  const BATCH_SIZE = 50; // Paralel işlem sayısı
  const CHUNK_SIZE = 1000; // Her seferinde kaç ürün çekilecek

  console.log('\n🚀 LC Waikiki Ürün Detay Toplama Başlıyor...\n');
  console.log('='.repeat(60));

  // Proxy'leri yükle
  loadProxies();

  if (PROXY_LIST.length === 0) {
    console.error('❌ Proxy bulunamadı! İşlem durduruluyor.');
    return;
  }

  console.log(`⚡ Batch boyutu: ${BATCH_SIZE} paralel işlem`);
  console.log(`📦 Her iterasyonda: ${CHUNK_SIZE} ürün`);
  console.log(`🔄 Her ürün için max ${5} farklı proxy denemesi\n`);

  const globalStartTime = Date.now();
  let totalProcessed = 0;
  let totalSuccessGlobal = 0;
  let totalFailedGlobal = 0;
  let iteration = 0;

  // Sürekli döngü - detaysız ürün kalmayıncaya kadar
  while (true) {
    iteration++;

    // Kalan detaysız ürün sayısını kontrol et
    const { count: remainingCount } = await supabase
      .from('urunler')
      .select('*', { count: 'exact', head: true })
      .is('baslik', null)
      .eq('aktif', true);

    if (!remainingCount || remainingCount === 0) {
      console.log('\n🎉 TÜM ÜRÜNLER TAMAMLANDI!\n');
      break;
    }

    console.log('\n' + '='.repeat(60));
    console.log(`\n🔄 İTERASYON #${iteration}`);
    console.log(`📊 Kalan detaysız ürün: ${remainingCount.toLocaleString()}`);
    console.log('='.repeat(60) + '\n');

    // Detaysız ürünleri getir (1000 adet)
    const { data: products, error } = await supabase
      .from('urunler')
      .select('lcw_url')
      .is('baslik', null)
      .eq('aktif', true)
      .limit(CHUNK_SIZE);

    if (error) {
      console.error('❌ Veritabanı hatası:', error.message);
      await new Promise(resolve => setTimeout(resolve, 5000)); // 5 saniye bekle
      continue;
    }

    if (!products || products.length === 0) {
      console.log('ℹ️  Bu iterasyonda işlenecek ürün bulunamadı.');
      break;
    }

    console.log(`✅ ${products.length} ürün bulundu\n`);

    // URL'leri batch'lere böl
    const urls = products.map(p => p.lcw_url);
    const batches = [];
    for (let i = 0; i < urls.length; i += BATCH_SIZE) {
      batches.push(urls.slice(i, i + BATCH_SIZE));
    }

    console.log(`📦 ${batches.length} batch oluşturuldu (${BATCH_SIZE}'şerli)\n`);

    const iterationStartTime = Date.now();
    const allResults = [];

    // Her batch'i sırayla işle
    for (let i = 0; i < batches.length; i++) {
      const batchResults = await processBatch(batches[i], i + 1, batches.length);
      allResults.push(...batchResults);

      // Batch arası kısa bekleme (1 saniye)
      if (i < batches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    // İterasyon sonuçları
    const totalSuccess = allResults.filter(r => r.success).length;
    const totalFailed = allResults.filter(r => !r.success).length;
    const elapsed = ((Date.now() - iterationStartTime) / 1000 / 60).toFixed(1);

    totalProcessed += allResults.length;
    totalSuccessGlobal += totalSuccess;
    totalFailedGlobal += totalFailed;

    console.log('\n' + '='.repeat(60));
    console.log(`\n📊 İTERASYON #${iteration} SONUÇLARI:`);
    console.log(`   ✅ Başarılı: ${totalSuccess} / ${allResults.length}`);
    console.log(`   ❌ Başarısız: ${totalFailed} / ${allResults.length}`);
    console.log(`   ⏱️  Süre: ${elapsed} dakika`);
    console.log(`   ⚡ Hız: ${(allResults.length / (elapsed || 1)).toFixed(1)} ürün/dakika`);

    const globalElapsed = ((Date.now() - globalStartTime) / 1000 / 60).toFixed(1);
    console.log(`\n📈 GENEL İSTATİSTİKLER:`);
    console.log(`   📊 Toplam işlenen: ${totalProcessed.toLocaleString()} ürün`);
    console.log(`   ✅ Toplam başarılı: ${totalSuccessGlobal.toLocaleString()}`);
    console.log(`   ❌ Toplam başarısız: ${totalFailedGlobal.toLocaleString()}`);
    console.log(`   ⏱️  Toplam süre: ${globalElapsed} dakika`);
    console.log(`   ⚡ Ortalama hız: ${(totalProcessed / (globalElapsed || 1)).toFixed(1)} ürün/dakika`);
    console.log(`   📉 Kalan: ~${(remainingCount - allResults.length).toLocaleString()} ürün`);

    // Başarısız ürünleri dosyaya ekle (append)
    const failedUrls = allResults.filter(r => !r.success);
    if (failedUrls.length > 0) {
      const failedFile = path.join(__dirname, '..', 'failed-products.txt');
      const failedData = failedUrls.map(r => r.url).join('\n') + '\n';
      fs.appendFileSync(failedFile, failedData);
      console.log(`\n⚠️  ${failedUrls.length} başarısız ürün 'failed-products.txt' dosyasına eklendi`);
    }

    console.log('\n⏳ Bir sonraki iterasyona geçiliyor...\n');

    // İterasyonlar arası kısa bekleme (2 saniye)
    await new Promise(resolve => setTimeout(resolve, 2000));
  }

  const finalElapsed = ((Date.now() - globalStartTime) / 1000 / 60).toFixed(1);
  console.log('\n' + '='.repeat(60));
  console.log('\n🎉 TÜM İŞLEM TAMAMLANDI!');
  console.log(`   📊 Toplam işlenen: ${totalProcessed.toLocaleString()} ürün`);
  console.log(`   ✅ Toplam başarılı: ${totalSuccessGlobal.toLocaleString()}`);
  console.log(`   ❌ Toplam başarısız: ${totalFailedGlobal.toLocaleString()}`);
  console.log(`   ⏱️  Toplam süre: ${finalElapsed} dakika (${(finalElapsed / 60).toFixed(1)} saat)`);
  console.log(`   ⚡ Ortalama hız: ${(totalProcessed / (finalElapsed || 1)).toFixed(1)} ürün/dakika`);
  console.log('='.repeat(60) + '\n');
}

main().catch(console.error);
