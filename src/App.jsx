import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Waves, Activity, ArrowUpCircle, ArrowDownCircle, Radio, Clock, Database } from 'lucide-react';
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

  const grafik24Jam = useMemo(() => {
    const startMs = Date.parse(`${maxTanggal}T00:00:00.000Z`);
    const slotMap = new Map();

    for (const d of obsData) {
      const slot = Math.round(d.timestamp / SEPULUH_MENIT_MS) * SEPULUH_MENIT_MS;
      if (slot >= startMs && slot < startMs + HARI_MS) {
        slotMap.set(slot, d.observasi);
      }
    }

    const hasil = [];
    for (let t = startMs; t <= startMs + HARI_MS; t += SEPULUH_MENIT_MS) {
      hasil.push({
        labelWaktu: formatUTC(t),
        observasi: slotMap.has(t) ? slotMap.get(t) : null
      });
    }
    return hasil;
  }, [obsData, maxTanggal]);

  const filteredObs = useMemo(() => {
    const startMs = Date.parse(`${tglMulai}T00:00:00.000Z`);
    const endMs = Date.parse(`${tglAkhir}T23:59:59.999Z`);
    return obsData.filter((d) => d.timestamp >= startMs && d.timestamp <= endMs);
  }, [obsData, tglMulai, tglAkhir]);

  const dataHariIni = useMemo(() => {
    const startMs = Date.parse(`${maxTanggal}T00:00:00.000Z`);
    const endMs = Date.parse(`${maxTanggal}T23:59:59.999Z`);
    return obsData.filter((d) => d.timestamp >= startMs && d.timestamp <= endMs);
  }, [obsData, maxTanggal]);

  const latestObs = obsData.length > 0 ? obsData.at(-1) : null;
  const prevObs = obsData.length > 1 ? obsData.at(-2) : null;
  const trend = latestObs && prevObs
    ? latestObs.observasi > prevObs.observasi ? 'Pasang (Naik) ▲' : 'Surut (Turun) ▼'
    : 'Menunggu Data';

  const maxObs = dataHariIni.length > 0 ? Math.max(...dataHariIni.map((d) => d.observasi)) : null;
  const minObs = dataHariIni.length > 0 ? Math.min(...dataHariIni.map((d) => d.observasi)) : null;

  const tanggalAdaData = useMemo(() => {
    return new Set(obsData.map((d) => toInputDateUTC(d.timestamp)));
  }, [obsData]);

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
            <div className="card-label"><ArrowUpCircle size={15} color="#d97706" /> Pasang Tertinggi (24 Jam)</div>
            <div className="card-value">{maxObs !== null ? `${maxObs.toFixed(3)} m` : '--'}</div>
            <div className="card-sub">{maxTanggal} UTC</div>
          </div>
          <div className="card">
            <div className="card-label"><ArrowDownCircle size={15} color="#7c3aed" /> Surut Terendah (24 Jam)</div>
            <div className="card-value">{minObs !== null ? `${minObs.toFixed(3)} m` : '--'}</div>
            <div className="card-sub">{maxTanggal} UTC</div>
          </div>
        </div>

        <GrafikPasut obsOnlyData={grafik24Jam} batasSiaga={batasSiaga} batasBahaya={batasBahaya} />

        <div className="card" style={{ marginBottom: 12, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <KalenderRentang
            minTanggal={minTanggal}
            maxTanggal={maxTanggal}
            tanggalAdaData={tanggalAdaData}
            tglMulai={tglMulai}
            tglAkhir={tglAkhir}
            onChangeRentang={(a, b) => {
              setTglMulai(a);
              setTglAkhir(b);
            }}
          />
          <div style={{ fontSize: '0.88rem', lineHeight: 1.7 }}>
            <strong>Rentang Tabel & CSV (UTC)</strong>
            <div>Terpilih: <b>{tglMulai}</b> s/d <b>{tglAkhir}</b></div>
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Klik 1 tanggal untuk sehari, atau klik tanggal awal lalu tanggal akhir.
            </div>
          </div>
        </div>

        <TabelHistori data={filteredObs} />
      </main>
    </div>
  );
}
