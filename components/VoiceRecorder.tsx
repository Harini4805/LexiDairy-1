import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, RotateCcw, X, Upload, Video as VideoIcon, Image as ImageIcon } from 'lucide-react';
import { MediaItem } from '../types';

interface VoiceRecorderProps {
  onTranscriptUpdate: (text: string) => void;
  initialText?: string;
  mediaFiles?: MediaItem[];
  onMediaUpload?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveMedia?: (id: string) => void;
}

const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ 
  onTranscriptUpdate, 
  initialText = '',
  mediaFiles = [],
  onMediaUpload,
  onRemoveMedia
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  
  // Use a ref to track recording state to avoid stale closures in event listeners
  const isRecordingRef = useRef(false);
  
  // References for Web Speech API
  const recognitionRef = useRef<any>(null);
  
  // Initialize Speech Recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        
        // Append final results to our stored transcript
        if (finalTranscript) {
           setTranscript(prev => {
             const newVal = prev ? `${prev} ${finalTranscript}` : finalTranscript;
             onTranscriptUpdate(newVal);
             return newVal;
           });
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        // Ignore 'no-speech' errors as they are common when pausing
        if (event.error === 'no-speech') {
            return;
        }
        
        // Ignore 'aborted' errors which happen when stopping manually
        if (event.error === 'aborted') {
            return;
        }

        console.error("Speech recognition error", event.error);
        
        if (event.error === 'not-allowed') {
            setError("Microphone access denied. Please enable permissions.");
        } else if (event.error === 'network') {
            setError("Network error. Please check your connection.");
        } else {
            setError(`Error: ${event.error}`);
        }

        setIsRecording(false);
        isRecordingRef.current = false;
      };

      recognitionRef.current.onend = () => {
        if (isRecordingRef.current) {
           try {
             recognitionRef.current.start();
           } catch (e) {
             console.error("Failed to restart recognition", e);
             setIsRecording(false);
             isRecordingRef.current = false;
           }
        } else {
            setIsRecording(false);
        }
      };
    } else {
      setError("Browser does not support speech recognition.");
    }
    
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onTranscriptUpdate]);

  useEffect(() => {
    if (initialText !== undefined) {
      setTranscript(initialText);
    }
  }, [initialText]);

  const toggleRecording = useCallback(() => {
    setError(null);
    if (isRecording) {
      setIsRecording(false);
      isRecordingRef.current = false;
      recognitionRef.current?.stop();
    } else {
      setIsRecording(true);
      isRecordingRef.current = true;
      try {
        recognitionRef.current?.start();
      } catch (e) {
        console.error("Failed to start recording:", e);
        setIsRecording(false);
        isRecordingRef.current = false;
        setError("Could not start recording.");
      }
    }
  }, [isRecording]);

  const clearTranscript = () => {
    setTranscript('');
    onTranscriptUpdate('');
  };

  return (
    <div className="w-full flex flex-col items-center space-y-6 py-8">
      {/* Visualizer Area / Status */}
      <div className="relative w-32 h-32 flex items-center justify-center">
        {isRecording && (
          <span className="absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-25 animate-ping"></span>
        )}
        <button
          onClick={toggleRecording}
          className={`relative z-10 flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full transition-all duration-300 shadow-lg ${
            isRecording 
              ? 'bg-red-500 hover:bg-red-600 text-white scale-110' 
              : 'bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600'
          }`}
        >
          {isRecording ? <MicOff size={32} /> : <Mic size={32} />}
        </button>
      </div>

      <div className="text-center">
        <p className={`text-lg font-medium ${isRecording ? 'text-indigo-600 dark:text-indigo-400 animate-pulse' : 'text-slate-500 dark:text-slate-400'}`}>
          {isRecording ? 'Listening...' : 'Tap microphone to start'}
        </p>
        {error && <p className="text-red-500 dark:text-red-400 text-sm mt-2">{error}</p>}
      </div>

      {/* Live Text Display */}
      <div className="w-full max-w-2xl bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 min-h-[200px] relative group transition-colors duration-300">
        <textarea
          className="w-full h-full min-h-[180px] outline-none resize-none text-slate-700 dark:text-slate-200 text-lg bg-transparent placeholder-slate-300 dark:placeholder-slate-600"
          placeholder="Your words will appear here..."
          value={transcript}
          onChange={(e) => {
            setTranscript(e.target.value);
            onTranscriptUpdate(e.target.value);
          }}
        />
        {transcript && (
          <button 
            onClick={clearTranscript}
            className="absolute top-2 right-2 p-1.5 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
            title="Clear text"
          >
            <RotateCcw size={16} />
          </button>
        )}
      </div>

      {/* Media Attachments Section */}
      {onMediaUpload && (
        <div className="w-full max-w-2xl">
          <div className="flex items-center justify-between mb-3">
             <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center">
               Attachments {mediaFiles.length > 0 && <span className="ml-1 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-1.5 rounded-full text-xs">{mediaFiles.length}</span>}
             </h3>
             <label className="cursor-pointer flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 text-sm font-medium transition-colors bg-indigo-50 dark:bg-indigo-900/20 px-3 py-1.5 rounded-lg">
                <Upload size={14} />
                <span>Add Media</span>
                <input type="file" className="hidden" multiple accept="image/*,video/*" onChange={onMediaUpload} />
             </label>
          </div>

          {mediaFiles.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {mediaFiles.map((media) => (
                <div key={media.id} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 group shadow-sm bg-slate-100 dark:bg-slate-900">
                  {media.type === 'video' ? (
                    <video 
                      src={media.url} 
                      className="w-full h-full object-cover" 
                      muted 
                      playsInline
                      onMouseOver={e => e.currentTarget.play()}
                      onMouseOut={e => e.currentTarget.pause()}
                    />
                  ) : (
                    <img src={media.url} alt="preview" className="w-full h-full object-cover" />
                  )}
                  
                  {/* Remove Button */}
                  {onRemoveMedia && (
                    <button 
                      onClick={() => onRemoveMedia(media.id)}
                      className="absolute top-1 right-1 bg-black/60 hover:bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm transform scale-90 hover:scale-100"
                      title="Remove"
                    >
                      <X size={12} />
                    </button>
                  )}
                  
                  {/* Type Indicator */}
                  <div className="absolute bottom-1.5 left-1.5 pointer-events-none bg-black/40 p-1 rounded-md backdrop-blur-[2px]">
                    {media.type === 'video' ? (
                      <VideoIcon size={12} className="text-white" />
                    ) : (
                      <ImageIcon size={12} className="text-white" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div 
               className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-6 text-center transition-colors hover:border-indigo-300 dark:hover:border-slate-600 cursor-pointer group"
               onClick={() => (document.querySelector('input[type="file"]') as HTMLInputElement)?.click()}
            >
               <div className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 group-hover:text-slate-500 dark:group-hover:text-slate-400">
                 <div className="p-2 bg-slate-50 dark:bg-slate-800/50 rounded-full mb-2 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-colors">
                    <Upload size={20} />
                 </div>
                 <span className="text-sm">Drop images or videos here, or click to upload</span>
               </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VoiceRecorder;