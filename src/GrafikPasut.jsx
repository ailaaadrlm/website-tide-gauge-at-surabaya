import React, { useRef } from 'react';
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

const pad = (n) => String(n).padStart(2, '0');

const baseZoomOptions = {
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
          const totalMenit = Math.round(first.parsed.x * 60);
          const jam = Math.floor(totalMenit / 60) % 24;
          const menit = totalMenit % 60;
          return `Waktu: ${pad(jam)}:${pad(menit)} UTC`;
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
          return `${pad(v % 24)}:00`;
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
};

export default function GrafikPasut({ obsOnlyData, batasSiaga, batasBahaya }) {
  const chartRef = useRef(null);
  const garisPutus = new Array(6, 4);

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
      ...(batasSiaga ? [{
        label: `Batas Siaga (${batasSiaga} m)`,
        data: [{ x: 0, y: batasSiaga }, { x: 24, y: batasSiaga }],
        borderColor: '#f59e0b',
        borderDash: garisPutus,
        borderWidth: 1.5,
        pointRadius: 0
      }] : []),
      ...(batasBahaya ? [{
        label: `Batas Bahaya (${batasBahaya} m)`,
        data: [{ x: 0, y: batasBahaya }, { x: 24, y: batasBahaya }],
        borderColor: '#ef4444',
        borderDash: garisPutus,
        borderWidth: 1.5,
        pointRadius: 0
      }] : [])
    ]
  };

  return (
    <div className="chart-box">
      <div className="chart-header">
        <h2>Tinggi Muka Air Real-Time (UTC)</h2>
        <button
          onClick={() => chartRef.current?.resetZoom()}
          style={{
            background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155',
            padding: '4px 10px', borderRadius: 6, fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600
          }}
        >
          Reset Zoom
        </button>
      </div>
      <div style={{ width: '100%', height: 360 }}>
        <Line ref={chartRef} data={dataObs} options={baseZoomOptions} />
      </div>
    </div>
  );
}
