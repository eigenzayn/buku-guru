// Tujuh jenis dokumen: isian (form), hitungan, dan lembar cetak A4.
// Rumus mengikuti "Administrasi Guru Mapel YPP 2025-2026.xlsx"; perbedaan dicatat di HANDOVER.md.
import { h, esc, num, sum, avg, fmt, bulanSemester, namaHari, tglPanjang, tglPendek, hariIni, BULAN } from "./util.js";

// ---------- isian bersama ----------
function bind(c, obj, key, el, ubah = (v) => v) {
  el.value = obj[key] ?? "";
  el.disabled = !c.bisaUbah;
  el.addEventListener("input", () => { obj[key] = ubah(el.value); c.changed(); });
  return el;
}
const teks = (c, obj, key, ph = "", attrs = {}) => bind(c, obj, key, h("input", { type: "text", placeholder: ph, ...attrs }));
const area = (c, obj, key, ph = "", rows = 3) => bind(c, obj, key, h("textarea", { placeholder: ph, rows }));
const angka = (c, obj, key, attrs = {}) =>
  bind(c, obj, key, h("input", { type: "text", inputmode: "decimal", class: "angka", ...attrs }), (v) => v.replace(",", "."));
const tanggal = (c, obj, key) => bind(c, obj, key, h("input", { type: "date" }));
const pilih = (c, obj, key, opsi) =>
  bind(c, obj, key, h("select", opsi.map(([v, t]) => h("option", { value: v }, t))));
const isian = (label, el, catatan) => h("label.isian", h("span.label", label), el, catatan ? h("small", catatan) : null);
const bagian = (judul, ...isi) => h("section.bagian", h("h3", judul), ...isi);
function tombolTambah(c, teksTombol, aksi) {
  return c.bisaUbah ? h("button.btn.tambah", { type: "button", onclick: () => { aksi(); c.changed(); c.rerender(); } }, teksTombol) : null;
}
function tombolHapus(c, arr, i, label = "Hapus baris") {
  return c.bisaUbah
    ? h("button.btn.hapus", { type: "button", "aria-label": label, title: label, onclick: () => { arr.splice(i, 1); c.changed(); c.rerender(); } }, "×")
    : null;
}
const isiArr = (arr, n, isi = "") => { while (arr.length < n) arr.push(typeof isi === "function" ? isi() : isi); return arr; };
function ringkas(c, pasangan) {
  return h("dl.ringkas", pasangan.map(([k, f, cls]) => h("div", { class: cls || "" }, h("dt", k), h("dd", c.out(f)))));
}
const predikat = (v) => (v == null ? "" : v >= 90 ? "Sangat Baik" : v >= 80 ? "Baik" : v >= 70 ? "Cukup" : "Kurang");

// ---------- lembar cetak bersama ----------
function kop(c, judul, sub) {
  return `<header class="kop"><img src="logo.jpg" alt="">
    <div><h1>${esc(judul)}</h1><p>${esc(c.app.pengaturan.yayasan || "Yayasan Pondok Pesantren As-Salimiyah")}</p>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div></header>`;
}
function identitas(baris) {
  // baris: [[label, nilai], ...] dibagi dua kolom
  const tengah = Math.ceil(baris.length / 2);
  const kol = (b) => `<table class="ident">${b.map(([k, v]) => `<tr><td>${esc(k)}</td><td>: ${esc(v)}</td></tr>`).join("")}</table>`;
  return `<div class="ident-wrap">${kol(baris.slice(0, tengah))}${kol(baris.slice(tengah))}</div>`;
}
function identUmum(c, ekstra = []) {
  const d = c.doc, p = c.app.pengaturan;
  return identitas([
    ["Nama Guru", c.namaGuru], ["Mata Pelajaran", d.mapel], ["Fase / Kelas", c.kelasLabel],
    ["Nama Sekolah", p.nama_sekolah], ["Tahun Pelajaran", d.tahun], ["Semester", d.semester], ...ekstra,
  ]);
}
function ttd(c, kiri = ["Mengetahui,", "Kepala Sekolah,", c.app.pengaturan.kepala_sekolah], kanan = ["", "Guru Mata Pelajaran", c.namaGuru]) {
  const p = c.app.pengaturan;
  const blok = (a) => `<div>${a[0] ? `<p>${esc(a[0])}</p>` : "<p>&nbsp;</p>"}<p>${esc(a[1])}</p><p class="nama">${a[2] ? esc(a[2]) : "____________________"}</p></div>`;
  return `<div class="ttd"><p class="tempat">${esc(p.tempat || "Gunung Kaler")}, ${tglPanjang(hariIni())}</p>
    <div class="ttd-grid">${blok(kiri)}${blok(kanan)}</div></div>`;
}
const td = (v, cls = "") => `<td${cls ? ` class="${cls}"` : ""}>${esc(v ?? "")}</td>`;
const multiline = (v) => esc(v || "").replace(/\n/g, "<br>");

// =====================================================================
// 1. Alokasi Waktu
// =====================================================================
const NON_GANJIL = ["Libur Akhir Tahun Ajaran", "MPLS", "STS", "SAS", "Ujian Tahfidz & Ubudiyah", "Pembagian Raport/Class Meeting", "Libur Semester Ganjil"];
const NON_GENAP = ["STS", "SAT / SAJ", "Ujian Tahfidz & Ubudiyah", "Libur Ramadhan & Idul Fitri", "Pembagian Raport/Class Meeting", "Libur Akhir Tahun Ajaran"];

function hitungAlokasi(doc) {
  const d = doc.data;
  const bulan = bulanSemester(doc.tahun, doc.semester).map((b) => {
    const libur = num(d.libur?.[b.kunci]) || 0;
    const efektif = b.hari - b.ahad - libur;
    return { ...b, libur, efektif, pekan: efektif / 6 };
  });
  const tot = (k) => bulan.reduce((s, b) => s + b[k], 0);
  const pekanKalender = tot("pekan");
  const hariNon = sum((d.non || []).map((x) => x.hari));
  const pekanNon = hariNon / 6;
  const pekanKbm = pekanKalender - pekanNon;
  const jtmPekan = num(d.jtmPekan);
  return { bulan, tot, pekanKalender, hariNon, pekanNon, pekanKbm, jtmPekan, jtmSemester: jtmPekan == null ? null : pekanKbm * jtmPekan };
}

const alokasi = {
  nama: "Alokasi Waktu",
  ket: "Pekan efektif dan jam tatap muka (JTM) satu semester",
  awal: (doc) => ({ libur: {}, ketBulan: {}, non: (doc.semester === "Genap" ? NON_GENAP : NON_GANJIL).map((k) => ({ kegiatan: k, mulai: "", hari: "", ket: "" })), jtmPekan: "" }),
  ringkas: (doc) => { const x = hitungAlokasi(doc); return x.jtmSemester != null ? `${fmt(x.jtmSemester, 1)} JTM per semester` : `${fmt(x.pekanKbm, 1)} pekan efektif KBM`; },
  form(c) {
    const d = c.d;
    d.libur ||= {}; d.ketBulan ||= {}; d.non ||= [];
    const x = () => hitungAlokasi(c.doc);
    const bulan = bulanSemester(c.doc.tahun, c.doc.semester);
    return [
      bagian("A. Pekan efektif kalender",
        h("p.bantu", "Jumlah hari dan hari Ahad dihitung otomatis dari kalender. Isi hanya hari libur nasional."),
        h("div.gulir", h("table.lembar",
          h("thead", h("tr", h("th", "Bulan"), h("th", "Hari"), h("th", "Ahad"), h("th", "Libur nasional"), h("th", "Hari efektif"), h("th", "Pekan efektif"), h("th", "Keterangan"))),
          h("tbody", bulan.map((b, i) => h("tr",
            h("th", `${b.nama} ${b.tahun}`), h("td.hitung", b.hari), h("td.hitung", b.ahad),
            h("td", angka(c, d.libur, b.kunci, { placeholder: "0" })),
            h("td.hitung", c.out(() => x().bulan[i].efektif)),
            h("td.hitung", c.out(() => fmt(x().bulan[i].pekan))),
            h("td", teks(c, d.ketBulan, b.kunci))))),
          h("tfoot", h("tr", h("th", "Jumlah"), h("td.hitung", c.out(() => x().tot("hari"))), h("td.hitung", c.out(() => x().tot("ahad"))),
            h("td.hitung", c.out(() => x().tot("libur"))), h("td.hitung", c.out(() => x().tot("efektif"))), h("td.hitung", c.out(() => fmt(x().pekanKalender))), h("td")))))),
      bagian("B. Pekan tidak aktif KBM",
        h("div.gulir", h("table.lembar",
          h("thead", h("tr", h("th", "Kegiatan"), h("th", "Tanggal mulai"), h("th", "Jumlah hari"), h("th", "Keterangan"), h("th"))),
          h("tbody", d.non.map((r, i) => h("tr",
            h("td", teks(c, r, "kegiatan", "Nama kegiatan")), h("td", tanggal(c, r, "mulai")), h("td", angka(c, r, "hari", { placeholder: "0" })),
            h("td", teks(c, r, "ket")), h("td", tombolHapus(c, d.non, i))))),
          h("tfoot", h("tr", h("th", "Jumlah hari"), h("td"), h("td.hitung", c.out(() => fmt(x().hariNon))), h("td", { colspan: 2 }, c.out(() => `= ${fmt(x().pekanNon)} pekan`)))))),
        tombolTambah(c, "Tambah kegiatan", () => d.non.push({ kegiatan: "", mulai: "", hari: "", ket: "" }))),
      bagian("C. Pekan efektif KBM",
        isian("JTM per pekan", angka(c, d, "jtmPekan", { placeholder: "mis. 2" }), "Jam tatap muka mapel ini di kelas ini setiap pekan"),
        ringkas(c, [
          ["Pekan efektif kalender", () => fmt(x().pekanKalender)],
          ["Pekan tidak aktif KBM", () => fmt(x().pekanNon)],
          ["Pekan efektif KBM", () => fmt(x().pekanKbm)],
          ["JTM per semester", () => fmt(x().jtmSemester), "utama"],
        ])),
    ];
  },
  cetak(c) {
    const x = hitungAlokasi(c.doc), d = c.d;
    return `${kop(c, "Alokasi Waktu Mengajar")}${identUmum(c)}
      <h2>A. Pekan Efektif (Kalender)</h2>
      <table class="tabel"><thead><tr><th>No</th><th>Bulan</th><th>Jumlah Hari (Kalender)</th><th>Jumlah Hari Ahad</th><th>Jumlah Hari Libur (Nasional)</th><th>Jumlah Hari Efektif</th><th>Jumlah Pekan Efektif</th><th>Ket</th></tr></thead>
      <tbody>${x.bulan.map((b, i) => `<tr>${td(i + 1, "c")}${td(b.nama)}${td(b.hari, "c")}${td(b.ahad, "c")}${td(b.libur || "", "c")}${td(b.efektif, "c")}${td(fmt(b.pekan), "c")}${td(d.ketBulan?.[b.kunci])}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="2">Jumlah</th>${td(x.tot("hari"), "c")}${td(x.tot("ahad"), "c")}${td(x.tot("libur"), "c")}${td(x.tot("efektif"), "c")}${td(fmt(x.pekanKalender), "c")}<td></td></tr></tfoot></table>
      <h2>B. Pekan Non Aktif KBM</h2>
      <table class="tabel"><thead><tr><th>No</th><th>Kegiatan</th><th>Tanggal Mulai</th><th>Jumlah Hari</th><th>Keterangan</th></tr></thead>
      <tbody>${(d.non || []).map((r, i) => `<tr>${td(i + 1, "c")}${td(r.kegiatan)}${td(tglPanjang(r.mulai))}${td(r.hari, "c")}${td(r.ket)}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="3">Jumlah Hari</th>${td(fmt(x.hariNon), "c")}<td></td></tr><tr><th colspan="3">Jumlah Pekan</th>${td(fmt(x.pekanNon), "c")}<td></td></tr></tfoot></table>
      <h2>C. Pekan Efektif KBM</h2>
      <table class="tabel"><thead><tr><th>No</th><th>Uraian</th><th>Jumlah</th><th>Satuan</th></tr></thead><tbody>
      <tr>${td(1, "c")}${td("Pekan Efektif Kalender")}${td(fmt(x.pekanKalender), "c")}${td("Pekan")}</tr>
      <tr>${td(2, "c")}${td("Pekan Non Aktif KBM")}${td(fmt(x.pekanNon), "c")}${td("Pekan")}</tr>
      <tr>${td(3, "c")}${td("Pekan Efektif KBM")}${td(fmt(x.pekanKbm), "c")}${td("Pekan")}</tr>
      <tr>${td(4, "c")}${td("JTM/Pekan")}${td(fmt(x.jtmPekan), "c")}${td("JTM")}</tr>
      <tr>${td(5, "c")}${td("JTM/Semester")}${td(fmt(x.jtmSemester), "c")}${td("JTM")}</tr></tbody></table>
      ${ttd(c)}`;
  },
};

// =====================================================================
// 2. Pemetaan Materi
// =====================================================================
function hitungPemetaan(d) {
  const r = d.baris || [];
  const s1 = sum(r.map((x) => x.s1)), s2 = sum(r.map((x) => x.s2));
  return { s1, s2, tahun: s1 + s2 };
}
const pemetaan = {
  nama: "Pemetaan Materi",
  ket: "Daftar materi dan JTM semester 1 dan 2",
  tahunan: true,
  awal: () => ({ baris: [{ materi: "", s1: "", s2: "", ket: "" }] }),
  ringkas: (doc) => { const x = hitungPemetaan(doc.data); return `${(doc.data.baris || []).filter((b) => b.materi).length} materi · ${fmt(x.tahun)} JTM setahun`; },
  form(c) {
    const d = c.d; d.baris ||= [];
    const x = () => hitungPemetaan(d);
    const info = h("p.bantu", "Mencari JTM dari Alokasi Waktu…");
    Promise.all([c.related("alokasi", { semester: "Ganjil" }), c.related("alokasi", { semester: "Genap" })]).then(([g, n]) => {
      const t = (a) => (a ? fmt(hitungAlokasi(a).jtmSemester) || "belum diisi" : "belum dibuat");
      info.textContent = `JTM tersedia menurut Alokasi Waktu kelas ini: semester 1 ${t(g)}, semester 2 ${t(n)}.`;
    });
    return [
      bagian("Materi dan sub materi", info,
        h("div.gulir", h("table.lembar",
          h("thead", h("tr", h("th", "No"), h("th.lebar", "Materi / sub materi"), h("th", "JTM smt 1"), h("th", "JTM smt 2"), h("th", "Ket"), h("th"))),
          h("tbody", d.baris.map((r, i) => h("tr", h("td.hitung", i + 1), h("td", area(c, r, "materi", "Bab / materi", 1)), h("td", angka(c, r, "s1")), h("td", angka(c, r, "s2")), h("td", teks(c, r, "ket")), h("td", tombolHapus(c, d.baris, i))))),
          h("tfoot",
            h("tr", h("th", { colspan: 2 }, "Jumlah JTM per semester"), h("td.hitung", c.out(() => fmt(x().s1))), h("td.hitung", c.out(() => fmt(x().s2))), h("td", { colspan: 2 })),
            h("tr", h("th", { colspan: 2 }, "Jumlah JTM per tahun"), h("td.hitung", { colspan: 2 }, c.out(() => fmt(x().tahun))), h("td", { colspan: 2 }))))),
        tombolTambah(c, "Tambah materi", () => d.baris.push({ materi: "", s1: "", s2: "", ket: "" }))),
    ];
  },
  cetak(c) {
    const d = c.d, x = hitungPemetaan(d), p = c.app.pengaturan;
    return `${kop(c, "Pemetaan Materi Pelajaran")}${identitas([["Nama Guru", c.namaGuru], ["Mata Pelajaran", c.doc.mapel], ["Fase / Kelas", c.kelasLabel], ["Nama Sekolah", p.nama_sekolah], ["Tahun Pelajaran", c.doc.tahun]])}
      <table class="tabel"><thead><tr><th rowspan="2">No</th><th rowspan="2">Materi / Sub Materi</th><th colspan="2">Jumlah JTM</th><th rowspan="2">Ket</th></tr><tr><th>Semester 1</th><th>Semester 2</th></tr></thead>
      <tbody>${(d.baris || []).map((r, i) => `<tr>${td(i + 1, "c")}<td>${multiline(r.materi)}</td>${td(r.s1, "c")}${td(r.s2, "c")}${td(r.ket)}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="2">Jumlah JTM/Semester</th>${td(fmt(x.s1), "c")}${td(fmt(x.s2), "c")}<td></td></tr><tr><th colspan="2">Jumlah JTM/Tahun</th><td colspan="2" class="c">${fmt(x.tahun)}</td><td></td></tr></tfoot></table>
      ${ttd(c)}`;
  },
};

// =====================================================================
// 3. Modul Ajar (+ soal ulangan harian)
// =====================================================================
const pertemuanBaru = () => ({ jtm: "", materi: "", mm: "", pendahuluan: "", inti: "", penutup: "" });
const modul = {
  nama: "Modul Ajar",
  ket: "Tujuan, langkah tiap pertemuan, asesmen, dan soal UH",
  awal: () => ({ lingkup: "", menit: "", jtm: "", tujuan: ["", "", ""], metode: "", link: "", pertemuan: [pertemuanBaru()], asesmen: { jenis: "", teknik: "", instrumen: "" }, uhKe: "", soal: [] }),
  judulOtomatis: (doc) => doc.data.lingkup || "",
  ringkas: (doc) => `${doc.data.lingkup || "Lingkup materi belum diisi"} · ${(doc.data.pertemuan || []).length} pertemuan`,
  form(c) {
    const d = c.d;
    d.tujuan ||= []; d.pertemuan ||= []; d.asesmen ||= {}; d.soal ||= [];
    const daftarMateri = h("datalist", { id: "daftar-materi" });
    c.related("pemetaan", { semester: null }).then((p) => {
      for (const b of p?.data?.baris || []) if (b.materi) daftarMateri.append(h("option", { value: b.materi }));
    });
    return [
      daftarMateri,
      bagian("Identitas modul",
        isian("Lingkup materi", teks(c, d, "lingkup", "Pilih atau ketik materi", { list: "daftar-materi" }), "Saran diambil dari Pemetaan Materi kelas ini"),
        h("div.dua", isian("Alokasi waktu (menit per JTM)", angka(c, d, "menit", { placeholder: "35" })), isian("Jumlah JTM", angka(c, d, "jtm", { placeholder: "4" })))),
      bagian("A. Tujuan pembelajaran",
        h("ol.daftar", d.tujuan.map((t, i) => h("li", bind(c, d.tujuan, i, h("input", { type: "text", placeholder: `Tujuan ${i + 1}` })), tombolHapus(c, d.tujuan, i)))),
        tombolTambah(c, "Tambah tujuan", () => d.tujuan.push("")),
        h("div.dua", isian("Metode pembelajaran", teks(c, d, "metode", "Ceramah, diskusi, praktik…")), isian("Link multimedia", teks(c, d, "link", "https://…", { inputmode: "url" })))),
      bagian("B. Langkah-langkah pembelajaran",
        d.pertemuan.map((p, i) => h("div.pertemuan",
          h("div.pertemuan-kepala", h("h4", `Pertemuan ke-${i + 1}`), tombolHapus(c, d.pertemuan, i, "Hapus pertemuan")),
          h("div.tiga",
            isian("Materi pokok", teks(c, p, "materi", "", { list: "daftar-materi" })),
            isian("Alokasi (JTM)", angka(c, p, "jtm")),
            isian("Pakai multimedia", pilih(c, p, "mm", [["", "–"], ["ya", "Ya"], ["tidak", "Tidak"]]))),
          isian("1) Kegiatan pendahuluan", area(c, p, "pendahuluan", "Salam, doa, apersepsi…", 2)),
          isian("2) Kegiatan inti", area(c, p, "inti", "", 4)),
          isian("3) Kegiatan penutup", area(c, p, "penutup", "Refleksi, doa…", 2)))),
        tombolTambah(c, "Tambah pertemuan", () => d.pertemuan.push(pertemuanBaru()))),
      bagian("C. Asesmen",
        h("div.tiga", isian("Jenis asesmen", teks(c, d.asesmen, "jenis", "Formatif / sumatif")), isian("Teknik asesmen", teks(c, d.asesmen, "teknik", "Tes tulis, lisan…")), isian("Instrumen", teks(c, d.asesmen, "instrumen", "PG, isian, essay")))),
      bagian("Soal ulangan harian",
        isian("UH ke-", angka(c, d, "uhKe"), "Kosongkan jika modul ini tanpa soal UH"),
        d.soal.map((s, i) => h("div.soal",
          h("div.pertemuan-kepala", h("h4", `Soal ${i + 1}`), tombolHapus(c, d.soal, i, "Hapus soal")),
          area(c, s, "soal", "Tulis soal", 2),
          h("div.dua", isian("Opsi jawaban", area(c, s, "opsi", "a. …\nb. …\nc. …", 3)), isian("Kunci jawaban", teks(c, s, "kunci"))))),
        tombolTambah(c, "Tambah soal", () => d.soal.push({ soal: "", opsi: "", kunci: "" }))),
    ];
  },
  cetak(c) {
    const d = c.d, p = c.app.pengaturan;
    const alok = `${d.menit || "…"} Menit x ${d.jtm || "…"} JTM`;
    let html = `${kop(c, "Modul Ajar")}${identitas([["Nama Sekolah", p.nama_sekolah], ["Mata Pelajaran", c.doc.mapel], ["Nama Guru", c.namaGuru], ["Fase / Kelas", c.kelasLabel], ["Tahun Pelajaran", c.doc.tahun], ["Semester", c.doc.semester], ["Alokasi Waktu", alok]])}
      <p class="baris"><b>Lingkup Materi</b> : ${esc(d.lingkup)}</p>
      <h2>A. Tujuan Pembelajaran</h2><ol class="tp">${(d.tujuan || []).filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
      <table class="ident"><tr><td>Metode Pembelajaran</td><td>: ${esc(d.metode)}</td></tr><tr><td>Link Multimedia</td><td>: ${esc(d.link)}</td></tr></table>
      <h2>B. Langkah-langkah Pembelajaran</h2>
      ${(d.pertemuan || []).map((q, i) => `<table class="tabel pertemuan-cetak">
        <tr><th class="no" rowspan="3">${i + 1}</th><td><b>Pertemuan Ke-</b> ${i + 1}</td><td><b>Alokasi Waktu</b> : ${esc(q.jtm)} JTM</td></tr>
        <tr><td><b>Materi Pokok</b> : ${esc(q.materi)}</td><td><b>Penggunaan MM</b> : ${q.mm === "ya" ? "☑ Ya ☐ Tidak" : q.mm === "tidak" ? "☐ Ya ☑ Tidak" : "☐ Ya ☐ Tidak"}</td></tr>
        <tr><td><b>1) Kegiatan Pendahuluan</b><br>${multiline(q.pendahuluan)}<br><b>2) Kegiatan Inti</b><br>${multiline(q.inti)}</td><td><b>3) Kegiatan Penutup</b><br>${multiline(q.penutup)}</td></tr></table>`).join("")}
      <h2>C. Asesmen (mohon dilampirkan)</h2>
      <table class="ident"><tr><td>Jenis Asesmen</td><td>: ${esc(d.asesmen?.jenis)}</td></tr><tr><td>Teknik Asesmen</td><td>: ${esc(d.asesmen?.teknik)}</td></tr><tr><td>Instrumen</td><td>: ${esc(d.asesmen?.instrumen)}</td></tr></table>
      ${ttd(c)}`;
    if ((d.soal || []).some((s) => s.soal)) {
      html += `<div class="halaman-baru"></div>${kop(c, "Soal Ulangan Harian")}${identitas([["Nama Sekolah", p.nama_sekolah], ["Mata Pelajaran", c.doc.mapel], ["Fase / Kelas", c.kelasLabel], ["Tahun Pelajaran", c.doc.tahun], ["Semester", c.doc.semester], ["UH Ke-", d.uhKe]])}
        <table class="tabel"><thead><tr><th>No</th><th>Soal</th><th>Opsi Jawaban</th><th>Kunci Jawaban</th></tr></thead>
        <tbody>${d.soal.map((s, i) => `<tr>${td(i + 1, "c")}<td>${multiline(s.soal)}</td><td>${multiline(s.opsi)}</td>${td(s.kunci, "c")}</tr>`).join("")}</tbody></table>`;
    }
    return html;
  },
};

// =====================================================================
// 4. Presensi murid
// =====================================================================
const KODE_HADIR = [["V", "Hadir"], ["S", "Sakit"], ["I", "Izin"], ["A", "Alpa"]];
export function hitungPresensi(d, muridId) {
  const tgl = d.tanggal || [];
  const wajib = tgl.filter(Boolean).length; // seperti COUNTA baris tanggal di Excel
  const baris = d.hadir?.[muridId] || [];
  const efektif = baris.filter((x) => x === "V").length;
  return { wajib, efektif, persen: wajib ? (efektif / wajib) * 100 : null };
}
const presensi = {
  nama: "Presensi Murid",
  ket: "Daftar hadir per pertemuan (V, S, I, A)",
  perluKelas: true,
  lanskap: true,
  awal: () => ({ tanggal: Array(16).fill(""), hadir: {}, ket: {} }),
  ringkas: (doc) => `${(doc.data.tanggal || []).filter(Boolean).length} pertemuan tercatat`,
  form(c) {
    const d = c.d;
    d.tanggal ||= []; isiArr(d.tanggal, 16); d.hadir ||= {}; d.ket ||= {};
    const murid = c.muridKelas();
    if (!murid.length) return [bagian("Belum ada murid", h("p.bantu", `Kelas ${c.kelasLabel} belum punya daftar murid.`), h("a.btn.utama", { href: "#/kelas" }, "Isi daftar murid"))];
    c.ui.pertemuan ??= Math.max(0, d.tanggal.findIndex((t) => !t));
    const k = c.ui.pertemuan;
    const set = (id, v) => { isiArr((d.hadir[id] ||= []), d.tanggal.length); d.hadir[id][k] = v; c.changed(); c.rerender(); };
    return [
      bagian("Isi presensi",
        h("div.pilih-pertemuan",
          h("label.isian", h("span.label", "Pertemuan ke-"),
            h("select", { disabled: false, onchange: (e) => { c.ui.pertemuan = +e.target.value; c.rerender(); } },
              d.tanggal.map((t, i) => h("option", { value: i, selected: i === k }, `${i + 1}${t ? " · " + tglPanjang(t) : ""}`)))),
          isian("Tanggal pertemuan", (() => { const el = tanggal(c, d.tanggal, k); el.addEventListener("change", () => c.rerender()); return el; })()),
          c.bisaUbah ? h("button.btn", { type: "button", onclick: () => { if (!d.tanggal[k]) d.tanggal[k] = hariIni(); for (const m of murid) { isiArr((d.hadir[m.id] ||= []), d.tanggal.length); d.hadir[m.id][k] = "V"; } c.changed(); c.rerender(); } }, "Tandai semua hadir") : null),
        h("ul.absen", murid.map((m, n) => {
          const v = d.hadir[m.id]?.[k] || "";
          return h("li", h("span.urut", n + 1), h("span.nama", m.nama),
            h("div.kode-hadir", { role: "group", "aria-label": `Kehadiran ${m.nama}` },
              KODE_HADIR.map(([kd, label]) => h("button", { type: "button", class: `k-${kd}${v === kd ? " aktif" : ""}`, "aria-pressed": v === kd ? "true" : "false", title: label, disabled: !c.bisaUbah, onclick: () => set(m.id, v === kd ? "" : kd) }, kd))));
        }))),
      bagian("Rekap kehadiran",
        tombolTambah(c, "Tambah kolom pertemuan", () => d.tanggal.push("")),
        h("div.gulir", h("table.lembar.rapat",
          h("thead", h("tr", h("th.lekat", "Nama murid"), d.tanggal.map((t, i) => h("th", { class: i === k ? "kini" : "" }, h("button.th-btn", { type: "button", onclick: () => { c.ui.pertemuan = i; c.rerender(); } }, i + 1, h("small", tglPendek(t))))), h("th", "Wajib"), h("th", "Hadir"), h("th", "%"))),
          h("tbody", murid.map((m) => {
            const x = hitungPresensi(d, m.id);
            return h("tr", h("th.lekat", m.nama), d.tanggal.map((_, i) => h("td", { class: `c k-${d.hadir[m.id]?.[i] || "kosong"}` }, d.hadir[m.id]?.[i] || "")), h("td.hitung", x.wajib), h("td.hitung", x.efektif), h("td.hitung", fmt(x.persen, 0)));
          })),
          h("tfoot", h("tr", h("th.lekat", "Rata-rata"), h("td", { colspan: d.tanggal.length + 2 }), h("td.hitung", fmt(avg(murid.map((m) => hitungPresensi(d, m.id).persen)), 0))))))),
    ];
  },
  cetak(c) {
    const d = c.d, murid = c.muridKelas(), n = (d.tanggal || []).length;
    return `${kop(c, "Daftar Hadir Murid")}${identUmum(c)}
      <table class="tabel kecil"><thead><tr><th rowspan="2">No</th><th rowspan="2">NIS</th><th rowspan="2">NISN</th><th rowspan="2">Nama Murid</th><th colspan="${n}">Pertemuan Ke- / Tanggal</th><th colspan="3">Jumlah</th><th rowspan="2">Ket</th></tr>
      <tr>${d.tanggal.map((t, i) => `<th>${i + 1}<br><small>${tglPendek(t)}</small></th>`).join("")}<th>Wajib</th><th>Efektif</th><th>%</th></tr></thead>
      <tbody>${murid.map((m, i) => { const x = hitungPresensi(d, m.id); return `<tr>${td(i + 1, "c")}${td(m.nis)}${td(m.nisn)}${td(m.nama)}${d.tanggal.map((_, j) => td(d.hadir?.[m.id]?.[j] || "", "c")).join("")}${td(x.wajib, "c")}${td(x.efektif, "c")}${td(fmt(x.persen, 0), "c")}${td(d.ket?.[m.id])}</tr>`; }).join("")}</tbody>
      <tfoot><tr><th colspan="${n + 6}">Rata-rata</th>${td(fmt(avg(murid.map((m) => hitungPresensi(d, m.id).persen)), 0), "c")}<td></td></tr></tfoot></table>
      <p class="kecil">V = Hadir &nbsp; S = Sakit &nbsp; I = Izin &nbsp; A = Tanpa Keterangan</p>${ttd(c)}`;
  },
};

// =====================================================================
// 5. Nilai murid: nilai murni, rekap sumatif akhir, nilai raport
// =====================================================================
export function hitungNilai(d, murid, pres) {
  const jmlPG = num(d.jmlPG), bobotPG = num(d.bobotPG);
  const baris = murid.map((m) => {
    const v = d.m?.[m.id] || {};
    const nilaiPG = jmlPG && bobotPG != null && num(v.pg) != null ? (num(v.pg) * bobotPG) / jmlPG : null;
    const isian = (v.isian || []).some((x) => num(x) != null) ? sum(v.isian) : null;
    const essay = (v.essay || []).some((x) => num(x) != null) ? sum(v.essay) : null;
    const murni = [nilaiPG, isian, essay].some((x) => x != null) ? (nilaiPG || 0) + (isian || 0) + (essay || 0) : null;
    const p = pres?.(m.id) || { wajib: num(v.wajib), efektif: num(v.efektif) };
    const nilaiPres = p.wajib ? (p.efektif / p.wajib) * 100 : null;
    const awal = avg([nilaiPres, v.sikap, v.aktif, murni]);
    return { m, v, nilaiPG, isian, essay, murni, wajib: p.wajib, efektif: p.efektif, nilaiPres, awal };
  });
  // Tambahan (katrol) = nilai maksimal - nilai awal tertinggi, sama untuk semua murid (rumus K11 Excel).
  const maks = num(d.maks);
  const tertinggi = Math.max(...baris.map((b) => b.awal).filter((x) => x != null));
  const tambahan = maks != null && isFinite(tertinggi) ? maks - tertinggi : 0;
  const kktp = num(d.kktp);
  for (const b of baris) {
    b.tambahan = b.awal == null ? null : tambahan;
    b.akhir = b.awal == null ? null : b.awal + tambahan;
    b.tuntas = b.akhir == null || kktp == null ? null : b.akhir >= kktp;
    b.rataTP = avg(b.v.tp || []);
    b.rataLM = avg(b.v.lm || []);
    b.rataSAA = avg([b.v.nonTes, b.akhir]);
    b.raport = avg([b.rataTP, b.rataLM, b.rataSAA]);
  }
  return { baris, tambahan, tertinggi: isFinite(tertinggi) ? tertinggi : null };
}

const nilai = {
  nama: "Nilai Murid",
  ket: "Nilai murni, rekap sumatif akhir, dan nilai raport",
  perluKelas: true,
  lanskap: true,
  awal: () => ({ kktp: "", maks: "", jmlPG: "", bobotPG: "", bobotIsian: "", bobotEssay: "", nIsian: 10, nEssay: 5, m: {} }),
  ringkas: (doc) => `KKTP ${doc.data.kktp || "–"} · ${Object.keys(doc.data.m || {}).length} murid berisi nilai`,
  form(c) {
    const d = c.d; d.m ||= {};
    const murid = c.muridKelas();
    if (!murid.length) return [bagian("Belum ada murid", h("p.bantu", `Kelas ${c.kelasLabel} belum punya daftar murid.`), h("a.btn.utama", { href: "#/kelas" }, "Isi daftar murid"))];
    const nIsian = +d.nIsian || 10, nEssay = +d.nEssay || 5;
    for (const m of murid) { const v = (d.m[m.id] ||= {}); isiArr((v.isian ||= []), nIsian); isiArr((v.essay ||= []), nEssay); isiArr((v.tp ||= []), 5); isiArr((v.lm ||= []), 5); }
    // Presensi diambil dari dokumen Presensi kelas & mapel yang sama, jika ada.
    if (c.ui.presensi === undefined) {
      c.ui.presensi = null;
      c.related("presensi").then((p) => { c.ui.presensi = p; if (p) c.rerender(); });
    }
    const pres = c.ui.presensi ? (id) => hitungPresensi(c.ui.presensi.data, id) : null;
    const x = () => hitungNilai(d, murid, pres);
    const idx = (id) => murid.findIndex((m) => m.id === id);
    const tab = c.ui.tab || "murni";
    const pilihTab = h("div.tab", { role: "tablist" },
      [["murni", "Nilai murni"], ["rekap", "Rekap sumatif akhir"], ["raport", "Nilai raport"]].map(([k, t]) =>
        h("button", { type: "button", role: "tab", "aria-selected": tab === k ? "true" : "false", onclick: () => { c.ui.tab = k; c.rerender(); } }, t)));
    const sel = (m, key, i) => i == null ? angka(c, d.m[m.id], key) : bind(c, d.m[m.id][key], i, h("input", { type: "text", inputmode: "decimal", class: "angka" }), (v) => v.replace(",", "."));
    const pengaturan = bagian("Pengaturan nilai",
      h("div.empat",
        isian("KKTP", angka(c, d, "kktp", { placeholder: "75" })),
        isian("Nilai maksimal", angka(c, d, "maks", { placeholder: "kosong = tanpa tambahan" }), "Dipakai untuk tambahan nilai"),
        isian("Jumlah soal PG", angka(c, d, "jmlPG")),
        isian("Bobot PG (%)", angka(c, d, "bobotPG")),
        isian("Bobot isian (%)", angka(c, d, "bobotIsian")),
        isian("Bobot essay (%)", angka(c, d, "bobotEssay"))));
    let tabel;
    if (tab === "murni") {
      tabel = h("table.lembar.rapat",
        h("thead",
          h("tr", h("th.lekat", { rowspan: 2 }, "Nama murid"), h("th", { colspan: 2 }, "PG"), h("th", { colspan: nIsian + 1 }, "Skor isian"), h("th", { colspan: nEssay + 1 }, "Skor essay"), h("th", { rowspan: 2 }, "Nilai murni")),
          h("tr", h("th", "Benar"), h("th", "Nilai"), Array.from({ length: nIsian }, (_, i) => h("th", i + 1)), h("th", "Jml"), Array.from({ length: nEssay }, (_, i) => h("th", i + 1)), h("th", "Jml"))),
        h("tbody", murid.map((m) => h("tr", h("th.lekat", m.nama),
          h("td", sel(m, "pg")), h("td.hitung", c.out(() => fmt(x().baris[idx(m.id)].nilaiPG))),
          d.m[m.id].isian.slice(0, nIsian).map((_, i) => h("td", sel(m, "isian", i))), h("td.hitung", c.out(() => fmt(x().baris[idx(m.id)].isian))),
          d.m[m.id].essay.slice(0, nEssay).map((_, i) => h("td", sel(m, "essay", i))), h("td.hitung", c.out(() => fmt(x().baris[idx(m.id)].essay))),
          h("td.hitung.tebal", c.out(() => fmt(x().baris[idx(m.id)].murni)))))));
    } else if (tab === "rekap") {
      tabel = h("table.lembar.rapat",
        h("thead",
          h("tr", h("th.lekat", { rowspan: 2 }, "Nama murid"), h("th", { colspan: 3 }, "Presensi"), h("th", { rowspan: 2 }, "Sikap"), h("th", { rowspan: 2 }, "Keaktifan"), h("th", { rowspan: 2 }, "Nilai murni"), h("th", { rowspan: 2 }, "Nilai awal"), h("th", { rowspan: 2 }, "Tambahan"), h("th", { rowspan: 2 }, "Nilai akhir"), h("th", { rowspan: 2 }, "Keterangan")),
          h("tr", h("th", "Wajib"), h("th", "Efektif"), h("th", "Nilai"))),
        h("tbody", murid.map((m) => {
          const b = () => x().baris[idx(m.id)];
          return h("tr", h("th.lekat", m.nama),
            pres ? [h("td.hitung", c.out(() => b().wajib)), h("td.hitung", c.out(() => b().efektif))] : [h("td", sel(m, "wajib")), h("td", sel(m, "efektif"))],
            h("td.hitung", c.out(() => fmt(b().nilaiPres))), h("td", sel(m, "sikap")), h("td", sel(m, "aktif")),
            h("td.hitung", c.out(() => fmt(b().murni))), h("td.hitung", c.out(() => fmt(b().awal))), h("td.hitung", c.out(() => fmt(b().tambahan))),
            h("td.hitung.tebal", c.out(() => fmt(b().akhir))), h("td", c.out(() => (b().tuntas === false ? "Remedial (di bawah KKTP)" : ""))));
        })));
    } else {
      tabel = h("table.lembar.rapat",
        h("thead",
          h("tr", h("th.lekat", { rowspan: 2 }, "Nama murid"), h("th", { colspan: 6 }, "Asesmen formatif"), h("th", { colspan: 6 }, "Asesmen sumatif"), h("th", { colspan: 3 }, "Sumatif akhir"), h("th", { rowspan: 2 }, "Nilai raport")),
          h("tr", [1, 2, 3, 4, 5].map((i) => h("th", `TP-${i}`)), h("th", "Rata"), [1, 2, 3, 4, 5].map((i) => h("th", `LM-${i}`)), h("th", "Rata"), h("th", "Non tes"), h("th", "Tes"), h("th", "Rata"))),
        h("tbody", murid.map((m) => {
          const b = () => x().baris[idx(m.id)];
          return h("tr", h("th.lekat", m.nama),
            [0, 1, 2, 3, 4].map((i) => h("td", sel(m, "tp", i))), h("td.hitung", c.out(() => fmt(b().rataTP))),
            [0, 1, 2, 3, 4].map((i) => h("td", sel(m, "lm", i))), h("td.hitung", c.out(() => fmt(b().rataLM))),
            h("td", sel(m, "nonTes")), h("td.hitung", c.out(() => fmt(b().akhir))), h("td.hitung", c.out(() => fmt(b().rataSAA))),
            h("td.hitung.tebal", c.out(() => fmt(b().raport))));
        })));
    }
    const catatan = {
      murni: "Nilai PG = jumlah benar × bobot PG ÷ jumlah soal. Isian dan essay diisi skor tiap nomor.",
      rekap: pres ? "Presensi diambil otomatis dari dokumen Presensi kelas ini." : "Belum ada dokumen Presensi untuk kelas dan mapel ini, jadi presensi diisi manual.",
      raport: "Kolom Tes diambil dari nilai akhir di Rekap sumatif akhir. Nilai raport = rata-rata formatif, sumatif, dan sumatif akhir.",
    }[tab];
    return [pengaturan, bagian("Daftar nilai", pilihTab, h("p.bantu", catatan), h("div.gulir", tabel),
      tab === "rekap" ? ringkas(c, [["Nilai awal tertinggi", () => fmt(x().tertinggi)], ["Tambahan untuk semua", () => fmt(x().tambahan)]]) : null)];
  },
  async siapCetak(c) { if (c.ui.presensi === undefined) c.ui.presensi = await c.related("presensi"); },
  cetak(c) {
    const d = c.d, murid = c.muridKelas();
    const pres = c.ui.presensi ? (id) => hitungPresensi(c.ui.presensi.data, id) : null;
    const x = hitungNilai(d, murid, pres);
    const nI = +d.nIsian || 10, nE = +d.nEssay || 5;
    const kolom = (k) => { const v = x.baris.map((b) => b[k]).filter((y) => y != null); return v.length ? [Math.min(...v), Math.max(...v)] : ["", ""]; };
    const murni = `${kop(c, "Daftar Nilai Murni (ASAS/ASAT/ASAJ)")}${identUmum(c)}
      <p class="kecil">KKTP = ${esc(d.kktp)} &nbsp; Bobot PG = ${esc(d.bobotPG)}% &nbsp; Bobot Isian = ${esc(d.bobotIsian)}% &nbsp; Bobot Essay = ${esc(d.bobotEssay)}% &nbsp; Bobot Max = 100%</p>
      <table class="tabel kecil"><thead><tr><th rowspan="2">No</th><th rowspan="2">NISN</th><th rowspan="2">Nama Murid</th><th colspan="3">Skor PG</th><th colspan="${nI + 1}">Skor Isian</th><th colspan="${nE + 1}">Skor Essay</th><th rowspan="2">Nilai Akhir</th></tr>
      <tr><th>Jml Soal</th><th>Benar</th><th>Nilai PG</th>${Array.from({ length: nI }, (_, i) => `<th>${i + 1}</th>`).join("")}<th>Nilai</th>${Array.from({ length: nE }, (_, i) => `<th>${i + 1}</th>`).join("")}<th>Nilai</th></tr></thead>
      <tbody>${x.baris.map((b, i) => `<tr>${td(i + 1, "c")}${td(b.m.nisn)}${td(b.m.nama)}${td(d.jmlPG, "c")}${td(b.v.pg, "c")}${td(fmt(b.nilaiPG), "c")}${(b.v.isian || []).slice(0, nI).map((s) => td(s, "c")).join("")}${td(fmt(b.isian), "c")}${(b.v.essay || []).slice(0, nE).map((s) => td(s, "c")).join("")}${td(fmt(b.essay), "c")}${td(fmt(b.murni), "c")}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="${nI + nE + 8}">Min / Max</th>${td(kolom("murni").map((v) => fmt(v)).join(" / "), "c")}</tr></tfoot></table>${ttd(c)}`;
    const rekap = `<div class="halaman-baru"></div>${kop(c, "Rekap Nilai Sumatif Akhir")}${identUmum(c)}
      <p class="kecil">KKTP = ${esc(d.kktp)} &nbsp; Nilai Maksimal = ${esc(d.maks)}</p>
      <table class="tabel kecil"><thead><tr><th rowspan="2">No</th><th rowspan="2">NISN</th><th rowspan="2">Nama Murid</th><th colspan="3">Presensi</th><th rowspan="2">Nilai Sikap</th><th rowspan="2">Nilai Keaktifan</th><th rowspan="2">Nilai Murni</th><th rowspan="2">Nilai Awal</th><th rowspan="2">Tambahan</th><th rowspan="2">Nilai Akhir</th><th rowspan="2">Keterangan</th></tr>
      <tr><th>Wajib</th><th>Efektif</th><th>Nilai</th></tr></thead>
      <tbody>${x.baris.map((b, i) => `<tr>${td(i + 1, "c")}${td(b.m.nisn)}${td(b.m.nama)}${td(b.wajib, "c")}${td(b.efektif, "c")}${td(fmt(b.nilaiPres), "c")}${td(b.v.sikap, "c")}${td(b.v.aktif, "c")}${td(fmt(b.murni), "c")}${td(fmt(b.awal), "c")}${td(fmt(b.tambahan), "c")}${td(fmt(b.akhir), "c")}${td(b.tuntas === false ? "Remedial" : "")}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="9">Min / Max nilai awal</th>${td(kolom("awal").map((v) => fmt(v)).join(" / "), "c")}<td colspan="3"></td></tr></tfoot></table>${ttd(c)}`;
    const raport = `<div class="halaman-baru"></div>${kop(c, "Daftar Nilai Raport")}${identUmum(c)}
      <table class="tabel kecil"><thead><tr><th rowspan="2">No</th><th rowspan="2">NIS</th><th rowspan="2">NISN</th><th rowspan="2">Nama Murid</th><th colspan="6">Nilai Asesmen Formatif</th><th colspan="6">Nilai Asesmen Sumatif</th><th colspan="3">Nilai Sumatif Akhir</th><th rowspan="2">Nilai Raport</th></tr>
      <tr>${[1, 2, 3, 4, 5].map((i) => `<th>TP-${i}</th>`).join("")}<th>Rata2</th>${[1, 2, 3, 4, 5].map((i) => `<th>LM-${i}</th>`).join("")}<th>Rata2</th><th>Non Tes</th><th>Tes</th><th>Rata2</th></tr></thead>
      <tbody>${x.baris.map((b, i) => `<tr>${td(i + 1, "c")}${td(b.m.nis)}${td(b.m.nisn)}${td(b.m.nama)}${(b.v.tp || []).slice(0, 5).map((s) => td(s, "c")).join("")}${td(fmt(b.rataTP), "c")}${(b.v.lm || []).slice(0, 5).map((s) => td(s, "c")).join("")}${td(fmt(b.rataLM), "c")}${td(b.v.nonTes, "c")}${td(fmt(b.akhir), "c")}${td(fmt(b.rataSAA), "c")}${td(fmt(b.raport), "c")}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="4">Rata-rata</th><td colspan="15"></td>${td(fmt(avg(x.baris.map((b) => b.raport))), "c")}</tr></tfoot></table>${ttd(c)}`;
    return murni + rekap + raport;
  },
};

// =====================================================================
// 6. Jurnal guru (laporan bulanan)
// =====================================================================
function hitungJurnal(d) {
  const baris = [...(d.baris || [])].sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
  const tglSemua = new Set(baris.filter((b) => b.tanggal).map((b) => b.tanggal));
  const tglHadir = new Set(baris.filter((b) => b.tanggal && num(b.h) > 0).map((b) => b.tanggal));
  const w = sum(baris.map((b) => b.w)), hd = sum(baris.map((b) => b.h));
  return { baris, hariHarus: tglSemua.size, hariHadir: tglHadir.size, w, hd };
}
const pekanKe = (t) => (t ? Math.ceil(new Date(t + "T00:00:00").getDate() / 7) : "");
const jurnal = {
  nama: "Jurnal Guru",
  ket: "Laporan bulanan: tanggal, kelas, JTM, dan materi",
  awal: () => ({ bulan: hariIni().slice(0, 7), baris: [], catatan: "" }),
  judulOtomatis: (doc) => { const [y, m] = String(doc.data.bulan || "").split("-"); return m ? `${BULAN[+m - 1]} ${y}` : ""; },
  ringkas: (doc) => { const x = hitungJurnal(doc.data); return `${x.baris.length} catatan · ${fmt(x.hd)} dari ${fmt(x.w)} JTM hadir`; },
  form(c) {
    const d = c.d; d.baris ||= [];
    const x = () => hitungJurnal(d);
    const kelasOpsi = [["", "–"], ...c.app.kelas.map((k) => [k.nama, k.nama])];
    const daftarMateri = h("datalist", { id: "materi-jurnal" });
    c.related("pemetaan", { semester: null, kelas: null }).then((p) => { for (const b of p?.data?.baris || []) if (b.materi) daftarMateri.append(h("option", { value: b.materi })); });
    const bulanEl = h("input", { type: "month" });
    bind(c, d, "bulan", bulanEl);
    bulanEl.addEventListener("change", () => c.rerender());
    return [
      daftarMateri,
      bagian("Bulan laporan", isian("Bulan", bulanEl, "Judul dokumen mengikuti bulan ini")),
      bagian("Catatan mengajar",
        h("p.bantu", "W = JTM wajib, H = JTM hadir. Hari dan pekan terisi otomatis dari tanggal."),
        d.baris.map((r, i) => h("div.jurnal-baris",
          h("div.empat",
            isian(c.out(() => (r.tanggal ? `${namaHari(r.tanggal)}, pekan ${pekanKe(r.tanggal)}` : "Tanggal")), tanggal(c, r, "tanggal")),
            isian("Kelas", pilih(c, r, "kelas", kelasOpsi)),
            isian("JTM wajib", angka(c, r, "w")),
            isian("JTM hadir", angka(c, r, "h"))),
          h("div.dua.lebar-kiri", isian("Materi / sub materi", teks(c, r, "materi", "", { list: "materi-jurnal" })), isian("Keterangan", teks(c, r, "ket"))),
          tombolHapus(c, d.baris, i))),
        tombolTambah(c, "Tambah catatan hari ini", () => {
          const akhir = d.baris[d.baris.length - 1];
          d.baris.push({ tanggal: hariIni(), kelas: akhir?.kelas || c.kelasNama || "", w: akhir?.w || "", h: akhir?.w || "", materi: "", ket: "" });
        })),
      bagian("Rekap kehadiran",
        ringkas(c, [["Hari harus hadir", () => x().hariHarus], ["Hari hadir", () => x().hariHadir], ["Hari tidak hadir", () => x().hariHarus - x().hariHadir],
          ["JTM harus hadir", () => fmt(x().w)], ["JTM hadir", () => fmt(x().hd)], ["JTM tidak hadir", () => fmt(x().w - x().hd), "utama"]]),
        isian("Catatan", area(c, d, "catatan", "", 3))),
    ];
  },
  cetak(c) {
    const d = c.d, x = hitungJurnal(d), p = c.app.pengaturan;
    return `${kop(c, "Jurnal Guru", "(Form Laporan Bulanan Guru)")}${identitas([["Nama Guru", c.namaGuru], ["Mata Pelajaran", c.doc.mapel], ["Kelas", c.kelasLabel], ["Unit Kerja", p.nama_sekolah], ["Tahun Pelajaran/Semester", `${c.doc.tahun} / ${c.doc.semester}`], ["Bulan", jurnal.judulOtomatis(c.doc)]])}
      <table class="tabel rekap-jurnal"><thead><tr><th>Rekap Kehadiran</th><th>Hari</th><th>JTM</th></tr></thead><tbody>
      <tr>${td("Harus Hadir")}${td(x.hariHarus, "c")}${td(fmt(x.w), "c")}</tr><tr>${td("Hadir")}${td(x.hariHadir, "c")}${td(fmt(x.hd), "c")}</tr><tr>${td("Tidak Hadir")}${td(x.hariHarus - x.hariHadir, "c")}${td(fmt(x.w - x.hd), "c")}</tr></tbody></table>
      <table class="tabel"><thead><tr><th rowspan="2">Pekan Ke-</th><th rowspan="2">Hari</th><th rowspan="2">Tanggal</th><th rowspan="2">Kelas / Rombel</th><th colspan="2">Jumlah JTM</th><th rowspan="2">Materi / Sub Materi</th><th rowspan="2">Keterangan</th></tr><tr><th>W</th><th>H</th></tr></thead>
      <tbody>${x.baris.map((r) => `<tr>${td(pekanKe(r.tanggal), "c")}${td(namaHari(r.tanggal))}${td(tglPanjang(r.tanggal))}${td(r.kelas, "c")}${td(r.w, "c")}${td(r.h, "c")}${td(r.materi)}${td(r.ket)}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="3">Jumlah</th>${td(x.baris.filter((b) => b.kelas).length, "c")}${td(fmt(x.w), "c")}${td(fmt(x.hd), "c")}<td colspan="2"></td></tr></tfoot></table>
      ${d.catatan ? `<p class="baris"><b>Catatan</b> : ${multiline(d.catatan)}</p>` : ""}${ttd(c)}`;
  },
};

// =====================================================================
// 7. Supervisi (diisi pengelola/kepala sekolah untuk seorang guru)
// =====================================================================
const DOK_ADM = ["Alokasi Waktu", "Pemetaan Materi", "Modul Ajar", "Presensi Murid", "Daftar Nilai Murid (Harian, SAS/SAT, Raport)", "Jurnal Guru"];
const JENIS_ADM = ["alokasi", "pemetaan", "modul", "presensi", "nilai", "jurnal"];
const ASPEK_KBM = ["Perencanaan Kegiatan Pembelajaran", "Pemilihan dan Penggunaan Media Pembelajaran", "Keterampilan Membuka Kelas", "Kemampuan Mengajar", "Penggunaan Bahasa", "Penguasaan dan Organisasi Kelas", "Integrasi Nilai Islami", "Mengevaluasi", "Keterampilan Menutup Kelas", "Penguasaan Materi"];
function hitungSupervisi(d) {
  const kol = (d.adm?.kelas || []).map((_, j) => avg((d.adm?.nilai || []).map((r) => r?.[j])));
  const adm = avg((d.adm?.nilai || []).flat());
  const kbm = avg(d.kbm?.nilai || []);
  return { kol, adm, kbm };
}
const supervisi = {
  nama: "Supervisi",
  ket: "Penilaian administrasi dan KBM oleh kepala sekolah",
  hanyaAdmin: true,
  judulOtomatis: (doc) => `Supervisi ${tglPanjang(doc.data.tanggal)}`,
  awal: () => ({
    tanggal: hariIni(),
    adm: { kelas: Array(6).fill(""), nilai: DOK_ADM.map(() => Array(6).fill("")), ket: Array(6).fill("") },
    kbm: { tanggal: "", kelas: "", materi: "", metode: "", nilai: Array(10).fill(""), ket: Array(10).fill("") },
    temuan: [{ catatan: "", saran: "" }], catatanAdm: "", catatanKbm: "",
  }),
  ringkas: (doc) => { const x = hitungSupervisi(doc.data); return `Administrasi ${fmt(x.adm, 1) || "–"} · KBM ${fmt(x.kbm, 1) || "–"}`; },
  form(c) {
    const d = c.d;
    const x = () => hitungSupervisi(d);
    const cek = h("p.bantu", "Memeriksa dokumen guru…");
    c.dokGuru().then((list) => {
      const n = (j) => list.filter((z) => z.jenis === j && z.tahun === c.doc.tahun && (z.semester === c.doc.semester || j === "pemetaan")).length;
      cek.replaceChildren("Dokumen guru di aplikasi semester ini: ", ...JENIS_ADM.map((j, i) => h("span.lencana", { class: n(j) ? "ada" : "kosong" }, `${DOK_ADM[i].split(" (")[0]} ${n(j)}`)));
    });
    return [
      bagian("Identitas", isian("Tanggal supervisi", tanggal(c, d, "tanggal"))),
      bagian("A.1a Administrasi guru", cek,
        h("div.gulir", h("table.lembar.rapat",
          h("thead", h("tr", h("th.lekat", "Jenis dokumen"), d.adm.kelas.map((_, j) => h("th", bind(c, d.adm.kelas, j, h("input", { type: "text", placeholder: `Kelas ${j + 1}`, class: "angka lebar" })))), h("th", "Keterangan"))),
          h("tbody", DOK_ADM.map((nm, i) => h("tr", h("th.lekat", nm), d.adm.kelas.map((_, j) => h("td", bind(c, d.adm.nilai[i], j, h("input", { type: "text", inputmode: "decimal", class: "angka" })))), h("td", teks(c, d.adm.ket, i))))),
          h("tfoot", h("tr", h("th.lekat", "Rata-rata"), d.adm.kelas.map((_, j) => h("td.hitung", c.out(() => fmt(x().kol[j], 1)))), h("td"))))),
        ringkas(c, [["Rata-rata administrasi", () => fmt(x().adm, 1), "utama"], ["Predikat", () => predikat(x().adm)]]),
        isian("Catatan supervisor", area(c, d, "catatanAdm", "", 2))),
      bagian("A.2 Pengajaran / KBM",
        h("div.empat", isian("Tanggal", tanggal(c, d.kbm, "tanggal")), isian("Di kelas", teks(c, d.kbm, "kelas")), isian("Materi", teks(c, d.kbm, "materi")), isian("Metode mengajar", teks(c, d.kbm, "metode"))),
        h("div.gulir", h("table.lembar",
          h("thead", h("tr", h("th", "No"), h("th.lebar", "Uraian"), h("th", "Nilai"), h("th", "Keterangan"))),
          h("tbody", ASPEK_KBM.map((a, i) => h("tr", h("td.hitung", i + 1), h("td", a), h("td", bind(c, d.kbm.nilai, i, h("input", { type: "text", inputmode: "decimal", class: "angka" }))), h("td", teks(c, d.kbm.ket, i))))))),
        ringkas(c, [["Nilai rata-rata KBM", () => fmt(x().kbm, 1), "utama"], ["Predikat", () => predikat(x().kbm)]]),
        isian("Catatan supervisor", area(c, d, "catatanKbm", "", 2))),
      bagian("B. Temuan dan tindak lanjut",
        d.temuan.map((t, i) => h("div.dua.temuan", isian(`Temuan ${i + 1}`, area(c, t, "catatan", "", 2)), isian("Saran / tindak lanjut", area(c, t, "saran", "", 2)), tombolHapus(c, d.temuan, i))),
        tombolTambah(c, "Tambah temuan", () => d.temuan.push({ catatan: "", saran: "" }))),
      h("p.bantu", "Keterangan nilai: 90–99 Sangat Baik, 80–89 Baik, 70–79 Cukup, di bawah 70 Kurang."),
    ];
  },
  cetak(c) {
    const d = c.d, x = hitungSupervisi(d), p = c.app.pengaturan;
    const kepsek = ["", "Supervisor,", p.kepala_sekolah];
    const head = (aspek, ekstra = []) => identitas([["Nama Sekolah", p.nama_sekolah], ["Nama Guru", c.namaGuru], ["Aspek", aspek], ["Mata Pelajaran", c.doc.mapel], ["Semester", c.doc.semester], ["Tahun Pelajaran", c.doc.tahun], ...ekstra]);
    const ketNilai = `<p class="kecil">Keterangan nilai: 90–99 = Sangat Baik, 80–89 = Baik, 70–79 = Cukup, &lt;70 = Kurang</p>`;
    const temuan = `<h2>Catatan Kepala Sekolah</h2><table class="tabel"><thead><tr><th>No</th><th>Temuan / Catatan</th><th>Saran / Tindak Lanjut</th></tr></thead>
      <tbody>${(d.temuan || []).map((t, i) => `<tr>${td(i + 1, "c")}<td>${multiline(t.catatan)}</td><td>${multiline(t.saran)}</td></tr>`).join("")}</tbody></table>`;
    return `${kop(c, "Penilaian Kinerja Guru", "Form A.1a · Administrasi Guru")}${head("Administrasi Guru", [["Tanggal Supervisi", tglPanjang(d.tanggal)]])}
      <table class="tabel"><thead><tr><th rowspan="2">No</th><th rowspan="2">Jenis Dokumen</th><th colspan="6">Kelas / Nilai</th><th rowspan="2">Keterangan</th></tr>
      <tr>${d.adm.kelas.map((k) => `<th>${esc(k)}</th>`).join("")}</tr></thead>
      <tbody>${DOK_ADM.map((nm, i) => `<tr>${td(i + 1, "c")}${td(nm)}${d.adm.nilai[i].map((v) => td(v, "c")).join("")}${td(d.adm.ket[i])}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="2">Rata-rata</th>${x.kol.map((v) => td(fmt(v, 1), "c")).join("")}<td></td></tr><tr><th colspan="2">Jumlah Rata-rata</th><td colspan="6" class="c">${fmt(x.adm, 1)} (${predikat(x.adm)})</td><td></td></tr></tfoot></table>
      ${ketNilai}${d.catatanAdm ? `<p class="baris"><b>Catatan Supervisor</b> : ${multiline(d.catatanAdm)}</p>` : ""}${ttd(c, ["", "Guru,", c.namaGuru], kepsek)}
      <div class="halaman-baru"></div>${kop(c, "Penilaian Kinerja Guru", "Form A.2 · Pengajaran / KBM")}${head("Pengajaran / KBM", [["Praktik di Kelas / Materi", `${d.kbm.kelas || "…"} / ${d.kbm.materi || "…"}`], ["Tanggal", tglPanjang(d.kbm.tanggal)], ["Metode", d.kbm.metode]])}
      <table class="tabel"><thead><tr><th>No</th><th>Uraian</th><th>Nilai</th><th>Keterangan</th></tr></thead>
      <tbody>${ASPEK_KBM.map((a, i) => `<tr>${td(i + 1, "c")}${td(a)}${td(d.kbm.nilai[i], "c")}${td(d.kbm.ket[i])}</tr>`).join("")}</tbody>
      <tfoot><tr><th colspan="2">Nilai Rata-rata</th><td class="c">${fmt(x.kbm, 1)}</td>${td(predikat(x.kbm))}</tr></tfoot></table>
      ${ketNilai}${d.catatanKbm ? `<p class="baris"><b>Catatan Supervisor</b> : ${multiline(d.catatanKbm)}</p>` : ""}
      ${temuan}${ttd(c, ["", "Guru,", c.namaGuru], kepsek)}`;
  },
};

export const JENIS = { alokasi, pemetaan, modul, presensi, nilai, jurnal, supervisi };
export const URUTAN = ["alokasi", "pemetaan", "modul", "presensi", "nilai", "jurnal"];
