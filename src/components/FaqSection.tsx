import { useMemo, useState } from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import type { FaqCategory } from '../types/database';

interface FaqSectionProps {
  faqCategories: FaqCategory[];
}

export function FaqSection({ faqCategories }: FaqSectionProps) {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);

  const visibleFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: { id: number; categoryName: string; question: string; answer: string }[] = [];
    for (const cat of faqCategories) {
      if (activeCategory !== 'all' && cat.slug !== activeCategory) continue;
      for (const f of cat.faqs) {
        if (q && !f.question.toLowerCase().includes(q) && !f.answer.toLowerCase().includes(q)) {
          continue;
        }
        list.push({
          id: f.id,
          categoryName: cat.name,
          question: f.question,
          answer: f.answer,
        });
      }
    }
    return list;
  }, [faqCategories, activeCategory, query]);

  return (
    <section id="faq" className="section-bone" style={{ paddingTop: '6.5rem', paddingBottom: '6.5rem' }}>
      <div className="container-xl">
        <div className="row g-5">
          <div className="col-lg-5">
            <span className="eyebrow-light mb-3">Frequently Asked</span>
            <h2 className="display-section-title mb-4">
              Before You <em>Arrive</em>.
            </h2>
            <p className="mb-4" style={{ color: 'var(--bi-muted-light)', lineHeight: 1.75 }}>
              Everything from deposits and 18+ photo ID policies to preparation, rescheduling, and
              aftercare — all in one place before your visit.
            </p>

            <div className="position-relative mb-4">
              <Search
                size={15}
                className="position-absolute top-50 translate-middle-y ms-3"
                style={{ color: 'var(--bi-muted-light)' }}
              />
              <input
                type="search"
                className="w-100 py-3 ps-5 pe-3"
                placeholder="Search deposits, healing, ID…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{
                  backgroundColor: 'transparent',
                  border: '1px solid var(--bi-hairline-light)',
                  color: 'var(--bi-ink)',
                  fontSize: '0.92rem',
                  outline: 'none',
                }}
              />
            </div>

            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className={`bi-filter-btn${activeCategory === 'all' ? ' active' : ''}`}
                onClick={() => setActiveCategory('all')}
              >
                All
              </button>
              {faqCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`bi-filter-btn${activeCategory === cat.slug ? ' active' : ''}`}
                  onClick={() => setActiveCategory(cat.slug)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="col-lg-7">
            <div style={{ borderTop: '1px solid var(--bi-hairline-light)' }}>
              {visibleFaqs.length === 0 ? (
                <div className="py-5" style={{ color: 'var(--bi-muted-light)' }}>
                  No questions matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                visibleFaqs.map((faq) => {
                  const isOpen = openId === faq.id;
                  return (
                    <div key={faq.id} className="bi-accordion-item">
                      <button
                        type="button"
                        className="bi-accordion-trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenId(isOpen ? null : faq.id)}
                      >
                        <div>
                          <div
                            className="font-mono-label mb-1"
                            style={{ fontSize: '0.58rem', color: '#6b5a42' }}
                          >
                            {faq.categoryName}
                          </div>
                          <span className="bi-faq-q">{faq.question}</span>
                        </div>
                        <span className="flex-shrink-0" style={{ color: 'var(--bi-ink)' }}>
                          {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                        </span>
                      </button>
                      {isOpen ? (
                        <div
                          className="pb-4 pe-lg-5"
                          style={{ color: 'var(--bi-muted-light)', lineHeight: 1.75, fontSize: '0.97rem' }}
                        >
                          {faq.answer}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
