// Alat bantu umum: DOM, angka, tanggal, API.
export const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? "http://127.0.0.1:8787/api"
  : "https://buku-guru.zainun.workers.dev/api";

export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// h("div.kelas", {attr}, anak...) -> elemen DOM
export function h(tag, attrs, ...kids) {
  const [namaId, ...kelas] = tag.split(".");
  const [nama, id] = namaId.split("#");
  const el = document.createElement(nama || "div");
  if (id) el.id = id;
  if (kelas.length) el.className = kelas.join(" ");
  if (attrs && (typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className += (el.className ? " " : "") + v;
    else if (k === "html") el.innerHTML = v;
    else if (k in el && k !== "list" && k !== "type") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}

// Angka: kosong tetap kosong (seperti sel Excel kosong yang dilewati AVERAGE).
export const num = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);
export const sum = (a) => a.map(num).filter((x) => x != null).reduce((s, x) => s + x, 0);
export function avg(a) {
  const x = a.map(num).filter((v) => v != null);
  return x.length ? x.reduce((s, v) => s + v, 0) / x.length : null;
}
export const fmt = (v, d = 2) => (v == null || !isFinite(v) ? "" : (+v.toFixed(d)).toLocaleString("id-ID"));

// ---------- tanggal ----------
export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const HARI = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const tglPanjang = (t) => {
  if (!t) return "";
  const d = new Date(t + "T00:00:00");
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};
export const tglPendek = (t) => {
  if (!t) return "";
  const d = new Date(t + "T00:00:00");
  return `${d.getDate()}/${d.getMonth() + 1}`;
};
export const namaHari = (t) => (t ? HARI[new Date(t + "T00:00:00").getDay()] : "");

// Bulan-bulan satu semester. Ganjil = Juli–Desember tahun pertama, Genap = Januari–Juni tahun kedua.
export function bulanSemester(tahunPelajaran, semester) {
  const m = String(tahunPelajaran || "").match(/(\d{4})\D+(\d{4})/);
  const th1 = m ? +m[1] : new Date().getFullYear();
  const th2 = m ? +m[2] : th1 + 1;
  const awal = semester === "Genap" ? 0 : 6;
  const tahun = semester === "Genap" ? th2 : th1;
  return Array.from({ length: 6 }, (_, i) => {
    const b = awal + i;
    const hari = new Date(tahun, b + 1, 0).getDate();
    let ahad = 0;
    for (let d = 1; d <= hari; d++) if (new Date(tahun, b, d).getDay() === 0) ahad++;
    return { kunci: `${tahun}-${String(b + 1).padStart(2, "0")}`, nama: BULAN[b], tahun, hari, ahad };
  });
}

// ---------- penyimpanan lokal & API ----------
export function simpanLokal(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }
export function bacaLokal(k) { try { return localStorage.getItem(k); } catch { return null; } }

export const sesi = { token: bacaLokal("bg_token"), saatKeluar: null };
export async function api(path, opt = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      ...opt,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (sesi.token || "") },
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
  } catch {
    throw new Error("Tidak tersambung ke internet. Periksa sinyal lalu coba lagi.");
  }
  if (res.status === 401 && path !== "/login") { sesi.saatKeluar?.(); throw new Error("Sesi berakhir, silakan masuk lagi"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || "Gagal memuat"); e.status = res.status; throw e; }
  return data;
}

export function toast(pesan) {
  const t = $("#toast");
  t.textContent = pesan;
  t.classList.add("tampil");
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove("tampil"), 2800);
}
