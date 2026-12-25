import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cx } from '../ui';

/**
 * Isometric city that plays the life of a report on a loop: a pin drops, three
 * neighbours confirm it, a response vehicle drives there, the incident closes.
 * Drawn on a canvas; world units are 5 per block (3 of buildings, 2 of street).
 */
const PITCH = 5;
const LOOP = 12; // seconds per story
const STEPS = ['Reported', 'Confirmed by 3 people', 'Responder on the way', 'Resolved'];

const STORIES = [
    { title: 'Smoke from an apartment block', at: [11.5, 14], route: [[19, 26], [19, 14], [12.9, 14]], people: [[9.4, 15.2], [12.6, 12.7], [13.2, 15.3]] },
    { title: 'Two-car collision at a junction', at: [14, 17.5], route: [[27, 9], [14, 9], [14, 16.1]], people: [[12.7, 18.6], [15.2, 18.4], [15.3, 16.2]] },
    { title: 'Water main burst, road flooded', at: [17, 9], route: [[9, 24], [9, 9], [15.6, 9]], people: [[17.8, 10.3], [15.8, 7.8], [18.5, 7.9]] }
];

const COLORS = { hivis: '#FFD61F', beacon: '#1F5AF6', siren: '#F0394A', done: '#1DB584' };

const rand = (a, b, c = 0) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return n - Math.floor(n);
};
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => 1 - (1 - clamp(n)) ** 3;
const easeInOut = (n) => { const t = clamp(n); return t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; };

// Buildings: one to four boxes per block, a few blocks are parks
const BUILDINGS = [];
const PARKS = [];
for (let i = -5; i <= 10; i++) {
    for (let j = -5; j <= 10; j++) {
        const x = i * PITCH;
        const y = j * PITCH;
        if (rand(i, j) < 0.13) { PARKS.push([x, y]); continue; }
        const back = i + j < 4; // the skyline rises behind the story
        const height = (k) => (back ? 0.7 + rand(i, j, k) * 2.4 : 0.35 + rand(i, j, k) * 0.75);
        const layout = Math.floor(rand(i, j, 9) * 3);
        const boxes = layout === 0
            ? [[0.2, 0.2, 2.6, 2.6]]
            : layout === 1
                ? [[0.2, 0.2, 1.2, 2.6], [1.6, 0.2, 1.2, 2.6]]
                : [[0.2, 0.2, 1.2, 1.2], [1.6, 0.2, 1.2, 1.2], [0.2, 1.6, 1.2, 1.2], [1.6, 1.6, 1.2, 1.2]];
        boxes.forEach(([bx, by, w, d], k) => BUILDINGS.push({ x: x + bx, y: y + by, w, d, h: height(k + 1), lit: rand(i, j, k + 20) }));
    }
}
BUILDINGS.sort((a, b) => (a.x + a.y + (a.w + a.d) / 2) - (b.x + b.y + (b.w + b.d) / 2));

const TRAFFIC = [
    { axis: 'x', lane: 19.4, speed: 1.7, offset: 3 }, { axis: 'x', lane: 3.6, speed: -1.3, offset: 20 },
    { axis: 'y', lane: 23.6, speed: 1.5, offset: 11 }, { axis: 'y', lane: 4.4, speed: -1.8, offset: 30 },
    { axis: 'x', lane: 24.4, speed: 1.2, offset: 26 }, { axis: 'y', lane: 9.4, speed: 1.1, offset: 35 }
];

const pointOnRoute = (route, progress) => {
    const lengths = route.slice(1).map((p, i) => Math.abs(p[0] - route[i][0]) + Math.abs(p[1] - route[i][1]));
    let left = progress * lengths.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lengths.length; i++) {
        if (left <= lengths[i] || i === lengths.length - 1) {
            const k = Math.min(1, left / lengths[i]);
            const [a, b] = [route[i], route[i + 1]];
            return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, alongX: a[1] === b[1], segment: i };
        }
        left -= lengths[i];
    }
    return null;
};

const stepAt = (t) => (t < 3.4 ? 0 : t < 4.2 ? 1 : t < 8.8 ? 2 : 3);

const createRenderer = (ctx) => {
    let s = 30;
    let ox = 0;
    let oy = 0;
    const iso = (x, y, z = 0) => [ox + (x - y) * 0.866 * s, oy + (x + y) * 0.5 * s - z * s];
    const poly = (points, fill) => {
        ctx.beginPath();
        points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
    };
    const box = (x, y, w, d, h, [top, left, right], base = 0) => {
        poly([iso(x, y + d, h), iso(x + w, y + d, h), iso(x + w, y + d, base), iso(x, y + d, base)], left);
        poly([iso(x + w, y, h), iso(x + w, y + d, h), iso(x + w, y + d, base), iso(x + w, y, base)], right);
        poly([iso(x, y, h), iso(x + w, y, h), iso(x + w, y + d, h), iso(x, y + d, h)], top);
    };
    // Circle lying on the ground
    const ring = (x, y, r, stroke, alpha, width = 2) => {
        const [cx0, cy0] = iso(x, y);
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(cx0, cy0, r * 1.225 * s, r * 0.707 * s, 0, 0, Math.PI * 2);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.globalAlpha = 1;
    };

    const vehicle = ({ x, y, alongX }, time) => {
        const L = 1.5;
        const W = 0.74;
        const H = 0.62;
        const [w, d] = alongX ? [L, W] : [W, L];
        const x0 = x - w / 2;
        const y0 = y - d / 2;
        box(x0, y0, w, d, H, ['#FFFFFF', '#E9EFFA', '#CBD8EF']);
        // Battenburg markings on both visible sides
        const checks = (from, along, length) => {
            const cols = length > 1 ? 6 : 3;
            for (let c = 0; c < cols; c++) {
                for (let r = 0; r < 2; r++) {
                    const a = (c / cols) * length;
                    const b = ((c + 1) / cols) * length;
                    const z0 = 0.1 + r * 0.16;
                    const at = (k, z) => iso(from[0] + along[0] * k, from[1] + along[1] * k, z);
                    poly([at(a, z0 + 0.16), at(b, z0 + 0.16), at(b, z0), at(a, z0)], (c + r) % 2 ? COLORS.beacon : COLORS.hivis);
                }
            }
        };
        checks([x0, y0 + d], [1, 0], w);
        checks([x0 + w, y0], [0, 1], d);
        const flash = Math.floor(time * 5) % 2;
        const [bx, by] = iso(x, y, H + 0.1);
        const glow = ctx.createRadialGradient(bx, by, 0, bx, by, s * 1.7);
        glow.addColorStop(0, flash ? 'rgba(90,150,255,.75)' : 'rgba(240,57,74,.65)');
        glow.addColorStop(1, 'rgba(90,150,255,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(bx - s * 2, by - s * 2, s * 4, s * 4);
        box(x - 0.16, y - 0.16, 0.32, 0.32, H + 0.16, flash ? ['#BCD3FF', '#5A96FF', '#1F5AF6'] : ['#FFC0C6', '#F0394A', '#C21E2E'], H);
    };

    const person = ([x, y], k) => {
        if (k <= 0) return;
        const [px, py] = iso(x, y);
        const r = s * 0.2 * ease(k);
        ctx.fillStyle = COLORS.hivis;
        ctx.beginPath();
        ctx.roundRect(px - r * 1.2, py - r * 2.6, r * 2.4, r * 2.9, r);
        ctx.fill();
        ctx.fillStyle = '#FFF1B0';
        ctx.beginPath();
        ctx.arc(px, py - r * 3.5, r, 0, Math.PI * 2);
        ctx.fill();
    };

    const pin = ([x, y], t) => {
        const drop = ease(t / 0.5);
        const [px, ground] = iso(x, y);
        const resolved = t > 8.8;
        const color = resolved ? COLORS.done : COLORS.siren;
        const r = s * 0.78;
        const tip = ground - (1 - drop) * s * 4 - 2;
        const cy0 = tip - r * 1.9;
        ctx.globalAlpha = drop;
        ctx.beginPath();
        ctx.moveTo(px, tip);
        ctx.bezierCurveTo(px - r * 0.4, tip - r * 0.7, px - r, cy0 + r * 0.75, px - r, cy0);
        ctx.arc(px, cy0, r, Math.PI, 0);
        ctx.bezierCurveTo(px + r, cy0 + r * 0.75, px + r * 0.4, tip - r * 0.7, px, tip);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#fff';
        ctx.fillStyle = '#fff';
        ctx.lineWidth = r * 0.24;
        ctx.beginPath();
        if (resolved) {
            const k = ease((t - 8.8) / 0.4);
            ctx.moveTo(px - r * 0.4, cy0 + r * 0.02);
            ctx.lineTo(px - r * 0.1, cy0 + r * 0.32);
            ctx.lineTo(px - r * 0.1 + r * 0.54 * k, cy0 + r * 0.32 - r * 0.62 * k);
            ctx.stroke();
        } else {
            ctx.moveTo(px, cy0 - r * 0.45);
            ctx.lineTo(px, cy0 + r * 0.1);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(px, cy0 + r * 0.46, r * 0.14, 0, Math.PI * 2);
            ctx.fill();
        }
        // One arc fills in per confirmation
        for (let i = 0; i < 3; i++) {
            const k = ease((t - 1.4 - i * 0.7) / 0.4);
            if (k <= 0 || resolved) continue;
            const start = -Math.PI / 2 + (i * Math.PI * 2) / 3 + 0.12;
            ctx.beginPath();
            ctx.arc(px, cy0, r * 1.32, start, start + ((Math.PI * 2) / 3 - 0.24) * k);
            ctx.strokeStyle = COLORS.hivis;
            ctx.lineWidth = r * 0.17;
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    };

    return (width, height, time, focusX, focusY) => {
        s = Math.max(20, Math.min(46, Math.max(width * 0.022, height / 27)));
        ox = width * focusX;
        oy = height * focusY - 14 * s; // world (14, 14) sits on the focus point
        const story = STORIES[Math.floor(time / LOOP) % STORIES.length];
        const t = time % LOOP;
        const seen = ([x, y], m = 4) => x > -m * s && x < width + m * s && y > -m * s && y < height + m * s;

        ctx.fillStyle = '#1A4390';
        ctx.fillRect(0, 0, width, height);

        // Pavements, parks and lane markings
        for (let i = -5; i <= 10; i++) {
            for (let j = -5; j <= 10; j++) {
                const x = i * PITCH;
                const y = j * PITCH;
                if (!seen(iso(x + 1.5, y + 1.5))) continue;
                poly([iso(x, y), iso(x + 3, y), iso(x + 3, y + 3), iso(x, y + 3)], '#13367A');
                for (let k = 0; k < 3; k++) {
                    poly([iso(x + k + 0.3, y + 3.97), iso(x + k + 0.75, y + 3.97), iso(x + k + 0.75, y + 4.03), iso(x + k + 0.3, y + 4.03)], '#3C68BC');
                    poly([iso(x + 3.97, y + k + 0.3), iso(x + 4.03, y + k + 0.3), iso(x + 4.03, y + k + 0.75), iso(x + 3.97, y + k + 0.75)], '#3C68BC');
                }
            }
        }
        PARKS.forEach(([x, y]) => {
            if (!seen(iso(x + 1.5, y + 1.5))) return;
            poly([iso(x + 0.15, y + 0.15), iso(x + 2.85, y + 0.15), iso(x + 2.85, y + 2.85), iso(x + 0.15, y + 2.85)], '#17607A');
            for (let k = 0; k < 5; k++) {
                const [tx, ty] = iso(x + 0.5 + rand(x, y, k) * 2, y + 0.5 + rand(y, x, k) * 2, 0.35);
                ctx.beginPath();
                ctx.arc(tx, ty, s * (0.24 + rand(x, k) * 0.14), 0, Math.PI * 2);
                ctx.fillStyle = k % 2 ? '#2A8F96' : '#237E8A';
                ctx.fill();
            }
        });

        // Route ahead of the vehicle
        const drive = easeInOut((t - 4.2) / 3.4);
        const leaving = t > 11.4;
        if (t > 3.6 && t < 8.8) {
            const shown = ease((t - 3.6) / 0.6);
            const total = 60;
            ctx.beginPath();
            for (let k = Math.floor(drive * total); k <= total * shown; k++) {
                const p = pointOnRoute(story.route, k / total);
                const [x, y] = iso(p.x, p.y);
                if (k === Math.floor(drive * total)) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = COLORS.hivis;
            ctx.lineWidth = Math.max(3, s * 0.13);
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.stroke();
        }

        // Ripples on the ground while the incident is open
        if (t < 8.8) {
            for (let k = 0; k < 3; k++) {
                const p = ((time * 0.55 + k / 3) % 1);
                ring(story.at[0], story.at[1], 0.4 + p * 2.6, COLORS.siren, (1 - p) * 0.9 * clamp(t * 2), 2.5);
            }
        } else {
            const p = clamp((t - 8.8) / 1.1);
            ring(story.at[0], story.at[1], 0.4 + p * 3.4, COLORS.done, 1 - p, 4);
        }

        // Traffic and buildings, back to front
        const cars = TRAFFIC.map(c => {
            const along = ((((c.offset + time * c.speed) % 50) + 50) % 50) - 10;
            return c.axis === 'x' ? { x: along, y: c.lane, alongX: true } : { x: c.lane, y: along, alongX: false };
        }).sort((a, b) => (a.x + a.y) - (b.x + b.y));
        let next = 0;
        const drawCarsUpTo = (depth) => {
            while (next < cars.length && cars[next].x + cars[next].y <= depth) {
                const c = cars[next++];
                const [w, d] = c.alongX ? [0.8, 0.42] : [0.42, 0.8];
                box(c.x - w / 2, c.y - d / 2, w, d, 0.26, ['#A9C3F3', '#7FA2E3', '#5F86CF']);
            }
        };
        BUILDINGS.forEach(b => {
            const depth = b.x + b.y + (b.w + b.d) / 2;
            drawCarsUpTo(depth);
            if (!seen(iso(b.x + b.w / 2, b.y + b.d / 2))) return;
            box(b.x, b.y, b.w, b.d, b.h, ['#3F74D6', '#28559F', '#1D4488']);
            // A few lit windows on the street side
            if (b.h > 0.8) {
                for (let f = 0; f < Math.floor(b.h / 0.5); f++) {
                    for (let c = 0; c < Math.floor(b.w / 0.4); c++) {
                        if (rand(b.x + c, b.y + f, b.lit * 9) > 0.28) continue;
                        const z = 0.2 + f * 0.5;
                        const wx = b.x + 0.12 + c * 0.4;
                        poly([iso(wx, b.y + b.d, z + 0.2), iso(wx + 0.17, b.y + b.d, z + 0.2), iso(wx + 0.17, b.y + b.d, z), iso(wx, b.y + b.d, z)], '#FFE680');
                    }
                }
            }
        });
        drawCarsUpTo(Infinity);

        // Story layer stays on top so it is never hidden by a roof
        ctx.globalAlpha = leaving ? clamp((LOOP - t) / 0.6) : 1;
        story.people.forEach((p, i) => person(p, (t - 1.1 - i * 0.7) / 0.35));
        if (t > 3.8) vehicle(pointOnRoute(story.route, drive), time);
        if (!leaving) pin(story.at, t);
        ctx.globalAlpha = 1;
    };
};

// focus: where the story sits, as [x, y] fractions; wideX replaces x on wide canvases
const CityScene = ({ className = '', focus = [0.5, 0.5], wideX = focus[0], cardClassName = '' }) => {
    const canvasRef = useRef(null);
    const [{ story, step }, setNow] = useState({ story: 0, step: 0 });
    const [focusX, focusY] = focus;

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const draw = createRenderer(ctx);
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let width = 0;
        let height = 0;
        let time = still ? 7 : 0;
        let last = null;
        let raf = 0;
        let visible = true;
        let current = '';

        const paint = () => {
            if (!width || !height) return;
            // Set every time: the browser may reset the context while the page is hidden
            ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
            draw(width, height, time, width >= 1000 ? wideX : focusX, focusY);
            const next = { story: Math.floor(time / LOOP) % STORIES.length, step: stepAt(time % LOOP) };
            const key = `${next.story}-${next.step}`;
            if (key !== current) { current = key; setNow(next); }
        };
        const tick = (now) => {
            if (last !== null) time += Math.min(0.05, (now - last) / 1000);
            last = now;
            paint();
            raf = requestAnimationFrame(tick);
        };
        const play = () => {
            cancelAnimationFrame(raf);
            last = null;
            if (visible && !still) raf = requestAnimationFrame(tick);
        };

        const resize = new ResizeObserver(([entry]) => {
            ({ width, height } = entry.contentRect);
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            paint();
        });
        resize.observe(canvas);
        const onScreen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; play(); });
        onScreen.observe(canvas);

        return () => {
            cancelAnimationFrame(raf);
            resize.disconnect();
            onScreen.disconnect();
        };
    }, [focusX, focusY, wideX]);

    return (
        <div className={cx('overflow-hidden', className)} role="img" aria-label="Animation: a report is pinned on a city map, three neighbours confirm it, a response vehicle drives there and the incident is resolved.">
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
            <div className={cx('absolute z-10 w-[19rem] max-w-[calc(100%-2.5rem)] rounded-xl bg-white p-4 text-ink shadow-float', cardClassName)} aria-hidden="true">
                <p className="text-sm text-ink-faint">Example report</p>
                <p className="font-display text-lg font-bold leading-snug">{STORIES[story].title}</p>
                <ol className="mt-3 space-y-2">
                    {STEPS.map((label, i) => {
                        const reached = i <= step;
                        return (
                            <li key={label} className={cx('flex items-center gap-2.5 text-[15px] transition-colors duration-300', reached ? 'font-semibold text-ink' : 'text-ink-faint')}>
                                <span className={cx('flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-300', !reached ? 'bg-mist-deep' : i === 3 ? 'bg-sev-low text-white' : 'bg-beacon text-white')}>
                                    {reached && <Check className="h-3 w-3" strokeWidth={3.5} />}
                                </span>
                                {label}
                            </li>
                        );
                    })}
                </ol>
            </div>
        </div>
    );
};

export default CityScene;
