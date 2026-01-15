
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Download, Loader2, Dna, RefreshCw, Box, Layers, Sigma, MapPin, Activity, Timer, Gauge, Droplets, FlaskConical } from 'lucide-react';
import { SoilParameters } from '../types';
import { runStochasticSimulation, STOCHASTIC_FORMULAS, calculateFittingDynamics } from '../services/stochasticMath';

interface StochasticModelVisualizationProps {
  params: SoilParameters;
  time: number;
}

const StochasticModelVisualization: React.FC<StochasticModelVisualizationProps> = ({ params, time }) => {
  const plotRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [simulationId, setSimulationId] = useState(0); 
  const [viewMode, setViewMode] = useState<'2d_density' | '3d_spacetime'>('3d_spacetime');

  // Define t to avoid "Cannot find name 't'" error which can be triggered by LaTeX-style text interpretation
  const t = time;
  const maxSimTime = 300;
  
  const particles = useMemo(() => {
    return runStochasticSimulation(params, maxSimTime, 4000); 
  }, [params, maxSimTime, simulationId]);

  const dynamics = useMemo(() => {
    return calculateFittingDynamics(params);
  }, [params]);

  const downloadImage = async () => {
    if (!plotRef.current || isDownloading) return;
    setIsDownloading(true);
    try {
      // @ts-ignore
      const dataUrl = await window.Plotly.toImage(plotRef.current, {
        format: 'png',
        width: 1400,
        height: 1000,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `stochastic_3d_field_${viewMode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Export failed", e);
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    if (!plotRef.current) return;

    let traces = [];
    let layout = {};

    if (viewMode === '2d_density') {
      const finalSlice = particles.filter(p => p.time === maxSimTime);
      const x = finalSlice.map(p => p.x);
      const z = finalSlice.map(p => p.z);

      traces = [
        {
          x: x,
          y: z,
          name: 'Moisture θ',
          type: 'histogram2dcontour',
          colorscale: 'Blues',
          ncontours: 25,
          contours: {
            coloring: 'heatmap',
            showlabels: true,
            labelfont: { family: 'Arial', size: 10, color: 'white' }
          },
          colorbar: {
            title: { text: 'θ (Probability)', font: { size: 12 } },
            thickness: 15,
            len: 0.5
          },
          histnorm: 'probability density',
          smoothing: 1.5,
          reversescale: false
        }
      ];

      layout = {
        title: { text: `水分含量最终分布 θ(x,z) @ T=${maxSimTime}min`, font: { size: 16 } },
        xaxis: { title: '水平位置 X (cm)', range: [-45, 45], gridcolor: '#f1f5f9' },
        yaxis: { title: '土壤深度 Z (cm)', range: [75, 0], gridcolor: '#f1f5f9' },
        margin: { l: 60, r: 40, b: 60, t: 60 },
        paper_bgcolor: 'white',
        plot_bgcolor: '#f8fafc',
      };
    } else {
      const x = particles.map(p => p.x);
      const timeAxis = particles.map(p => p.time);
      const z = particles.map(p => p.z);

      traces.push({
        x: x,
        y: timeAxis,
        z: z,
        mode: 'markers',
        type: 'scatter3d',
        marker: {
          size: 1.5,
          color: timeAxis, 
          colorscale: 'Spectral',
          opacity: 0.35,
          reversescale: true
        },
        name: '水分运移场 (Particle Field)',
        hoverinfo: 'none'
      });

      const specX = [0, 15, 30, 45];
      const specZ = [10, 30, 50, 70];
      
      const gridX: number[] = [];
      const gridY: number[] = [];
      const gridZ: number[] = [];

      specX.forEach(sx => {
        specZ.forEach(sz => {
          gridX.push(sx);
          gridY.push(maxSimTime); 
          gridZ.push(sz);
          if (sx !== 0) {
            gridX.push(-sx);
            gridY.push(maxSimTime);
            gridZ.push(sz);
          }
        });
      });

      traces.push({
        x: gridX,
        y: gridY,
        z: gridZ,
        mode: 'markers',
        type: 'scatter3d',
        marker: {
          size: 5,
          color: '#e11d48',
          symbol: 'diamond',
          line: { color: 'white', width: 1 }
        },
        name: '指定监测网格 (Observation Grid)'
      });

      layout = {
        title: {
          text: '广域三维水分分布场 (X-Time-Z)',
          font: { size: 18, family: 'Arial, sans-serif', color: '#1e293b' }
        },
        scene: {
          xaxis: { title: 'X: 水平距离 (cm)', range: [-50, 50], backgroundcolor: '#f8fafc', showbackground: true },
          yaxis: { title: 'Y: 入渗时间 (min)', range: [0, 300], backgroundcolor: '#f8fafc', showbackground: true },
          zaxis: { title: 'Z: 深度 (cm)', range: [75, 0], backgroundcolor: '#f8fafc', showbackground: true },
          aspectratio: { x: 1, y: 1.2, z: 1 },
          camera: {
            eye: { x: 1.5, y: 1.5, z: 1.2 }
          }
        },
        margin: { l: 0, r: 0, b: 0, t: 40 },
        paper_bgcolor: 'white',
        legend: { x: 0.1, y: 0.9, font: { size: 10 } }
      };
    }

    // @ts-ignore
    window.Plotly.newPlot(plotRef.current, traces, layout, { responsive: true, displayModeBar: false });

    return () => {
      if (plotRef.current) {
        // @ts-ignore
        window.Plotly.purge(plotRef.current);
      }
    };
  }, [particles, viewMode, maxSimTime]);

  return (
    <div className="w-full bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden relative group mt-6">
      <div className="flex items-center justify-between px-6 py-5 border-b border-slate-50 bg-slate-50/50">
        <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600 rounded-2xl text-white shadow-lg shadow-indigo-100">
                <Dna size={24} />
            </div>
            <div className="flex flex-col">
                <h3 className="text-base font-black text-slate-800">“灌溉入渗水分数值模型”——动力学分析</h3>
                <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                    <span>Infiltration Dynamics Fitting</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                    <span className="text-indigo-600">距离与速度时变函数已就绪</span>
                </div>
            </div>
        </div>
        <div className="flex gap-3">
            <div className="flex bg-white rounded-2xl border border-slate-200 p-1 shadow-sm">
                <button 
                  onClick={() => setViewMode('3d_spacetime')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${viewMode === '3d_spacetime' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  <Box size={14} /> 3D 广域场
                </button>
                <button 
                  onClick={() => setViewMode('2d_density')}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${viewMode === '2d_density' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  <Layers size={14} /> 2D 概率剖面
                </button>
            </div>
            <button 
                onClick={() => setSimulationId(prev => prev + 1)}
                className="p-3 text-slate-400 hover:text-indigo-600 bg-white border border-slate-200 rounded-2xl transition-all shadow-sm active:scale-95"
                title="重新运行数值模拟"
            >
                <RefreshCw size={18} />
            </button>
            <button 
                onClick={downloadImage}
                disabled={isDownloading}
                className="flex items-center gap-2 px-5 bg-slate-900 text-white rounded-2xl transition-all text-xs font-black shadow-lg hover:bg-slate-800 disabled:opacity-50"
            >
                {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                导出 1400px
            </button>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Plot Area */}
        <div className="lg:col-span-8 border-r border-slate-100">
           <div className="relative">
              <div ref={plotRef} className="w-full h-[720px]" />
              
              <div className="absolute bottom-6 left-6 p-4 bg-white/80 backdrop-blur-md rounded-2xl border border-slate-200 shadow-xl max-w-[200px]">
                 <div className="flex items-center gap-2 mb-2">
                    <MapPin size={14} className="text-rose-600" />
                    <span className="text-[10px] font-black text-slate-700 uppercase">监测网格坐标</span>
                 </div>
                 <div className="space-y-1">
                    <div className="flex justify-between text-[9px] font-bold">
                        <span className="text-slate-400">Horizontal:</span>
                        <span className="text-slate-700">0, 15, 30, 45 cm</span>
                    </div>
                    <div className="flex justify-between text-[9px] font-bold">
                        <span className="text-slate-400">Vertical:</span>
                        <span className="text-slate-700">10, 30, 50, 70 cm</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>

        {/* Math & Info Area (Expanded for Dynamics Fitting) */}
        <div className="lg:col-span-4 bg-slate-50/30 p-8 flex flex-col gap-6 overflow-y-auto max-h-[720px] custom-scrollbar">
            <section>
              <div className="flex items-center gap-2 mb-4 text-indigo-700 font-black uppercase text-[10px] tracking-[0.2em] border-b border-indigo-100 pb-3">
                <Timer size={16} />
                <span>入渗动力学拟合函数</span>
              </div>
              
              <div className="space-y-4">
                {/* Vertical Dynamics Card */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                   <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-3 bg-blue-500 rounded-full" />
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">垂直入渗 (Vertical)</p>
                   </div>
                   <div className="space-y-3">
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold">距离函数 L(t):</span>
                        <div className="font-serif text-[13px] text-blue-700 italic bg-blue-50/50 py-2 rounded-lg border border-blue-100 text-center mt-1">
                          {dynamics.z_dist} <span className="text-[10px] not-italic text-slate-400 ml-1">cm</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold">速度函数 v(t):</span>
                        <div className="font-serif text-[13px] text-blue-700 italic bg-blue-50/50 py-2 rounded-lg border border-blue-100 text-center mt-1">
                          {dynamics.z_vel} <span className="text-[10px] not-italic text-slate-400 ml-1">cm/min</span>
                        </div>
                      </div>
                   </div>
                </div>

                {/* Horizontal Dynamics Card */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                   <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-3 bg-emerald-500 rounded-full" />
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">水平扩散 (Horizontal)</p>
                   </div>
                   <div className="space-y-3">
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold">距离函数 L(t):</span>
                        <div className="font-serif text-[13px] text-emerald-700 italic bg-emerald-50/50 py-2 rounded-lg border border-emerald-100 text-center mt-1">
                          {dynamics.x_dist} <span className="text-[10px] not-italic text-slate-400 ml-1">cm</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold">速度函数 v(t):</span>
                        <div className="font-serif text-[13px] text-emerald-700 italic bg-emerald-50/50 py-2 rounded-lg border border-emerald-100 text-center mt-1">
                          {dynamics.x_vel} <span className="text-[10px] not-italic text-slate-400 ml-1">cm/min</span>
                        </div>
                      </div>
                   </div>
                </div>
              </div>
            </section>

            {/* NEW PANEL: INTERMEDIATE PHYSICS MONITORING */}
            <section>
              <div className="flex items-center gap-2 mb-4 text-rose-700 font-black uppercase text-[10px] tracking-[0.2em] border-b border-rose-100 pb-3">
                <FlaskConical size={16} />
                <span>中间物理参数监测</span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
                   <div className="flex items-center gap-3">
                      <div className="p-2 bg-rose-50 rounded-lg text-rose-600"><Gauge size={14} /></div>
                      <div className="flex flex-col">
                         <span className="text-[10px] font-black text-slate-700 uppercase">吸渗率 (S)</span>
                         <span className="text-[9px] text-slate-400 font-bold">Sorptivity</span>
                      </div>
                   </div>
                   <span className="font-mono text-xs font-black text-rose-700">{dynamics.intermediate.S} <span className="text-[8px] text-slate-400">cm/min^0.5</span></span>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
                   <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Droplets size={14} /></div>
                      <div className="flex flex-col">
                         <span className="text-[10px] font-black text-slate-700 uppercase">水分亏缺 (Δθ)</span>
                         <span className="text-[9px] text-slate-400 font-bold">Moisture Deficit</span>
                      </div>
                   </div>
                   <span className="font-mono text-xs font-black text-blue-700">{dynamics.intermediate.deltaTheta} <span className="text-[8px] text-slate-400">cm3/cm3</span></span>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
                   <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600"><Sigma size={14} /></div>
                      <div className="flex flex-col">
                         <span className="text-[10px] font-black text-slate-700 uppercase">吸力头 (ψf)</span>
                         <span className="text-[9px] text-slate-400 font-bold">Mean Suction</span>
                      </div>
                   </div>
                   <span className="font-mono text-xs font-black text-indigo-700">{dynamics.intermediate.psi_f} <span className="text-[8px] text-slate-400">cm</span></span>
                </div>
              </div>
            </section>

            <section>
              <div className="flex items-center gap-2 mb-4 text-slate-500 font-black uppercase text-[10px] tracking-[0.2em] border-b border-slate-200 pb-3">
                <Sigma size={16} />
                <span>核心控制方程</span>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="text-center">
                   <p className="text-[10px] text-slate-400 mb-1 font-mono uppercase tracking-wider">粒子状态更新方程 (SDE)</p>
                   <div className="font-serif text-[11px] text-slate-800 italic bg-slate-50 py-2 rounded-xl border border-slate-100">
                     {STOCHASTIC_FORMULAS.vertical.formula}
                   </div>
                </div>
                <p className="text-[9px] text-slate-500 leading-relaxed text-center px-2">
                   通过数值模拟拟合得出上述动力学函数，用于预测湿润锋随时间的精确位置。
                </p>
              </div>
            </section>

            <section className="mt-auto">
              <div className="p-5 bg-slate-900 rounded-3xl text-white shadow-xl">
                <div className="flex items-center gap-2 mb-2">
                  <Activity size={14} className="text-indigo-400" />
                  <h4 className="text-[10px] font-black uppercase tracking-widest opacity-90">物理演化规律</h4>
                </div>
                <p className="text-[10px] font-medium leading-relaxed opacity-80">
                  垂直入渗由**基质势**和**重力势**共同驱动，因此包含 $\sqrt{t}$ 和 $t$ 两项；而水平扩散主要受**基质势（毛管力）**控制，遵循 $t^{0.5}$ 演化规律。
                </p>
              </div>
            </section>
        </div>
      </div>
    </div>
  );
};

export default StochasticModelVisualization;
