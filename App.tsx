
import React, { useState, useMemo, useRef } from 'react';
import { SoilParameters, GridPoint } from './types';
import { calculateWaterContent, runFullTimeSeries, calculateCumulativeInfiltration } from './services/physicsEngine';
import { getSimulationAnalysis } from './services/geminiService';
import ContourPlot, { ContourPlotHandle } from './components/ContourPlot';
import ThreeDVisualization from './components/ThreeDVisualization';
import StochasticModelVisualization from './components/StochasticModelVisualization';
import InfiltrationTimeChart from './components/InfiltrationTimeChart';
import InfiltrationRateChart from './components/InfiltrationRateChart';
import EquationPanel from './components/EquationPanel';
import { 
  Settings2, 
  Loader2, 
  Sparkles, 
  LayoutGrid, 
  Box,
  Download,
  Palette,
  Check,
  Activity,
  Table as TableIcon,
  AlertTriangle,
  Beaker,
  Thermometer,
  Layers,
  Ruler,
  Info,
  Wand2,
  RefreshCw,
  Cpu,
  ArrowDownToLine,
  FileCode,
  // Fix: Import Timer icon which was missing and causing a reference error
  Timer
} from 'lucide-react';

const INITIAL_PARAMS: SoilParameters = {
  bulkDensity: 1.45,
  theta_r: 0.0570, 
  theta_s: 0.3550, 
  alpha: 0.0120,   
  n: 1.2700,       
  Ks: 0.0110,      
  l: 0.5,
  initialTheta: 0.10,
  thetaGradient: 0.00045, // Default ~0.045% per cm
  clay: 20,
  silt: 40,
  sand: 40,
  soilType: 'Loam (壤土)'
};

const SOIL_TEXTURE_DATA: Record<string, Partial<SoilParameters>> = {
  'Sand (砂土)': { sand: 90, silt: 5, clay: 5, theta_r: 0.045, theta_s: 0.43, alpha: 0.145, n: 2.68, Ks: 0.495 },
  'Loamy Sand (壤质砂土)': { sand: 82, silt: 12, clay: 6, theta_r: 0.057, theta_s: 0.41, alpha: 0.124, n: 2.28, Ks: 0.243 },
  'Sandy Loam (砂壤土)': { sand: 65, silt: 25, clay: 10, theta_r: 0.065, theta_s: 0.41, alpha: 0.075, n: 1.89, Ks: 0.073 },
  'Loam (壤土)': { sand: 40, silt: 40, clay: 20, theta_r: 0.078, theta_s: 0.43, alpha: 0.036, n: 1.56, Ks: 0.017 },
  'Silt (粉土)': { sand: 6, silt: 88, clay: 6, theta_r: 0.034, theta_s: 0.46, alpha: 0.016, n: 1.37, Ks: 0.004 },
  'Silt Loam (粉壤土)': { sand: 20, silt: 65, clay: 15, theta_r: 0.067, theta_s: 0.45, alpha: 0.020, n: 1.41, Ks: 0.007 },
  'Clay (黏土)': { sand: 20, silt: 20, clay: 60, theta_r: 0.068, theta_s: 0.38, alpha: 0.008, n: 1.09, Ks: 0.003 }
};

const TIME_STEPS_2D = [0, 60, 120, 180, 240, 300];
const PLOT_X_COORDS = Array.from({ length: 24 }, (_, i) => i * 2);
const PLOT_Z_COORDS = Array.from({ length: 36 }, (_, i) => i * 2);
const SPECIFIC_X = [0, 15, 30, 45];
const SPECIFIC_Z = [10, 30, 50, 70];

const COLORSCALES = [
  { name: '科学蓝 (Blues)', value: 'Blues', preview: 'bg-gradient-to-r from-white via-blue-400 to-blue-900' },
  { name: '地形绿 (Viridis)', value: 'Viridis', preview: 'bg-gradient-to-r from-indigo-900 via-emerald-500 to-yellow-400' },
  { name: '热谱图 (Hot)', value: 'Hot', preview: 'bg-gradient-to-r from-black via-red-500 to-yellow-200' }
];

const App: React.FC = () => {
  const [params, setParams] = useState<SoilParameters>(INITIAL_PARAMS);
  const [viewMode, setViewMode] = useState<'2d' | '3d' | 'equations'>('2d');
  const [colorbar, setColorbar] = useState('Blues'); 
  const [analysis, setAnalysis] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentTime, setCurrentTime] = useState(300);
  
  const plotRefs = useRef<(ContourPlotHandle | null)[]>([]);

  /**
   * ROSETTA PTF IMPLEMENTATION (Schaap et al., 2001)
   */
  const references = useMemo(() => {
    const { sand, clay, bulkDensity } = params;
    const porosity = 1 - (bulkDensity / 2.65);
    const refThetaS = 0.965 * porosity;
    const refThetaR = 0.01 + 0.0058 * clay;
    const logAlpha = -2.35 + 0.021 * sand - 0.012 * clay - 0.18 * bulkDensity;
    const refAlpha = Math.pow(10, logAlpha);
    const logNminus1 = -0.75 + 0.019 * sand - 0.004 * clay;
    const refN = Math.pow(10, logNminus1) + 1;
    const logKs_cm_day = 1.58 + 0.022 * sand - 0.016 * clay - 0.82 * bulkDensity;
    const refKs = Math.pow(10, logKs_cm_day) / 1440;

    return {
      theta_s: Math.max(0.1, Math.min(0.65, refThetaS)),
      theta_r: Math.max(0.005, Math.min(0.25, refThetaR)),
      alpha: Math.max(0.0005, Math.min(0.8, refAlpha)),
      n: Math.max(1.01, Math.min(8.0, refN)),
      Ks: Math.max(1e-7, Math.min(10.0, refKs))
    };
  }, [params.sand, params.clay, params.bulkDensity]);

  const handleTextureChange = (type: string) => {
    const preset = SOIL_TEXTURE_DATA[type];
    if (preset) {
      setParams(prev => ({ ...prev, ...preset, soilType: type }));
    }
  };

  const infiltrationCurveData = useMemo(() => {
    const data = [];
    for (let t = 0; t <= 300; t += 10) {
      data.push({
        time: t,
        cumulative: calculateCumulativeInfiltration(t, params)
      });
    }
    return data;
  }, [params]);

  const infiltrationRateData = useMemo(() => {
    const data = [];
    for (let i = 1; i < infiltrationCurveData.length; i++) {
      const prev = infiltrationCurveData[i-1];
      const curr = infiltrationCurveData[i];
      const dt = curr.time - prev.time;
      const dI = curr.cumulative - prev.cumulative;
      if (dt > 0) data.push({ time: curr.time, rate: dI / dt });
    }
    return data;
  }, [infiltrationCurveData]);

  const multiTimeData = useMemo(() => {
    return TIME_STEPS_2D.map(t => ({
      time: t,
      cumulative: calculateCumulativeInfiltration(t, params),
      points: PLOT_X_COORDS.flatMap(x => 
        PLOT_Z_COORDS.map(z => ({
          x,
          z,
          theta: calculateWaterContent(x, z, t, params)
        }))
      )
    }));
  }, [params]);

  const specificResults = useMemo(() => {
    return SPECIFIC_Z.map(z => ({
      z,
      values: SPECIFIC_X.map(x => ({
        x,
        theta: calculateWaterContent(x, z, currentTime, params)
      }))
    }));
  }, [params, currentTime]);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    const lastData = multiTimeData[multiTimeData.length - 1].points;
    const aiResponse = await getSimulationAnalysis(params, lastData, 300);
    setAnalysis(aiResponse);
    setIsAnalyzing(false);
  };

  const handleParamChange = (key: keyof SoilParameters, val: string) => {
    const numVal = parseFloat(val);
    if (!isNaN(numVal)) {
      setParams(prev => ({ ...prev, [key]: numVal }));
    }
  };

  const applyRefValue = (key: keyof typeof references) => {
    setParams(prev => ({ ...prev, [key]: parseFloat(references[key].toFixed(4)) }));
  };

  const applyAllRefs = () => {
    setParams(prev => ({
      ...prev,
      theta_s: parseFloat(references.theta_s.toFixed(4)),
      theta_r: parseFloat(references.theta_r.toFixed(4)),
      alpha: parseFloat(references.alpha.toFixed(4)),
      n: parseFloat(references.n.toFixed(4)),
      Ks: parseFloat(references.Ks.toFixed(4))
    }));
  };

  const isThetaIBelowResidual = params.initialTheta < params.theta_r;
  const textureSum = params.clay + params.silt + params.sand;

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-blue-100">
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-700 p-2 rounded-lg text-white shadow-lg">
              <Beaker size={20} />
            </div>
            <h1 className="text-lg font-black text-slate-800 tracking-tight">高级土壤二维入渗仿真系统 v2.1</h1>
          </div>
          <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/50">
              <button onClick={() => setViewMode('2d')} className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-black transition-all ${viewMode === '2d' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}><LayoutGrid size={14} /> 二维剖面</button>
              <button onClick={() => setViewMode('3d')} className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-black transition-all ${viewMode === '3d' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}><Box size={14} /> 三维场 & 模型</button>
              <button onClick={() => setViewMode('equations')} className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-black transition-all ${viewMode === 'equations' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}><FileCode size={14} /> 方程推导</button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Control Panel */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 overflow-visible">
              <div className="flex items-center gap-2 mb-6 text-slate-800 font-bold uppercase text-xs tracking-widest border-b border-slate-50 pb-4">
                <Settings2 size={16} className="text-blue-600" />
                <span>土壤物理组成 & 质地</span>
              </div>

              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-500 uppercase">标准质地分类 (USDA)</label>
                  <select 
                    value={params.soilType}
                    onChange={(e) => handleTextureChange(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {Object.keys(SOIL_TEXTURE_DATA).map(type => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black text-slate-400 uppercase">黏粒 (%)</label>
                    <input type="number" value={params.clay} onChange={(e) => handleParamChange('clay', e.target.value)} className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black text-slate-400 uppercase">粉粒 (%)</label>
                    <input type="number" value={params.silt} onChange={(e) => handleParamChange('silt', e.target.value)} className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black text-slate-400 uppercase">砂粒 (%)</label>
                    <input type="number" value={params.sand} onChange={(e) => handleParamChange('sand', e.target.value)} className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-blue-500" />
                  </div>
                </div>

                {textureSum !== 100 && (
                  <div className="flex items-center gap-2 p-3 bg-amber-50 text-amber-700 rounded-xl border border-amber-100 animate-pulse">
                    <AlertTriangle size={14} />
                    <span className="text-[10px] font-black">比例之和不为 100% (当前: {textureSum}%)</span>
                  </div>
                )}
              </div>

              <div className="mt-8 flex items-center justify-between mb-6 text-slate-800 font-bold uppercase text-xs tracking-widest border-b border-slate-50 pb-4">
                <div className="flex items-center gap-2">
                  <Cpu size={16} className="text-blue-600" />
                  <span>Rosetta 反演参考</span>
                </div>
                <button 
                  onClick={applyAllRefs}
                  className="px-3 py-1 bg-blue-600 text-white text-[9px] font-black rounded-full hover:bg-blue-700 flex items-center gap-1 transition-all shadow-md shadow-blue-100"
                >
                  <RefreshCw size={10} />
                  一键同步参考
                </button>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-x-4 gap-y-7">
                  {/* Ks Input */}
                  <div className="space-y-1.5 relative group/item">
                    <div className="flex justify-between items-center">
                      <label className="flex items-center gap-1 text-[10px] font-black text-slate-500 uppercase">Ks (cm/min)</label>
                      <button onClick={() => applyRefValue('Ks')} className="text-blue-400 hover:text-blue-700 transition-colors opacity-0 group-hover/item:opacity-100"><Wand2 size={10}/></button>
                    </div>
                    <input type="number" step="0.001" value={params.Ks} onChange={(e) => handleParamChange('Ks', e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none" />
                    <div className="absolute -bottom-4 right-0 text-[8px] text-slate-400 font-bold bg-white px-1">REF: {references.Ks.toFixed(4)}</div>
                  </div>

                  {/* Bulk Density Input */}
                  <div className="space-y-1.5 relative">
                    <label className="flex items-center gap-1 text-[10px] font-black text-slate-500 uppercase"><Layers size={12}/> 容重 BD</label>
                    <input type="number" step="0.01" value={params.bulkDensity} onChange={(e) => handleParamChange('bulkDensity', e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none" />
                  </div>

                  {/* theta_s Input */}
                  <div className="space-y-1.5 relative group/item">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-slate-500 uppercase">θs (饱和)</label>
                      <button onClick={() => applyRefValue('theta_s')} className="text-blue-400 hover:text-blue-700 transition-colors opacity-0 group-hover/item:opacity-100"><Wand2 size={10}/></button>
                    </div>
                    <input type="number" step="0.01" value={params.theta_s} onChange={(e) => handleParamChange('theta_s', e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none" />
                    <div className="absolute -bottom-4 right-0 text-[8px] text-slate-400 font-bold bg-white px-1">REF: {references.theta_s.toFixed(3)}</div>
                  </div>

                  {/* theta_r Input */}
                  <div className="space-y-1.5 relative group/item">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-slate-500 uppercase">θr (残余)</label>
                      <button onClick={() => applyRefValue('theta_r')} className="text-blue-400 hover:text-blue-700 transition-colors opacity-0 group-hover/item:opacity-100"><Wand2 size={10}/></button>
                    </div>
                    <input type="number" step="0.01" value={params.theta_r} onChange={(e) => handleParamChange('theta_r', e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none" />
                    <div className="absolute -bottom-4 right-0 text-[8px] text-slate-400 font-bold bg-white px-1">REF: {references.theta_r.toFixed(3)}</div>
                  </div>

                  {/* alpha Input */}
                  <div className="space-y-1.5 relative group/item">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-slate-500 uppercase">Alpha (α)</label>
                      <button onClick={() => applyRefValue('alpha')} className="text-blue-400 hover:text-blue-700 transition-colors opacity-0 group-hover/item:opacity-100"><Wand2 size={10}/></button>
                    </div>
                    <input type="number" step="0.0001" value={params.alpha} onChange={(e) => handleParamChange('alpha', e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none" />
                    <div className="absolute -bottom-4 right-0 text-[8px] text-slate-400 font-bold bg-white px-1">REF: {references.alpha.toFixed(4)}</div>
                  </div>

                  {/* n Input */}
                  <div className="space-y-1.5 relative group/item">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-slate-500 uppercase">n 参数</label>
                      <button onClick={() => applyRefValue('n')} className="text-blue-400 hover:text-blue-700 transition-colors opacity-0 group-hover/item:opacity-100"><Wand2 size={10}/></button>
                    </div>
                    <input type="number" step="0.001" value={params.n} onChange={(e) => handleParamChange('n', e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-1 focus:ring-blue-500 outline-none" />
                    <div className="absolute -bottom-4 right-0 text-[8px] text-slate-400 font-bold bg-white px-1">REF: {references.n.toFixed(3)}</div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className={`p-4 rounded-xl border ${isThetaIBelowResidual ? 'border-red-200 bg-red-50' : 'bg-blue-50/30 border-blue-100'}`}>
                    <label className="flex justify-between text-[10px] font-black text-slate-500 mb-2 uppercase tracking-widest">
                        <span className="flex items-center gap-1.5"><Activity size={12} className="text-blue-500" /> 初始含水率 θi (地表)</span>
                        <span className="font-mono text-blue-700">{(params.initialTheta * 100).toFixed(1)} %</span>
                    </label>
                    <input type="range" min="0.00" max="0.50" step="0.001" value={params.initialTheta} onChange={(e) => handleParamChange('initialTheta', e.target.value)} className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-blue-600 bg-slate-200" />
                  </div>

                  <div className="p-4 rounded-xl border bg-slate-50/50 border-slate-100">
                    <label className="flex justify-between text-[10px] font-black text-slate-500 mb-2 uppercase tracking-widest">
                        <span className="flex items-center gap-1.5"><ArrowDownToLine size={12} className="text-blue-500" /> 深度水分增益梯度</span>
                        <span className="font-mono text-blue-700">{(params.thetaGradient * 100).toFixed(3)} % / cm</span>
                    </label>
                    <input type="range" min="0.00" max="0.002" step="0.00005" value={params.thetaGradient} onChange={(e) => handleParamChange('thetaGradient', e.target.value)} className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-blue-600 bg-slate-200" />
                    <p className="mt-2 text-[9px] text-slate-400 font-medium italic">模拟自然界深度水分递增现象</p>
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-4 uppercase tracking-wider">
                      <Palette size={14} className="text-blue-500" /> 渲染主题
                  </label>
                  <div className="flex gap-2">
                      {COLORSCALES.map(cs => (
                          <button key={cs.value} onClick={() => setColorbar(cs.value)}
                            className={`flex-1 flex flex-col items-center gap-2 p-2 rounded-xl border transition-all ${colorbar === cs.value ? 'bg-blue-50 border-blue-300' : 'bg-white border-slate-200 hover:border-blue-200'}`}>
                            <div className={`w-full h-2 rounded ${cs.preview}`} />
                            <span className="text-[9px] font-black text-slate-500">{cs.name.split(' ')[0]}</span>
                          </button>
                      ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <label className="flex justify-between text-[10px] font-black text-slate-500 mb-2 uppercase tracking-widest">
                      <span className="flex items-center gap-1.5"><Timer size={12} className="text-indigo-500" /> 时间轴控制器 (t)</span>
                      <span className="font-mono text-indigo-700">{currentTime} min</span>
                  </label>
                  <input type="range" min="1" max="300" step="1" value={currentTime} onChange={(e) => setCurrentTime(parseInt(e.target.value))} className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-indigo-600 bg-slate-200" />
                </div>
              </div>
          </section>

          <button onClick={handleAnalyze} disabled={isAnalyzing} className="w-full flex items-center justify-center gap-2 py-5 bg-slate-900 text-white font-black rounded-3xl shadow-xl transition-all active:scale-95 disabled:opacity-50 border border-white/10">
            {isAnalyzing ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
            生成仿真科学报告 (Gemini AI)
          </button>
        </div>

        {/* Right Dashboard */}
        <div className="lg:col-span-8 space-y-6">
          {viewMode === '2d' && (
            <div className="space-y-6">
              <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfiltrationTimeChart data={infiltrationCurveData} />
                <InfiltrationRateChart data={infiltrationRateData} />
              </section>

              <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                <div className="flex items-center gap-3 mb-6 border-b border-slate-100 pb-4">
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><TableIcon size={20} /></div>
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-slate-800">关键监测点含水率矩阵 (θ)</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Time = {currentTime} min</span>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-center border-collapse">
                    <thead>
                      <tr>
                        <th className="p-3 border border-slate-100 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase">Z \ X (cm)</th>
                        {SPECIFIC_X.map(x => <th key={x} className="p-3 border border-slate-100 bg-slate-50 text-xs font-black text-slate-700">{x} cm</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {specificResults.map(row => (
                        <tr key={row.z}>
                          <td className="p-3 border border-slate-100 bg-slate-50 text-xs font-black text-slate-700">{row.z} cm</td>
                          {row.values.map((v, i) => (
                            <td key={i} className="p-3 border border-slate-200 font-mono text-sm font-bold text-blue-700 bg-blue-50/20">
                              {v.theta.toFixed(4)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Ruler size={20} /></div>
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-slate-800">二维入渗演变快照</span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">等值线间隔：(θs-θr)/7</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => window.print()} className="p-2 text-slate-400 hover:text-slate-600 transition-colors"><Download size={18}/></button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {multiTimeData.map((step, idx) => (
                    <div key={step.time}>
                      <ContourPlot 
                        ref={(el) => { plotRefs.current[idx] = el; }}
                        data={step.points}
                        time={step.time}
                        colorscale={colorbar}
                        theta_s={params.theta_s}
                        theta_r={params.theta_r}
                      />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {viewMode === '3d' && (
            <section className="animate-in fade-in zoom-in-95 duration-700 space-y-6">
               <ThreeDVisualization data={runFullTimeSeries(SPECIFIC_X, SPECIFIC_Z, 300, 15, params)} colorscale={colorbar} />
               <StochasticModelVisualization params={params} time={currentTime} />
            </section>
          )}

          {viewMode === 'equations' && (
            <EquationPanel params={params} time={currentTime} />
          )}

          {analysis && (
            <section className="bg-white p-10 rounded-3xl shadow-md border border-slate-200 relative overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-500">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-700" />
              <div className="flex items-center gap-3 mb-8 text-slate-800 font-black uppercase text-xs tracking-widest border-b border-slate-100 pb-6">
                <Sparkles size={18} className="text-blue-700" />
                <span>科研仿真分析报告</span>
              </div>
              <div className="prose prose-blue max-w-none text-slate-700 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                {analysis}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
