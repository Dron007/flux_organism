import React from 'react';
import { SimulationConfig } from '../types';
import { Sliders, Wind, Grid, Activity, Users, HelpCircle } from 'lucide-react';

interface ControlPanelProps {
  config: SimulationConfig;
  onChange: (cfg: SimulationConfig) => void;
  onReset: () => void;
}

interface ParamDef {
  label: string;
  desc: string;
  min: number;
  max: number;
  step: number;
}

const DESCRIPTIONS: Record<keyof SimulationConfig, ParamDef> = {
  particleCount: { 
    label: "Agent Count", 
    desc: "Number of boids in the system. Changing this restarts the simulation.", 
    min: 100, max: 5000, step: 100 
  },
  res: { 
    label: "Grid Resolution", 
    desc: "Size of grid cells in pixels. Lower values = higher detail but heavier on CPU.", 
    min: 2, max: 20, step: 1 
  },
  maxSpeed: { 
    label: "Max Speed", 
    desc: "Maximum velocity limit for each agent.", 
    min: 1, max: 20, step: 0.5 
  },
  maxForce: { 
    label: "Steering Force", 
    desc: "How sharply an agent can turn.", 
    min: 0.1, max: 5, step: 0.1 
  },
  perception: { 
    label: "Perception Radius", 
    desc: "How far an agent can 'see' neighbors for flocking.", 
    min: 10, max: 200, step: 5 
  },
  alignAmp: { 
    label: "Alignment Force", 
    desc: "Tendency to steer towards the average heading of neighbors.", 
    min: 0, max: 5, step: 0.1 
  },
  cohAmp: { 
    label: "Cohesion Force", 
    desc: "Tendency to steer towards the average position of neighbors (stay together).", 
    min: 0, max: 5, step: 0.1 
  },
  sepAmp: { 
    label: "Separation Force", 
    desc: "Tendency to avoid crowding local flockmates.", 
    min: 0, max: 200, step: 1 
  },
  flowStrength: { 
    label: "Flow Strength", 
    desc: "How strongly the 'Living' cells push the agents away (or along the edge).", 
    min: 0, max: 50, step: 0.5 
  },
  trailChance: { 
    label: "Creation Chance", 
    desc: "Probability (0-1) that an agent spawns 'Life' in a cell it passes through.", 
    min: 0, max: 1, step: 0.01 
  },
  lifeSpeed: { 
    label: "Evolution Interval", 
    desc: "Update the Game of Life every N frames. Higher = Slower evolution.", 
    min: 1, max: 10, step: 1 
  },
  deathRot: { 
    label: "Decay Inertia", 
    desc: "How slowly dead cells fade. 1.0 = never fade, 0.0 = instant vanish.", 
    min: 0.8, max: 0.99, step: 0.001 
  }
};

const Slider = ({ 
  paramKey,
  value,
  onChange 
}: { 
  paramKey: keyof SimulationConfig;
  value: number; 
  onChange: (val: number) => void; 
}) => {
  const def = DESCRIPTIONS[paramKey];

  return (
    <div className="mb-5 group">
      <div className="flex justify-between items-center text-xs text-neutral-400 mb-1">
        <div className="flex items-center gap-1.5 cursor-help relative">
          <span>{def.label}</span>
          <HelpCircle size={10} className="text-neutral-600 group-hover:text-cyan-400 transition-colors" />
          
          {/* Tooltip */}
          <div className="absolute left-0 bottom-full mb-2 w-48 p-2 bg-neutral-800 border border-white/10 rounded shadow-xl text-[10px] leading-tight text-neutral-300 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
            {def.desc}
          </div>
        </div>
        
        {/* Editable Input */}
        <input 
          type="number" 
          value={Number(value).toString()} // Remove leading zeros
          onChange={(e) => onChange(parseFloat(e.target.value))}
          step={def.step}
          className="w-16 bg-transparent text-right font-mono text-cyan-400 border-b border-white/10 focus:border-cyan-500 focus:outline-none hover:border-white/30 transition-colors"
        />
      </div>
      
      <input
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1 bg-neutral-700 rounded-lg appearance-none cursor-pointer hover:bg-neutral-600 accent-cyan-500"
      />
    </div>
  );
};

interface SectionProps {
  title: string;
  icon: React.ElementType;
  children?: React.ReactNode;
}

const Section = ({ title, icon: Icon, children }: SectionProps) => (
  <div className="mb-6 border-b border-white/5 pb-4 last:border-0">
    <div className="flex items-center gap-2 text-sm font-semibold text-white/90 mb-4">
      <Icon size={16} className="text-cyan-500" />
      <h3>{title}</h3>
    </div>
    {children}
  </div>
);

const ControlPanel: React.FC<ControlPanelProps> = ({ config, onChange, onReset }) => {
  const update = (key: keyof SimulationConfig, val: number) => {
    // Basic NaN protection
    if (isNaN(val)) return;
    onChange({ ...config, [key]: val });
  };

  return (
    <div className="backdrop-blur-xl bg-black/60 border border-white/10 rounded-lg shadow-2xl p-5 text-white select-none">
      
      <Section title="Swarm Physics (Architects)" icon={Users}>
        <Slider paramKey="perception" value={config.perception} onChange={(v) => update('perception', v)} />
        <Slider paramKey="sepAmp" value={config.sepAmp} onChange={(v) => update('sepAmp', v)} />
        <Slider paramKey="alignAmp" value={config.alignAmp} onChange={(v) => update('alignAmp', v)} />
        <Slider paramKey="cohAmp" value={config.cohAmp} onChange={(v) => update('cohAmp', v)} />
        <Slider paramKey="maxSpeed" value={config.maxSpeed} onChange={(v) => update('maxSpeed', v)} />
        <Slider paramKey="maxForce" value={config.maxForce} onChange={(v) => update('maxForce', v)} />
      </Section>

      <Section title="Symbiosis (The Flow)" icon={Wind}>
        <Slider paramKey="flowStrength" value={config.flowStrength} onChange={(v) => update('flowStrength', v)} />
        <Slider paramKey="trailChance" value={config.trailChance} onChange={(v) => update('trailChance', v)} />
      </Section>

      <Section title="Environment (Game of Life)" icon={Grid}>
        <Slider paramKey="deathRot" value={config.deathRot} onChange={(v) => update('deathRot', v)} />
        <Slider paramKey="lifeSpeed" value={config.lifeSpeed} onChange={(v) => update('lifeSpeed', v)} />
      </Section>

      <Section title="System" icon={Activity}>
        <div className="text-xs text-neutral-500 mb-2">Changing these resets the grid.</div>
        <Slider paramKey="particleCount" value={config.particleCount} onChange={(v) => update('particleCount', v)} />
        <Slider paramKey="res" value={config.res} onChange={(v) => update('res', v)} />
      </Section>
    </div>
  );
};

export default ControlPanel;