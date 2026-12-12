import React, { useRef, useMemo } from 'react';
import {
  Chart as ChartJS, LinearScale, PointElement,
  LineElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import zoomPlugin from 'chartjs-plugin-zoom';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  LinearScale, PointElement,
  LineElement, Title, Tooltip, Legend, Filler, zoomPlugin
);

const JAM_MS = 60 * 60 * 1000;
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const pad = (n) => String(n).padStart(2, '0');

export default function GrafikPasut({ obsOnlyData, startMs, batasSiaga, batasBahaya }) {
  const chartRef = useRef(null);
  const garisPutus = new Array(6, 4);

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest', axis: 'x', intersect: false },
      plugins: {
        tooltip: {
          position: 'nearest',
          titleFont: { size: 15, weight: 'bold' },
          bodyFont: { size: 14 },
          padding: 12,
          boxPadding: 6,
          callbacks: {
            title: (items) => {
              const first = items.at(0);
              if (!first) return '';
              if (first.raw?.labelWaktu) return `Waktu: ${first.raw.labelWaktu} UTC`;
              const d = new Date(startMs + first.parsed.x * JAM_MS);
              return `Waktu: ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
            },
            afterBody: () => {
              const baris = [];
              if (batasSiaga) baris.push(`Batas Siaga: ${batasSiaga} m`);
              if (batasBahaya) baris.push(`Batas Bahaya: ${batasBahaya} m`);
              return baris;
            }
          }
        },
        zoom: {
          pan: { enabled: true, mode: 'x' },
          zoom: {
            wheel: { enabled: true },
            pinch: { enabled: true },
            mode: 'x'
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          max: 24,
          ticks: {
            stepSize: 1,
            maxRotation: 0,
            autoSkip: true,
            autoSkipPadding: 20,
            callback: (v) => {
              if (!Number.isInteger(v)) return '';
              const d = new Date(startMs + v * JAM_MS);
              if (d.getUTCHours() === 0) {
                return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}`;
              }
              return `${pad(d.getUTCHours())}:00`;
            },
            font: { size: 11 }
          },
          grid: { color: '#f1f5f9' }
        },
        y: {
          ticks: {
            stepSize: 0.5,
            callback: (v) => `${Number(v).toFixed(1).replace(/\.0$/, '')} m`,
            font: { size: 11 }
          },
          grid: { color: '#e2e8f0' }
        }
      }
    }),
    [startMs, batasSiaga, batasBahaya]
  );

  const dataObs = {
    datasets: [
      {
        label: 'Tinggi Muka Air Real-Time JSN-SR04T (m)',
        data: obsOnlyData.map((d) => ({
          x: d.x,
          y: d.observasi,
          labelWaktu: d.labelWaktu
        })),
        borderColor: '#0284c7',
        backgroundColor: 'rgba(2, 132, 199, 0.15)',
        fill: true,
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointBackgroundColor: '#0284c7',
        tension: 0
      },
      ...(batasSiaga
        ? [
            {
              label: `Batas Siaga (${batasSiaga} m)`,
              data: [
                { x: 0, y: batasSiaga },
                { x: 24, y: batasSiaga }
              ],
              borderColor: '#f59e0b',
              borderDash: garisPutus,
              borderWidth: 1.5,
              pointRadius: 0
            }
          ]
        : []),
      ...(batasBahaya
        ? [
            {
              label: `Batas Bahaya (${batasBahaya} m)`,
              data: [
                { x: 0, y: batasBahaya },
                { x: 24, y: batasBahaya }
              ],
              borderColor: '#ef4444',
              borderDash: garisPutus,
              borderWidth: 1.5,
              pointRadius: 0
            }
          ]
        : [])
    ]
  };

  return (
    <div className="chart-box">
      <div className="chart-header">
        <div>
          <h2>Tinggi Muka Air Real-Time (UTC)</h2>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>Data tiap 10 menit</div>
        </div>
        <button
          onClick={() => chartRef.current?.resetZoom()}
          style={{
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            color: '#334155',
            padding: '4px 10px',
            borderRadius: 6,
            fontSize: '0.75rem',
            cursor: 'pointer',
            fontWeight: 600
          }}
        >
          Reset Zoom
        </button>
      </div>
      <div style={{ width: '100%', height: 360 }}>
        <Line ref={chartRef} data={dataObs} options={options} />
      </div>
    </div>
  );
}
