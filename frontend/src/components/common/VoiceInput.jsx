import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui';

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
        <Button
            size="sm"
            variant={isListening ? 'danger' : 'outline'}
            onClick={() => (isListening ? recognitionRef.current.stop() : start())}
            aria-pressed={isListening}
        >
            {isListening ? <><Square className="h-3.5 w-3.5 fill-current" /> Stop dictating</> : <><Mic className="h-4 w-4" /> Dictate</>}
        </Button>
    );
};

export default VoiceInput;
