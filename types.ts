
export interface SoilParameters {
  bulkDensity: number;    // g/cm3
  theta_r: number;        // Residual water content (cm3/cm3)
  theta_s: number;        // Saturated water content (cm3/cm3)
  alpha: number;          // cm-1
  n: number;              // Dimensionless
  Ks: number;             // cm/min
  l: number;              // Dimensionless
  initialTheta: number;   // Initial moisture content at surface
  thetaGradient: number;  // Increase in moisture per cm depth
  // Physical composition
  clay: number;           // % < 0.002mm
  silt: number;           // % 0.002-0.05mm
  sand: number;           // % > 0.05mm
  soilType: string;
}

export interface GridPoint {
  x: number;
  z: number;
  theta: number;
  t?: number;
  cumulativeInfiltration?: number;
}

export interface SimulationResult {
  time: number;
  points: GridPoint[];
}
