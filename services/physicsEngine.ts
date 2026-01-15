
import { SoilParameters, GridPoint } from '../types';

/**
 * Calculates water content at (x, z) at time t using the deterministic Philip's infiltration model
 * adapted for 2D/3D visualization with Van Genuchten based shaping.
 */
export const calculateWaterContent = (
  x: number,
  z: number,
  t: number,
  params: SoilParameters
): number => {
  const pointInitialTheta = getPointSpecificInitialTheta(x, z, params);
  
  if (t <= 0) return Math.max(params.theta_r, Math.min(params.theta_s, pointInitialTheta));

  const { theta_r, theta_s, Ks, alpha } = params;
  
  // Capillary potential approximation
  const psi_f = 1 / Math.max(0.0001, alpha); 
  const S = Math.sqrt(2 * Ks * (theta_s - pointInitialTheta) * psi_f);
  const deltaTheta = theta_s - pointInitialTheta;
  
  // 2D Infiltration front propagation (Vertical and Horizontal)
  const zFront = (S * Math.sqrt(t) + Ks * t) / Math.max(0.001, deltaTheta);
  const xFront = (S * Math.sqrt(t)) / Math.max(0.001, deltaTheta);

  const normalizedDistance = Math.sqrt(Math.pow(x / Math.max(0.1, xFront), 2) + Math.pow(z / Math.max(0.1, zFront), 2));

  if (normalizedDistance > 1.4) {
    return Math.max(theta_r, Math.min(theta_s, pointInitialTheta));
  }

  // Logistic transition for the wetting front
  const sharpness = 12;
  const factor = 1 / (1 + Math.exp(sharpness * (normalizedDistance - 0.95)));
  
  let theta = pointInitialTheta + (theta_s - pointInitialTheta) * factor;

  return Math.max(theta_r, Math.min(theta_s, theta));
};

/**
 * Adds spatial variation and depth-dependent gradient to initial moisture.
 */
const getPointSpecificInitialTheta = (x: number, z: number, params: SoilParameters): number => {
  const { initialTheta, thetaGradient } = params;
  
  // Linear increase with depth: theta_i = base + z * gradient
  const depthBonus = z * (thetaGradient || 0); 
  const gradientTheta = initialTheta + depthBonus;
  
  // Micro-noise for realism
  const val = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  const noise = (val - Math.floor(val)) - 0.5; 
  const perturbation = noise * 0.0008; 
  
  return gradientTheta + perturbation;
};

export const calculateCumulativeInfiltration = (t: number, params: SoilParameters): number => {
  if (t <= 0) return 0;
  const { theta_s, theta_r, initialTheta, Ks, alpha } = params;
  const effectiveThetaI = Math.max(theta_r, initialTheta);
  const deltaTheta = Math.max(0.001, theta_s - effectiveThetaI);
  const psi_f = 1 / Math.max(0.001, alpha);
  const S = Math.sqrt(2 * Ks * deltaTheta * psi_f);
  const A = Ks * 0.4; 
  const GEOMETRY_WIDTH_FACTOR = 25.0; // Volume scaling for 3D estimation
  return (S * Math.sqrt(t) + A * t) * GEOMETRY_WIDTH_FACTOR;
};

export const runFullTimeSeries = (
  xCoords: number[],
  zCoords: number[],
  maxTime: number,
  step: number,
  params: SoilParameters
): GridPoint[] => {
  const results: GridPoint[] = [];
  for (let t = 0; t <= maxTime; t += step) {
    const cumul = calculateCumulativeInfiltration(t, params);
    for (const x of xCoords) {
      for (const z of zCoords) {
        results.push({
          x,
          z,
          t,
          theta: calculateWaterContent(x, z, t, params),
          cumulativeInfiltration: cumul
        });
      }
    }
  }
  return results;
};
