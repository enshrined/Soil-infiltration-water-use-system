
import React, { useEffect, useRef, useState } from 'react';
import { Download, Activity, Loader2 } from 'lucide-react';

interface InfiltrationTimeChartProps {
  data: { time: number; cumulative: number }[];
}

const InfiltrationTimeChart: React.FC<InfiltrationTimeChartProps> = ({ data }) => {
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
      const y = data.map(d => d.cumulative);

      // Create a specific trace for the export with thicker lines
      const exportTrace = {
        x: x,
        y: y,
        type: 'scatter',
        mode: 'lines', // Clean lines for publication
        line: {
          color: '#4f46e5', // Keep the blue color
          width: 5, // Thicker for high-res print
          shape: 'spline'
        },
        marker: {
          size: 0, // No markers for clean curve
        }
      };

      // Create a specific layout for publication quality
      const exportLayout = {
        width: width,
        height: height,
        margin: { l: 110, r: 40, b: 100, t: 80 }, // Margins for larger fonts
        title: {
          text: '累计入渗量随时间变化',
          font: { size: 32, color: 'black', family: 'Arial, sans-serif', weight: 'bold' }
        },
        xaxis: {
          title: { text: '时间 T (min)', font: { size: 28, color: 'black', weight: 'bold' } },
          gridcolor: '#e2e8f0',
          tickfont: { color: 'black', size: 24 },
          linecolor: 'black', // Black axis line
          linewidth: 3,
          mirror: true,
          ticks: 'outside',
          tickwidth: 3,
          ticklen: 8
        },
        yaxis: {
          title: { text: '累计入渗量 I (cm³/cm)', font: { size: 28, color: 'black', weight: 'bold' } },
          gridcolor: '#e2e8f0',
          tickfont: { color: 'black', size: 24 },
          linecolor: 'black', // Black axis line
          linewidth: 3,
          mirror: true,
          ticks: 'outside',
          tickwidth: 3,
          ticklen: 8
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
      link.download = 'cumulative_infiltration_9x6cm_pub.png';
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
    const y = data.map(d => d.cumulative);

    const trace = {
      x: x,
      y: y,
      type: 'scatter',
      mode: 'lines+markers',
      name: '累计入渗量',
      line: {
        color: '#4f46e5',
        width: 3,
        shape: 'spline'
      },
      marker: {
        size: 8,
        color: '#4f46e5',
        bordercolor: 'white',
        borderwidth: 2
      },
      fill: 'tozeroy',
      fillcolor: 'rgba(79, 70, 229, 0.08)'
    };

    const layout = {
      margin: { l: 70, r: 40, b: 60, t: 40 },
      hovermode: 'closest',
      xaxis: {
        title: { text: '时间 T (min)', font: { size: 14, color: '#1e293b', weight: 'bold' } },
        gridcolor: '#f1f5f9',
        tickfont: { color: '#64748b', size: 12 },
        linecolor: '#e2e8f0'
      },
      yaxis: {
        title: { text: '累计入渗量 I (cm³/cm)', font: { size: 14, color: '#1e293b', weight: 'bold' } },
        gridcolor: '#f1f5f9',
        tickfont: { color: '#64748b', size: 12 },
        linecolor: '#e2e8f0'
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
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative flex flex-col transition-all hover:shadow-md">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50 bg-slate-50/50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
            <Activity size={18} />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-black text-slate-800">累计入渗时变曲线</span>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">供水端水资源消耗量过程</span>
          </div>
        </div>
        <button 
          onClick={downloadImage}
          disabled={isExporting}
          className="flex items-center gap-2 px-4 py-2 text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all text-xs font-bold border border-transparent hover:border-indigo-100 disabled:opacity-50"
        >
          {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          导出 6x9cm 物理图
        </button>
      </div>
      <div ref={plotRef} className="w-full h-[350px]" />
      <div className="px-6 py-3 bg-slate-50/30 border-t border-slate-50">
        <p className="text-[10px] text-slate-500 font-medium italic">
          注：该曲线反映了随入渗时间增加，土壤剖面内总持水量的增加值（即累积入渗量）。单位为 cm³/cm（单位厚度土壤剖面的体积水量）。
        </p>
      </div>
    </div>
  );
};

export default InfiltrationTimeChart;
