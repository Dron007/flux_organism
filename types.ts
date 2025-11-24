export interface SimulationConfig {
  particleCount: number;
  res: number; // Grid cell size
  
  // Boid Physics
  maxSpeed: number;
  maxForce: number;
  perception: number;
  alignAmp: number;
  cohAmp: number;
  sepAmp: number;
  
  // Interaction
  flowStrength: number;
  trailChance: number;
  
  // Game of Life
  lifeSpeed: number; // Update grid every N frames
  deathRot: number; // Decay rate 0.0 - 1.0
}

export const DEFAULT_CONFIG: SimulationConfig = {
  particleCount: 2000,
  res: 2,              // Grid cell size (smaller = detailed but slower)
  
  // Boid Physics
  maxSpeed: 3,
  maxForce: 0.8,
  perception: 80,      // Perception radius
  alignAmp: 1.0,       // Alignment force
  cohAmp: 0.8,         // Cohesion force
  sepAmp: 120,         // Separation force
  
  // Interaction
  flowStrength: 10.0,  // How strongly "Life" pushes particles
  trailChance: 0.8,    // Chance to leave a trail (0.8 = 80%)
  
  // Game of Life
  lifeSpeed: 2,        // Update grid every N frames
  deathRot: 0.96       // Smooth decay trail (visual effect)
};