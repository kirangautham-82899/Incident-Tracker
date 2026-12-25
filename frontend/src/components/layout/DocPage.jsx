import { useEffect, useState } from 'react';
import { Container, PageHeader, cx } from '../ui';
import { PageTransition } from '../ui/motion';

// Long-form page: contents on the left, each section's title beside its text
const DocPage = ({ title, description, sections, updated }) => {
    const [active, setActive] = useState(sections[0]?.id);

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => entries.forEach(e => e.isIntersecting && setActive(e.target.id)),
            { rootMargin: '-20% 0px -65% 0px' }
        );
        sections.forEach(s => {
            const el = document.getElementById(s.id);
            if (el) observer.observe(el);
        });
        return () => observer.disconnect();
    }, [sections]);

    return (
        <PageTransition>
            <Container>
                <PageHeader title={title} description={description} fallback="/" />
                <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
                    <nav className="hidden lg:block" aria-label="On this page">
                        <ul className="sticky top-[5.5rem] space-y-1">
                            {sections.map(s => (
                                <li key={s.id}>
                                    {/* Scrolls without adding a history entry, so Back leaves the page */}
                                    <button
                                        type="button"
                                        onClick={() => document.getElementById(s.id)?.scrollIntoView()}
                                        aria-current={active === s.id ? 'true' : undefined}
                                        className={cx('w-full rounded-lg px-3 py-2 text-left font-medium transition-colors', active === s.id ? 'bg-beacon-soft text-beacon-deep' : 'text-ink-muted hover:bg-mist-deep hover:text-ink')}
                                    >
                                        {s.title}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    <article className="panel divide-y divide-line px-5 sm:px-8">
                        {sections.map(s => (
                            <section key={s.id} id={s.id} className="grid scroll-mt-20 gap-3 py-8 xl:grid-cols-[minmax(200px,1fr)_2.4fr] xl:gap-10">
                                <h2 className="text-2xl">{s.title}</h2>
                                <div className="max-w-[72ch] space-y-4 text-lg leading-relaxed text-ink-soft [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                                    {s.body}
                                </div>
                            </section>
                        ))}
                        {updated && <p className="py-5 text-ink-muted">Last updated {updated}</p>}
                    </article>
                </div>
            </Container>
        </PageTransition>
    );
};

export default DocPage;
