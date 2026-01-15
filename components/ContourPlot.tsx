
import { Download, Clock, Loader2 } from 'lucide-react';
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { GridPoint } from '../types';

interface ContourPlotProps {
  data: GridPoint[];
  time: number;
  colorscale: string;
  theta_s: number;
  theta_r: number;
}

export interface ContourPlotHandle {
  download: () => void;
}

const ContourPlot = forwardRef<ContourPlotHandle, ContourPlotProps>(({ data, time, colorscale, theta_s, theta_r }, ref) => {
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
      link.download = `soil_2d_infiltration_T${time}min_10x7cm.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Download failed", e);
    } finally {
      setIsDownloading(false);
    }
  };

  useImperativeHandle(ref, () => ({
    download: downloadImage
  }));

  useEffect(() => {
    if (!plotRef.current || !data.length) return;

    const xCoords = Array.from(new Set(data.map(d => d.x))).sort((a: number, b: number) => a - b);
    const zCoords = Array.from(new Set(data.map(d => d.z))).sort((a: number, b: number) => a - b);

    const zData: number[][] = [];
    for (let i = 0; i < zCoords.length; i++) {
      const row: number[] = [];
      for (let j = 0; j < xCoords.length; j++) {
        const point = data.find(p => p.x === xCoords[j] && p.z === zCoords[i]);
        row.push(point ? point.theta : theta_r);
      }
      zData.push(row);
    }

    const trace = {
      z: zData,
      x: xCoords,
      y: zCoords,
      type: 'contour',
      colorscale: colorscale,
      autocontour: false,
      contours: {
        start: theta_r,
        end: theta_s,
        size: (theta_s - theta_r) / 7,
        showlabels: true,
        labelfont: {
          family: 'Arial, sans-serif',
          size: 26, 
          color: 'rgba(0,0,0,1)'
        },
      },
      line: {
        smoothing: 1.3,
        width: 2.5,
        color: 'rgba(0,0,0,0.6)'
      },
      colorbar: {
        title: {
          text: 'θ',
          font: { color: 'black', size: 24 } 
        },
        thickness: 20,
        len: 0.6, // 缩短色柱长度为总高度的 60%
        y: 0.5,   // 居中显示
        yanchor: 'middle',
        tickfont: { color: 'black', size: 20 }
      },
    };

    const layout = {
      title: {
        text: `T = ${time} min`,
        font: { size: 32, color: '#0f172a', family: 'Arial, sans-serif' },
        y: 0.96,
        x: 0.5,
        xanchor: 'center'
      },
      xaxis: {
        title: { text: 'X (cm)', font: { size: 28, color: '#1e293b' } },
        range: [0, 45],
        gridcolor: '#e2e8f0',
        tickfont: { color: '#334155', size: 28 },
        linecolor: '#64748b',
        mirror: true,
        linewidth: 3,
        zeroline: false
      },
      yaxis: {
        title: { text: 'Z (cm)', font: { size: 28, color: '#1e293b' } },
        range: [70, 0],
        gridcolor: '#e2e8f0',
        tickfont: { color: '#334155', size: 28 },
        linecolor: '#64748b',
        mirror: true,
        linewidth: 3,
        zeroline: false
      },
      margin: { l: 130, r: 80, b: 130, t: 90 }, 
      paper_bgcolor: 'white',
      plot_bgcolor: 'white',
      autosize: true
    };

    // @ts-ignore
    window.Plotly.newPlot(plotRef.current, [trace], layout, { 
      responsive: true, 
      displayModeBar: false 
    });

    return () => {
      if (plotRef.current) {
        // @ts-ignore
        window.Plotly.purge(plotRef.current);
      }
    };
  }, [data, time, colorscale, theta_s, theta_r]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative flex flex-col group transition-all hover:shadow-md hover:border-indigo-100">
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-50 bg-slate-50/30">
        <div className="flex items-center gap-2 text-slate-500">
          <Clock size={12} className="text-slate-400" />
          <span className="text-[10px] font-bold uppercase tracking-tight">{time} 分钟快照</span>
        </div>
        <button 
          onClick={downloadImage}
          disabled={isDownloading}
          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-all"
        >
          {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
        </button>
      </div>
      <div ref={plotRef} className="w-full h-[320px]" />
      <div className="px-4 py-3 bg-slate-50/20 border-t border-slate-50 text-center">
        <button 
          onClick={downloadImage}
          disabled={isDownloading}
          className="text-[11px] font-black text-indigo-600 hover:text-indigo-800 transition-colors uppercase tracking-widest flex items-center justify-center gap-1.5 mx-auto"
        >
          {isDownloading ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
          {isDownloading ? '准备中...' : '导出 10x7cm 图像'}
        </button>
      </div>
    </div>
  );
});

export default ContourPlot;
