
import React, { useEffect, useRef, useState } from 'react';
import { Download, Zap, Loader2 } from 'lucide-react';

interface InfiltrationRateChartProps {
  data: { time: number; rate: number }[];
}

const InfiltrationRateChart: React.FC<InfiltrationRateChartProps> = ({ data }) => {
  const plotRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  const downloadImage = async () => {
    if (!plotRef.current || isExporting) return;
    setIsExporting(true);

    try {
      // Physical size: 9cm x 6cm at 300 DPI
      // Width: 9 / 2.54 * 300 ≈ 1063 px
      // Height: 6 / 2.54 * 300 ≈ 709 px
      const width = 1063;
      const height = 709;

      const x = data.map(d => d.time);
      const y = data.map(d => d.rate);

      // Create a specific trace for the export
      const exportTrace = {
        x: x,
        y: y,
        type: 'scatter',
        mode: 'lines',
        line: {
          color: '#10b981', // Emerald 500
          width: 5,
          shape: 'spline'
        },
        marker: {
          size: 0,
        }
      };

      // Create a specific layout for publication quality
      const exportLayout = {
        width: width,
        height: height,
        margin: { l: 110, r: 40, b: 100, t: 80 },
        title: {
          text: '入渗速率时变过程',
          font: { size: 32, color: 'black', family: 'Arial, sans-serif', weight: 'bold' }
        },
        xaxis: {
          title: { text: '时间 T (min)', font: { size: 28, color: 'black', weight: 'bold' } },
          gridcolor: '#e2e8f0',
          tickfont: { color: 'black', size: 24 },
          linecolor: 'black',
          linewidth: 3,
          mirror: true,
          ticks: 'outside',
          tickwidth: 3,
          ticklen: 8
        },
        yaxis: {
          title: { text: '入渗速率 i (cm³/cm/min)', font: { size: 28, color: 'black', weight: 'bold' } },
          gridcolor: '#e2e8f0',
          tickfont: { color: 'black', size: 24 },
          linecolor: 'black',
          linewidth: 3,
          mirror: true,
          ticks: 'outside',
          tickwidth: 3,
          ticklen: 8,
          rangemode: 'tozero'
        },
        paper_bgcolor: 'white',
        plot_bgcolor: 'white',
        showlegend: false
      };

      // @ts-ignore
      const dataUrl = await window.Plotly.toImage({ 
        data: [exportTrace], 
        layout: exportLayout 
      }, {
        format: 'png',
        width: width,
        height: height,
        scale: 1
      });

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'infiltration_rate_9x6cm_pub.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Export failed", e);
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (!plotRef.current || !data.length) return;

    const x = data.map(d => d.time);
    const y = data.map(d => d.rate);

    const trace = {
      x: x,
      y: y,
      type: 'scatter',
      mode: 'lines+markers',
      name: '入渗速率',
      line: {
        color: '#10b981', // Emerald 500
        width: 3,
        shape: 'spline'
      },
      marker: {
        size: 6,
        color: '#10b981',
        bordercolor: 'white',
        borderwidth: 2
      },
      fill: 'tozeroy',
      fillcolor: 'rgba(16, 185, 129, 0.08)'
    };

    const layout = {
      margin: { l: 80, r: 40, b: 60, t: 40 }, 
      hovermode: 'closest',
      xaxis: {
        title: { text: '时间 T (min)', font: { size: 14, color: '#1e293b', weight: 'bold' } },
        gridcolor: '#f1f5f9',
        tickfont: { color: '#64748b', size: 12 },
        linecolor: '#e2e8f0'
      },
      yaxis: {
        title: { text: '入渗速率 i (cm³/cm/min)', font: { size: 14, color: '#1e293b', weight: 'bold' } },
        gridcolor: '#f1f5f9',
        tickfont: { color: '#64748b', size: 12 },
        linecolor: '#e2e8f0',
        rangemode: 'tozero'
      },
      paper_bgcolor: 'white',
      plot_bgcolor: 'white',
      autosize: true
    };

    // @ts-ignore
    window.Plotly.newPlot(plotRef.current, [trace], layout, { responsive: true, displayModeBar: false });

    return () => {
      if (plotRef.current) {
        // @ts-ignore
        window.Plotly.purge(plotRef.current);
      }
    };
  }, [data]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative flex flex-col transition-all hover:shadow-md hover:border-emerald-100">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50 bg-slate-50/50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600">
            <Zap size={18} />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-black text-slate-800">入渗速率时变曲线</span>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">水流通量衰减过程 (i)</span>
          </div>
        </div>
        <button 
          onClick={downloadImage}
          disabled={isExporting}
          className="flex items-center gap-2 px-4 py-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all text-xs font-bold border border-transparent hover:border-emerald-100 disabled:opacity-50"
        >
          {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          导出 6x9cm 物理图
        </button>
      </div>
      <div ref={plotRef} className="w-full h-[350px]" />
      <div className="px-6 py-3 bg-slate-50/30 border-t border-slate-50">
        <p className="text-[10px] text-slate-500 font-medium italic">
          注：入渗速率通常随时间呈指数衰减，并最终趋近于饱和导水率 (Ks)。单位表示单位宽度土壤截面的体积流量。
        </p>
      </div>
    </div>
  );
};

export default InfiltrationRateChart;
