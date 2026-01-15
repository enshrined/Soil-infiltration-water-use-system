
import React, { useMemo } from 'react';
import { SoilParameters } from '../types';
import { calculateFittingDynamics } from '../services/stochasticMath';
import { 
  Calculator, 
  ArrowDown, 
  ArrowRight, 
  Droplets, 
  Timer, 
  Sigma, 
  FileText, 
  BookOpen, 
  Link2, 
  Cpu,
  Layers
} from 'lucide-react';

interface EquationPanelProps {
  params: SoilParameters;
  time: number;
}

const EquationPanel: React.FC<EquationPanelProps> = ({ params, time }) => {
  const t = Math.max(0.1, time);
  const dynamics = useMemo(() => calculateFittingDynamics(params), [params]);
  
  const { p1, p2, q1 } = dynamics.params;
  const { S, deltaTheta, psi_f, gravityTerm } = dynamics.intermediate;

  // Calculate current specific values
  const currentZ = p1 * Math.sqrt(t) + p2 * t;
  const currentX = q1 * Math.sqrt(t);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      {/* 1. Header Section */}
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="p-4 bg-indigo-600 rounded-2xl text-white shadow-xl shadow-indigo-100">
            <Calculator size={28} />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800">土壤水分动力学方程推导</h2>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">
              基于 Richards 方程与 Philip 理论的解析推导
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 bg-slate-50 px-6 py-3 rounded-2xl border border-slate-100">
          <Timer size={18} className="text-indigo-500" />
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-slate-400 uppercase">当前计算步长 (t)</span>
            <span className="text-lg font-mono font-black text-indigo-700">{t} <span className="text-xs font-normal text-slate-500 italic">min</span></span>
          </div>
        </div>
      </div>

      {/* 2. CORE: Richards Equation & VGM Model Section */}
      <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Sigma size={160} />
        </div>
        
        <div className="flex items-center gap-3 mb-8">
          <BookOpen size={24} className="text-indigo-400" />
          <h3 className="text-sm font-black uppercase tracking-[0.3em] text-indigo-100">底层物理模型：二维 Richards 方程</h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* PDE Display */}
          <div className="lg:col-span-7 space-y-8">
            <div className="bg-white/5 backdrop-blur-md p-8 rounded-3xl border border-white/10 text-center">
              <p className="text-[10px] text-indigo-300 font-black mb-4 uppercase tracking-widest">Governing Equation (PDE)</p>
              <div className="font-serif text-2xl italic leading-relaxed text-indigo-50">
                ∂θ / ∂t = ∇ · [K(h) ∇H]
              </div>
              <div className="mt-4 font-serif text-lg italic text-slate-400 border-t border-white/5 pt-4">
                ∂θ/∂t = ∂/∂x[K(h)∂h/∂x] + ∂/∂z[K(h)(∂h/∂z - 1)]
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <span className="text-[10px] font-black text-indigo-400 uppercase">基质势项 (扩散)</span>
                <p className="text-[11px] opacity-70 mt-1">控制水分在干燥孔隙中的吸渗运动，决定了前锋的非饱和扩散程度。</p>
              </div>
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <span className="text-[10px] font-black text-rose-400 uppercase">重力势项 (对流)</span>
                <p className="text-[11px] opacity-70 mt-1">仅作用于 Z 轴，使垂直入渗深度随时间呈线性稳态增长趋势。</p>
              </div>
            </div>
          </div>

          {/* Parameter Mapping */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                <Link2 size={14} className="text-indigo-500" /> 参数确定依据 (Input to Model)
              </h4>
              <ul className="space-y-3">
                {[
                  { label: '导水容量', params: 'Ks, l', desc: '确定饱和与非饱和状态下的流量上限' },
                  { label: '持水曲线', params: 'α, n, θs, θr', desc: '确定吸力h与含水率θ的非线性对应关系' },
                  { label: '初始边界', params: 'θi, ρb', desc: '设定基质势梯度初始条件与孔隙度约束' }
                ].map((item, idx) => (
                  <li key={idx} className="flex gap-4 p-4 bg-white/5 rounded-2xl hover:bg-white/10 transition-colors">
                    <div className="text-indigo-400 font-black text-xs pt-1">{idx+1}</div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-200">{item.label}</span>
                        <span className="text-[10px] font-mono text-indigo-400 bg-indigo-400/10 px-2 rounded-full">{item.params}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">{item.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Numerical Equations Section (The 4 Boxes) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Vertical Depth Z(t) */}
        <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-5"><ArrowDown size={80} /></div>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><ArrowDown size={18} /></div>
            <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">垂直入渗深度方程</h3>
          </div>
          <div className="space-y-6">
            <div className="bg-slate-50 p-6 rounded-2xl">
              <div className="font-serif text-lg italic text-slate-700 text-center">
                Z(t) = (S / Δθ)√t + (K_s / Δθ)t
              </div>
            </div>
            <div className="font-mono text-sm bg-blue-50/50 p-4 rounded-xl border border-blue-100 text-blue-800 font-bold">
              Z(t) = {p1} · t<sup>0.5</sup> + {p2} · t
            </div>
            <div className="flex justify-between items-center text-[11px] font-bold text-slate-500">
              <span>t = {t} min:</span>
              <span className="text-lg font-black text-slate-800 font-mono">Z = {currentZ.toFixed(2)} cm</span>
            </div>
          </div>
        </div>

        {/* Horizontal Distance X(t) */}
        <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-5"><ArrowRight size={80} /></div>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><ArrowRight size={18} /></div>
            <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">水平扩散距离方程</h3>
          </div>
          <div className="space-y-6">
            <div className="bg-slate-50 p-6 rounded-2xl">
              <div className="font-serif text-lg italic text-slate-700 text-center">
                X(t) = λ<sub>h</sub> · (S / Δθ) · √t
              </div>
            </div>
            <div className="font-mono text-sm bg-emerald-50/50 p-4 rounded-xl border border-emerald-100 text-emerald-800 font-bold">
              X(t) = {q1} · t<sup>0.5</sup>
            </div>
            <div className="flex justify-between items-center text-[11px] font-bold text-slate-500">
              <span>t = {t} min:</span>
              <span className="text-lg font-black text-slate-800 font-mono">X = {currentX.toFixed(2)} cm</span>
            </div>
          </div>
        </div>

        {/* Vertical Distribution theta(z,t) */}
        <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Droplets size={18} /></div>
            <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">垂直含水率分布函数</h3>
          </div>
          <div className="space-y-6">
            <div className="bg-slate-50 p-5 rounded-2xl text-[11px] font-serif italic text-slate-600 leading-relaxed text-center">
              θ(z, t) = θ<sub>i</sub> + (θ<sub>s</sub> - θ<sub>i</sub>) · [1 - erf(z / Z(t))]
            </div>
            <div className="font-mono text-[11px] bg-slate-900 text-indigo-300 p-5 rounded-2xl border border-indigo-500/20 leading-loose">
              θ(z, t) = {params.initialTheta} + {(params.theta_s - params.initialTheta).toFixed(3)} · <br/>
              [ 1 - erf( z / ({p1}√t + {p2}t) ) ]
            </div>
          </div>
        </div>

        {/* Horizontal Distribution theta(x,t) */}
        <div className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg"><Sigma size={18} /></div>
            <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">水平含水率分布函数</h3>
          </div>
          <div className="space-y-6">
            <div className="bg-slate-50 p-5 rounded-2xl text-[11px] font-serif italic text-slate-600 leading-relaxed text-center">
              θ(x, t) = θ<sub>i</sub> + (θ<sub>s</sub> - θ<sub>i</sub>) · [1 - erf(x / X(t))]
            </div>
            <div className="font-mono text-[11px] bg-slate-900 text-emerald-300 p-5 rounded-2xl border border-emerald-500/20 leading-loose">
              θ(x, t) = {params.initialTheta} + {(params.theta_s - params.initialTheta).toFixed(3)} · <br/>
              [ 1 - erf( x / ({q1}√t) ) ]
            </div>
          </div>
        </div>
      </div>

      {/* 4. Scaling Laws & Determinist Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Cpu size={20} className="text-indigo-600" />
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-800">计算反演逻辑 (Inversion Logic)</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-[11px]">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase"><Layers size={12}/> 物理相似性变换</div>
              <p className="text-slate-500 leading-relaxed">
                利用 <b>Boltzmann 变换</b>，将偏微分方程转化为常微分方程，从而解出吸渗率 <b>S</b>。这是连接微观 VGM 参数与宏观入渗深度方程的物理桥梁。
              </p>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-rose-600 font-bold uppercase"><Sigma size={12}/> 误差函数 erf() 映射</div>
              <p className="text-slate-500 leading-relaxed">
                水分前锋并非阶跃，而是由于扩散系数 <b>D(θ)</b> 的非线性导致的平滑过渡，在模型中采用误差函数近似表达这种统计分布。
              </p>
            </div>
          </div>
        </div>

        <div className="bg-indigo-600 p-8 rounded-[2rem] text-white shadow-xl shadow-indigo-100 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <FileText size={18} />
            <span className="text-[10px] font-black uppercase tracking-widest">参数物理意义总结</span>
          </div>
          <div className="space-y-3 mt-auto">
             <div className="flex justify-between border-b border-white/20 pb-2">
                <span className="text-[10px] opacity-70">主控吸力强度</span>
                <span className="font-mono text-[11px] font-bold">1/α</span>
             </div>
             <div className="flex justify-between border-b border-white/20 pb-2">
                <span className="text-[10px] opacity-70">孔隙连通性</span>
                <span className="font-mono text-[11px] font-bold">n, l</span>
             </div>
             <div className="flex justify-between">
                <span className="text-[10px] opacity-70">总蓄水通量</span>
                <span className="font-mono text-[11px] font-bold">Ks, Δθ</span>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EquationPanel;
