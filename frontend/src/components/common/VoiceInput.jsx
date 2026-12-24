import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import toast from 'react-hot-toast';

const VoiceInput = ({ onTranscript }) => {
    const [isListening, setIsListening] = useState(false);
    const recognitionRef = useRef(null);
    // Always the latest callback, so a parent re-render doesn't interrupt dictation
    const onTranscriptRef = useRef(onTranscript);

    useEffect(() => {
        onTranscriptRef.current = onTranscript;
    }, [onTranscript]);

    useEffect(() => () => recognitionRef.current?.stop(), []);

    const start = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            toast.error('Voice input not supported in this browser');
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.onresult = (event) => {
            const text = Array.from(event.results)
                .slice(event.resultIndex)
                .filter(result => result.isFinal)
                .map(result => result[0].transcript.trim())
                .join(' ');
            if (text) onTranscriptRef.current(text);
        };
        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            toast.error('Voice input error. Please try again.');
        };
        recognition.onend = () => setIsListening(false);

        recognitionRef.current = recognition;
        recognition.start();
        setIsListening(true);
    };

    return (
        <button
            type="button"
            onClick={() => (isListening ? recognitionRef.current.stop() : start())}
            aria-pressed={isListening}
            title={isListening ? 'Stop voice input' : 'Dictate with your voice'}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${isListening
                ? 'bg-signal text-white'
                : 'text-ink-muted ring-1 ring-inset ring-line-strong hover:text-ink hover:ring-ink'}`}
        >
            {isListening ? (
                <>
                    <span className="relative flex h-2 w-2">
                        <span className="absolute inset-0 animate-pulse-dot rounded-full bg-white" />
                        <span className="relative h-2 w-2 rounded-full bg-white" />
                    </span>
                    Listening… tap to stop
                    <MicOff className="h-3.5 w-3.5" />
                </>
            ) : (
                <>
                    <Mic className="h-3.5 w-3.5" /> Dictate
                </>
            )}
        </button>
    );
};

export default VoiceInput;
