import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from './index';

const PasswordInput = (props) => {
    const [shown, setShown] = useState(false);
    return (
        <div className="relative">
            <Input {...props} type={shown ? 'text' : 'password'} className="!pr-12" />
            <button
                type="button"
                onClick={() => setShown(v => !v)}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-lg text-ink-faint hover:text-ink"
                aria-label={shown ? 'Hide password' : 'Show password'}
            >
                {shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
        </div>
    );
};

export default PasswordInput;
