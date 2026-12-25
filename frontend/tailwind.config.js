/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    theme: {
        extend: {
            colors: {
                // Emergency-vehicle livery: uniform navy, beacon blue, hi-vis yellow.
                // Siren red is reserved for urgency, errors and destructive actions.
                mist: { DEFAULT: '#EFF3F9', deep: '#E1E9F4' },
                ink: { DEFAULT: '#0B1B36', soft: '#2E405E', muted: '#4B5C78', faint: '#62718B' },
                line: { DEFAULT: '#D3DDEB', strong: '#AEBDD3' },
                navy: { DEFAULT: '#10306E', deep: '#0B2351', soft: '#1D4692' },
                beacon: { DEFAULT: '#1F5AF6', deep: '#1646CB', soft: '#E5EDFF' },
                hivis: { DEFAULT: '#FFD61F', deep: '#F5C400', soft: '#FFF5C7' },
                siren: { DEFAULT: '#D3212F', deep: '#AD1623', soft: '#FDE8EA' },
                sev: { low: '#0F7B5A', medium: '#956300', high: '#C2510A', critical: '#D3212F' }
            },
            fontFamily: {
                sans: ['Barlow', 'system-ui', 'sans-serif'],
                display: ['"Barlow Semi Condensed"', 'Barlow', 'system-ui', 'sans-serif']
            },
            boxShadow: {
                float: '0 18px 48px -18px rgba(11, 27, 54, 0.38)',
                sheet: '-32px 0 80px -32px rgba(11, 27, 54, 0.45)'
            },
            transitionTimingFunction: { out: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            keyframes: {
                pulseDot: {
                    '0%': { transform: 'scale(1)', opacity: '0.7' },
                    '100%': { transform: 'scale(2.6)', opacity: '0' }
                }
            },
            animation: {
                'pulse-dot': 'pulseDot 1.8s cubic-bezier(0.22, 1, 0.36, 1) infinite'
            }
        }
    },
    plugins: []
};
