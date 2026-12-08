# Panduan Data Padukuhan Dadapayu

Portal ini memakai koleksi Firebase yang terpisah dari `umkms`, `categories`, dan `admins`. Data statistik belum diisi pada awal pemasangan. Jangan menyalin angka lama sebagai data terkini tanpa memeriksa sumber dan tanggalnya.

## Daftar padukuhan

Daftar nama dan urutan mengikuti tabel wilayah resmi Kalurahan Dadapayu: <https://desadadapayu.gunungkidulkab.go.id/first/wilayah> (diakses 8 Desember 2026). Ejaan “Nongkosingit” mengikuti tabel itu.

1. Dayakan Kulon
2. Dayakan Tengah
3. Dedel Kulon
4. Dedel Wetan
5. Karangtengah
6. Kauman
7. Kepuh
8. Kerdon
9. Mojo
10. Ngalangombo
11. Nogosari
12. Nongkosingit
13. Pelem
14. Ploso
15. Pokdadap
16. Pomahan
17. Sembuku
18. Sempon Kulon
19. Sempon Wetan
20. Sendang

## Cara mengelola

1. Masuk melalui halaman admin yang biasa digunakan, lalu pilih **Data Padukuhan**.
2. Tekan **Siapkan identitas 20 padukuhan** sekali. Tombol ini aman dijalankan ulang: hanya membuat identitas yang belum ada dan tidak mengubah isian yang sudah tersimpan.
3. Pilih padukuhan. Ngalangombo dipilih awalnya. Isi setiap bagian sendiri; bagian yang belum diketahui dapat dibiarkan kosong.
4. Isi sumber dan periode data. Statistik menerima angka bulat nol atau lebih, tetapi jangan masukkan nol sebagai pengganti data yang tidak diketahui.
5. Tekan **Simpan sebagai draft**, lalu **Kirim untuk verifikasi**. Setelah data dan izinnya diperiksa, tekan **Tandai sudah diverifikasi**, lalu **Publikasikan data**.
6. Untuk memperbarui data yang tayang, simpan perubahan, kirim dan verifikasi lagi, lalu publikasikan kembali. Pengunjung hanya menerima salinan yang sudah dipublikasikan. **Tarik dari publik** menghapus salinan tayang, bukan draft.

Foto menerima JPG, PNG, atau WebP maksimal 5 MB melalui unggah bertanda tangan ke folder khusus padukuhan. URL manual hanya menerima URL Cloudinary atau path lokal. Foto lama yang sudah tidak dipakai pada versi publik dibersihkan saat versi baru berhasil diterbitkan; jika kredensial Cloudinary tidak tersedia, ID aset yang perlu dibersihkan akan dilaporkan.

## Struktur Firestore

- `padukuhan/{id}`: identitas dasar saja (`id`, `name`, `sortOrder`, `availability`). ID slug stabil; dokumen tidak dihapus oleh tombol seed.
- `padukuhan_data/{id}`: draft privat, isi tiap bagian, dan status proses (`belum-diisi`, `draft`, `review`, `verified`, `published`). Hanya admin terverifikasi yang dapat membaca atau menulisnya.
- `padukuhan_public/{id}`: salinan terpisah dari bagian yang terisi dan telah diterbitkan, berikut sumber, periode, serta waktu verifikasi. Aturan Firestore hanya mengizinkan publik membaca dokumen berstatus `published`.

Bagian yang tersedia: `profil`, `statistik`, `pendidikan`, `mataPencaharian`, `potensi`, `fasilitas`, dan `kegiatan`. Satu dokumen ringkas per padukuhan menjaga pembacaan publik sederhana; daftar item dibatasi dan foto disimpan sebagai URL/ID aset, bukan blob.

## Privasi, keamanan, dan pemulihan

Masukkan hanya informasi agregat yang disetujui untuk umum. Jangan mencatat NIK, nomor KK, nama warga beserta alamat pribadi, atau identitas anggota keluarga. Verifikasi admin tetap menggunakan Firebase Authentication dan pemeriksaan sesi admin yang sudah ada. Aturan Firestore default-deny tetap berlaku; koleksi baru punya izin terpisah.

Untuk cadangan, gunakan ekspor terjadwal/ekspor manual Firestore dari Google Cloud Console dan simpan file ekspor di lokasi dengan akses terbatas. Pulihkan koleksi Data Padukuhan saja (`padukuhan`, `padukuhan_data`, `padukuhan_public`) setelah meninjau cadangan dan izin; jangan menimpa koleksi katalog UMKM atau admin.
