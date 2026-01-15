
import { SoilParameters } from '../types';

export interface Particle {
  x: number;
  z: number;
  time: number; // Represents the Y-axis in visualization
}

/**
 * Dynamics fitting coefficients and intermediate physical parameters
 */
export interface FittingDynamics {
  z_dist: string; // Distance function for Z
  z_vel: string;  // Velocity function for Z
  x_dist: string; // Distance function for X
  x_vel: string;  // Velocity function for X
  intermediate: {
    S: number;          // Sorptivity (cm/min^0.5)
    deltaTheta: number; // Moisture deficit (cm3/cm3)
    psi_f: number;      // Mean suction head (cm)
    gravityTerm: number; // Gravity-driven flux component
    textureMod: number;  // Texture-based lateral modifier
  };
  params: {
    p1: number; // Term for t^0.5
    p2: number; // Term for t
    q1: number; // Horizontal capillary term
  }
}

/**
 * Mathematical formula definitions for UI display.
 */
export const STOCHASTIC_FORMULAS = {
  definition: {
    title: "水分含量定义 (Moisture Content)",
    formula: "θ(x, z, t) ∝ Probability(X_t=x, Z_t=z)",
    description: "水分含量 θ 表现为粒子在 t 时刻出现在 (x,z) 的概率密度"
  },
  lateral: {
    title: "水平扩散过程 (Horizontal Process)",
    formula: "dX_t = √(2D_h) · dW_1(t)",
    description: "表征水分随时间 t 在水平方向的随机扩散 (布朗运动)"
  },
  vertical: {
    title: "垂直入渗过程 (Vertical Process)",
    formula: "dZ_t = V(θ)·dt + √(2D_v) · dW_2(t)",
    description: "表征水分随时间 t 在垂直方向的对流-弥散运动"
  }
};

/**
 * Calculates fitting function coefficients and intermediate physical variables
 * based on Van Genuchten and Philip's infiltration theory.
 */
export const calculateFittingDynamics = (params: SoilParameters): FittingDynamics => {
  const deltaTheta = Math.max(0.01, params.theta_s - params.initialTheta);
  const psi_f = 1 / Math.max(0.001, params.alpha);
  
  // S (Sorptivity) coefficient: S = sqrt(2 * Ks * deltaTheta * psi_f)
  // Represents the soil's capacity to absorb water by capillarity.
  const S = Math.sqrt(2 * params.Ks * deltaTheta * psi_f);
  
  // Gravity term contribution is roughly proportional to Ks
  const gravityTerm = params.Ks;

  // Coefficients for Z(t) = p1*t^0.5 + p2*t
  const p1 = parseFloat((S / deltaTheta).toFixed(4));
  const p2 = parseFloat((params.Ks / deltaTheta).toFixed(4));
  
  // Coefficients for X(t) = q1*t^0.5
  const textureModifier = 0.6 + (params.clay / 100) * 0.4;
  const q1 = parseFloat((p1 * textureModifier).toFixed(4));

  return {
    z_dist: `Z(t) = ${p1}√t + ${p2}t`,
    z_vel: `v_z(t) = ${ (0.5 * p1).toFixed(4) }/√t + ${p2}`,
    x_dist: `X(t) = ${q1}√t`,
    x_vel: `v_x(t) = ${ (0.5 * q1).toFixed(4) }/√t`,
    intermediate: {
      S: parseFloat(S.toFixed(5)),
      deltaTheta: parseFloat(deltaTheta.toFixed(4)),
      psi_f: parseFloat(psi_f.toFixed(2)),
      gravityTerm: parseFloat(gravityTerm.toFixed(5)),
      textureMod: parseFloat(textureModifier.toFixed(3))
    },
    params: { p1, p2, q1 }
  };
};

/**
 * Simulates soil water movement using a Random Walk Particle Tracking (RWPT) method.
 * Records particle positions at multiple time steps to create a Space-Time-Depth volume.
 */
export const runStochasticSimulation = (
  params: SoilParameters, 
  maxTime: number, 
  numParticles: number = 3000 
): Particle[] => {
  const resultData: Particle[] = [];
  
  const particlesX = new Float32Array(numParticles).fill(0);
  const particlesZ = new Float32Array(numParticles).fill(0);

  const effectivePorosity = params.theta_s - params.theta_r;
  const poreVelocity = (params.Ks / Math.max(0.01, effectivePorosity)) * 0.8; 

  const lambda_L = 0.5 + (params.sand / 100) * 1.5; 
  const D_z = lambda_L * poreVelocity; 
  const capillarityFactor = (params.clay / 100) * 2.0 + (1 / Math.max(0.01, params.alpha)) * 0.005;
  const D_horizontal = capillarityFactor * 0.05 + poreVelocity * 0.1;

  const dt = 1.0; 
  const recordInterval = 10; 
  
  const sqrt2DhDt = Math.sqrt(2 * D_horizontal * dt);
  const sqrt2DzDt = Math.sqrt(2 * D_z * dt);
  const vDt = poreVelocity * dt;

  for (let t = 0; t <= maxTime; t += dt) {
    for (let i = 0; i < numParticles; i++) {
      const u1 = Math.random();
      const u2 = Math.random();
      const rand1 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      
      const u3 = Math.random();
      const u4 = Math.random();
      const rand2 = Math.sqrt(-2.0 * Math.log(u3)) * Math.cos(2.0 * Math.PI * u4);

      // SDE Update
      particlesX[i] += sqrt2DhDt * rand1;
      particlesZ[i] += vDt + sqrt2DzDt * rand2;

      // Boundary: Reflective surface
      if (particlesZ[i] < 0) particlesZ[i] = -particlesZ[i];
    }

    if (t % recordInterval === 0) {
      for (let i = 0; i < numParticles; i+=3) { 
        resultData.push({
          x: particlesX[i],
          z: particlesZ[i],
          time: t
        });
      }
    }
  }

  return resultData;
};
