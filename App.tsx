import React, { useState, useEffect, useCallback } from 'react';
import SimulationCanvas from './components/SimulationCanvas';
import ControlPanel from './components/ControlPanel';
import { SimulationConfig, DEFAULT_CONFIG } from './types';
import { Settings2, RefreshCw, Info, X, Share2, Check } from 'lucide-react';

// --- URL Serialization Helpers ---

const serializeConfig = (cfg: SimulationConfig) => {
  const params = new URLSearchParams();
  (Object.keys(cfg) as Array<keyof SimulationConfig>).forEach(key => {
    params.set(key, cfg[key].toString());
  });
  return params.toString();
};

const deserializeConfig = (): SimulationConfig | null => {
  if (typeof window === 'undefined') return null;
  
  try {
    // Check if hash exists and has content
    const hash = window.location.hash;
    if (!hash || hash.length < 2) return null;

    const params = new URLSearchParams(hash.substring(1)); // remove #
    const newConfig = { ...DEFAULT_CONFIG };
    let hasChanges = false;

    (Object.keys(DEFAULT_CONFIG) as Array<keyof SimulationConfig>).forEach(key => {
      const val = params.get(key);
      if (val !== null) {
        const num = parseFloat(val);
        if (!isNaN(num)) {
          newConfig[key] = num;
          hasChanges = true;
        }
      }
    });

    return hasChanges ? newConfig : null;
  } catch (e) {
    console.warn("Could not parse URL hash", e);
    return null;
  }
};

export default function App() {
  // Initialize config from URL if present, otherwise default
  const [config, setConfig] = useState<SimulationConfig>(() => {
    return deserializeConfig() || DEFAULT_CONFIG;
  });

  const [showControls, setShowControls] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [copied, setCopied] = useState(false);

  // Sync Config -> URL Hash (Debounced)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const hash = serializeConfig(config);
      try {
        // Attempt to use replaceState to avoid cluttering history
        window.history.replaceState(null, '', '#' + hash);
      } catch (e) {
        // Fallback for sandboxed environments (like blob URLs) where replaceState might fail security checks
        console.warn("History update failed, falling back to hash assignment", e);
        try {
           // Basic fallback, might clutter history but prevents crash
           if (window.location.hash !== '#' + hash) {
               window.location.hash = hash;
           }
        } catch (e2) {
           console.error("Could not update hash", e2);
        }
      }
    }, 200); // 200ms debounce for smoother slider experience

    return () => clearTimeout(timeoutId);
  }, [config]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const handleHashChange = () => {
      const urlConfig = deserializeConfig();
      if (urlConfig) {
        setConfig(urlConfig);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleReset = () => {
    setResetTrigger(prev => prev + 1);
  };

  const handleShare = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(err => {
      console.error("Failed to copy", err);
    });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-neutral-950 text-white font-sans">
      
      {/* Simulation Layer */}
      <div className="absolute inset-0 z-0">
        <SimulationCanvas config={config} resetTrigger={resetTrigger} />
      </div>

      {/* UI Overlay */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-10 flex flex-col justify-between p-6">
        
        {/* Header */}
        <div className="flex justify-between items-start pointer-events-auto">
          <div className="backdrop-blur-md bg-black/40 border border-white/10 p-4 rounded-lg shadow-xl max-w-md">
            <h1 className="text-2xl font-bold tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
              FLUX ORGANISM
            </h1>
            <p className="text-xs text-neutral-400 mt-2 leading-relaxed">
              <span className="text-cyan-300">Boids</span> paint the life. <span className="text-emerald-300">Life</span> guides the boids.
            </p>
          </div>

          <div className="flex gap-2">
             <button
              onClick={() => setShowInfo(true)}
              className="p-3 bg-black/40 backdrop-blur-md border border-white/10 rounded-full hover:bg-white/10 hover:border-white/30 transition-all text-white/80"
              title="How it works"
            >
              <Info size={20} />
            </button>
            <button
              onClick={handleShare}
              className={`p-3 bg-black/40 backdrop-blur-md border border-white/10 rounded-full hover:bg-white/10 hover:border-white/30 transition-all ${copied ? 'text-emerald-400 border-emerald-500/50' : 'text-white/80'}`}
              title="Copy Link to Clipboard"
            >
              {copied ? <Check size={20} /> : <Share2 size={20} />}
            </button>
            <button
              onClick={handleReset}
              className="p-3 bg-black/40 backdrop-blur-md border border-white/10 rounded-full hover:bg-white/10 hover:border-white/30 transition-all text-white/80"
              title="Reset Simulation"
            >
              <RefreshCw size={20} />
            </button>
            <button
              onClick={() => setShowControls(!showControls)}
              className={`p-3 backdrop-blur-md border rounded-full transition-all ${showControls ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200' : 'bg-black/40 border-white/10 text-white/80 hover:bg-white/10'}`}
              title="Toggle Controls"
            >
              <Settings2 size={20} />
            </button>
          </div>
        </div>

        {/* Footer / Info */}
        <div className="flex justify-end pointer-events-none">
          <div className="text-right opacity-50 text-[10px] md:text-xs">
            <p>Click anywhere to inject chaos.</p>
          </div>
        </div>
      </div>

      {/* Control Panel Sidebar */}
      <div className={`absolute top-24 right-6 z-20 w-80 max-h-[calc(100vh-8rem)] overflow-y-auto pointer-events-auto transition-transform duration-300 ease-out ${showControls ? 'translate-x-0' : 'translate-x-[120%]'}`}>
        <ControlPanel config={config} onChange={setConfig} onReset={handleReset} />
      </div>

      {/* Info Modal */}
      {showInfo && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-neutral-900 border border-white/10 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto pointer-events-auto">
            <button 
              onClick={() => setShowInfo(false)}
              className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
            
            <div className="p-8 space-y-6">
              <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                Simulation Logic
              </h2>
              
              <div className="space-y-4 text-sm text-neutral-300 leading-relaxed">
                <p>
                  This application is a <strong>hybrid simulation</strong> merging two mathematical models: 
                  <strong> Continuous Flock Physics (Boids)</strong> and <strong>Discrete Cellular Automata (Game of Life)</strong>.
                </p>

                <div className="bg-white/5 p-4 rounded-lg border border-white/5">
                  <h3 className="text-cyan-300 font-bold mb-2 text-lg">1. Agents (Boids) — "The Architects"</h3>
                  <p>
                    Blue/White particles that fly freely.
                    <br/>• <strong>Movement:</strong> They have inertia, velocity, and acceleration.
                    <br/>• <strong>Flocking:</strong> They follow Reynolds' rules: <em>Cohesion</em> (group up), <em>Alignment</em> (steer same way), and <em>Separation</em> (don't crash).
                    <br/>• <strong>Effect:</strong> As they fly, they have a small chance to "ignite" the empty space beneath them, turning it into living matter.
                  </p>
                </div>

                <div className="bg-white/5 p-4 rounded-lg border border-white/5">
                  <h3 className="text-emerald-300 font-bold mb-2 text-lg">2. Environment (Game of Life) — "Living Landscape"</h3>
                  <p>
                    An invisible grid that reacts to the agents.
                    <br/>• <strong>Evolution:</strong> It follows Conway's rules. Lonely cells die, groups are born.
                    <br/>• <strong>Inertia:</strong> Unlike the classic game, cells fade out slowly (decay), creating a "fog" or "slime" trail that smooths out the physics calculations.
                  </p>
                </div>

                <div className="bg-white/5 p-4 rounded-lg border border-white/5">
                  <h3 className="text-indigo-300 font-bold mb-2 text-lg">3. Symbiosis — "The Flow"</h3>
                  <p>
                    The magic happens when agents meet the life they created.
                    <br/>• <strong>Flow Field:</strong> Agents sense the density of "life" around them.
                    <br/>• <strong>Surfing:</strong> Instead of hitting the "life" like a wall, agents calculate the gradient and <strong>rotate it 90 degrees</strong>. They surf <em>along</em> the edges of structures.
                  </p>
                </div>

                <p className="italic text-neutral-500 border-t border-white/10 pt-4">
                  Result: An endless loop. Agents build a maze, the maze forces them to change direction, they build a new maze elsewhere, and the old maze dies from starvation.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}