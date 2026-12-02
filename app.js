// Buku Guru As-Salimiyah: tampilan web tanpa framework.
import { $, h, esc, api, sesi, toast, simpanLokal, bacaLokal, tglPanjang } from "./util.js";
import { JENIS, URUTAN } from "./dok.js";

const app = { saya: null, pengaturan: {}, kelas: [], murid: [], guru: [], dok: [] };
const isi = $("#isi");
const bersih = (kids) => kids.flat(Infinity).filter((k) => k != null && k !== false);
const tampil = (...kids) => isi.replaceChildren(...bersih(kids));
const admin = () => app.saya?.peran === "admin";
const kelasDari = (id) => app.kelas.find((k) => k.id === id);
const labelKelas = (id) => { const k = kelasDari(id); return k ? (k.fase ? `${k.nama} (Fase ${k.fase})` : k.nama) : "–"; };
const namaGuru = (id) => app.guru.find((g) => g.id === id)?.nama || "";
const judulDok = (d) => d.judul || `${d.mapel || JENIS[d.jenis].nama}`;
const waktu = (t) => { const d = new Date(String(t).replace(" ", "T") + "Z"); return isNaN(d) ? "" : d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }); };

// ---------- masuk / keluar ----------
function keluar() {
  sesi.token = null;
  simpanLokal("bg_token", null);
  $("#atas").hidden = true;
  tampilMasuk();
}
sesi.saatKeluar = keluar;

function tampilMasuk(pesan = "") {
  document.title = "Buku Guru As-Salimiyah";
  tampil(h("div.masuk",
    h("div.sampul-mini", h("img", { src: "logo-192.png", alt: "Logo Yayasan Pondok Pesantren As-Salimiyah", width: 96, height: 96 }),
      h("p.yayasan", "Yayasan Pondok Pesantren As-Salimiyah"), h("h1", "Buku Administrasi Guru")),
    h("form#form-masuk", { autocomplete: "off", onsubmit: masuk },
      h("label", { for: "kode" }, "Kode akses"),
      h("input#kode", { name: "kode", autocapitalize: "characters", spellcheck: "false", placeholder: "XXXX-XXXX", required: true }),
      h("button.btn.utama.lebar", { type: "submit" }, "Masuk"),
      h("p.pesan", { role: "alert" }, pesan),
      h("p.bantu", "Kode akses dibagikan oleh pengelola sekolah. Satu kode untuk satu guru."))));
  $("#kode").focus();
}

async function masuk(e) {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.disabled = true;
  try {
    const r = await api("/login", { method: "POST", body: { kode: $("#kode").value } });
    sesi.token = r.token;
    simpanLokal("bg_token", r.token);
    await mulai();
  } catch (err) {
    e.target.querySelector(".pesan").textContent = err.message;
    btn.disabled = false;
  }
}

async function muatAwal() {
  Object.assign(app, await api("/awal"));
  app.dok = await api("/dok");
  $("#atas").hidden = false;
  $("#nama-saya").textContent = app.saya.nama;
}

async function mulai() {
  tampil(h("p.memuat", "Memuat…"));
  try { await muatAwal(); } catch (e) { if (sesi.token) tampil(h("div.kosong", h("p", e.message), h("button.btn", { onclick: mulai }, "Coba lagi"))); return; }
  rute();
}

// ---------- rute ----------
window.addEventListener("hashchange", () => { if (sesi.token && app.saya) rute(); });
async function rute() {
  await simpanSekarang();
  document.body.classList.remove("mode-cetak");
  const [a, b] = location.hash.replace(/^#\/?/, "").split("/");
  window.scrollTo(0, 0);
  try {
    if (a === "jenis" && JENIS[b]) return halamanJenis(b);
    if (a === "dok" && b) return await halamanDok(+b);
    if (a === "cetak" && b) return await halamanCetak(+b);
    if (a === "kelas") return halamanKelas();
    if (a === "guru" && b && admin()) return await halamanGuru(+b);
    if (a === "pengelola" && admin()) return halamanPengelola();
    return beranda();
  } catch (e) {
    tampil(h("div.kosong", h("p", e.message), h("a.btn", { href: "#/" }, "Kembali ke beranda")));
  }
}
const kembali = (href = "#/", teks = "Beranda") => h("a.kembali", { href }, "‹ ", teks);

// ---------- beranda: sampul buku + daftar isi ----------
function beranda() {
  document.title = "Buku Guru As-Salimiyah";
  const p = app.pengaturan;
  const milikSaya = app.dok.filter((d) => d.guru_id === app.saya.id);
  const hitung = (j) => milikSaya.filter((d) => d.jenis === j).length;
  const supervisiSaya = milikSaya.filter((d) => d.jenis === "supervisi");
  tampil(
    h("section.sampul",
      h("img", { src: "logo-192.png", alt: "", width: 84, height: 84 }),
      h("div",
        h("p.yayasan", p.yayasan || "Yayasan Pondok Pesantren As-Salimiyah"),
        h("h1", "Buku Administrasi Guru"),
        h("p.periode", `Tahun Pelajaran ${p.tahun_pelajaran} · Semester ${p.semester}`),
        h("p.pemilik", app.saya.nama, app.saya.mapel ? ` · ${app.saya.mapel}` : ""))),
    h("nav.daftar-isi", { "aria-label": "Daftar isi" },
      h("h2", "Daftar isi"),
      h("ol", URUTAN.map((j) => h("li", h("a", { href: `#/jenis/${j}` },
        h("span.judul", JENIS[j].nama), h("span.ket", JENIS[j].ket),
        h("span.jumlah", hitung(j) ? `${hitung(j)} dokumen` : "Belum ada")))))),
    supervisiSaya.length ? h("section.blok", h("h2", "Hasil supervisi untuk saya"), daftarDok(supervisiSaya)) : null,
    admin() ? blokGuru() : null,
    h("section.blok.tautan",
      h("a.btn", { href: "#/kelas" }, "Kelas & daftar murid"),
      admin() ? h("a.btn", { href: "#/pengelola" }, "Pengaturan sekolah & akun guru") : null));
}

function blokGuru() {
  const guru = app.guru.filter((g) => g.aktif && g.peran === "guru");
  return h("section.blok", h("h2", "Guru"),
    guru.length ? h("ul.daftar-guru", guru.map((g) => {
      const n = app.dok.filter((d) => d.guru_id === g.id && d.jenis !== "supervisi").length;
      return h("li", h("a", { href: `#/guru/${g.id}` }, h("span.judul", g.nama), h("span.ket", g.mapel || "Mapel belum diisi"), h("span.jumlah", `${n} dokumen`)));
    })) : h("p.bantu", "Belum ada akun guru. Buat dari menu Pengaturan sekolah & akun guru."));
}

function daftarDok(list) {
  if (!list.length) return h("p.bantu", "Belum ada dokumen.");
  return h("ul.daftar-dok", list.map((d) => h("li", h("a", { href: `#/dok/${d.id}` },
    h("span.judul", judulDok(d)),
    h("span.ket", [JENIS[d.jenis].nama, d.mapel, d.kelas_id ? `Kelas ${labelKelas(d.kelas_id)}` : null, JENIS[d.jenis].tahunan ? d.tahun : `${d.semester} ${d.tahun}`].filter(Boolean).join(" · ")),
    h("span.jumlah", `Diubah ${waktu(d.diubah)}`)))));
}

// ---------- daftar dokumen satu jenis ----------
function halamanJenis(j) {
  const def = JENIS[j];
  document.title = def.nama;
  const list = app.dok.filter((d) => d.jenis === j && d.guru_id === app.saya.id);
  tampil(kembali(),
    h("header.kepala", h("h1", def.nama), h("p", def.ket)),
    j !== "supervisi" ? formBaru(j, app.saya.id) : null,
    h("section.blok", h("h2", "Dokumen saya"), daftarDok(list)));
}

function formBaru(j, guruId) {
  const def = JENIS[j], p = app.pengaturan;
  const g = app.guru.find((x) => x.id === guruId);
  const f = h("form.baru", { onsubmit: async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(f));
    if (def.perluKelas && !fd.kelas_id) return toast("Pilih kelas dulu");
    const doc = { jenis: j, guru_id: guruId, mapel: fd.mapel, kelas_id: fd.kelas_id ? +fd.kelas_id : null, semester: fd.semester || p.semester, tahun: fd.tahun, judul: "" };
    doc.data = def.awal(doc);
    f.querySelector("button").disabled = true;
    try {
      const r = await api("/dok", { method: "POST", body: doc });
      app.dok.unshift({ ...doc, id: r.id, diubah: r.diubah });
      location.hash = `#/dok/${r.id}`;
    } catch (err) { toast(err.message); f.querySelector("button").disabled = false; }
  } },
    h("h2", j === "supervisi" ? `Supervisi baru untuk ${g?.nama}` : `Buat ${def.nama.toLowerCase()} baru`),
    h("div.empat",
      h("label.isian", h("span.label", "Mata pelajaran"), h("input", { name: "mapel", value: g?.mapel || "", required: true })),
      h("label.isian", h("span.label", "Kelas"), app.kelas.length
        ? h("select", { name: "kelas_id" }, h("option", { value: "" }, def.perluKelas ? "Pilih kelas" : "–"), app.kelas.map((k) => h("option", { value: k.id }, labelKelas(k.id))))
        : h("a.btn", { href: "#/kelas" }, "Tambah kelas dulu")),
      def.tahunan ? null : h("label.isian", h("span.label", "Semester"), h("select", { name: "semester" }, ["Ganjil", "Genap"].map((s) => h("option", { value: s, selected: s === p.semester }, s)))),
      h("label.isian", h("span.label", "Tahun pelajaran"), h("input", { name: "tahun", value: p.tahun_pelajaran, required: true }))),
    h("button.btn.utama", { type: "submit" }, j === "supervisi" ? "Mulai supervisi" : `Buat ${def.nama.toLowerCase()}`));
  return f;
}

// ---------- penyunting dokumen ----------
const tembolok = new Map(); // id -> dokumen lengkap
let aktif = null; // { doc, timer, menyimpan }

async function ambilDok(id) {
  if (!tembolok.has(id)) tembolok.set(id, await api(`/dok/${id}`));
  return tembolok.get(id);
}

function konteks(doc, opsi = {}) {
  const def = JENIS[doc.jenis];
  const outs = [];
  const tulis = (s, f) => { let v; try { v = f(); } catch { v = ""; } s.textContent = v ?? ""; };
  const c = {
    doc, d: doc.data, app, def, ui: {},
    bisaUbah: doc.jenis === "supervisi" ? admin() : doc.guru_id === app.saya.id || admin(),
    namaGuru: namaGuru(doc.guru_id),
    // Bentuk lembar Excel: "Fase / Kelas"
    get kelasLabel() { const k = kelasDari(doc.kelas_id); return k ? (k.fase ? `${k.fase} / ${k.nama}` : k.nama) : "–"; },
    get kelasNama() { return kelasDari(doc.kelas_id)?.nama || ""; },
    // tetap = keluaran di luar isian (judul, ringkasan) yang tidak dibuang saat isian digambar ulang.
    out(f, tetap = false) { const s = h("span.out"); outs.push([s, f, tetap]); tulis(s, f); return s; },
    recalc() { for (const [s, f] of outs) tulis(s, f); },
    changed() { c.recalc(); opsi.saatUbah?.(); },
    rerender() { const t = outs.filter((o) => o[2]); outs.length = 0; outs.push(...t); opsi.saatRender?.(); },
    muridKelas: () => app.murid.filter((m) => m.kelas_id === doc.kelas_id),
    // Dokumen terkait milik guru yang sama: mapel, kelas, tahun (dan semester) sama.
    async related(jenis, { semester = doc.semester, kelas = doc.kelas_id } = {}) {
      const list = doc.guru_id === app.saya.id ? app.dok : await c.dokGuru();
      const cocok = list.filter((x) => x.jenis === jenis && x.guru_id === doc.guru_id && x.tahun === doc.tahun &&
        (x.mapel || "").toLowerCase() === (doc.mapel || "").toLowerCase() &&
        (kelas == null || x.kelas_id === kelas) && (semester == null || x.semester === semester));
      return cocok.length ? ambilDok(cocok[0].id).catch(() => null) : null;
    },
    dokGuru: () => (c._dg ||= api(`/dok?guru_id=${doc.guru_id}`)),
  };
  return c;
}

async function halamanDok(id) {
  const doc = await ambilDok(id);
  const def = JENIS[doc.jenis];
  document.title = `${def.nama} · ${judulDok(doc)}`;
  const status = h("span.status", { role: "status" }, "");
  aktif = { doc, timer: null, status };
  const formWadah = h("div.form-dok");
  const c = konteks(doc, {
    saatUbah: () => jadwalSimpan(),
    saatRender: () => gambar(),
  });
  aktif.c = c;
  function gambar() {
    const y = window.scrollY;
    formWadah.replaceChildren(...bersih(def.form(c)));
    window.scrollTo(0, y);
  }
  const milikOrangLain = doc.guru_id !== app.saya.id;
  const ident = identitasDok(c, () => { c.recalc(); jadwalSimpan(); if (doc.jenis === "alokasi" || doc.jenis === "presensi" || doc.jenis === "nilai") { c.ui = {}; gambar(); } });
  tampil(
    kembali(milikOrangLain && admin() ? `#/guru/${doc.guru_id}` : doc.jenis === "supervisi" ? "#/" : `#/jenis/${doc.jenis}`, milikOrangLain ? namaGuru(doc.guru_id) : def.nama),
    h("header.kepala.dok",
      h("div", h("p.jenis", def.nama, milikOrangLain ? ` · ${namaGuru(doc.guru_id)}` : ""), h("h1", c.out(() => judulDok(doc), true)), h("p", c.out(() => def.ringkas(doc), true))),
      h("div.aksi", status, h("a.btn.utama", { href: `#/cetak/${doc.id}` }, "Cetak / PDF"))),
    !c.bisaUbah ? h("p.catatan", "Dokumen ini hanya bisa dilihat.") : null,
    ident, formWadah,
    c.bisaUbah ? h("section.blok.bahaya", h("button.btn.hapus-dok", { type: "button", onclick: () => hapusDok(doc) }, "Hapus dokumen ini")) : null);
  gambar();
}

function identitasDok(c, ubah) {
  const doc = c.doc, def = c.def;
  const dis = !c.bisaUbah;
  const el = (tag, key, attrs, ...kids) => {
    const x = h(tag, { disabled: dis, ...attrs }, ...kids);
    x.value = doc[key] ?? "";
    x.addEventListener("change", () => { doc[key] = key === "kelas_id" ? (x.value ? +x.value : null) : x.value; ubah(); });
    return x;
  };
  return h("details.identitas", { open: false },
    h("summary", "Identitas dokumen: ", c.out(() => [doc.mapel, doc.kelas_id ? `Kelas ${labelKelas(doc.kelas_id)}` : null, def.tahunan ? doc.tahun : `${doc.semester} ${doc.tahun}`].filter(Boolean).join(" · "), true)),
    h("div.empat",
      def.judulOtomatis ? null : h("label.isian", h("span.label", "Nama dokumen (opsional)"), el("input", "judul", { placeholder: "mis. Bab 1 Thaharah" })),
      h("label.isian", h("span.label", "Mata pelajaran"), el("input", "mapel")),
      h("label.isian", h("span.label", "Kelas"), el("select", "kelas_id", {}, h("option", { value: "" }, "–"), app.kelas.map((k) => h("option", { value: k.id }, labelKelas(k.id))))),
      def.tahunan ? null : h("label.isian", h("span.label", "Semester"), el("select", "semester", {}, h("option", "Ganjil"), h("option", "Genap"))),
      h("label.isian", h("span.label", "Tahun pelajaran"), el("input", "tahun"))));
}

function jadwalSimpan() {
  if (!aktif) return;
  aktif.status.textContent = "Belum tersimpan…";
  aktif.status.className = "status tunggu";
  clearTimeout(aktif.timer);
  aktif.timer = setTimeout(simpanSekarang, 1200);
}

async function simpanSekarang() {
  const a = aktif;
  if (!a || !a.timer) return;
  clearTimeout(a.timer);
  a.timer = null;
  const doc = a.doc, def = JENIS[doc.jenis];
  if (def.judulOtomatis) doc.judul = def.judulOtomatis(doc) || doc.judul;
  a.status.textContent = "Menyimpan…";
  try {
    const r = await api(`/dok/${doc.id}`, { method: "PUT", body: { ...doc, diubah: doc.diubah } });
    doc.diubah = r.diubah;
    const ringkas = app.dok.find((x) => x.id === doc.id);
    if (ringkas) Object.assign(ringkas, { judul: doc.judul, mapel: doc.mapel, kelas_id: doc.kelas_id, semester: doc.semester, tahun: doc.tahun, diubah: r.diubah });
    a.c?.recalc();
    a.status.textContent = "Tersimpan";
    a.status.className = "status ok";
  } catch (e) {
    a.status.textContent = e.status === 409 ? "Bentrok: muat ulang" : "Gagal menyimpan";
    a.status.className = "status gagal";
    toast(e.message);
    if (e.status !== 409) { a.timer = setTimeout(simpanSekarang, 8000); }
  }
}
window.addEventListener("beforeunload", (e) => { if (aktif?.timer) { simpanSekarang(); e.preventDefault(); } });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") simpanSekarang(); });

async function hapusDok(doc) {
  if (!confirm(`Hapus ${JENIS[doc.jenis].nama.toLowerCase()} "${judulDok(doc)}"? Isinya tidak bisa dikembalikan.`)) return;
  try {
    clearTimeout(aktif?.timer); aktif = null;
    await api(`/dok/${doc.id}`, { method: "DELETE" });
    app.dok = app.dok.filter((x) => x.id !== doc.id);
    tembolok.delete(doc.id);
    toast("Dokumen dihapus");
    location.hash = doc.jenis === "supervisi" ? `#/guru/${doc.guru_id}` : `#/jenis/${doc.jenis}`;
  } catch (e) { toast(e.message); }
}

// ---------- cetak ----------
async function halamanCetak(id) {
  aktif = null;
  const doc = await ambilDok(id);
  const def = JENIS[doc.jenis];
  const c = konteks(doc);
  await def.siapCetak?.(c);
  document.title = `${def.nama} - ${c.namaGuru} - ${doc.mapel} ${c.kelasLabel}`.replace(/[/\\]/g, "-");
  document.body.classList.add("mode-cetak");
  $("#gaya-halaman").textContent = `@page { size: A4 ${def.lanskap ? "landscape" : "portrait"}; margin: 12mm; }`;
  tampil(
    h("div.alat-cetak",
      kembali(`#/dok/${id}`, "Kembali ke isian"),
      h("button.btn.utama", { type: "button", onclick: () => window.print() }, "Cetak atau simpan PDF"),
      h("p.bantu", def.lanskap ? "Lembar ini dicetak mendatar (landscape)." : "Lembar ini dicetak tegak (A4).")),
    h("article.kertas", { class: def.lanskap ? "lanskap" : "", html: def.cetak(c) }));
}

// ---------- kelas & murid ----------
function halamanKelas() {
  document.title = "Kelas & murid";
  const pilihan = +bacaLokal("bg_kelas") || app.kelas[0]?.id;
  const k = kelasDari(pilihan) || app.kelas[0];
  const murid = k ? app.murid.filter((m) => m.kelas_id === k.id) : [];
  const formKelas = h("form.baru", { onsubmit: async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try { const r = await api("/kelas", { method: "POST", body: fd }); simpanLokal("bg_kelas", r.id); await muatAwal(); toast(`Kelas ${fd.nama} ditambahkan`); halamanKelas(); } catch (err) { toast(err.message); }
  } },
    h("h2", "Tambah kelas"),
    h("div.tiga",
      h("label.isian", h("span.label", "Nama kelas"), h("input", { name: "nama", placeholder: "mis. 3A", required: true })),
      h("label.isian", h("span.label", "Fase"), h("input", { name: "fase", placeholder: "mis. B" })),
      h("div.isian", h("span.label", " "), h("button.btn", { type: "submit" }, "Tambah kelas"))));
  const tempel = h("textarea", { rows: 6, placeholder: "Satu murid per baris. Boleh ditempel dari Excel:\nNIS [tab] NISN [tab] Nama\natau cukup nama saja." });
  tampil(kembali(),
    h("header.kepala", h("h1", "Kelas & daftar murid"), h("p", "Daftar murid dipakai bersama untuk presensi dan nilai semua guru.")),
    app.kelas.length ? h("div.tab.kelas", app.kelas.map((x) => h("button", { type: "button", "aria-selected": x.id === k?.id ? "true" : "false", onclick: () => { simpanLokal("bg_kelas", x.id); halamanKelas(); } }, labelKelas(x.id)))) : h("p.bantu", "Belum ada kelas."),
    k ? h("section.blok",
      h("h2", `Murid kelas ${labelKelas(k.id)} (${murid.length})`),
      murid.length ? h("ol.daftar-murid", murid.map((m) => h("li",
        h("span.nama", m.nama), h("span.ket", [m.nis && `NIS ${m.nis}`, m.nisn && `NISN ${m.nisn}`].filter(Boolean).join(" · ")),
        h("button.btn.kecil", { type: "button", onclick: () => ubahMurid(m) }, "Ubah")))) : h("p.bantu", "Belum ada murid di kelas ini."),
      h("label.isian", h("span.label", "Tambah murid"), tempel),
      h("button.btn.utama", { type: "button", onclick: async () => {
        const baris = tempel.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => {
          const p = s.split(/\t|;/).map((x) => x.trim());
          return p.length >= 3 ? { nis: p[0], nisn: p[1], nama: p.slice(2).join(" ") } : p.length === 2 ? { nis: p[0], nama: p[1] } : { nama: p[0] };
        });
        if (!baris.length) return toast("Tulis minimal satu nama");
        try { const r = await api("/murid", { method: "POST", body: { kelas_id: k.id, murid: baris } }); await muatAwal(); toast(`${r.ditambah} murid ditambahkan`); halamanKelas(); } catch (e) { toast(e.message); }
      } }, "Simpan daftar murid"),
      admin() ? h("button.btn", { type: "button", onclick: async () => {
        const nama = prompt("Nama kelas", k.nama); if (nama == null) return;
        const fase = prompt("Fase", k.fase); if (fase == null) return;
        try { await api(`/kelas/${k.id}`, { method: "PUT", body: { nama, fase } }); await muatAwal(); halamanKelas(); } catch (e) { toast(e.message); }
      } }, "Ubah nama kelas") : null) : null,
    formKelas);
}

async function ubahMurid(m) {
  const nama = prompt("Nama murid (kosongkan untuk mengeluarkan dari kelas)", m.nama);
  if (nama == null) return;
  try {
    if (!nama.trim()) {
      if (!confirm(`Keluarkan ${m.nama} dari daftar? Presensi dan nilai lamanya tetap tersimpan.`)) return;
      await api(`/murid/${m.id}`, { method: "DELETE" });
    } else {
      const nis = prompt("NIS", m.nis); if (nis == null) return;
      const nisn = prompt("NISN", m.nisn); if (nisn == null) return;
      await api(`/murid/${m.id}`, { method: "PUT", body: { nama, nis, nisn } });
    }
    await muatAwal(); halamanKelas();
  } catch (e) { toast(e.message); }
}

// ---------- pengelola: dokumen seorang guru ----------
async function halamanGuru(id) {
  const g = app.guru.find((x) => x.id === id);
  if (!g) throw new Error("Guru tidak ditemukan");
  document.title = g.nama;
  const list = await api(`/dok?guru_id=${id}`);
  for (const d of list) if (!app.dok.some((x) => x.id === d.id)) app.dok.push(d);
  tampil(kembali(),
    h("header.kepala", h("h1", g.nama), h("p", g.mapel || "Mapel belum diisi")),
    formBaru("supervisi", id),
    h("section.blok", h("h2", "Supervisi"), daftarDok(list.filter((d) => d.jenis === "supervisi"))),
    URUTAN.map((j) => h("section.blok", h("h2", JENIS[j].nama), daftarDok(list.filter((d) => d.jenis === j)))));
}

// ---------- pengelola: pengaturan & akun ----------
function halamanPengelola() {
  document.title = "Pengaturan sekolah";
  const p = app.pengaturan;
  const medan = [["nama_sekolah", "Nama sekolah", "mis. SDIT As-Salimiyah"], ["yayasan", "Yayasan"], ["kepala_sekolah", "Nama kepala sekolah"], ["tempat", "Tempat tanda tangan"], ["tahun_pelajaran", "Tahun pelajaran", "2025/2026"]];
  const fPengaturan = h("form.baru", { onsubmit: async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try { await api("/pengaturan", { method: "PUT", body: fd }); Object.assign(app.pengaturan, fd); toast("Pengaturan disimpan"); } catch (err) { toast(err.message); }
  } },
    h("h2", "Pengaturan sekolah"),
    h("p.bantu", "Dipakai di kop dan tanda tangan semua lembar cetak."),
    h("div.dua", medan.map(([k, l, ph]) => h("label.isian", h("span.label", l), h("input", { name: k, value: p[k] || "", placeholder: ph || "" }))),
      h("label.isian", h("span.label", "Semester berjalan"), h("select", { name: "semester" }, ["Ganjil", "Genap"].map((s) => h("option", { selected: s === p.semester }, s))))),
    h("button.btn.utama", { type: "submit" }, "Simpan pengaturan"));

  const fGuru = h("form.baru", { onsubmit: async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try { const r = await api("/guru", { method: "POST", body: fd }); await muatAwal(); halamanPengelola(); tampilKode(fd.nama, r.kode); } catch (err) { toast(err.message); }
  } },
    h("h2", "Tambah akun guru"),
    h("div.tiga",
      h("label.isian", h("span.label", "Nama guru"), h("input", { name: "nama", required: true })),
      h("label.isian", h("span.label", "Mata pelajaran"), h("input", { name: "mapel" })),
      h("label.isian", h("span.label", "Peran"), h("select", { name: "peran" }, h("option", { value: "guru" }, "Guru"), h("option", { value: "admin" }, "Pengelola (bisa supervisi)")))),
    h("button.btn.utama", { type: "submit" }, "Buat akun dan kode akses"));

  tampil(kembali(),
    h("header.kepala", h("h1", "Pengaturan sekolah & akun guru")),
    fPengaturan, fGuru,
    h("section.blok", h("h2", "Akun"),
      h("ul.daftar-akun", app.guru.map((g) => h("li", { class: g.aktif ? "" : "nonaktif" },
        h("div", h("span.nama", g.nama), h("span.ket", [g.peran === "admin" ? "Pengelola" : "Guru", g.mapel, g.aktif ? null : "nonaktif"].filter(Boolean).join(" · "))),
        h("div.aksi",
          h("button.btn.kecil", { type: "button", onclick: async () => {
            const nama = prompt("Nama", g.nama); if (nama == null) return;
            const mapel = prompt("Mata pelajaran", g.mapel); if (mapel == null) return;
            try { await api(`/guru/${g.id}`, { method: "PUT", body: { nama, mapel, aktif: g.aktif } }); await muatAwal(); halamanPengelola(); } catch (e) { toast(e.message); }
          } }, "Ubah"),
          h("button.btn.kecil", { type: "button", onclick: async () => {
            if (!confirm(`Buat kode baru untuk ${g.nama}? Kode lama langsung tidak berlaku.`)) return;
            try { const r = await api(`/guru/${g.id}/kode`, { method: "POST" }); tampilKode(g.nama, r.kode); } catch (e) { toast(e.message); }
          } }, "Kode baru"),
          g.id !== app.saya.id ? h("button.btn.kecil", { type: "button", onclick: async () => {
            try { await api(`/guru/${g.id}`, { method: "PUT", body: { nama: g.nama, mapel: g.mapel, aktif: g.aktif ? 0 : 1 } }); await muatAwal(); halamanPengelola(); } catch (e) { toast(e.message); }
          } }, g.aktif ? "Nonaktifkan" : "Aktifkan") : null))))));
}

function tampilKode(nama, kode) {
  const pesan = `Assalamu'alaikum ${nama}. Kode akses Buku Guru As-Salimiyah: ${kode}\nBuka ${location.origin}${location.pathname} lalu masukkan kode ini. Mohon tidak dibagikan ke orang lain.`;
  const dlg = h("dialog.kode",
    h("h2", `Kode akses ${nama}`),
    h("p.kode-besar", kode),
    h("p.bantu", "Kode ini hanya tampil sekali. Catat atau kirim sekarang."),
    h("div.aksi",
      h("a.btn.utama", { href: `https://wa.me/?text=${encodeURIComponent(pesan)}`, target: "_blank", rel: "noopener" }, "Kirim lewat WhatsApp"),
      h("button.btn", { type: "button", onclick: () => navigator.clipboard?.writeText(kode).then(() => toast("Kode disalin")) }, "Salin kode"),
      h("button.btn", { type: "button", onclick: () => { dlg.close(); dlg.remove(); } }, "Tutup")));
  document.body.append(dlg);
  dlg.showModal();
}

// ---------- mulai ----------
$("#tombol-keluar").addEventListener("click", () => { if (confirm("Keluar dari aplikasi di perangkat ini?")) keluar(); });
if (sesi.token) mulai(); else tampilMasuk();
