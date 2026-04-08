import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, CircleMarker, Tooltip, Marker, Popup, useMap } from 'react-leaflet';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import 'chart.js/auto';
import { Download, MapPin, Activity, ThermometerSun, TrendingUp, AlertTriangle, BarChart3, Globe, Zap, ChevronDown } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// ─── Animated Counter Component ───────────────────────────────────
function AnimatedCounter({ value, suffix = '', decimals = 2 }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const target = parseFloat(value);
    if (isNaN(target)) return;
    let start = 0;
    const duration = 800;
    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setDisplay((start + (target - start) * eased).toFixed(decimals));
      if (progress < 1) requestAnimationFrame(step);
    };
    let startTime = null;
    requestAnimationFrame(step);
  }, [value]);
  return <>{display}{suffix}</>;
}

// ─── Heat Risk Badge ──────────────────────────────────────────────
function HeatRiskBadge({ temperature }) {
  const temp = parseFloat(temperature);
  let level, color, bg;
  if (temp >= 40) { level = 'EXTREME'; color = '#dc2626'; bg = 'rgba(220,38,38,0.15)'; }
  else if (temp >= 35) { level = 'HIGH'; color = '#ea580c'; bg = 'rgba(234,88,12,0.15)'; }
  else if (temp >= 28) { level = 'MODERATE'; color = '#eab308'; bg = 'rgba(234,179,8,0.15)'; }
  else { level = 'LOW'; color = '#22c55e'; bg = 'rgba(34,197,94,0.15)'; }
  return (
    <span style={{ background: bg, color, border: `1px solid ${color}`, fontSize: '10px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', letterSpacing: '1px' }}>
      {level} RISK
    </span>
  );
}

// ─── Map Legend Component ─────────────────────────────────────────
function MapLegend() {
  return (
    <div className="absolute bottom-4 left-4 z-10 glass-panel px-3 py-2 rounded-lg text-xs">
      <div className="font-semibold mb-1 text-slate-300">Temperature Scale</div>
      <div className="flex items-center gap-1">
        <div className="w-3 h-3 rounded-full" style={{ background: '#3B82F6' }}></div><span className="text-slate-400">&lt;20°C</span>
        <div className="w-3 h-3 rounded-full ml-2" style={{ background: '#eab308' }}></div><span className="text-slate-400">20-30°C</span>
        <div className="w-3 h-3 rounded-full ml-2" style={{ background: '#F59E0B' }}></div><span className="text-slate-400">30-40°C</span>
        <div className="w-3 h-3 rounded-full ml-2" style={{ background: '#EF4444' }}></div><span className="text-slate-400">&gt;40°C</span>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────
function App() {
  const [citiesList, setCitiesList] = useState(['Delhi']);
  const [selectedCity, setSelectedCity] = useState('Delhi');
  const [pastData, setPastData] = useState(null);
  const [forecastData, setForecastData] = useState(null);
  const [heatmapData, setHeatmapData] = useState([]);
  const [compareData, setCompareData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('forecast'); // forecast | compare

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pastRes, forecastRes, heatmapRes, distRes, compareRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/past-temperature?city=${selectedCity}`),
        axios.get(`${API_BASE_URL}/forecast?city=${selectedCity}`),
        axios.get(`${API_BASE_URL}/heatmap`),
        axios.get(`${API_BASE_URL}/districts`),
        axios.get(`${API_BASE_URL}/compare-cities`)
      ]);
      setPastData(pastRes.data);
      setForecastData(forecastRes.data);
      setHeatmapData(heatmapRes.data);
      setCompareData(compareRes.data);
      if (distRes.data.districts) {
        setCitiesList(distRes.data.districts);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [selectedCity]);

  const handleDownloadPDF = () => window.open(`${API_BASE_URL}/download-report?city=${selectedCity}`);
  const handleDownloadCSV = () => window.open(`${API_BASE_URL}/download-csv?city=${selectedCity}`);

  // ─── Derived Stats ────────────────────────────────────────────
  const latestTemp = pastData?.temperatures?.[pastData.temperatures.length - 1] || 0;
  const firstTemp = pastData?.temperatures?.[0] || 0;
  const tempTrend = (latestTemp - firstTemp).toFixed(2);
  const avgTemp = pastData ? (pastData.temperatures.reduce((a, b) => a + b, 0) / pastData.temperatures.length).toFixed(2) : 0;
  const maxTemp = pastData ? Math.max(...pastData.temperatures).toFixed(2) : 0;
  const minTemp = pastData ? Math.min(...pastData.temperatures).toFixed(2) : 0;

  // ─── Chart: Forecast Line ────────────────────────────────────
  const lineChartData = {
    labels: forecastData ? [...forecastData.past_years, ...forecastData.future_years] : [],
    datasets: [
      {
        label: 'Historical LST (°C)',
        data: forecastData ? [...forecastData.past_temps, ...Array(forecastData.future_years.length).fill(null)] : [],
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        tension: 0.4,
        fill: true,
        pointRadius: 5,
        pointBackgroundColor: '#3B82F6',
        pointBorderColor: '#1e3a5f',
        pointBorderWidth: 2,
      },
      {
        label: 'Forecast LST (°C)',
        data: forecastData ? [...Array(forecastData.past_years.length - 1).fill(null), forecastData.past_temps[forecastData.past_temps.length - 1], ...forecastData.future_temps] : [],
        borderColor: '#EF4444',
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        borderDash: [6, 4],
        tension: 0.4,
        fill: true,
        pointRadius: 5,
        pointBackgroundColor: '#EF4444',
        pointBorderColor: '#5f1e1e',
        pointBorderWidth: 2,
      }
    ]
  };
  const lineChartOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#E2E8F0', usePointStyle: true, pointStyle: 'circle', padding: 20 } },
      tooltip: { mode: 'index', intersect: false, backgroundColor: '#1A2333', titleColor: '#E2E8F0', bodyColor: '#94A3B8', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94A3B8', font: { size: 11 } } },
      y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: v => v + '°C' } }
    }
  };

  // ─── Chart: UHI Bar ──────────────────────────────────────────
  const barChartData = {
    labels: ['City Center', 'Suburbs', 'Rural Baseline'],
    datasets: [{
      label: 'Temperature °C',
      data: pastData ? [
        latestTemp,
        (latestTemp - (pastData.uhi_intensity / 2)).toFixed(2),
        (latestTemp - pastData.uhi_intensity).toFixed(2)
      ] : [],
      backgroundColor: ['rgba(239,68,68,0.8)', 'rgba(245,158,11,0.8)', 'rgba(16,185,129,0.8)'],
      borderColor: ['#EF4444', '#F59E0B', '#10B981'],
      borderWidth: 1,
      borderRadius: 6
    }]
  };
  const barChartOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 } } },
      y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94A3B8', font: { size: 11 }, callback: v => v + '°C' }, suggestedMin: Math.max(0, latestTemp - 10) }
    }
  };

  // ─── Chart: City Comparison ──────────────────────────────────
  const comparisonChartData = {
    labels: compareData.map(c => c.city),
    datasets: [
      {
        label: 'Temperature (°C)',
        data: compareData.map(c => c.temperature),
        backgroundColor: compareData.map(c =>
          c.temperature > 35 ? 'rgba(239,68,68,0.7)' :
          c.temperature > 30 ? 'rgba(245,158,11,0.7)' :
          'rgba(59,130,246,0.7)'
        ),
        borderRadius: 6,
        barThickness: 28,
      },
      {
        label: 'UHI Intensity (°C)',
        data: compareData.map(c => c.uhi_intensity),
        backgroundColor: 'rgba(168, 85, 247, 0.6)',
        borderRadius: 6,
        barThickness: 28,
      }
    ]
  };
  const comparisonChartOptions = {
    responsive: true, maintainAspectRatio: false, indexAxis: 'y',
    plugins: {
      legend: { labels: { color: '#E2E8F0', usePointStyle: true, padding: 15 } },
      tooltip: { backgroundColor: '#1A2333', titleColor: '#E2E8F0', bodyColor: '#94A3B8', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#94A3B8', callback: v => v + '°C' } },
      y: { grid: { display: false }, ticks: { color: '#E2E8F0', font: { size: 12, weight: 500 } } }
    }
  };

  // ─── Doughnut: Trend Gauge ───────────────────────────────────
  const trendPercent = Math.min(100, Math.max(0, ((latestTemp - 10) / 40) * 100));
  const doughnutData = {
    datasets: [{
      data: [trendPercent, 100 - trendPercent],
      backgroundColor: [
        latestTemp > 35 ? '#EF4444' : latestTemp > 28 ? '#F59E0B' : '#3B82F6',
        'rgba(255,255,255,0.05)'
      ],
      borderWidth: 0,
      cutout: '78%'
    }]
  };

  const getIntensityColor = (temp) => {
    if (temp > 40) return '#EF4444';
    if (temp > 30) return '#F59E0B';
    if (temp > 20) return '#eab308';
    return '#3B82F6';
  };

  const MapCenter = () => {
    const map = useMap();
    useEffect(() => { map.setView([20.5937, 78.9629], 5); }, [map]);
    return null;
  };

  return (
    <div className="min-h-screen p-4 md:p-6 custom-scrollbar">
      {/* ═══ HEADER ═══ */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 glass-panel p-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center">
            <Globe size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-purple-400 to-red-400">
              Urban Heat Island Analytics
            </h1>
            <p className="text-xs text-slate-500">Satellite Intelligence • ML Forecasting • 700+ Districts</p>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-3 md:mt-0">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="bg-[#0f172a] border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2.5 outline-none min-w-[180px]"
          >
            {citiesList.map(city => <option key={city} value={city}>{city}</option>)}
          </select>
          <button onClick={handleDownloadPDF} className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-sm font-medium py-2.5 px-4 rounded-lg transition-all shadow-lg shadow-blue-900/30">
            <Download size={14} /> PDF
          </button>
          <button onClick={handleDownloadCSV} className="flex items-center gap-2 glass-panel hover:bg-slate-700/50 text-white text-sm font-medium py-2.5 px-4 rounded-lg transition-all border border-slate-700">
            <Download size={14} /> CSV
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-col justify-center items-center h-[60vh] gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          <p className="text-slate-500 text-sm animate-pulse">Fetching satellite data for {selectedCity}...</p>
        </div>
      ) : (
        <>
          {/* ═══ KPI ROW ═══ */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            {/* Current Temp */}
            <div className="glass-panel p-4 rounded-2xl group hover:border-red-500/30 transition-all">
              <div className="flex items-center gap-2 text-slate-400 mb-1">
                <ThermometerSun size={15} className="text-red-400" />
                <span className="text-xs font-medium">Current LST</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold">
                <AnimatedCounter value={latestTemp} suffix="°C" />
              </div>
              <HeatRiskBadge temperature={latestTemp} />
            </div>

            {/* UHI Intensity */}
            <div className="glass-panel p-4 rounded-2xl group hover:border-orange-500/30 transition-all">
              <div className="flex items-center gap-2 text-slate-400 mb-1">
                <Activity size={15} className="text-orange-400" />
                <span className="text-xs font-medium">UHI Intensity</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold text-orange-400">
                +<AnimatedCounter value={pastData?.uhi_intensity} suffix="°C" />
              </div>
              <span className="text-[10px] text-slate-500">vs rural baseline</span>
            </div>

            {/* 5Y Trend */}
            <div className="glass-panel p-4 rounded-2xl group hover:border-purple-500/30 transition-all">
              <div className="flex items-center gap-2 text-slate-400 mb-1">
                <TrendingUp size={15} className="text-purple-400" />
                <span className="text-xs font-medium">5Y Trend</span>
              </div>
              <div className={`text-2xl md:text-3xl font-bold ${parseFloat(tempTrend) > 0 ? 'text-red-400' : 'text-green-400'}`}>
                {parseFloat(tempTrend) > 0 ? '+' : ''}<AnimatedCounter value={tempTrend} suffix="°C" />
              </div>
              <span className="text-[10px] text-slate-500">2020 → 2024</span>
            </div>

            {/* Avg */}
            <div className="glass-panel p-4 rounded-2xl group hover:border-blue-500/30 transition-all">
              <div className="flex items-center gap-2 text-slate-400 mb-1">
                <BarChart3 size={15} className="text-blue-400" />
                <span className="text-xs font-medium">Avg Temperature</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold text-blue-400">
                <AnimatedCounter value={avgTemp} suffix="°C" />
              </div>
              <span className="text-[10px] text-slate-500">Min {minTemp}° / Max {maxTemp}°</span>
            </div>

            {/* Gauge */}
            <div className="glass-panel p-4 rounded-2xl flex items-center gap-3">
              <div className="w-16 h-16 relative">
                <Doughnut data={doughnutData} options={{ plugins: { tooltip: { enabled: false } }, responsive: true, maintainAspectRatio: true }} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[11px] font-bold text-slate-300">{Math.round(trendPercent)}%</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 font-medium">Heat Index</div>
                <div className="text-xs text-slate-500">Normalized scale</div>
              </div>
            </div>
          </div>

          {/* ═══ MAIN GRID ═══ */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

            {/* LEFT: Bar + Comparison */}
            <div className="lg:col-span-1 flex flex-col gap-6">

              {/* UHI Bar Chart */}
              <div className="glass-panel p-5 rounded-2xl h-[280px] flex flex-col">
                <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <MapPin size={15} className="text-blue-400" />
                  Spatial Temperature Distribution
                </h2>
                <div className="grow"><Bar data={barChartData} options={barChartOptions} /></div>
              </div>

              {/* City Rankings */}
              <div className="glass-panel p-5 rounded-2xl flex flex-col">
                <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Zap size={15} className="text-yellow-400" />
                  Hottest Cities Ranking
                </h2>
                <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar">
                  {compareData.map((c, i) => (
                    <div key={c.city} className="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-all">
                      <div className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${i === 0 ? 'bg-red-500/20 text-red-400' : i === 1 ? 'bg-orange-500/20 text-orange-400' : i === 2 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-slate-700 text-slate-400'}`}>
                          {i + 1}
                        </span>
                        <span className="text-sm text-slate-300">{c.city}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-semibold" style={{ color: c.temperature > 35 ? '#EF4444' : c.temperature > 30 ? '#F59E0B' : '#3B82F6' }}>
                          {c.temperature}°C
                        </span>
                        <span className={`ml-2 text-[10px] ${c.trend > 0 ? 'text-red-400' : 'text-green-400'}`}>
                          {c.trend > 0 ? '↑' : '↓'}{Math.abs(c.trend)}°
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT: Map */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              <div className="glass-panel p-4 rounded-2xl h-[560px] relative overflow-hidden">
                <h2 className="text-sm font-semibold mb-3 absolute z-10 top-4 left-6 bg-[#1a2333]/90 px-4 py-1.5 rounded-lg backdrop-blur-md border border-slate-700/50">
                  🗺️ India Surface Temperature Layer
                </h2>
                <MapLegend />
                <div className="w-full h-full rounded-xl overflow-hidden border border-slate-700/50">
                  <MapContainer center={[20.5937, 78.9629]} zoom={5} style={{ height: '100%', width: '100%' }}>
                    <MapCenter />
                    <TileLayer
                      url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                      attribution='&copy; OpenStreetMap &copy; CARTO'
                    />
                    {heatmapData.map((pt, idx) => (
                      <CircleMarker
                        key={idx}
                        center={[pt[0], pt[1]]}
                        radius={6}
                        pathOptions={{
                          fillColor: getIntensityColor(pt[2]),
                          fillOpacity: 0.8,
                          weight: 0
                        }}
                      >
                        <Tooltip direction="top" offset={[0, -5]} opacity={0.95}>
                          <div style={{ color: '#1e293b', fontWeight: 600, fontSize: '13px' }}>
                            🌡️ {pt[2]}°C
                            <br />
                            <span style={{ fontWeight: 400, fontSize: '11px', color: '#64748b' }}>
                              Lat: {pt[0]}, Lon: {pt[1]}
                            </span>
                          </div>
                        </Tooltip>
                      </CircleMarker>
                    ))}
                  </MapContainer>
                </div>
              </div>
            </div>
          </div>

          {/* ═══ BOTTOM: Tabs for Forecast / Compare ═══ */}
          <div className="glass-panel rounded-2xl overflow-hidden mb-6">
            <div className="flex border-b border-slate-700/50">
              <button
                onClick={() => setActiveTab('forecast')}
                className={`px-6 py-3 text-sm font-medium transition-all ${activeTab === 'forecast' ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-500/5' : 'text-slate-500 hover:text-slate-300'}`}
              >
                📈 Temperature Forecast (2020–2030)
              </button>
              <button
                onClick={() => setActiveTab('compare')}
                className={`px-6 py-3 text-sm font-medium transition-all ${activeTab === 'compare' ? 'text-purple-400 border-b-2 border-purple-400 bg-purple-500/5' : 'text-slate-500 hover:text-slate-300'}`}
              >
                🏙️ Multi-City Comparison
              </button>
            </div>

            <div className="p-6 h-[350px]">
              {activeTab === 'forecast' ? (
                <Line data={lineChartData} options={lineChartOptions} />
              ) : (
                <Bar data={comparisonChartData} options={comparisonChartOptions} />
              )}
            </div>
          </div>

          {/* ═══ FOOTER ═══ */}
          <footer className="glass-panel rounded-2xl p-4 text-center text-xs text-slate-500">
            <p>Urban Heat Island Analysis & Temperature Forecasting System for India</p>
            <p className="mt-1">Powered by Landsat STAC API • Scikit-Learn ML • React + FastAPI | Data Source: Microsoft Planetary Computer</p>
          </footer>
        </>
      )}
    </div>
  );
}

export default App;
