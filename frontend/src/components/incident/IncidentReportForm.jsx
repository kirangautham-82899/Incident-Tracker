import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crosshair, FileX, Lightbulb, PhoneCall } from 'lucide-react';
import toast from 'react-hot-toast';
import useIncidentStore from '../../stores/incidentStore';
import useAuthStore from '../../stores/authStore';
import { INCIDENT_TYPE_OPTIONS, SEVERITY_OPTIONS, SEVERITY_COLORS, TYPE_LABELS } from '../../utils/constants';
import { getCurrentLocation, formatCoordinates } from '../../utils/helpers';
import { analyzeReport } from '../../utils/aiAnalysis';
import MediaUpload from '../common/MediaUpload';
import VoiceInput from '../common/VoiceInput';
import LocationPicker from '../map/LocationPicker';
import { Button, Field, Input, LoginLink, Segmented, Textarea, TypeIcon, cx } from '../ui';
import { ConfirmDialog } from '../ui/Dialog';
import { EASE } from '../ui/motion';

const MAX_DESCRIPTION = 1000;

const emptyForm = (user) => ({
    type: '',
    title: '',
    description: '',
    severity: 'medium',
    location: { coordinates: [], address: '' },
    reporter: { name: user?.name || '', contact: '' },
    media: []
});

const Group = ({ title, hint, error, className = '', children }) => (
    <section className={cx('panel p-5 sm:p-6', error && '!border-siren', className)} data-error={error ? '' : undefined}>
        <h2 className="text-2xl">{title}</h2>
        {error ? <p className="mt-0.5 font-medium text-siren" role="alert">{error}</p> : hint && <p className="mt-0.5 text-ink-muted">{hint}</p>}
        <div className="mt-4">{children}</div>
    </section>
);

const IncidentReportForm = ({ onCancel, onSubmitted }) => {
    const { isAuthenticated, user } = useAuthStore();
    const { createIncident, isLoading } = useIncidentStore();

    const [formData, setFormData] = useState(() => emptyForm(user));
    const [severityTouched, setSeverityTouched] = useState(false);
    const [isGettingLocation, setIsGettingLocation] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [errors, setErrors] = useState({});
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const formRef = useRef(null);

    const hasContent = Boolean(formData.type || formData.title || formData.description || formData.media.length || formData.location.coordinates.length);

    const update = (patch) => setFormData(prev => ({ ...prev, ...patch }));

    // Suggests a category and severity from the description
    const analysis = analyzeReport(formData);

    // change: (current description) => new description
    const setDescription = (change) => setFormData(prev => {
        const description = change(prev.description).slice(0, MAX_DESCRIPTION);
        const suggested = severityTouched ? null : analyzeReport({ ...prev, description });
        return { ...prev, description, severity: suggested?.urgency || prev.severity };
    });

    const setCoordinates = (coordinates) => {
        setFormData(prev => ({ ...prev, location: { ...prev.location, coordinates } }));
        setErrors(prev => ({ ...prev, location: undefined }));
    };

    const handleGetLocation = async () => {
        setIsGettingLocation(true);
        try {
            const position = await getCurrentLocation();
            setCoordinates([Number(position.longitude.toFixed(6)), Number(position.latitude.toFixed(6))]);
            toast.success('Location set');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setIsGettingLocation(false);
        }
    };

    const validate = () => {
        const next = {};
        if (!formData.type) next.type = 'Choose what kind of incident this is.';
        if (formData.title.trim().length < 3) next.title = 'Give it a short title (3+ characters).';
        if (!formData.description.trim()) next.description = 'Describe what is happening.';
        if (formData.location.coordinates.length !== 2) next.location = 'Set the location with GPS or by tapping the map.';
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isUploading) return toast.error('Please wait for uploads to finish');
        if (!validate()) {
            toast.error('A few details are missing');
            // After the messages have rendered, show the first one
            setTimeout(() => formRef.current?.querySelector('[data-error]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
            return;
        }

        const result = await createIncident({
            ...formData,
            title: formData.title.trim(),
            description: formData.description.trim(),
            reporter: isAuthenticated ? undefined : formData.reporter
        });

        if (result.success) {
            toast.success('Report sent. Responders have been notified.');
            if (result.possibleDuplicates?.length) {
                toast(`A similar incident was already reported nearby: "${result.possibleDuplicates[0].title}"`, { icon: '⚠️', duration: 6000 });
            }
            setFormData(emptyForm(user));
            setSeverityTouched(false);
            onSubmitted?.(result.data);
        } else {
            toast.error(result.error || 'Failed to submit report');
        }
    };

    return (
        <form ref={formRef} onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,44%)]">
            <div className="min-w-0 space-y-6">
                <Group title="What happened?" error={errors.type}>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Incident type">
                        {INCIDENT_TYPE_OPTIONS.map((option) => {
                            const active = formData.type === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => { update({ type: option.value }); setErrors(p => ({ ...p, type: undefined })); }}
                                    className={cx(
                                        'flex items-center gap-2 rounded-lg border px-3 py-3.5 text-left text-[0.9375rem] sm:gap-3 sm:px-4 sm:text-base font-semibold transition-colors',
                                        active ? 'border-beacon bg-beacon-soft text-beacon-deep ring-1 ring-beacon' : 'border-line-strong hover:border-ink-faint hover:bg-mist'
                                    )}
                                >
                                    <TypeIcon type={option.value} style={{ color: option.color }} /> <span className="truncate">{option.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </Group>

                <Group title="Describe it">
                    <div className="space-y-5">
                        <div data-error={errors.title ? '' : undefined}>
                            <Field label="Title" htmlFor="incident-title" error={errors.title}>
                                <Input
                                    id="incident-title"
                                    maxLength={100}
                                    placeholder="Car accident blocking two lanes"
                                    value={formData.title}
                                    aria-invalid={Boolean(errors.title)}
                                    onChange={(e) => { update({ title: e.target.value }); setErrors(p => ({ ...p, title: undefined })); }}
                                />
                            </Field>
                        </div>
                        <div data-error={errors.description ? '' : undefined}>
                            <Field label="Details" htmlFor="incident-description" error={errors.description}>
                                <Textarea
                                    id="incident-description"
                                    maxLength={MAX_DESCRIPTION}
                                    rows={5}
                                    placeholder="What do you see? Is anyone hurt? Are there hazards?"
                                    value={formData.description}
                                    aria-invalid={Boolean(errors.description)}
                                    onChange={(e) => { setDescription(() => e.target.value); setErrors(p => ({ ...p, description: undefined })); }}
                                />
                            </Field>
                            <div className="mt-2 flex items-center justify-between">
                                <VoiceInput onTranscript={(text) => setDescription(current => (current ? `${current} ${text}` : text))} />
                                <span className="text-[15px] text-ink-muted">{formData.description.length} of {MAX_DESCRIPTION}</span>
                            </div>
                        </div>

                        <AnimatePresence>
                            {analysis && (analysis.notes.length > 0 || analysis.suggestedType) && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.3, ease: EASE }}
                                    className="overflow-hidden"
                                >
                                    <div className="flex gap-3 rounded-lg bg-hivis-soft px-4 py-3">
                                        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0" />
                                        <div className="space-y-1">
                                            {analysis.notes.map(note => <p key={note}>{note}</p>)}
                                            {analysis.suggestedType && (
                                                <button type="button" onClick={() => { update({ type: analysis.suggestedType }); setErrors(p => ({ ...p, type: undefined })); }} className="link">
                                                    Set the type to {TYPE_LABELS[analysis.suggestedType].toLowerCase()}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </Group>

                <Group title="How serious is it?" hint={!severityTouched && analysis ? 'Suggested from your description. Change it if it looks wrong.' : 'Your best guess is fine.'}>
                    <Segmented
                        label="Severity"
                        options={SEVERITY_OPTIONS}
                        value={formData.severity}
                        colorFor={(v) => SEVERITY_COLORS[v]}
                        onChange={(severity) => { update({ severity }); setSeverityTouched(true); }}
                        className="w-full sm:w-auto"
                    />
                    {formData.severity === 'critical' && (
                        <p className="mt-4 flex items-start gap-3 rounded-lg bg-siren-soft px-4 py-3 font-semibold text-siren-deep">
                            <PhoneCall className="mt-0.5 h-5 w-5 shrink-0" /> If anyone's life is in danger, call 112 or 911 first.
                        </p>
                    )}
                </Group>

                <Group title="Photos and video" hint="Optional. They help responders understand the scene.">
                    <MediaUpload value={formData.media} onChange={(media) => update({ media })} onUploadingChange={setIsUploading} maxFiles={5} />
                </Group>

                {!isAuthenticated && (
                    <Group title="Your details" hint="Optional. Only responders see how to contact you.">
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="Name" htmlFor="rep-name">
                                <Input id="rep-name" maxLength={50} placeholder="Anonymous" value={formData.reporter.name}
                                    onChange={(e) => update({ reporter: { ...formData.reporter, name: e.target.value } })} />
                            </Field>
                            <Field label="Phone or email" htmlFor="rep-contact">
                                <Input id="rep-contact" maxLength={100} value={formData.reporter.contact}
                                    onChange={(e) => update({ reporter: { ...formData.reporter, contact: e.target.value } })} />
                            </Field>
                        </div>
                        <p className="mt-4 text-ink-muted"><LoginLink>Log in</LoginLink> if you want to follow this report from your profile.</p>
                    </Group>
                )}
            </div>

            <div className="min-w-0">
                <div className="space-y-5 lg:sticky lg:top-[5.5rem]">
                    <Group title="Where is it?" hint="Use your location, or tap the map and drag the pin." error={errors.location}>
                        <div className="space-y-3">
                            <LocationPicker value={formData.location.coordinates} onChange={setCoordinates} height="clamp(260px, calc(100dvh - 30rem), 560px)" />
                            <div className="flex flex-wrap items-center gap-3">
                                <Button variant="outline" onClick={handleGetLocation} loading={isGettingLocation}>
                                    {!isGettingLocation && <Crosshair className="h-[18px] w-[18px]" />}
                                    {isGettingLocation ? 'Finding you' : 'Use my location'}
                                </Button>
                                {formData.location.coordinates.length === 2 && <span className="text-ink-muted">{formatCoordinates(formData.location.coordinates)}</span>}
                            </div>
                            <Input
                                aria-label="Address or landmark"
                                maxLength={200}
                                placeholder="Address or landmark (optional)"
                                value={formData.location.address}
                                onChange={(e) => setFormData(prev => ({ ...prev, location: { ...prev.location, address: e.target.value } }))}
                            />
                        </div>
                    </Group>
                    <div className="flex gap-3">
                        <Button variant="outline" size="lg" onClick={() => (hasContent ? setConfirmDiscard(true) : onCancel())}>Cancel</Button>
                        <Button type="submit" variant="report" size="lg" loading={isLoading} disabled={isUploading} className="flex-1">
                            {isUploading ? 'Uploading files' : 'Send report'}
                        </Button>
                    </div>
                </div>
            </div>

            <ConfirmDialog
                open={confirmDiscard}
                onClose={() => setConfirmDiscard(false)}
                onConfirm={onCancel}
                icon={FileX}
                title="Discard this report?"
                description="What you entered has not been sent and will be lost."
                confirmLabel="Discard report"
                cancelLabel="Keep editing"
            />
        </form>
    );
};

export default IncidentReportForm;
