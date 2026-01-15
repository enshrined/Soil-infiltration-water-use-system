
import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { GridPoint } from '../types';

interface ThreeDVisualizationProps {
  data: GridPoint[];
  colorscale: string;
}

const ThreeDVisualization: React.FC<ThreeDVisualizationProps> = ({ data, colorscale }) => {
  const plotRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const downloadImage = async () => {
    if (!plotRef.current || isDownloading) return;
    setIsDownloading(true);
    try {
      // @ts-ignore
      // 10cm * 7cm at 300DPI is approx 1181 * 827 pixels
      const dataUrl = await window.Plotly.toImage(plotRef.current, {
        format: 'png',
        width: 1181,
        height: 827,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'soil_infiltration_3d_simulation_10x7cm.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("3D Download failed", e);
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    if (!plotRef.current || !data.length) return;

    const x = data.map(d => d.x);
    const y = data.map(d => d.t || 0); 
    const z = data.map(d => d.z);      
    const values = data.map(d => d.theta);

    const trace = {
      type: 'isosurface',
      x: x,
      y: y,
      z: z,
      value: values,
      isomin: Math.min(...values),
      isomax: Math.max(...values),
      surface: { 
        show: true, 
        count: 20, 
        fill: 0.95, 
      },
      caps: { x: { show: false }, y: { show: false }, z: { show: false } },
      spaceframe: { show: true, width: 0.05, opacity: 0.05 },
      colorscale: colorscale,
      colorbar: {
        title: { text: 'θ', side: 'top', font: { color: 'black', size: 22 } },
        thickness: 25,
        len: 0.45, // 进一步缩短色柱长度，使其更紧凑
        y: 0.5,
        yanchor: 'middle',
        x: 0.96,
        tickfont: { color: 'black', size: 16 }
      },
      opacity: 0.9,
      lighting: { ambient: 0.8, diffuse: 0.9, fresnel: 0.3, specular: 0.2, roughness: 0.3 },
      hoverinfo: 'x+y+z+value'
    };

    const layout = {
      margin: { l: 0, r: 0, b: 0, t: 30 }, 
      scene: {
        xaxis: { 
          title: { text: 'X (cm)', font: { size: 18 } }, 
          gridcolor: '#e2e8f0',
          tickvals: [0, 15, 30, 45],
          showbackground: true,
          backgroundcolor: 'white'
        },
        yaxis: { 
          title: { text: 'T (min)', font: { size: 18 } }, 
          gridcolor: '#e2e8f0',
          tickvals: [0, 60, 120, 180, 240, 300],
          showbackground: true,
          backgroundcolor: 'white'
        },
        zaxis: { 
          title: { text: 'Z (cm)', font: { size: 18 } }, 
          range: [80, 0], 
          gridcolor: '#e2e8f0',
          tickvals: [0, 20, 40, 60, 80],
          showbackground: true,
          backgroundcolor: 'white'
        },
        camera: { eye: { x: 1.6, y: 1.2, z: 0.8 } },
        aspectmode: 'manual',
        aspectratio: { x: 1, y: 1.2, z: 1 } 
      },
      paper_bgcolor: 'white',
      plot_bgcolor: 'white',
    };

    // @ts-ignore
    window.Plotly.newPlot(plotRef.current, [trace], layout, { responsive: true, displayModeBar: false });

    return () => {
      if (plotRef.current) {
        // @ts-ignore
        window.Plotly.purge(plotRef.current);
      }
    };
  }, [data, colorscale]);

  return (
    <div className="w-full bg-white rounded-2xl shadow-md border border-slate-200 overflow-hidden relative group">
      <button 
        onClick={downloadImage}
        disabled={isDownloading}
        className="absolute top-5 right-5 z-20 bg-white/95 backdrop-blur border border-slate-200 px-4 py-3 rounded-xl hover:bg-white text-indigo-600 shadow-2xl transition-all active:scale-90 flex items-center gap-2 font-black text-xs uppercase tracking-widest border border-indigo-100 disabled:opacity-50"
      >
        {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
        {isDownloading ? '处理中...' : '导出 10x7cm 图像'}
      </button>
      <div ref={plotRef} className="w-full h-[750px]" />
      <div className="p-5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <div className="flex flex-col">
          <p className="text-[11px] text-slate-700 font-black uppercase tracking-widest">广域三维分布场 (X-T-Z)</p>
          <p className="text-[10px] text-slate-400 font-bold italic">优化渲染：10x7cm 物理尺寸导出已就绪</p>
        </div>
      </div>
    </div>
  );
};

export default ThreeDVisualization;
