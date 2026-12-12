import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Waves, Activity, ArrowUpCircle, ArrowDownCircle, Radio, Clock, Database } from 'lucide-react';
import BannerPeringatan from './BannerPeringatan';
import GrafikPasut from './GrafikPasut';
import TabelHistori from './TabelHistori';
import './App.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const HARI_MS = 24 * 60 * 60 * 1000;

function formatUTC(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function toInputDateUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function awalTigaHariUTC() {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 2);
}

export default function App() {
  const [nowUtc, setNowUtc] = useState(() => Date.now());
  const [obsData, setObsData] = useState([]);
  const [dbStatus, setDbStatus] = useState('Menghubungkan Supabase...');
  const [batasSiaga, setBatasSiaga] = useState(2.5);
  const [batasBahaya, setBatasBahaya] = useState(3.2);
  const [tglMulai, setTglMulai] = useState(() => toInputDateUTC(Date.now() - 2 * HARI_MS));
  const [tglAkhir, setTglAkhir] = useState(() => toInputDateUTC(Date.now()));

  const minTanggal = toInputDateUTC(nowUtc - 2 * HARI_MS);
  const maxTanggal = toInputDateUTC(nowUtc);

  useEffect(() => {
    const timer = setInterval(() => setNowUtc(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setTglMulai((prev) => (prev < minTanggal ? minTanggal : prev > maxTanggal ? maxTanggal : prev));
    setTglAkhir((prev) => (prev < minTanggal ? maxTanggal : prev > maxTanggal ? maxTanggal : prev));
  }, [minTanggal, maxTanggal]);

  useEffect(() => {
    if (!supabase) {
      setDbStatus('Kunci .env belum terbaca');
      return;
    }

    const filterTigaHari = (list) => {
      const batas = awalTigaHariUTC();
      return list.filter((item) => item.timestamp >= batas);
    };

    async function fetchInitialData() {
      const sejakIso = new Date(awalTigaHariUTC()).toISOString();
      const { data, error } = await supabase
        .from('data_pasut')
        .select('*')
        .gte('waktu_utc', sejakIso)
        .order('waktu_utc', { ascending: true })
        .limit(600);

      if (error) {
        setDbStatus(`Error DB: ${error.message}`);
      } else {
        setDbStatus('Supabase Realtime Aktif');
        setObsData(
          data.map((row) => ({
            timestamp: new Date(row.waktu_utc).getTime(),
            waktu_utc: row.waktu_utc,
            observasi: Number(row.tinggi_air),
            sumber: row.sumber || 'kalimas_sim800l'
          }))
        );
      }
    }

    fetchInitialData();

    const channel = supabase
      .channel('pasut-kalimas-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'data_pasut' }, (payload) => {
        const newRow = payload.new;
        setObsData((prev) =>
          filterTigaHari([
            ...prev,
            {
              timestamp: new Date(newRow.waktu_utc).getTime(),
              waktu_utc: newRow.waktu_utc,
              observasi: Number(newRow.tinggi_air),
              sumber: newRow.sumber || 'kalimas_sim800l'
            }
          ])
        );
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  const daftarTigaHari = useMemo(() => {
    return [2, 1, 0].map((mundur) => {
      const tgl = toInputDateUTC(nowUtc - mundur * HARI_MS);
      const jumlah = obsData.filter((d) => toInputDateUTC(d.timestamp) === tgl).length;
      return { tgl, jumlah };
    });
  }, [obsData, nowUtc]);

  const filteredObs = useMemo(() => {
    const startMs = Date.parse(`${tglMulai}T00:00:00.000Z`);
    const endMs = Date.parse(`${tglAkhir}T23:59:59.999Z`);
    return obsData.filter((d) => d.timestamp >= startMs && d.timestamp <= endMs);
  }, [obsData, tglMulai, tglAkhir]);

  const obsOnlyData = useMemo(() => {
    const stepMs = 10 * 60 * 1000;
    const uniqueMap = new Map();
    for (const d of filteredObs) {
      const slot = Math.round(d.timestamp / stepMs) * stepMs;
      uniqueMap.set(slot, d.observasi);
    }
    return Array.from(uniqueMap.entries())
      .sort((a, b) => a.at(0) - b.at(0))
      .map(([ts, val]) => ({
        labelWaktu: formatUTC(ts),
        observasi: val
      }));
  }, [filteredObs]);

  const latestObs = filteredObs.length > 0 ? filteredObs.at(-1) : null;
  const prevObs = filteredObs.length > 1 ? filteredObs.at(-2) : null;
  const trend = latestObs && prevObs
    ? latestObs.observasi > prevObs.observasi ? 'Pasang (Naik) ▲' : 'Surut (Turun) ▼'
    : 'Menunggu Data';

  const maxObs = filteredObs.length > 0 ? Math.max(...filteredObs.map((d) => d.observasi)) : null;
  const minObs = filteredObs.length > 0 ? Math.min(...filteredObs.map((d) => d.observasi)) : null;

  return (
    <div>
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="header-title">
            <h1><Waves size={26} /> Stasiun Pasang Surut Surabaya — Muara Sungai Kalimas</h1>
            <p>Syahbandar Tanjung Perak • Sistem Pemantauan Tinggi Muka Air Real-Time (UTC)</p>
          </div>
          <div className="badge-group">
            <span className="badge"><Database size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />{dbStatus}</span>
            <span className="badge"><Clock size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />{new Date(nowUtc).toUTCString().replace('GMT', 'UTC')}</span>
          </div>
        </div>
      </header>

      <main className="container">
        <BannerPeringatan
          tinggiAir={latestObs ? latestObs.observasi : null}
          batasSiaga={batasSiaga}
          batasBahaya={batasBahaya}
          setBatasSiaga={setBatasSiaga}
          setBatasBahaya={setBatasBahaya}
        />

        <div className="card" style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <strong style={{ fontSize: '0.9rem' }}>Rentang Data UTC (3 hari kalender):</strong>
          <label style={{ fontSize: '0.85rem' }}>
            Dari:{' '}
            <input
              type="date"
              value={tglMulai}
              min={minTanggal}
              max={tglAkhir}
              onChange={(e) => setTglMulai(e.target.value)}
            />
          </label>
          <label style={{ fontSize: '0.85rem' }}>
            Sampai:{' '}
            <input
              type="date"
              value={tglAkhir}
              min={tglMulai}
              max={maxTanggal}
              onChange={(e) => setTglAkhir(e.target.value)}
            />
          </label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {daftarTigaHari.map(({ tgl, jumlah }) => (
              <button
                key={tgl}
                type="button"
                onClick={() => {
                  setTglMulai(tgl);
                  setTglAkhir(tgl);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: '1px solid #cbd5e1',
                  background: jumlah > 0 ? '#ecfdf5' : '#f8fafc',
                  color: jumlah > 0 ? '#065f46' : '#64748b',
                  fontSize: '0.8rem',
                  cursor: 'pointer'
                }}
              >
                {jumlah > 0 ? '●' : '○'} {tgl} ({jumlah})
              </button>
            ))}
          </div>
        </div>

        <div className="grid-cards">
          <div className="card">
            <div className="card-label"><Activity size={15} color="#0284c7" /> Tinggi Muka Air Terkini</div>
            <div className="card-value">{latestObs ? `${latestObs.observasi.toFixed(3)} m` : '--'}</div>
            <div className="card-sub">{latestObs ? `Update: ${formatUTC(latestObs.timestamp)} UTC` : 'Menunggu kiriman alat'}</div>
          </div>
          <div className="card">
            <div className="card-label"><Radio size={15} color="#059669" /> Status Pergerakan Air</div>
            <div className="card-value" style={{ fontSize: '1.4rem', marginTop: 4 }}>{trend}</div>
            <div className="card-sub">Interval Sensor JSN-SR04T: 10 Menit</div>
          </div>
          <div className="card">
            <div className="card-label"><ArrowUpCircle size={15} color="#d97706" /> Pasang Tertinggi (Rentang)</div>
            <div className="card-value">{maxObs !== null ? `${maxObs.toFixed(3)} m` : '--'}</div>
            <div className="card-sub">Nilai maksimum rentang dipilih</div>
          </div>
          <div className="card">
            <div className="card-label"><ArrowDownCircle size={15} color="#7c3aed" /> Surut Terendah (Rentang)</div>
            <div className="card-value">{minObs !== null ? `${minObs.toFixed(3)} m` : '--'}</div>
            <div className="card-sub">Nilai minimum rentang dipilih</div>
          </div>
        </div>

        <GrafikPasut obsOnlyData={obsOnlyData} batasSiaga={batasSiaga} batasBahaya={batasBahaya} />
        <TabelHistori data={filteredObs} />
      </main>
    </div>
  );
}
