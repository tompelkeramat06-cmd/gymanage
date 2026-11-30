# GyManage

GyManage adalah aplikasi dashboard pengelolaan uang dengan transaksi pemasukan, pengeluaran, tabungan, kalkulasi bulanan, catatan tagihan, alur persetujuan dan catatan kartu perusahaan.

## Menjalankan lokal
1. Extract ZIP.
2. Buka folder di VS Code.
3. Gunakan extension Live Server atau jalankan `index.html` di browser.
4. Data disimpan di browser pada perangkat yang digunakan.

## Fitur
- Ringkasan bulanan: pemasukan, pengeluaran, tabungan, saldo bersih (pemasukan - pengeluaran - tabungan).
- CRUD sederhana: input pemasukan, pengeluaran, tabungan.
- Catatan tagihan dan status pembayaran.
- Persetujuan: status pending, approved, rejected.
- Catatan kartu perusahaan / limit.
- Ekspor/import JSON.
- Responsive desktop/mobile.

## Deploy Netlify (static)
1. Buka https://app.netlify.com/drop
2. Extract ZIP ini.
3. Drag folder GyManage (folder yang berisi index.html) ke Netlify Drop.
4. Netlify memberikan URL website.

## Catatan database dan login
Versi awal ini memakai penyimpanan lokal browser (localStorage) untuk langsung dapat dipakai tanpa konfigurasi. Data lokal **tidak otomatis tersinkron antar perangkat**. Untuk database cloud dan akun login, setup Supabase diperlukan (belum diaktifkan dalam paket ini). API key/credential tidak disertakan.

## Integrasi akuntansi
Data bisa diekspor ke JSON. Sinkronisasi langsung dengan software akuntansi (mis. Xero/QuickBooks) membutuhkan akses API dan credential, sehingga belum aktif dalam versi starter.
