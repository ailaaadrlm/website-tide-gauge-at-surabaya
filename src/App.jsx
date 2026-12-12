import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Waves, Activity, ArrowUpCircle, ArrowDownCircle, Radio, Clock, Database, Calendar } from 'lucide-react';
import BannerPeringatan from './BannerPeringatan';
import GrafikPasut from './GrafikPasut';
import TabelHistori from './TabelHistori';
import KalenderRentang from './KalenderRentang';
import './App.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const HARI_MS = 24 * 60 * 60 * 1000;
const SEPULUH_MENIT_MS = 10 * 60 * 1000;
const formatUTC = (ms) => {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
};
const toDateUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
const formatDDMMYYYY = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const awal3HariUTC = () => {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 2);
};
const inputTgl = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 8px', borderRadius: 4, border: '1px solid #64748b', background: '#fff', color: '#0f172a', fontSize: '0.88rem', cursor: 'pointer' };

export default function App() {
  const [nowUtc, setNowUtc] = useState(() => Date.now());
  const [obsData, setObsData] = useState([]);
  const [dbStatus, setDbStatus] = useState('Menghubungkan Supabase...');
  const [batasSiaga, setBatasSiaga] = useState(2.5);
  const [batasBahaya, setBatasBahaya] = useState(3.2);
  const [tglGrafik, setTglGrafik] = useState(() => toDateUTC(Date.now()));
  const [tglMulai, setTglMulai] = useState(() => toDateUTC(Date.now() - 2 * HARI_MS));
  const [tglAkhir, setTglAkhir] = useState(() => toDateUTC(Date.now()));
  const [kalAktif, setKalAktif] = useState(null);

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

  const grafik24Jam = useMemo(() => {
    const startMs = Date.parse(`${tglGrafik}T00:00:00.000Z`);
    const slotMap = new Map();
    for (const d of obsData) {
      const slot = Math.round(d.timestamp / SEPULUH_MENIT_MS) * SEPULUH_MENIT_MS;
      if (slot >= startMs && slot < startMs + HARI_MS) slotMap.set(slot, d.observasi);
    }
    const hasil = [];
    for (let t = startMs; t <= startMs + HARI_MS; t += SEPULUH_MENIT_MS) {
      hasil.push({ labelWaktu: formatUTC(t), observasi: slotMap.has(t) ? slotMap.get(t) : null });
    }
    return hasil;
  }, [obsData, tglGrafik]);

  const dataTglGrafik = useMemo(() => obsData.filter((d) => d.timestamp >= Date.parse(`${tglGrafik}T00:00:00.000Z`) && d.timestamp <= Date.parse(`${tglGrafik}T23:59:59.999Z`)), [obsData, tglGrafik]);
  const filteredObs = useMemo(() => obsData.filter((d) => d.timestamp >= Date.parse(`${tglMulai}T00:00:00.000Z`) && d.timestamp <= Date.parse(`${tglAkhir}T23:59:59.999Z`)), [obsData, tglMulai, tglAkhir]);
  const tanggalAdaData = useMemo(() => new Set(obsData.map((d) => toDateUTC(d.timestamp))), [obsData]);

  const latestObs = obsData.at(-1) ?? null;
  const prevObs = obsData.length > 1 ? obsData.at(-2) : null;
  const selisih = latestObs && prevObs ? latestObs.observasi - prevObs.observasi : null;
  const trend = selisih === null ? 'Menunggu Data' : Math.abs(selisih) < 0.01 ? 'Stabil —' : selisih > 0 ? 'Naik ▲' : 'Turun ▼';
  const maxObs = dataTglGrafik.length ? Math.max(...dataTglGrafik.map((d) => d.observasi)) : null;
  const minObs = dataTglGrafik.length ? Math.min(...dataTglGrafik.map((d) => d.observasi)) : null;

  return (
    <div>
      <header className="top-bar"><div className="top-bar-inner">
        <div className="header-title">
          <h1><Waves size={26} /> Stasiun Pasang Surut Tanjung Perak</h1>
          <p>Sistem Pemantauan Tinggi Muka Air Real-Time (UTC)</p>
        </div>
        <div className="badge-group">
          <span className="badge"><Database size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />{dbStatus}</span>
          <span className="badge"><Clock size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />{new Date(nowUtc).toUTCString().replace('GMT', 'UTC')}</span>
        </div>
      </div></header>

      <main className="container">
        <BannerPeringatan tinggiAir={latestObs ? latestObs.observasi : null} batasSiaga={batasSiaga} batasBahaya={batasBahaya} setBatasSiaga={setBatasSiaga} setBatasBahaya={setBatasBahaya} />
        <div className="grid-cards">
          <div className="card"><div className="card-label"><Activity size={15} color="#0284c7" /> Tinggi Muka Air Terkini</div><div className="card-value">{latestObs ? `${latestObs.observasi.toFixed(3)} m` : '--'}</div><div className="card-sub">{latestObs ? `Update: ${formatUTC(latestObs.timestamp)} UTC` : 'Menunggu kiriman alat'}</div></div>
          <div className="card"><div className="card-label"><Radio size={15} color="#059669" /> Status Pergerakan Air</div><div className="card-value" style={{ fontSize: '1.4rem', marginTop: 4 }}>{trend}</div><div className="card-sub">Interval Sensor JSN-SR04T: 10 Menit</div></div>
          <div className="card"><div className="card-label"><ArrowUpCircle size={15} color="#d97706" /> Pasang Tertinggi (24 Jam)</div><div className="card-value">{maxObs !== null ? `${maxObs.toFixed(3)} m` : '--'}</div><div className="card-sub">{tglGrafik} UTC</div></div>
          <div className="card"><div className="card-label"><ArrowDownCircle size={15} color="#7c3aed" /> Surut Terendah (24 Jam)</div><div className="card-value">{minObs !== null ? `${minObs.toFixed(3)} m` : '--'}</div><div className="card-sub">{tglGrafik} UTC</div></div>
        </div>

        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9rem' }}>Tanggal Grafik 24 Jam (UTC):</strong>
            <button type="button" style={inputTgl} onClick={() => setKalAktif((v) => (v === 'grafik' ? null : 'grafik'))}>
              <span>{formatDDMMYYYY(tglGrafik)}</span><Calendar size={15} />
            </button>
          </div>
          <div style={{ marginTop: 6, fontSize: '0.8rem', color: '#64748b' }}>Data tiap 10 menit</div>
          {kalAktif === 'grafik' && <div style={{ marginTop: 12 }}><KalenderRentang minTanggal={minTanggal} maxTanggal={maxTanggal} tanggalAdaData={tanggalAdaData} tglMulai={tglGrafik} tglAkhir={tglGrafik} onChangeRentang={(_, akhir) => { setTglGrafik(akhir); setKalAktif(null); }} /></div>}
        </div>

        <GrafikPasut obsOnlyData={grafik24Jam} batasSiaga={batasSiaga} batasBahaya={batasBahaya} />

        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9rem' }}>Lihat/download data:</strong>
            <span style={{ fontSize: '0.85rem' }}>Dari:{' '}
              <button type="button" style={inputTgl} onClick={() => setKalAktif((v) => (v === 'dari' ? null : 'dari'))}>
                <span>{formatDDMMYYYY(tglMulai)}</span><Calendar size={15} />
              </button>
            </span>
            <span style={{ fontSize: '0.85rem' }}>Sampai:{' '}
              <button type="button" style={inputTgl} onClick={() => setKalAktif((v) => (v === 'sampai' ? null : 'sampai'))}>
                <span>{formatDDMMYYYY(tglAkhir)}</span><Calendar size={15} />
              </button>
            </span>
          </div>
          {kalAktif === 'dari' && <div style={{ marginTop: 12 }}><KalenderRentang minTanggal={minTanggal} maxTanggal={maxTanggal} tanggalAdaData={tanggalAdaData} tglMulai={tglMulai} tglAkhir={tglMulai} onChangeRentang={(_, d) => { setTglMulai(d); if (d > tglAkhir) setTglAkhir(d); setKalAktif(null); }} /></div>}
          {kalAktif === 'sampai' && <div style={{ marginTop: 12 }}><KalenderRentang minTanggal={minTanggal} maxTanggal={maxTanggal} tanggalAdaData={tanggalAdaData} tglMulai={tglAkhir} tglAkhir={tglAkhir} onChangeRentang={(_, d) => { setTglAkhir(d); if (d < tglMulai) setTglMulai(d); setKalAktif(null); }} /></div>}
        </div>

        <TabelHistori data={filteredObs} />
      </main>
    </div>
  );
}
