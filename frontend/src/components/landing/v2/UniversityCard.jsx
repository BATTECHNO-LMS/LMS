/**
 * Shared homepage university card shell — equal geometry + typography rhythm.
 *
 * @param {{
 *   logo: import('react').ReactNode,
 *   title: string,
 *   subtitle?: string,
 *   subtitleLang?: string,
 *   status?: import('react').ReactNode,
 *   meta?: import('react').ReactNode,
 *   footer?: import('react').ReactNode,
 *   className?: string,
 *   as?: 'article' | 'li' | 'div',
 * }} props
 */
export function UniversityCard({
  logo,
  title,
  subtitle = '',
  subtitleLang,
  status = null,
  meta = null,
  footer = null,
  className = '',
  as: Comp = 'article',
}) {
  return (
    <Comp className={`uni-card ${className}`.trim()}>
      <div className="uni-card__logo">{logo}</div>
      <div className="uni-card__body">
        <h3 className="uni-card__title">{title}</h3>
        {subtitle ? (
          <p className="uni-card__subtitle" lang={subtitleLang}>
            {subtitle}
          </p>
        ) : null}
        {status ? <div className="uni-card__status">{status}</div> : null}
        {meta ? <div className="uni-card__meta">{meta}</div> : null}
      </div>
      {footer ? <div className="uni-card__footer">{footer}</div> : null}
    </Comp>
  );
}
