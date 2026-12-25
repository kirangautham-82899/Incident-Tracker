import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Mail, ShieldAlert, Siren } from 'lucide-react';
import { Button, Container, Field, Input, PageHeader, Panel, Select, Textarea } from '../components/ui';
import { PageTransition } from '../components/ui/motion';

const CONTACT_EMAIL = 'kirangautham82899@gmail.com';

const TOPICS = ['General question', 'Account or data deletion', 'Report a problem with an incident', 'Become a responder', 'Security issue'];

const ContactPage = () => {
    const [form, setForm] = useState({ name: '', topic: TOPICS[0], message: '' });

    // Opens the visitor's email app with the message filled in (no message is stored on our servers)
    const handleSubmit = (e) => {
        e.preventDefault();
        const subject = `[Incident Tracker] ${form.topic}`;
        const body = `${form.message}\n\n${form.name}`;
        window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    return (
        <PageTransition>
            <Container>
                <PageHeader title="Contact us" description="Ask a question, request your data, or apply to become a responder." fallback="/" />
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
                    <Panel title="Write to us" description="This opens your email app with the message ready to send.">
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Field label="Your name" htmlFor="c-name">
                                    <Input id="c-name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={80} />
                                </Field>
                                <Field label="Topic" htmlFor="c-topic">
                                    <Select id="c-topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
                                        {TOPICS.map(t => <option key={t}>{t}</option>)}
                                    </Select>
                                </Field>
                            </div>
                            <Field label="Message" htmlFor="c-msg">
                                <Textarea id="c-msg" rows={9} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required maxLength={2000} />
                            </Field>
                            <Button type="submit" size="lg">Open in email app</Button>
                        </form>
                    </Panel>

                    <div className="space-y-6">
                        <section className="flex gap-4 rounded-xl bg-siren p-5 text-white sm:p-6">
                            <Siren className="mt-0.5 h-6 w-6 shrink-0" />
                            <div>
                                <h2 className="text-xl text-white">Is this an emergency?</h2>
                                <p className="mt-1 text-white/90">Call 112 or 911 now. Then <Link to="/report" className="font-semibold underline underline-offset-4">report it here</Link>.</p>
                            </div>
                        </section>
                        <Panel>
                            <div className="flex gap-4">
                                <Mail className="mt-0.5 h-6 w-6 shrink-0 text-beacon" />
                                <div className="min-w-0">
                                    <h2 className="text-xl">Email</h2>
                                    <a href={`mailto:${CONTACT_EMAIL}`} className="link mt-1 inline-block break-all">{CONTACT_EMAIL}</a>
                                </div>
                            </div>
                            <div className="mt-6 flex gap-4 border-t border-line pt-6">
                                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-beacon" />
                                <div>
                                    <h2 className="text-xl">Security problems</h2>
                                    <a href="https://github.com/kirangautham-82899/Incident-Tracker/security/advisories/new" target="_blank" rel="noopener noreferrer" className="link mt-1 inline-flex items-center gap-1.5">
                                        Report privately on GitHub <ExternalLink className="h-3.5 w-3.5" />
                                    </a>
                                </div>
                            </div>
                        </Panel>
                    </div>
                </div>
            </Container>
        </PageTransition>
    );
};

export default ContactPage;
