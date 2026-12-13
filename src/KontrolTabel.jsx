import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import KalenderRentang from './KalenderRentang';

const fmtTgl = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const inputTgl = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 8px', borderRadius: 4, border: '1px solid #64748b', background: '#fff', color: '#0f172a', fontSize: '0.88rem', cursor: 'pointer' };

export default function KontrolTabel({ minTanggal, maxTanggal, tanggalAdaData, tglMulai, tglAkhir, setTglMulai, setTglAkhir }) {
  const [buka, setBuka] = useState(null);

  return (
    <section className="card" style={{ marginBottom: 12 }}>
      <p style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', margin: 0 }}>
        <strong style={{ fontSize: '0.9rem' }}>Lihat/download data:</strong>
        <span style={{ fontSize: '0.85rem' }}>
          Dari:{' '}
          <button type="button" style={inputTgl} onClick={() => setBuka((v) => (v === 'dari' ? null : 'dari'))}>
            <span>{fmtTgl(tglMulai)}</span><Calendar size={15} />
          </button>
        </span>
        <span style={{ fontSize: '0.85rem' }}>
          Sampai:{' '}
          <button type="button" style={inputTgl} onClick={() => setBuka((v) => (v === 'sampai' ? null : 'sampai'))}>
            <span>{fmtTgl(tglAkhir)}</span><Calendar size={15} />
          </button>
        </span>
      </p>
      {buka === 'dari' && (
        <p style={{ marginTop: 12, marginBottom: 0 }}>
          <KalenderRentang
            minTanggal={minTanggal}
            maxTanggal={maxTanggal}
            tanggalAdaData={tanggalAdaData}
            tglMulai={tglMulai}
            tglAkhir={tglMulai}
            onChangeRentang={(_, d) => { setTglMulai(d); if (d > tglAkhir) setTglAkhir(d); setBuka(null); }}
          />
        </p>
      )}
      {buka === 'sampai' && (
        <p style={{ marginTop: 12, marginBottom: 0 }}>
          <KalenderRentang
            minTanggal={minTanggal}
            maxTanggal={maxTanggal}
            tanggalAdaData={tanggalAdaData}
            tglMulai={tglAkhir}
            tglAkhir={tglAkhir}
            onChangeRentang={(_, d) => { setTglAkhir(d); if (d < tglMulai) setTglMulai(d); setBuka(null); }}
          />
        </p>
      )}
    </section>
  );
}
