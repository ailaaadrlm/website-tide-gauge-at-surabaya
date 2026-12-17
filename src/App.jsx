import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Waves, Activity, ArrowUpCircle, ArrowDownCircle, Radio, Clock, Database, Calendar } from 'lucide-react';
import BannerPeringatan from './BannerPeringatan';
import GrafikPasut from './GrafikPasut';
import TabelHistori from './TabelHistori';
import KalenderRentang from './KalenderRentang';
import KontrolTabel from './KontrolTabel';
import './App.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const BATAS_SIAGA = 2.45;
const BATAS_BAHAYA = 2.58;
const HARI_MS = 24 * 60 * 60 * 1000;
const JAM_MS = 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');
const formatUTC = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
const toDateUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
const fmtTgl = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const awal3HariUTC = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 2);
};
const inputTgl = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 8px', borderRadius: 4, border: '1px solid #64748b', background: '#fff', color: '#0f172a', fontSize: '0.88rem', cursor: 'pointer' };

export default function App() {
  const [nowUtc, setNowUtc] = useState(() => Date.now());
  const [obsData, setObsData] = useState([]);
  const [dbStatus, setDbStatus] = useState('Menghubungkan Supabase...');
  const [tglGrafik, setTglGrafik] = useState(() => toDateUTC(Date.now()));
  const [tglMulai, setTglMulai] = useState(() => toDateUTC(Date.now() - 2 * HARI_MS));
  const [tglAkhir, setTglAkhir] = useState(() => toDateUTC(Date.now()));
  const [bukaKalGrafik, setBukaKalGrafik] = useState(false);

  const minTanggal = toDateUTC(nowUtc - 2 * HARI_MS);
  const maxTanggal = toDateUTC(nowUtc);

  useEffect(() => {
    const t = setInterval(() => setNowUtc(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setTglGrafik((p) => (p < minTanggal ? minTanggal : p > maxTanggal ? maxTanggal : p));
    setTglMulai((p) => (p < minTanggal ? minTanggal : p > maxTanggal ? maxTanggal : p));
    setTglAkhir((p) => (p < minTanggal ? maxTanggal : p > maxTanggal ? maxTanggal : p));
  }, [minTanggal, maxTanggal]);

  useEffect(() => {
    if (!supabase) { setDbStatus('Kunci .env belum terbaca'); return; }
    const mapRow = (r) => ({ timestamp: new Date(r.waktu_utc).getTime(), waktu_utc: r.waktu_utc, observasi: Number(r.tinggi_air) });
    supabase.from('data_pasut').select('*').gte('waktu_utc', new Date(awal3HariUTC()).toISOString()).order('waktu_utc', { ascending: true }).limit(600).then(({ data, error }) => {
      if (error) setDbStatus(`Error DB: ${error.message}`);
      else { setDbStatus('Supabase Realtime Aktif'); setObsData(data.map(mapRow)); }
    });
    const ch = supabase.channel('pasut-kalimas-live').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'data_pasut' }, ({ new: r }) => {
      setObsData((prev) => [...prev, mapRow(r)].filter((i) => i.timestamp >= awal3HariUTC()));
    }).subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  const isHariIni = tglGrafik === maxTanggal;
  const endGrafikMs = isHariIni ? nowUtc : Date.parse(`${tglGrafik}T00:00:00.000Z`) + HARI_MS;
  const startGrafikMs = endGrafikMs - HARI_MS;

  const data24Jam = useMemo(
    () => obsData.filter((d) => d.timestamp >= startGrafikMs && d.timestamp <= endGrafikMs).sort((a, b) => a.timestamp - b.timestamp),
    [obsData, startGrafikMs, endGrafikMs]
  );

  const grafik24Jam = useMemo(() => {
    const hasil = [];
    const batasPutusMs = 20 * 60 * 1000;
    for (let i = 0; i < data24Jam.length; i++) {
      const d = data24Jam[i];
      if (i > 0 && d.timestamp - data24Jam[i - 1].timestamp > batasPutusMs) {
        const midMs = data24Jam[i - 1].timestamp + 1000;
        hasil.push({
          x: (midMs - startGrafikMs) / JAM_MS,
          labelWaktu: formatUTC(midMs),
          observasi: null
        });
      }
      hasil.push({
        x: (d.timestamp - startGrafikMs) / JAM_MS,
        labelWaktu: formatUTC(d.timestamp),
        observasi: d.observasi
      });
    }
    return hasil;
  }, [data24Jam, startGrafikMs]);

  const filteredObs = useMemo(() => obsData.filter((d) => d.timestamp >= Date.parse(`${tglMulai}T00:00:00.000Z`) && d.timestamp <= Date.parse(`${tglAkhir}T23:59:59.999Z`)), [obsData, tglMulai, tglAkhir]);
  const tanggalAdaData = useMemo(() => new Set(obsData.map((d) => toDateUTC(d.timestamp))), [obsData]);

  const latestObs = obsData.at(-1) ?? null;
  const prevObs = obsData.length > 1 ? obsData.at(-2) : null;
  const selisih = latestObs && prevObs ? latestObs.observasi - prevObs.observasi : null;
  const trend = selisih === null ? 'Menunggu Data' : Math.abs(selisih) < 0.01 ? 'Stabil —' : selisih > 0 ? 'Naik ▲' : 'Turun ▼';
  const maxObs = data24Jam.length ? Math.max(...data24Jam.map((d) => d.observasi)) : null;
  const minObs = data24Jam.length ? Math.min(...data24Jam.map((d) => d.observasi)) : null;

  const menitSejakTerakhir = latestObs ? Math.max(0, Math.floor((nowUtc - latestObs.timestamp) / 60000)) : null;
  const statusAlat =
    menitSejakTerakhir === null
      ? { teks: 'Alat: Menunggu Data', warna: '#64748b', bg: '#f1f5f9' }
      : menitSejakTerakhir <= 15
      ? { teks: `Alat: Hidup (${menitSejakTerakhir} mnt lalu)`, warna: '#166534', bg: '#dcfce7' }
      : menitSejakTerakhir <= 25
      ? { teks: `Alat: Terlambat (${menitSejakTerakhir} mnt lalu)`, warna: '#92400e', bg: '#fef3c7' }
      : { teks: `Alat: Mati / Offline (${menitSejakTerakhir} mnt lalu)`, warna: '#991b1b', bg: '#fee2e2' };

  return (
    <main>
      <header className="top-bar"><section className="top-bar-inner">
        <article className="header-title">
          <h1><Waves size={26} /> Stasiun Pasang Surut Tanjung Perak</h1>
          <p>Sistem Pemantauan Tinggi Muka Air Real-Time (UTC)</p>
        </article>
        <aside className="badge-group">
          <span className="badge" style={{ backgroundColor: statusAlat.bg, color: statusAlat.warna, fontWeight: 700 }}>{statusAlat.teks}</span>
          <span className="badge"><Database size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />{dbStatus}</span>
          <span className="badge"><Clock size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />{new Date(nowUtc).toUTCString().replace('GMT', 'UTC')}</span>
        </aside>
      </section></header>

      <section className="container">
        <BannerPeringatan tinggiAir={latestObs ? latestObs.observasi : null} batasSiaga={BATAS_SIAGA} batasBahaya={BATAS_BAHAYA} />

        <section className="grid-cards">
          <article className="card"><p className="card-label"><Activity size={15} color="#0284c7" /> Tinggi Muka Air Terkini</p><p className="card-value">{latestObs ? `${latestObs.observasi.toFixed(3)} m` : '--'}</p><p className="card-sub">{latestObs ? `Update: ${formatUTC(latestObs.timestamp)} UTC` : 'Menunggu kiriman alat'}</p></article>
          <article className="card"><p className="card-label"><Radio size={15} color="#059669" /> Status Pergerakan Air</p><p className="card-value" style={{ fontSize: '1.4rem', marginTop: 4 }}>{trend}</p><p className="card-sub">Interval Sensor: 10 Menit</p></article>
          <article className="card"><p className="card-label"><ArrowUpCircle size={15} color="#d97706" /> Pasang Tertinggi (24 Jam)</p><p className="card-value">{maxObs !== null ? `${maxObs.toFixed(3)} m` : '--'}</p><p className="card-sub">{isHariIni ? '24 Jam Terakhir (UTC)' : `${fmtTgl(tglGrafik)} UTC`}</p></article>
          <article className="card"><p className="card-label"><ArrowDownCircle size={15} color="#7c3aed" /> Surut Terendah (24 Jam)</p><p className="card-value">{minObs !== null ? `${minObs.toFixed(3)} m` : '--'}</p><p className="card-sub">{isHariIni ? '24 Jam Terakhir (UTC)' : `${fmtTgl(tglGrafik)} UTC`}</p></article>
        </section>

        <section className="card" style={{ marginBottom: 12 }}>
          <p style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', margin: 0 }}>
            <strong style={{ fontSize: '0.9rem' }}>Tanggal Grafik 24 Jam (UTC):</strong>
            <button type="button" style={inputTgl} onClick={() => setBukaKalGrafik((v) => !v)}><span>{fmtTgl(tglGrafik)}</span><Calendar size={15} /></button>
          </p>
          {bukaKalGrafik && (
            <p style={{ marginTop: 12, marginBottom: 0 }}>
              <KalenderRentang minTanggal={minTanggal} maxTanggal={maxTanggal} tanggalAdaData={tanggalAdaData} tglMulai={tglGrafik} tglAkhir={tglGrafik} onChangeRentang={(_, d) => { setTglGrafik(d); setBukaKalGrafik(false); }} />
            </p>
          )}
        </section>

        <GrafikPasut obsOnlyData={grafik24Jam} startMs={startGrafikMs} batasSiaga={BATAS_SIAGA} batasBahaya={BATAS_BAHAYA} />

        <KontrolTabel
          minTanggal={minTanggal}
          maxTanggal={maxTanggal}
          tanggalAdaData={tanggalAdaData}
          tglMulai={tglMulai}
          tglAkhir={tglAkhir}
          setTglMulai={setTglMulai}
          setTglAkhir={setTglAkhir}
        />

        <TabelHistori data={filteredObs} />
      </section>
    </main>
  );
}
