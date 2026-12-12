import type { ReactNode } from 'react';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="auth-shell">
      <aside className="auth-aside">
        <a className="brand" href="/" aria-label="Portal de admisión, inicio"><span className="brand-mark" aria-hidden="true">A</span><span>Acceso institucional</span></a>
        <div className="aside-copy">
          <p className="aside-kicker">Portal de admisión</p>
          <h1>Un punto de entrada.<br />Tu espacio seguro.</h1>
          <p>Administra tu cuenta y accede a los servicios disponibles con una sola identidad.</p>
        </div>
        <p className="aside-foot">Protección de cuenta en cada paso</p>
      </aside>
      <section className="auth-main" aria-labelledby="auth-title">
        <div className="auth-card">
          <p className="auth-kicker">Acceso al portal</p>
          <h2 id="auth-title">{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          <p className="privacy-note"><span aria-hidden="true">◆</span> Tus credenciales se protegen y nunca se muestran en el portal.</p>
        </div>
      </section>
    </main>
  );
}
