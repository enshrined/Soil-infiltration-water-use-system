
import React from 'react';
import { GridPoint } from '../types';

interface HeatmapGridProps {
  points: GridPoint[];
  horizontalCoords: number[];
  verticalCoords: number[];
  theta_s: number;
  theta_r: number;
}

const HeatmapGrid: React.FC<HeatmapGridProps> = ({ 
  points, 
  horizontalCoords, 
  verticalCoords,
  theta_s,
  theta_r
}) => {
  // Helper to get color based on moisture
  const getColor = (theta: number) => {
    const intensity = (theta - theta_r) / (theta_s - theta_r);
    // Blue shades: lighter blue for drier, deeper navy for saturated
    const r = Math.round(230 - 200 * intensity);
    const g = Math.round(240 - 150 * intensity);
    const b = Math.round(255);
    return `rgb(${r}, ${g}, ${b})`;
  };

  return (
    <div className="overflow-x-auto p-4 bg-white rounded-xl shadow-sm border border-slate-200">
      <div className="min-w-max">
        <table className="border-collapse">
          <thead>
            <tr>
              <th className="p-2 border border-slate-100 bg-slate-50 text-xs text-slate-500 font-medium">Z \ X (cm)</th>
              {horizontalCoords.map(x => (
                <th key={x} className="p-4 border border-slate-100 bg-slate-50 text-sm font-semibold">{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {verticalCoords.map(z => (
              <tr key={z}>
                <td className="p-4 border border-slate-100 bg-slate-50 text-sm font-semibold">{z}</td>
                {horizontalCoords.map(x => {
                  const point = points.find(p => p.x === x && p.z === z);
                  const theta = point ? point.theta : 0;
                  return (
                    <td 
                      key={`${x}-${z}`} 
                      className="p-4 border border-slate-200 transition-all duration-500 text-center"
                      style={{ backgroundColor: getColor(theta) }}
                    >
                      <span className={`text-xs font-mono font-bold ${(theta - theta_r) / (theta_s - theta_r) > 0.5 ? 'text-white' : 'text-slate-700'}`}>
                        {theta.toFixed(4)}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between text-[10px] text-slate-400 uppercase tracking-widest font-semibold">
           <span>Dry ({theta_r.toFixed(3)})</span>
           <div className="h-2 flex-grow mx-4 rounded-full bg-gradient-to-r from-blue-50 to-blue-900 border border-slate-100"></div>
           <span>Saturated ({theta_s.toFixed(3)})</span>
        </div>
      </div>
    </div>
  );
};

export default HeatmapGrid;
