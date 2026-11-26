import React, { useState } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Download, RefreshCw, AlertCircle } from 'lucide-react';
import { PageHeader, Card, Button, Select } from '../components/UI';
import { usePersistedState } from '../utils';

const PRESETS = [
  { id: 'diagram', label: 'Diagram', prompt: 'A clean, 2D vector-style scientific diagram of ' },
  { id: '3d', label: '3D render', prompt: 'A high quality 3D render, studio lighting, scientific visualization of ' },
  { id: 'sketch', label: 'Sketch', prompt: 'A hand-drawn style laboratory sketch of ' },
  { id: 'photo', label: 'Photo', prompt: 'A photorealistic macro photography style image of ' },
];

const ASPECT_RATIOS = [
  { id: '1:1', label: 'Square (1:1)' },
  { id: '16:9', label: 'Landscape (16:9)' },
  { id: '4:3', label: 'Standard (4:3)' },
  { id: '3:4', label: 'Portrait (3:4)' },
];

const AiIllustrator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [preset, setPreset] = useState(PRESETS[0].id);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Each visitor supplies their own key, held only in their own browser.
  //
  // The alternative — a single key baked in via VITE_* — would be inlined into the public
  // bundle at build time, so anyone loading the page could read it and spend the owner's
  // quota. A static site has nowhere to hide a shared secret; the only way to keep one is
  // to proxy the call through a server, which this deployment does not have.
  const [apiKey, setApiKey] = usePersistedState<string>('labsuite_gemini_key', '');
  const [showKey, setShowKey] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setLoading(true);
    setError(null);
    setImage(null);

    try {
      if (!apiKey.trim()) {
          throw new Error('Add your Google AI Studio API key below to generate images.');
      }

      const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

      const selectedPreset = PRESETS.find(p => p.id === preset);
      const fullPrompt = `${selectedPreset?.prompt || ''}${prompt}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: fullPrompt }]
        },
        config: {
           imageConfig: {
               aspectRatio: aspectRatio as any
           }
        }
      });

      let foundImage = false;
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                const base64 = part.inlineData.data;
                const mimeType = part.inlineData.mimeType || 'image/png';
                setImage(`data:${mimeType};base64,${base64}`);
                foundImage = true;
                break;
            }
        }
      }

      if (!foundImage) {
        throw new Error("No image data found in response.");
      }

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Image generation failed. Check your API key and quota.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (image) {
      const link = document.createElement('a');
      link.href = image;
      link.download = `lab-illustration-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="AI Illustrator" 
        description="Generates images from a text prompt with Google Gemini, using your key."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Controls */}
        <div className="lg:col-span-5 space-y-6">
           <Card title="Settings">
              <div className="space-y-6">
                 <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Style</label>
                    <div className="grid grid-cols-2 gap-2">
                        {PRESETS.map(p => (
                            <button
                                key={p.id}
                                onClick={() => setPreset(p.id)}
                                className={`px-3 py-3 rounded-xl text-sm font-bold border transition-all text-left ${
                                    preset === p.id 
                                    ? 'bg-violet-50 border-violet-500 text-violet-700 ring-1 ring-violet-500/20' 
                                    : 'bg-white border-slate-200 text-slate-600 hover:border-violet-300'
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                 </div>

                 <Select 
                    label="Aspect ratio" 
                    value={aspectRatio} 
                    onChange={(e) => setAspectRatio(e.target.value)}
                 >
                    {ASPECT_RATIOS.map(r => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                 </Select>

                 <div className="pt-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Description</label>
                    <textarea 
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        className="w-full h-32 p-4 rounded-2xl border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-violet-500 focus:ring-0 resize-none transition-colors text-slate-900 placeholder-slate-400"
                        placeholder="e.g. A cross-section of a mitochondrion showing cristae and matrix..."
                    />
                 </div>

                 <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Your API key</label>
                        <button
                            onClick={() => setShowKey(v => !v)}
                            className="text-[11px] font-bold text-slate-400 hover:text-slate-700"
                        >
                            {showKey ? 'Hide' : 'Show'}
                        </button>
                    </div>
                    <input
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={e => setApiKey(e.target.value)}
                        placeholder="Paste a Google AI Studio key"
                        spellCheck={false}
                        autoComplete="off"
                        className="block w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm text-slate-900 font-mono focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all"
                    />
                    <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        Stored only in this browser and sent straight to Google — it never reaches
                        our servers, because there are none. Get a free key at{' '}
                        <a
                            href="https://aistudio.google.com/apikey"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-violet-600 font-semibold hover:underline"
                        >aistudio.google.com</a>.
                        {apiKey.trim() && (
                            <button onClick={() => setApiKey('')} className="ml-2 text-slate-400 hover:text-red-500 font-semibold">
                                Forget key
                            </button>
                        )}
                    </p>
                 </div>

                 {error && (
                    <div className="p-4 bg-red-50 rounded-xl flex items-start text-red-700 text-sm border border-red-100">
                        <AlertCircle size={18} className="mr-2 mt-0.5 flex-shrink-0" />
                        {error}
                    </div>
                 )}

                 <Button 
                    onClick={handleGenerate} 
                    disabled={loading || !prompt.trim() || !apiKey.trim()}
                    size="lg" 
                    className="w-full"
                 >
                    {loading ? (
                        <span className="flex items-center"><RefreshCw className="animate-spin mr-2" size={18}/> Generating…</span>
                    ) : 'Generate image'}
                 </Button>
              </div>
           </Card>
        </div>

        {/* Output */}
        <div className="lg:col-span-7">
            <Card className="h-full min-h-[500px] flex flex-col items-center justify-center relative overflow-hidden">
                {image ? (
                    <div className="relative w-full h-full flex flex-col">
                        <div className="flex-1 flex items-center justify-center bg-slate-100 p-4 rounded-t-2xl overflow-hidden">
                            <img src={image} alt="Generated result" className="max-w-full max-h-[600px] object-contain rounded-lg" />
                        </div>
                        <div className="bg-white p-4 border-t border-slate-200 flex justify-end items-center rounded-b-2xl">
                            <Button onClick={handleDownload} variant="outline" size="sm" icon={<Download size={16}/>}>
                                Download
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="text-center text-slate-400 p-8">
                        <p className="text-sm">
                            {loading ? 'Generating…' : 'Enter a description and your API key, then generate.'}
                        </p>
                    </div>
                )}
            </Card>
        </div>

      </div>
    </div>
  );
};

export default AiIllustrator;