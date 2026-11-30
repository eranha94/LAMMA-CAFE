/* eslint-disable @next/next/no-img-element */
export function AuthShell({ title, subtitle, children, step }: { title: string; subtitle?: string; children: React.ReactNode; step?: string }) {
  return (
    <main className="ad-auth">
      <div className="ad-auth-card">
        <img src="/brand/logo-header.svg" alt="LAMMA Cafe" className="ad-auth-logo" />
        {step && <p className="ad-step">{step}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="ad-sub">{subtitle}</p>}
        {children}
      </div>
      <p className="ad-auth-foot">אזור ניהול מאובטח · הכניסה מחייבת אימות דו־שלבי</p>
    </main>
  );
}
