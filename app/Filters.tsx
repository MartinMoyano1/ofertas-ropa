'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const KEY = 'mis-filtros';

/** Aplica los filtros al cambiarlos y los recuerda para la próxima visita. */
export function Filters({ current, children }: { current: string; children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    if (current) {
      localStorage.setItem(KEY, current);
      sessionStorage.setItem(KEY, '1');
      return;
    }
    // Solo se restaura al entrar: si la persona limpió los filtros, no se los volvemos a poner.
    const saved = localStorage.getItem(KEY);
    if (saved && !sessionStorage.getItem(KEY)) router.replace(`/?${saved}`);
    sessionStorage.setItem(KEY, '1');
  }, [current, router]);

  function apply(form: HTMLFormElement) {
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (value) params.set(key, String(value));
    if (!params.size) localStorage.removeItem(KEY);
    router.push(`/?${params}`, { scroll: false });
  }

  return (
    <form
      className="filtros"
      action="/"
      onChange={(e) => {
        if ((e.target as HTMLElement).tagName === 'SELECT') apply(e.currentTarget);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
    >
      {children}
    </form>
  );
}
