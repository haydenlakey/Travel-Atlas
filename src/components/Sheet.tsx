import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** A page: a light sheet floating over the dimmed globe. */
export function Sheet({
  children,
  head,
  back,
  className = '',
  wide = false,
}: {
  children: ReactNode;
  head?: ReactNode;
  back?: { to: string; label: string };
  className?: string;
  wide?: boolean;
}) {
  return (
    <div className="page-scroll pb-24 pt-[calc(4.75rem+env(safe-area-inset-top))] md:pb-10 md:pt-[5.25rem] print:p-0">
      <article
        className={`sheet mx-2 px-4 pb-10 pt-4 sm:mx-4 sm:px-8 md:mx-auto md:w-[calc(100%-4rem)] md:px-12 md:pt-6 print:m-0 print:w-full print:max-w-none print:rounded-none print:shadow-none ${
          wide ? '!max-w-[80rem]' : ''
        } ${className}`}
      >
        <header className="mb-5 flex items-center justify-between gap-4 text-sm print:hidden">
          <Link to={back?.to ?? '/'} className="btn btn-ghost !px-3 !py-1.5 text-muted">
            <span aria-hidden>←</span> {back?.label ?? 'Globe'}
          </Link>
          <button type="button" onClick={() => window.print()} className="btn btn-ghost !py-1.5">Print page</button>
          {head && <span className="kicker hidden text-right sm:inline">{head}</span>}
        </header>
        {children}
      </article>
    </div>
  );
}

export function SectionTitle({ children, sub, id }: { children: ReactNode; sub?: ReactNode; id?: string }) {
  return (
    <div className="mb-4 mt-10 scroll-mt-24" id={id}>
      <h2 className="text-xl font-semibold tracking-tight text-ink md:text-2xl">{children}</h2>
      {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
    </div>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">{children}</p>;
}
