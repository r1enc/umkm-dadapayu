/** Daftar padukuhan dicocokkan dengan laman resmi wilayah Dadapayu, 8 Desember 2026. */
export const PADUKUHAN = [
  ['dayakan-kulon', 'Dayakan Kulon'], ['dayakan-tengah', 'Dayakan Tengah'],
  ['dedel-kulon', 'Dedel Kulon'], ['dedel-wetan', 'Dedel Wetan'],
  ['karangtengah', 'Karangtengah'], ['kauman', 'Kauman'], ['kepuh', 'Kepuh'],
  ['kerdon', 'Kerdon'], ['mojo', 'Mojo'], ['ngalangombo', 'Ngalangombo'],
  ['nogosari', 'Nogosari'], ['nongkosingit', 'Nongkosingit'], ['pelem', 'Pelem'],
  ['ploso', 'Ploso'], ['pokdadap', 'Pokdadap'], ['pomahan', 'Pomahan'],
  ['sembuku', 'Sembuku'], ['sempon-kulon', 'Sempon Kulon'],
  ['sempon-wetan', 'Sempon Wetan'], ['sendang', 'Sendang'],
].map(([id, name], index) => ({ id, name, sortOrder: index + 1 }));

export const CONTENT_SECTIONS = ['profil', 'statistik', 'potensi', 'kegiatan', 'organisasi'] as const;
export type ContentSection = typeof CONTENT_SECTIONS[number];

export function cleanSection(section: ContentSection, input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Format bagian data tidak valid.');
  const data = input as Record<string, unknown>;
  const text = (key: string, max: number) => {
    const value = data[key];
    if (value === undefined || value === null || value === '') return '';
    if (typeof value !== 'string' || value.length > max) throw new Error(`Isian ${key} tidak valid (maksimal ${max} karakter).`);
    return value.trim();
  };
  const number = (key: string) => {
    const value = data[key];
    if (value === undefined || value === null || value === '') return null;
    const parsed = typeof value === 'number' ? value : Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 0) throw new Error(`Isian ${key} harus berupa angka bulat minimal 0.`);
    return parsed;
  };
  const date = (key: string, max: number) => {
    const value = text(key, max);
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value)) throw new Error(`Tanggal ${key} tidak sah.`);
    return value;
  };
  const imageUrl = (key: string) => { const value = text(key, 600); if (value && !value.startsWith('/') && !/^https:\/\/(?:res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload|ik\.imagekit\.io\/[A-Za-z0-9_-]+)\//.test(value)) throw new Error('Foto harus berupa tautan gambar atau alamat berkas lokal.'); if (value.startsWith('//')) throw new Error('Tautan foto tidak sah.'); return value; };
  if (section === 'profil') return { deskripsi: text('deskripsi', 1200), gambaran: text('gambaran', 2000), ketuaDukuh: text('ketuaDukuh', 120), foto: imageUrl('foto'), fotoPublicId: text('fotoPublicId', 240) };
  if (section === 'statistik') return { penduduk: number('penduduk'), kepalaKeluarga: number('kepalaKeluarga'), lakiLaki: number('lakiLaki'), perempuan: number('perempuan'), kelompokUsia: text('kelompokUsia', 2000), periode: text('periode', 80), sumber: text('sumber', 500), tanggalPembaruan: date('tanggalPembaruan', 20) };
  if (section === 'potensi') {
    const items = data.items ?? [];
    if (!Array.isArray(items) || items.length > 100) throw new Error('Daftar item tidak valid (maksimal 100).');
    const cleaned = items.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Format item tidak valid.');
      const row = item as Record<string, unknown>;
      for (const key of Object.keys(row)) if (!['nama', 'deskripsi', 'jumlah', 'foto', 'fotoPublicId', 'lokasi'].includes(key)) throw new Error('Ada kolom yang tidak dikenal.');
      const nama = row.nama;
      const deskripsi = row.deskripsi;
      if (typeof nama !== 'string' || !nama.trim() || nama.length > 160) throw new Error('Nama item harus diisi (maksimal 160 karakter).');
      if (deskripsi !== undefined && (typeof deskripsi !== 'string' || deskripsi.length > 1200)) throw new Error('Deskripsi item terlalu panjang.');
      const foto = typeof row.foto === 'string' ? row.foto.trim() : '';
      if (foto && !foto.startsWith('/') && !/^https:\/\/(?:res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload|ik\.imagekit\.io\/[A-Za-z0-9_-]+)\//.test(foto)) throw new Error('Foto harus berupa tautan gambar atau alamat berkas lokal.');
      if (foto.startsWith('//')) throw new Error('Tautan foto tidak sah.');
      const lokasi = typeof row.lokasi === 'string' ? row.lokasi.trim() : '';
      if (lokasi && !/^https:\/\//.test(lokasi)) throw new Error('Tautan lokasi harus menggunakan HTTPS.');
      let jumlah: string | number | null = null;
      if (row.jumlah !== '' && row.jumlah != null) {
        if (typeof row.jumlah === 'number') jumlah = numberFromItem(row.jumlah);
        else if (typeof row.jumlah === 'string' && row.jumlah.trim().length <= 160) jumlah = row.jumlah.trim();
        else throw new Error('Jumlah atau keterangan maksimal 160 karakter.');
      }
      return { nama: nama.trim(), deskripsi: typeof deskripsi === 'string' ? deskripsi.trim() : '', jumlah, foto: foto.slice(0, 600), fotoPublicId: typeof row.fotoPublicId === 'string' ? row.fotoPublicId.slice(0, 240) : '', lokasi: lokasi.slice(0, 500) };
    });
    return { items: cleaned };
  }
  if (section === 'kegiatan') {
    const items = data.items ?? [];
    if (!Array.isArray(items) || items.length > 100) throw new Error('Daftar kegiatan tidak valid (maksimal 100).');
    return { items: items.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Format kegiatan tidak valid.');
      const row = item as Record<string, unknown>;
      if (typeof row.judul !== 'string' || !row.judul.trim() || row.judul.length > 160) throw new Error('Judul kegiatan wajib diisi.');
      const foto = typeof row.foto === 'string' ? row.foto.trim() : '';
      if (foto && !foto.startsWith('/') && !/^https:\/\/(?:res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload|ik\.imagekit\.io\/[A-Za-z0-9_-]+)\//.test(foto)) throw new Error('Foto harus berupa tautan gambar atau alamat berkas lokal.');
      if (foto.startsWith('//')) throw new Error('Tautan foto tidak sah.');
      const tanggal = typeof row.tanggal === 'string' ? row.tanggal.trim() : '';
      if (tanggal.length > 120) throw new Error('Waktu atau jadwal kegiatan maksimal 120 karakter.');
      return { judul: row.judul.trim(), deskripsi: typeof row.deskripsi === 'string' ? row.deskripsi.slice(0, 1200) : '', tanggal, foto: foto.slice(0, 600), fotoPublicId: typeof row.fotoPublicId === 'string' ? row.fotoPublicId.slice(0, 240) : '' };
    }) };
  }
  if (section === 'organisasi') {
    const items = data.items ?? [];
    if (!Array.isArray(items) || items.length > 100) throw new Error('Daftar organisasi tidak valid (maksimal 100).');
    return { items: items.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Format organisasi tidak valid.');
      const row = item as Record<string, unknown>;
      for (const key of Object.keys(row)) if (!['nama', 'jenis', 'kegiatanUtama'].includes(key)) throw new Error('Ada kolom yang tidak dikenal.');
      const nama = row.nama;
      if (typeof nama !== 'string' || !nama.trim() || nama.length > 160) throw new Error('Nama organisasi wajib diisi (maksimal 160 karakter).');
      return { nama: nama.trim(), jenis: textValue(row.jenis, 'Jenis organisasi', 100), kegiatanUtama: textValue(row.kegiatanUtama, 'Kegiatan utama', 1200) };
    }) };
  }
  throw new Error('Bagian data tidak dikenal.');
}

function textValue(value: unknown, label: string, max: number) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > max) throw new Error(`${label} tidak valid (maksimal ${max} karakter).`);
  return value.trim();
}

function numberFromItem(value: unknown) {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) throw new Error('Jumlah harus berupa angka bulat minimal 0.');
  return parsed;
}
