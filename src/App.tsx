import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Settings2, 
  Type, 
  Volume2, 
  Sparkles,
  Download,
  Upload,
  BookOpen,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { analyzeTextTone } from "./lib/toneAnalyzer";

// Custom components
import CometTrail from "./components/CometTrail";

export default function App() {
  const [text, setText] = useState("¡Hola! Soy tu lector mágico. Escribe algo aquí o sube un libro, y me verás seguir la lectura como un cometa luminoso. Puedes ajustar mi voz para que sea robótica, grave o aguda. ¡Disfruta de la lectura!");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentWordIndex, setCurrentWordIndex] = useState(-1);
  const [pitch, setPitch] = useState(1);
  const [rate, setRate] = useState(1);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [cometColor, setCometColor] = useState("#ccff00"); // Amarillo flúor
  const [cometRotation, setCometRotation] = useState(0);
  const [userRotation, setUserRotation] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [wordRects, setWordRects] = useState<DOMRect[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [roboticMode, setRoboticMode] = useState(false);
  const [roboticPitch, setRoboticPitch] = useState(0.5);
  const [recordEnabled, setRecordEnabled] = useState(false);
  const [autoSaveText, setAutoSaveText] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  const synth = window.speechSynthesis;
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Load voices
  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = synth.getVoices();
      setVoices(availableVoices);
      if (availableVoices.length > 0 && !voice) {
        setVoice(availableVoices.find(v => v.lang.startsWith('es')) || availableVoices[0]);
      }
    };
    loadVoices();
    synth.onvoiceschanged = loadVoices;
  }, [voice, synth]);

  // Update rects on resize or scroll
  const updateRects = useCallback(() => {
    if (textRef.current) {
      const spans = textRef.current.querySelectorAll('.word-span');
      const rects = Array.from(spans).map(span => (span as HTMLElement).getBoundingClientRect());
      setWordRects(rects);
    }
  }, []);

  useEffect(() => {
    updateRects();
    window.addEventListener('resize', updateRects);
    return () => window.removeEventListener('resize', updateRects);
  }, [text, updateRects]);

  // Analyze tone when text changes
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (text.length > 10) {
        setIsAnalyzing(true);
        const color = await analyzeTextTone(text);
        setCometColor(color);
        setIsAnalyzing(false);
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [text]);

  const handlePlay = () => {
    if (isPlaying) {
      synth.pause();
      setIsPlaying(false);
      return;
    }

    if (synth.paused) {
      synth.resume();
      setIsPlaying(true);
      return;
    }

    // Cancel any existing speech
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.pitch = roboticMode ? roboticPitch : pitch;
    utterance.rate = rate;

    utterance.onboundary = (event) => {
      if (event.name === 'word') {
        // Find the word index by counting words before charIndex
        const textBefore = text.substring(0, event.charIndex);
        const wordsBefore = textBefore.trim().split(/\s+/).filter(w => w.length > 0);
        const index = wordsBefore.length;
        setCurrentWordIndex(index);
        
        // Auto-scroll to current word
        if (textRef.current) {
          const spans = textRef.current.querySelectorAll('.word-span');
          if (spans[index]) {
            spans[index].scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }

        // Randomly rotate comet
        setCometRotation(prev => prev + 15);
      }
    };

    utterance.onend = () => {
      setIsPlaying(false);
      setCurrentWordIndex(-1);
    };

    utteranceRef.current = utterance;
    
    // Start recording if enabled
    if (recordEnabled) {
      startRecording();
    }
    
    synth.speak(utterance);
    setIsPlaying(true);
  };

  const startRecording = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    
    const stream = canvas.captureStream(30); // 30 FPS
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };
    
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `comet-reading-${Date.now()}.webm`;
      a.click();
      chunksRef.current = [];
      setIsRecording(false);
    };
    
    mediaRecorderRef.current = recorder;
    recorder.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleStop = () => {
    synth.cancel();
    setIsPlaying(false);
    setCurrentWordIndex(-1);
    if (isRecording) stopRecording();
    
    if (autoSaveText && text.trim().length > 0) {
      downloadText();
    }
  };

  const downloadText = () => {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lectura-${Date.now()}.txt`;
    a.click();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        setText(content);
      };
      reader.readAsText(file);
    }
  };

  // Split text into words while preserving whitespace
  const words = text.split(/(\s+)/);
  let wordCounter = 0;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 font-sans selection:bg-yellow-400 selection:text-black overflow-hidden">
      {/* Comet Canvas Overlay */}
      <CometTrail 
        targetRect={currentWordIndex >= 0 ? wordRects[currentWordIndex] : null} 
        color={cometColor}
        rotation={cometRotation + userRotation}
        active={isPlaying}
      />

      <main className="max-w-4xl mx-auto p-6 md:p-12 flex flex-col gap-8 h-screen relative z-10">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div 
              animate={{ rotate: isPlaying ? 360 : 0 }}
              transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
              className="w-10 h-10 bg-yellow-400 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(204,255,0,0.5)]"
            >
              <Sparkles className="text-black w-6 h-6" />
            </motion.div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Comet Reader</h1>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isAnalyzing ? 'bg-blue-400 animate-pulse' : 'bg-green-400'}`} />
                <span className="text-[10px] uppercase tracking-widest opacity-50">
                  {isAnalyzing ? 'Analizando tono...' : 'Listo'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => setShowSettings(!showSettings)} className="border-neutral-800 bg-neutral-900/50">
              <Settings2 className="w-5 h-5" />
            </Button>
            <label className="cursor-pointer">
              <div className="flex items-center justify-center w-10 h-10 rounded-md border border-neutral-800 bg-neutral-900/50 hover:bg-neutral-800 transition-colors">
                <Upload className="w-5 h-5" />
              </div>
              <input type="file" className="hidden" accept=".txt" onChange={handleFileUpload} />
            </label>
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col gap-4 min-h-0">
          <Tabs defaultValue="read" className="w-full flex-1 flex flex-col">
            <TabsList className="grid w-full grid-cols-2 bg-neutral-900 p-1 rounded-xl">
              <TabsTrigger value="read" className="rounded-lg data-[state=active]:bg-neutral-800 data-[state=active]:text-yellow-400 transition-all">Lectura</TabsTrigger>
              <TabsTrigger value="edit" className="rounded-lg data-[state=active]:bg-neutral-800 data-[state=active]:text-yellow-400 transition-all">Editar Texto</TabsTrigger>
            </TabsList>
            
            <TabsContent value="read" className="flex-1 min-h-0 mt-4">
              <Card className="h-full bg-neutral-900/30 border-neutral-800 backdrop-blur-sm overflow-hidden">
                <ScrollArea className="h-full">
                  <div 
                    ref={textRef}
                    className="p-8 md:p-12 text-2xl md:text-3xl leading-relaxed font-medium text-neutral-400"
                  >
                    {words.map((part, i) => {
                      if (/\s+/.test(part)) return <span key={i}>{part}</span>;
                      const currentIdx = wordCounter++;
                      return (
                        <span 
                          key={i} 
                          className={`word-span inline-block transition-all duration-300 ${
                            currentIdx === currentWordIndex 
                              ? 'text-white scale-110 font-bold drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]' 
                              : ''
                          }`}
                        >
                          {part}
                        </span>
                      );
                    })}
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>
            
            <TabsContent value="edit" className="flex-1 min-h-0 mt-4">
              <textarea
                className="w-full h-full bg-neutral-900/50 border-neutral-800 rounded-xl p-8 text-xl focus:ring-2 focus:ring-yellow-400 outline-none resize-none transition-all placeholder:opacity-30"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Pega tu texto aquí o sube un archivo .txt..."
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Controls Bar */}
        <Card className="bg-neutral-900/80 border-neutral-800 shadow-2xl backdrop-blur-md rounded-2xl">
          <CardContent className="p-4 flex items-center gap-4">
            <Button 
              size="lg" 
              className="rounded-full w-14 h-14 bg-yellow-400 hover:bg-yellow-300 text-black shadow-[0_0_20px_rgba(204,255,0,0.4)] transition-all active:scale-95"
              onClick={handlePlay}
            >
              {isPlaying ? <Pause className="fill-current" /> : <Play className="fill-current ml-1" />}
            </Button>
            
            <Button variant="ghost" size="icon" onClick={handleStop} className="text-neutral-400 hover:text-white">
              <RotateCcw className="w-6 h-6" />
            </Button>

            <Separator orientation="vertical" className="h-10 bg-neutral-800" />

            <div className="flex-1 flex items-center gap-8 px-4 overflow-x-auto no-scrollbar">
              <div className="flex flex-col gap-2 min-w-[140px]">
                <div className="flex justify-between items-center">
                  <Label className="text-[10px] uppercase tracking-widest opacity-50">Tono (Voz)</Label>
                  <span className="text-[10px] font-mono text-yellow-400">{pitch.toFixed(1)}</span>
                </div>
                <Slider 
                  value={[pitch]} 
                  min={0.5} 
                  max={2} 
                  step={0.1} 
                  onValueChange={(v) => setPitch(Array.isArray(v) ? v[0] : v)}
                  className="w-full"
                />
              </div>
              
              <div className="flex flex-col gap-2 min-w-[140px]">
                <div className="flex justify-between items-center">
                  <Label className="text-[10px] uppercase tracking-widest opacity-50">Velocidad</Label>
                  <span className="text-[10px] font-mono text-yellow-400">{rate.toFixed(1)}x</span>
                </div>
                <Slider 
                  value={[rate]} 
                  min={0.5} 
                  max={2} 
                  step={0.1} 
                  onValueChange={(v) => setRate(Array.isArray(v) ? v[0] : v)}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-[180px]">
                <Label className="text-[10px] uppercase tracking-widest opacity-50">Voz Seleccionada</Label>
                <Select 
                  value={voice?.name || ""} 
                  onValueChange={(name) => setVoice(voices.find(v => v.name === name) || null)}
                >
                  <SelectTrigger className="h-8 bg-transparent border-none p-0 hover:text-yellow-400 transition-colors text-sm font-medium">
                    <SelectValue placeholder="Seleccionar voz" />
                  </SelectTrigger>
                  <SelectContent className="bg-neutral-900 border-neutral-800 text-neutral-100 max-h-60">
                    {voices.map((v) => (
                      <SelectItem key={v.name} value={v.name} className="text-xs">{v.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Settings Overlay */}
      <AnimatePresence>
        {showSettings && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, x: 400 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 400 }}
              className="fixed right-0 top-0 h-full w-80 bg-neutral-900 border-l border-neutral-800 p-8 shadow-2xl z-50 flex flex-col"
            >
              <div className="flex items-center justify-between mb-10">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Settings2 className="w-5 h-5 text-yellow-400" />
                  Configuración
                </h2>
                <Button variant="ghost" size="icon" onClick={() => setShowSettings(false)} className="rounded-full">
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <div className="space-y-10 flex-1">
                <div className="space-y-6">
                  <Label className="text-xs uppercase tracking-[0.2em] opacity-40 font-bold">Visualización</Label>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-sm font-medium">Rastros luminosos</span>
                      <p className="text-[10px] opacity-40">Efecto de estela del cometa</p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-sm font-medium">Giro dinámico</span>
                      <p className="text-[10px] opacity-40">Rotación basada en el ritmo</p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm font-medium">Rotación Manual</Label>
                      <span className="text-[10px] font-mono text-yellow-400">{userRotation}°</span>
                    </div>
                    <Slider 
                      value={[userRotation]} 
                      min={0} 
                      max={360} 
                      step={1} 
                      onValueChange={(v) => setUserRotation(Array.isArray(v) ? v[0] : v)}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Color del Cometa</span>
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: cometColor }} />
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {["#ccff00", "#00ffcc", "#ff00cc", "#cc00ff", "#ffff00"].map(c => (
                        <button 
                          key={c}
                          className={`h-8 rounded-md border-2 transition-all ${cometColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                          style={{ backgroundColor: c }}
                          onClick={() => setCometColor(c)}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <Separator className="bg-neutral-800" />

                <div className="space-y-6">
                  <Label className="text-xs uppercase tracking-[0.2em] opacity-40 font-bold">Opciones de Exportación (YouTube/Offline)</Label>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-sm font-medium">Exportar a YouTube (WebM)</span>
                        <p className="text-[10px] opacity-40">Graba el cometa mientras lee</p>
                      </div>
                      <Switch checked={recordEnabled} onCheckedChange={setRecordEnabled} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-sm font-medium">Auto-guardar texto</span>
                        <p className="text-[10px] opacity-40">Descarga el .txt al terminar</p>
                      </div>
                      <Switch checked={autoSaveText} onCheckedChange={setAutoSaveText} />
                    </div>
                    <Button 
                      variant="outline" 
                      className="w-full border-neutral-700 bg-neutral-800/50 text-xs hover:bg-neutral-700"
                      onClick={downloadText}
                    >
                      <Download className="w-3 h-3 mr-2" />
                      Descargar texto actual ahora
                    </Button>
                    <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                      <p className="text-[10px] text-blue-400 leading-relaxed">
                        <strong>Tip:</strong> Para usar en otros dispositivos sin conexión, instala esta app usando el icono de "Instalar" en tu navegador (PWA).
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <Label className="text-xs uppercase tracking-[0.2em] opacity-40 font-bold">Audio Avanzado</Label>
                  <div className="p-4 bg-neutral-800/50 rounded-xl border border-neutral-700/50 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-yellow-400">
                        <Volume2 className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase">Modo Robótico</span>
                      </div>
                      <Switch 
                        checked={roboticMode} 
                        onCheckedChange={setRoboticMode}
                      />
                    </div>
                    
                    <p className="text-[10px] leading-relaxed opacity-60">
                      Activa para una voz sintética. Ajusta el deslizador para variar entre grave y agudo.
                    </p>

                    <AnimatePresence>
                      {roboticMode && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="space-y-3 overflow-hidden"
                        >
                          <div className="flex justify-between items-center">
                            <Label className="text-[10px] uppercase opacity-50">Tono Robótico</Label>
                            <span className="text-[10px] font-mono text-yellow-400">
                              {roboticPitch < 1 ? 'Grave' : roboticPitch > 1 ? 'Agudo' : 'Normal'}
                            </span>
                          </div>
                          <Slider 
                            value={[roboticPitch]} 
                            min={0.1} 
                            max={2} 
                            step={0.1} 
                            onValueChange={(v) => setRoboticPitch(Array.isArray(v) ? v[0] : v)}
                            className="w-full"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              <div className="pt-8 mt-auto">
                <p className="text-[10px] text-center opacity-30 mb-4">Comet Reader v1.0 • Lectura Mágica</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
