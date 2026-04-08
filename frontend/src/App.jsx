import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import 'chart.js/auto';
import { Download, MapPin, Activity, ThermometerSun, TrendingUp, BarChart3, Globe } from 'lucide-react';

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
      <div className="flex items-center gap-1 text-[10px]">
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: '#3B82F6' }}></div><span className="text-slate-400">&lt;20°C</span>
        <div className="w-2.5 h-2.5 rounded-full ml-2" style={{ background: '#eab308' }}></div><span className="text-slate-400">20-30°</span>
        <div className="w-2.5 h-2.5 rounded-full ml-2" style={{ background: '#F59E0B' }}></div><span className="text-slate-400">30-40°</span>
        <div className="w-2.5 h-2.5 rounded-full ml-2" style={{ background: '#EF4444' }}></div><span className="text-slate-400">&gt;40°</span>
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
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pastRes, forecastRes, heatmapRes, distRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/past-temperature?city=${selectedCity}`),
        axios.get(`${API_BASE_URL}/forecast?city=${selectedCity}`),
        axios.get(`${API_BASE_URL}/heatmap`),
        axios.get(`${API_BASE_URL}/districts`)
      ]);
      setPastData(pastRes.data);
      setForecastData(forecastRes.data);
      setHeatmapData(heatmapRes.data);
      if (distRes.data.districts) setCitiesList(distRes.data.districts);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [selectedCity]);

  const handleDownloadPDF = () => window.open(`${API_BASE_URL}/download-report?city=${selectedCity}`);
  const handleDownloadCSV = () => window.open(`${API_BASE_URL}/download-csv?city=${selectedCity}`);

  // stats
  const latestTemp = pastData?.temperatures?.[pastData.temperatures.length - 1] || 0;
  const tempTrend = pastData ? (latestTemp - pastData.temperatures[0]).toFixed(2) : 0;
  const avgTemp = pastData ? (pastData.temperatures.reduce((a, b) => a + b, 0) / pastData.temperatures.length).toFixed(2) : 0;

  // Forecast Chart
  const lineChartData = {
    labels: forecastData ? [...forecastData.past_years, ...forecastData.future_years] : [],
    datasets: [
      {
        label: 'Historical (°C)',
        data: forecastData ? [...forecastData.past_temps, ...Array(forecastData.future_years.length).fill(null)] : [],
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        tension: 0.4, fill: true, pointRadius: 4,
      },
      {
        label: 'ML Forecast (°C)',
        data: forecastData ? [...Array(forecastData.past_years.length - 1).fill(null), forecastData.past_temps[forecastData.past_temps.length - 1], ...forecastData.future_temps] : [],
        borderColor: '#EF4444',
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        borderDash: [6, 4],
        tension: 0.4, fill: true, pointRadius: 4,
      }
    ]
  };

  // UHI Bar Chart
  const barChartData = {
    labels: ['City Center', 'Suburbs', 'Rural Baseline'],
    datasets: [{
      data: pastData ? [latestTemp, (latestTemp - (pastData.uhi_intensity / 2)).toFixed(2), (latestTemp - pastData.uhi_intensity).toFixed(2)] : [],
      backgroundColor: ['rgba(239,68,68,0.8)', 'rgba(245,158,11,0.8)', 'rgba(16,185,129,0.8)'],
      borderRadius: 6
    }]
  };

  const trendPercent = Math.min(100, Math.max(0, ((latestTemp - 10) / 40) * 100));
  const doughnutData = {
    datasets: [{
      data: [trendPercent, 100 - trendPercent],
      backgroundColor: [latestTemp > 35 ? '#EF4444' : latestTemp > 28 ? '#F59E0B' : '#3B82F6', 'rgba(255,255,255,0.05)'],
      borderWidth: 0, cutout: '78%'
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
    useEffect(() => { map.setView([22.5937, 78.9629], 5); }, [map]);
    return null;
  };

  return (
    <div className="min-h-screen p-4 md:p-6 custom-scrollbar flex flex-col gap-6">
      {/* HEADER */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center glass-panel p-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Globe size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Urban Heat Analytics</h1>
            <p className="text-[10px] text-slate-500 tracking-wider font-semibold uppercase">India Intelligence System</p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3 md:mt-0">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="bg-[#0f172a] border border-slate-700 text-slate-200 text-xs rounded-lg p-2 outline-none min-w-[160px]"
          >
            {citiesList.map(city => <option key={city} value={city}>{city}</option>)}
          </select>
          <button onClick={handleDownloadPDF} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold py-2 px-3 rounded-lg transition-all">
            <Download size={12} /> PDF
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-col justify-center items-center h-[50vh] gap-4">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-blue-500"></div>
          <p className="text-slate-500 text-xs">Accessing Satellite Data...</p>
        </div>
      ) : (
        <>
          {/* KPI ROW */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-400 text-[11px] mb-1 font-medium">
                <ThermometerSun size={14} className="text-red-400" /> Current LST
              </div>
              <div className="text-2xl font-bold mb-1"><AnimatedCounter value={latestTemp} suffix="°C" /></div>
              <HeatRiskBadge temperature={latestTemp} />
            </div>

            <div className="glass-panel p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-400 text-[11px] mb-1 font-medium">
                <Activity size={14} className="text-orange-400" /> UHI Intensity
              </div>
              <div className="text-2xl font-bold text-orange-400">+<AnimatedCounter value={pastData?.uhi_intensity} suffix="°C" /></div>
              <span className="text-[10px] text-slate-500">vs rural baseline</span>
            </div>

            <div className="glass-panel p-4 rounded-2xl">
              <div className="flex items-center gap-2 text-slate-400 text-[11px] mb-1 font-medium">
                <TrendingUp size={14} className="text-purple-400" /> warming trend
              </div>
              <div className={`text-2xl font-bold ${parseFloat(tempTrend) > 0 ? 'text-red-400' : 'text-green-400'}`}>
                {parseFloat(tempTrend) > 0 ? '+' : ''}<AnimatedCounter value={tempTrend} suffix="°C" />
              </div>
              <span className="text-[10px] text-slate-500">since 2020</span>
            </div>

            <div className="glass-panel p-4 rounded-2xl flex items-center gap-3">
              <div className="w-12 h-12 relative">
                <Doughnut data={doughnutData} options={{ plugins: { tooltip: { enabled: false } }, responsive: true }} />
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">{Math.round(trendPercent)}%</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 font-bold">Heat Index</div>
                <div className="text-[10px] text-slate-500">Normalized</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* MAP SECTION */}
            <div className="lg:col-span-2 glass-panel p-3 rounded-2xl h-[500px] relative overflow-hidden">
               <div className="absolute top-6 left-6 z-10 bg-slate-900/80 px-4 py-2 rounded-lg border border-slate-700/50 backdrop-blur-sm shadow-xl">
                 <h2 className="text-xs font-bold text-slate-200 flex items-center gap-2"><Globe size={12} className="text-blue-400" /> Thermal Distribution (India)</h2>
               </div>
               <MapLegend />
               <MapContainer center={[22.5937, 78.9629]} zoom={5} style={{ height: '100%', width: '100%', borderRadius: '12px' }}>
                  <MapCenter />
                  <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
                  {heatmapData.map((pt, idx) => (
                    <CircleMarker key={idx} center={[pt[0], pt[1]]} radius={6} pathOptions={{ fillColor: getIntensityColor(pt[2]), fillOpacity: 0.8, weight: 0 }}>
                      <Tooltip direction="top" opacity={0.9} permanent={false}>
                        <div className="text-[12px] font-bold text-slate-800">🌡️ {pt[2]}°C</div>
                      </Tooltip>
                    </CircleMarker>
                  ))}
               </MapContainer>
            </div>

            {/* CHARTS SECTION */}
            <div className="flex flex-col gap-6 h-[500px]">
              <div className="glass-panel p-5 rounded-2xl flex-1 flex flex-col">
                <h3 className="text-xs font-bold mb-4 flex items-center gap-2 text-slate-400"><TrendingUp size={14} /> ML LST Forecasting</h3>
                <div className="grow"><Line data={lineChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} /></div>
              </div>
              <div className="glass-panel p-5 rounded-2xl flex-1 flex flex-col">
                <h3 className="text-xs font-bold mb-4 flex items-center gap-2 text-slate-400"><MapPin size={14} /> Urban Gradient Analysis</h3>
                <div className="grow"><Bar data={barChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} /></div>
              </div>
            </div>
          </div>

          <footer className="glass-panel p-4 rounded-xl text-center text-[10px] text-slate-500 font-medium">
             Urban Heat island Detection Project | Vibhudeswar | Powered by Landsat-9 STAC & Scikit-Learn
          </footer>
        </>
      )}
    </div>
  );
}

export default App;
