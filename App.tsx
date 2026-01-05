
import React, { useState, useEffect, useCallback } from 'react';
import { WorkflowType, VideoPrompt, GenerationItem, GenerationStatus } from './types';
import { BASIC_TEMPLATES, INFLUENCER_TEMPLATES, ICONS } from './constants';
import { fileToBase64, validateJson } from './utils/helpers';
import { GeminiService } from './services/gemini';
import { VideoCard } from './components/VideoCard';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkflowType>(WorkflowType.BASIC);
  const [refImage, setRefImage] = useState<string | null>(null);
  const [promptJson, setPromptJson] = useState<string>(JSON.stringify(BASIC_TEMPLATES, null, 2));
  const [generations, setGenerations] = useState<GenerationItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  // Check API Key on mount using hasSelectedApiKey()
  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        try {
          const has = await window.aistudio.hasSelectedApiKey();
          setHasKey(has);
        } catch (e) {
          console.error("Failed to check API key selection", e);
        }
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      try {
        await window.aistudio.openSelectKey();
        // Mandatory step: Assume the key selection was successful after triggering openSelectKey()
        // and proceed to the app to mitigate race conditions.
        setHasKey(true);
      } catch (e) {
        console.error("Failed to open key selection", e);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const b64 = await fileToBase64(file);
      setRefImage(b64);
    }
  };

  const updateGenerationItem = (id: string, updates: Partial<GenerationItem>) => {
    setGenerations(prev => prev.map(item => item.prompt.id === id ? { ...item, ...updates } : item));
  };

  const processSingleItem = async (prompt: VideoPrompt, imageB64: string, workflow: WorkflowType) => {
    updateGenerationItem(prompt.id, { status: 'preparing', progress: 5 });

    let sourceImage = imageB64;

    try {
      // Step A: Base Frame (Influencer only)
      if (workflow === WorkflowType.INFLUENCER) {
        updateGenerationItem(prompt.id, { status: 'generating-base', progress: 15 });
        const detailedPrompt = `
          Style: ${prompt.visual_style || ''}. 
          Mood: ${prompt.lighting_mood || ''}. 
          Focus: AI Influencer identity consistency.
        `;
        const baseFrameB64 = await GeminiService.generateBaseFrame(imageB64, detailedPrompt);
        sourceImage = baseFrameB64;
        updateGenerationItem(prompt.id, { baseFrameUrl: baseFrameB64, progress: 30 });
      }

      // Step B: Start Video Generation
      updateGenerationItem(prompt.id, { status: 'generating-video', progress: 40 });
      const fullPrompt = `${prompt.prompt} ${prompt.motion ? `Motion: ${prompt.motion}.` : ''} ${prompt.acting_direction ? `Action: ${prompt.acting_direction}.` : ''} ${prompt.camera_movement ? `Camera: ${prompt.camera_movement}.` : ''}`;
      
      const operation = await GeminiService.startVideoGeneration(sourceImage, fullPrompt, prompt.aspect_ratio);
      
      // Step C: Polling
      updateGenerationItem(prompt.id, { status: 'polling', progress: 50 });
      const completedOp = await GeminiService.pollOperation(operation);
      
      // Step D: Extract result
      const videoUri = completedOp.response?.generatedVideos?.[0]?.video?.uri;
      if (!videoUri) throw new Error("Video generation failed to return a result URI");
      
      const objectUrl = await GeminiService.fetchVideoBytes(videoUri);
      updateGenerationItem(prompt.id, { status: 'success', videoUrl: objectUrl, progress: 100 });
    } catch (err: any) {
      console.error(err);

      // Rule: If the request fails with an error message containing "Requested entity was not found.",
      // reset the key selection state and prompt the user to select a key again via openSelectKey().
      if (err.message?.includes("Requested entity was not found")) {
        setHasKey(false);
        await handleSelectKey();
      }

      const isQuotaError = err.message?.includes("429") || err.message?.includes("quota");
      updateGenerationItem(prompt.id, { 
        status: 'failed', 
        error: isQuotaError ? "API Quota Limit Reached" : (err.message || "Unknown Error") 
      });
    }
  };

  const handleGenerate = async () => {
    const prompts = validateJson(promptJson);
    if (!prompts) {
      alert("Invalid JSON structure. Please check your prompt array.");
      return;
    }

    if (!refImage) {
      alert("Please upload a reference image first.");
      return;
    }

    setIsProcessing(true);
    
    // Initialize generation items
    const newGens: GenerationItem[] = prompts.map(p => ({
      prompt: p,
      status: 'idle',
      progress: 0
    }));
    setGenerations(newGens);

    // Process Sequentially for quota safety
    for (const prompt of prompts) {
      await processSingleItem(prompt, refImage, activeTab);
    }

    setIsProcessing(false);
  };

  if (hasKey === false) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-8 rounded-2xl text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto">
            <ICONS.Video />
          </div>
          <h1 className="text-2xl font-bold">VeoFlow Studio</h1>
          <p className="text-slate-400 text-sm">
            Video generation requires a paid API key from a Google Cloud Project with billing enabled.
          </p>
          <div className="space-y-4">
            <button 
              onClick={handleSelectKey}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-all"
            >
              Select API Key
            </button>
            <a 
              href="https://ai.google.dev/gemini-api/docs/billing" 
              target="_blank" 
              rel="noopener noreferrer"
              className="block text-xs text-slate-500 hover:text-indigo-400 underline"
            >
              Billing Documentation
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 pb-12">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <ICONS.Video />
          </div>
          <h1 className="text-xl font-bold tracking-tight">VeoFlow <span className="text-indigo-500 font-light">Studio</span></h1>
        </div>
        
        <nav className="flex bg-slate-800 p-1 rounded-xl">
          <button 
            onClick={() => {
              setActiveTab(WorkflowType.BASIC);
              setPromptJson(JSON.stringify(BASIC_TEMPLATES, null, 2));
            }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === WorkflowType.BASIC ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Basic Batch
          </button>
          <button 
            onClick={() => {
              setActiveTab(WorkflowType.INFLUENCER);
              setPromptJson(JSON.stringify(INFLUENCER_TEMPLATES, null, 2));
            }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === WorkflowType.INFLUENCER ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
          >
            AI Influencer
          </button>
        </nav>

        <div className="hidden md:block">
           <button onClick={handleSelectKey} className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1">
             <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
             API Key Selected
           </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Controls */}
        <div className="lg:col-span-5 space-y-8">
          
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <ICONS.Layers />
                Reference Assets
              </h2>
              {refImage && (
                <button onClick={() => setRefImage(null)} className="text-xs text-rose-400 hover:underline">Clear</button>
              )}
            </div>

            <div className="space-y-4">
              <div 
                className={`relative border-2 border-dashed rounded-xl transition-all h-48 flex flex-col items-center justify-center gap-3 bg-slate-950/50 ${refImage ? 'border-emerald-500/50' : 'border-slate-700 hover:border-slate-500'}`}
              >
                {refImage ? (
                  <img src={`data:image/png;base64,${refImage}`} className="w-full h-full object-cover rounded-lg opacity-80" alt="Reference" />
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
                      <ICONS.Layers />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-slate-300">Upload Reference Image</p>
                      <p className="text-xs text-slate-500 mt-1">PNG, JPG up to 10MB</p>
                    </div>
                  </>
                )}
                <input 
                  type="file" 
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  accept="image/*"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Batch Prompt (JSON Array)</label>
                <textarea 
                  value={promptJson}
                  onChange={(e) => setPromptJson(e.target.value)}
                  className="w-full h-64 bg-slate-950 border border-slate-700 rounded-xl p-4 font-mono text-sm text-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  spellCheck={false}
                />
                <p className="text-[10px] text-slate-600">
                  Each object should have: id, prompt, aspect_ratio (16:9 or 9:16).
                  {activeTab === WorkflowType.INFLUENCER && " Advanced: visual_style, motion, camera_movement."}
                </p>
              </div>

              <button 
                onClick={handleGenerate}
                disabled={isProcessing || !refImage}
                className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg ${isProcessing ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 text-white'}`}
              >
                {isProcessing ? (
                  <div className="w-5 h-5 border-2 border-slate-600 border-t-indigo-400 rounded-full animate-spin" />
                ) : <ICONS.Video />}
                {isProcessing ? 'Processing Batch...' : 'Generate Videos'}
              </button>
            </div>
          </section>

          <section className="bg-indigo-600/5 border border-indigo-500/20 rounded-2xl p-4 text-xs text-indigo-300/80 leading-relaxed">
            <p className="font-semibold mb-1 text-indigo-300">💡 Pro Tip:</p>
            {activeTab === WorkflowType.INFLUENCER ? 
              "Influencer mode uses a two-step process. Step 1 locks the character identity by refining the base frame. Step 2 creates the motion based on that frame." : 
              "Basic mode is great for simple stylistic transitions using your reference image as a direct keyframe."
            }
          </section>

        </div>

        {/* Right: Results */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <ICONS.Video />
              Output Queue
              <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full font-normal">
                {generations.length} items
              </span>
            </h2>
            <div className="flex gap-2">
              <button 
                onClick={() => setGenerations([])}
                className="text-xs text-slate-500 hover:text-slate-300"
              >
                Clear Results
              </button>
            </div>
          </div>

          {generations.length === 0 ? (
            <div className="h-[60vh] flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-3xl text-slate-600 space-y-4">
              <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center opacity-50">
                <ICONS.Video />
              </div>
              <div className="text-center">
                <p className="text-sm">No videos generated yet</p>
                <p className="text-xs">Configure your batch and click generate to begin</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {generations.map((item) => (
                <VideoCard 
                  key={item.prompt.id} 
                  item={item} 
                  onRetry={() => processSingleItem(item.prompt, refImage!, activeTab)}
                />
              ))}
            </div>
          )}
        </div>

      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-900 pt-8 pb-4 text-center text-slate-600 text-[10px] uppercase tracking-[0.2em]">
        VeoFlow Studio &bull; Powered by Gemini Veo 3 &bull; AI Influencer Pipeline
      </footer>
    </div>
  );
};

export default App;
