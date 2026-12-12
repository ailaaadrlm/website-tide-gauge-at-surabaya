import React, { useState } from 'react';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function pad(n) {
  return String(n).padStart(2, '0');
}

export default function KalenderRentang({
  minTanggal,
  maxTanggal,
  tanggalAdaData,
  tglMulai,
  tglAkhir,
  onChangeRentang
}) {
  const [tahun, setTahun] = useState(() => Number(maxTanggal.slice(0, 4)));
  const [bulan, setBulan] = useState(() => Number(maxTanggal.slice(5, 7)) - 1);
  const [pilihAwal, setPilihAwal] = useState(null);

  const hariPertama = new Date(Date.UTC(tahun, bulan, 1)).getUTCDay();
  const jumlahHari = new Date(Date.UTC(tahun, bulan + 1, 0)).getUTCDate();

  function geserBulan(delta) {
    const d = new Date(Date.UTC(tahun, bulan + delta, 1));
    setTahun(d.getUTCFullYear());
    setBulan(d.getUTCMonth());
  }

  function klikTanggal(iso) {
    if (iso < minTanggal || iso > maxTanggal) return;
    if (!pilihAwal) {
      setPilihAwal(iso);
      onChangeRentang(iso, iso);
      return;
    }
    const [a, b] = iso < pilihAwal ? [iso, pilihAwal] : [pilihAwal, iso];
    onChangeRentang(a, b);
    setPilihAwal(null);
  }

  const sel = [];
  for (let i = 0; i < hariPertama; i++) sel.push(null);
  for (let t = 1; t <= jumlahHari; t++) {
    sel.push(`${tahun}-${pad(bulan + 1)}-${pad(t)}`);
  }

  return (
    <div style={{ width: 290, border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, background: '#fff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <button type="button" onClick={() => geserBulan(-1)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 16 }}>‹</button>
        <strong style={{ fontSize: '0.92rem' }}>{NAMA_BULAN[bulan]} {tahun}</strong>
        <button type="button" onClick={() => geserBulan(1)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 16 }}>›</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', gap: 4 }}>
        {HARI.map((h) => (
          <div key={h} style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', paddingBottom: 4 }}>{h}</div>
        ))}

        {sel.map((iso, idx) => {
          if (!iso) return <div key={`k-${idx}`} />;
          const aktif = iso >= minTanggal && iso <= maxTanggal;
          const dipilih = iso >= tglMulai && iso <= tglAkhir;
          const adaData = tanggalAdaData.has(iso);

          let bg = 'transparent';
          let color = '#cbd5e1';
          if (aktif) {
            if (dipilih) {
              bg = '#4f46e5';
              color = '#fff';
            } else if (adaData) {
              bg = '#0d9488';
              color = '#fff';
            } else {
              bg = '#fef3c7';
              color = '#92400e';
            }
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={!aktif}
              onClick={() => klikTanggal(iso)}
              style={{
                width: 34,
                height: 34,
                margin: '0 auto',
                borderRadius: '50%',
                border: 'none',
                background: bg,
                color,
                fontWeight: aktif ? 700 : 400,
                fontSize: '0.82rem',
                cursor: aktif ? 'pointer' : 'default'
              }}
            >
              {Number(iso.slice(8, 10))}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: '0.72rem', color: '#475569' }}>
        <span><b style={{ color: '#0d9488' }}>●</b> Ada data</span>
        <span><b style={{ color: '#d97706' }}>●</b> Kosong</span>
        <span><b style={{ color: '#4f46e5' }}>●</b> Dipilih</span>
      </div>
    </div>
  );
}
