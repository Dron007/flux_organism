import React, { useEffect, useRef } from 'react';
import { SimulationConfig } from '../types';

interface SimulationCanvasProps {
  config: SimulationConfig;
  resetTrigger: number;
}

// --- Minimal Vector Class for Performance ---
class Vec {
  constructor(public x: number, public y: number) {}
  add(v: Vec) { this.x += v.x; this.y += v.y; return this; }
  sub(v: Vec) { this.x -= v.x; this.y -= v.y; return this; }
  mult(n: number) { this.x *= n; this.y *= n; return this; }
  div(n: number) { if (n !== 0) { this.x /= n; this.y /= n; } return this; }
  mag() { return Math.sqrt(this.x * this.x + this.y * this.y); }
  setMag(n: number) { return this.norm().mult(n); }
  norm() { let m = this.mag(); if (m > 0) this.div(m); return this; }
  limit(max: number) { if (this.mag() > max) this.setMag(max); return this; }
  dist(v: Vec) { return Math.sqrt((this.x - v.x) ** 2 + (this.y - v.y) ** 2); }
  copy() { return new Vec(this.x, this.y); }
}

// --- Boid Class ---
class Boid {
  pos: Vec;
  vel: Vec;
  acc: Vec;
  colorVal: number;
  width: number;
  height: number;

  constructor(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.pos = new Vec(Math.random() * w, Math.random() * h);
    this.vel = new Vec(Math.random() * 2 - 1, Math.random() * 2 - 1);
    this.acc = new Vec(0, 0);
    this.colorVal = 0;
  }

  edges() {
    if (this.pos.x > this.width) this.pos.x = 0;
    else if (this.pos.x < 0) this.pos.x = this.width;
    
    if (this.pos.y > this.height) this.pos.y = 0;
    else if (this.pos.y < 0) this.pos.y = this.height;
  }

  flock(boids: Boid[], cfg: SimulationConfig) {
    let align = new Vec(0, 0);
    let coh = new Vec(0, 0);
    let sep = new Vec(0, 0);
    let tot = 0;

    const maxChecks = 50; 
    let checks = 0;
    
    // Start at a random index to avoid bias
    const startIdx = Math.floor(Math.random() * boids.length);
    
    for (let i = 0; i < boids.length; i++) {
        let idx = (startIdx + i) % boids.length;
        let other = boids[idx];
        
        if (other === this) continue;
        
        let d = this.pos.dist(other.pos);
        if (d < cfg.perception && d > 0) {
            align.add(other.vel);
            coh.add(other.pos);
            
            let diff = this.pos.copy().sub(other.pos);
            diff.div(d * d); // Weight by distance
            sep.add(diff);
            
            tot++;
        }
        
        checks++;
        // optimization: approximate flocking by only checking subset
        if (checks > maxChecks) break; 
    }

    if (tot > 0) {
      align.div(tot).setMag(cfg.maxSpeed).sub(this.vel).limit(cfg.maxForce);
      coh.div(tot).sub(this.pos).setMag(cfg.maxSpeed).sub(this.vel).limit(cfg.maxForce);
      sep.div(tot).setMag(cfg.maxSpeed).sub(this.vel).limit(cfg.maxForce);
    }

    this.acc.add(align.mult(cfg.alignAmp));
    this.acc.add(coh.mult(cfg.cohAmp));
    this.acc.add(sep.mult(cfg.sepAmp));
  }

  followFlow(grid: Float32Array, cols: number, rows: number, cfg: SimulationConfig) {
    let x = Math.floor(this.pos.x / cfg.res);
    let y = Math.floor(this.pos.y / cfg.res);

    if (x >= 0 && x < cols && y >= 0 && y < rows) {
      const idx = y * cols + x;

      // A. Leave Trail
      if (Math.random() < cfg.trailChance) {
        grid[idx] = 1.0; 
      }

      // B. Read Field (The Gradient)
      let left = (x > 0) ? grid[y * cols + (x - 1)] : 0;
      let right = (x < cols - 1) ? grid[y * cols + (x + 1)] : 0;
      let up = (y > 0) ? grid[(y - 1) * cols + x] : 0;
      let down = (y < rows - 1) ? grid[(y + 1) * cols + x] : 0;

      let flow = new Vec(left - right, up - down);

      if (flow.mag() > 0) {
        // ROTATION: The core logic. Rotate gradient 90 degrees to surf the edge.
        let fluid = new Vec(-flow.y, flow.x);

        fluid.setMag(cfg.maxSpeed);
        let steer = fluid.sub(this.vel).limit(cfg.maxForce * 2); // Stronger steering for flow
        this.acc.add(steer.mult(cfg.flowStrength));

        this.colorVal = 255;
      } else {
        this.colorVal *= 0.9;
      }
    }
  }

  update(cfg: SimulationConfig) {
    this.pos.add(this.vel);
    this.vel.add(this.acc);
    this.vel.limit(cfg.maxSpeed);
    this.acc.mult(0);
    this.edges();
  }

  draw(ctx: CanvasRenderingContext2D) {
    // Dynamic coloring based on flow interaction
    // Blueish-White normally, Bright Cyan/Green when surfing flow
    let r = 50 + this.colorVal * 0.5; // 50 -> 177
    let g = 100 + this.colorVal * 0.8; // 100 -> 300 (clamped 255)
    let b = 255;
    
    // Clamp
    g = Math.min(255, g);
    r = Math.min(255, r);

    ctx.fillStyle = `rgb(${r},${g},${b})`;
    // Slightly larger particles for visibility
    ctx.fillRect(this.pos.x, this.pos.y, 2, 2);
  }
}

const SimulationCanvas: React.FC<SimulationCanvasProps> = ({ config, resetTrigger }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Simulation State Refs (Mutable to avoid React re-renders)
  const state = useRef({
    boids: [] as Boid[],
    grid: new Float32Array(0),
    nextGrid: new Float32Array(0),
    cols: 0,
    rows: 0,
    width: 0,
    height: 0,
    frames: 0,
    rafId: 0
  });

  // Keep config in a ref so loop can access latest without dependency change
  const configRef = useRef(config);
  useEffect(() => { configRef.current = config; }, [config]);

  // --- Initialization ---
  const initSimulation = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const w = container.clientWidth;
    const h = container.clientHeight;
    
    // Set actual canvas size (avoid scaling artifacts)
    canvas.width = w;
    canvas.height = h;

    const s = state.current;
    s.width = w;
    s.height = h;
    s.cols = Math.ceil(w / config.res);
    s.rows = Math.ceil(h / config.res);

    // Init Grids
    const size = s.cols * s.rows;
    s.grid = new Float32Array(size).fill(0);
    s.nextGrid = new Float32Array(size).fill(0);

    // Init Boids
    s.boids = [];
    for (let i = 0; i < config.particleCount; i++) {
      s.boids.push(new Boid(w, h));
    }
    
    s.frames = 0;
  };

  // --- Reset or Init on Config Change ---
  useEffect(() => {
    initSimulation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetTrigger, config.particleCount, config.res]); // Only full re-init on these structural changes

  // --- Game of Life Logic ---
  const updateLife = () => {
    const s = state.current;
    const cfg = configRef.current;
    const { cols, rows, grid, nextGrid } = s;

    // We iterate 1D array as 2D
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const idx = y * cols + x;
        
        // Count neighbors
        let neighbors = 0;
        
        // Kernel 3x3
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            if (i === 0 && j === 0) continue;
            
            const nx = (x + i + cols) % cols;
            const ny = (y + j + rows) % rows;
            const nIdx = ny * cols + nx;
            
            if (grid[nIdx] > 0.5) neighbors++;
          }
        }

        const val = grid[idx];
        let nextVal = val;

        if (val > 0.5) { // Alive
           // Underpopulation or Overpopulation -> Death
           if (neighbors < 2 || neighbors > 3) nextVal = 0;
           else nextVal = 1; // Survival
        } else { // Dead
           if (neighbors === 3) nextVal = 1; // Reproduction
           else nextVal = val * cfg.deathRot; // Decay/Inertia
        }

        nextGrid[idx] = nextVal;
      }
    }

    // Swap buffers
    s.grid = nextGrid;
    s.nextGrid = grid; // Reuse the old array for next frame to avoid GC
  };

  // --- Render Loop ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Fixed: Define 's' here so it is available to loop and cleanup
    const s = state.current;

    const loop = () => {
      const cfg = configRef.current;

      // 1. Trails / Motion Blur
      ctx.fillStyle = 'rgba(5, 5, 5, 0.25)'; // Hardcoded background fade
      ctx.fillRect(0, 0, s.width, s.height);

      // 2. Update Life
      if (s.frames % Math.floor(cfg.lifeSpeed) === 0) {
        updateLife();
      }

      // 3. Draw Grid (Optimized)
      // We only draw cells that are visible (> threshold)
      const threshold = 0.05;
      for (let i = 0; i < s.grid.length; i++) {
        const val = s.grid[i];
        if (val > threshold) {
          const x = i % s.cols;
          const y = Math.floor(i / s.cols);
          
          // Green/Teal glow
          // Opacity depends on "aliveness"
          ctx.fillStyle = `rgba(0, 255, 128, ${val * 0.18})`;
          ctx.fillRect(x * cfg.res, y * cfg.res, cfg.res, cfg.res);
        }
      }

      // 4. Update and Draw Boids
      for (let b of s.boids) {
        b.flock(s.boids, cfg);
        b.followFlow(s.grid, s.cols, s.rows, cfg);
        b.update(cfg);
        b.draw(ctx);
      }

      s.frames++;
      s.rafId = requestAnimationFrame(loop);
    };

    s.rafId = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(s.rafId);
  }, []); // Run loop once, internal state handles config updates

  // --- Interaction ---
  const handleInteraction = (e: React.MouseEvent) => {
    // Renaming 's' to 'simState' to avoid potential scope/linting confusion
    const simState = state.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if(!rect) return;
    
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // 1. Explode boids near click
    simState.boids.forEach(b => {
        const d = Math.sqrt((b.pos.x - mx)**2 + (b.pos.y - my)**2);
        if (d < 200) {
            const force = new Vec(b.pos.x - mx, b.pos.y - my);
            force.norm().mult(10); // Explosion force
            b.vel.add(force);
        }
    });

    // 2. Inject Life noise
    const cx = Math.floor(mx / config.res);
    const cy = Math.floor(my / config.res);
    const rad = 10;
    
    for(let i = -rad; i <= rad; i++) {
        for(let j = -rad; j <= rad; j++) {
            if (Math.random() > 0.5) continue;
            
            const nx = (cx + i + simState.cols) % simState.cols;
            const ny = (cy + j + simState.rows) % simState.rows;
            simState.grid[ny * simState.cols + nx] = 1;
        }
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full">
      <canvas 
        ref={canvasRef} 
        onClick={handleInteraction}
        className="block cursor-pointer active:cursor-move"
      />
    </div>
  );
};

export default SimulationCanvas;