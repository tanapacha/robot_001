import React from 'react';

interface EditorialPageHeaderProps {
  indexCode: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  bannerImageSrc?: string;
}

export const EditorialPageHeader: React.FC<EditorialPageHeaderProps> = ({
  indexCode,
  eyebrow,
  title,
  subtitle,
  actions,
  bannerImageSrc,
}) => {
  if (bannerImageSrc) {
    return (
      <header className="editorial-banner-header">
        <img src={bannerImageSrc} alt="" className="editorial-banner-bg" />
        <div className="editorial-banner-scrim" />
        <div className="editorial-banner-inner">
          <div>
            <div className="editorial-kicker-row">
              <span className="editorial-index-dark mono">{indexCode}</span>
              <span className="editorial-eyebrow-dark">{eyebrow}</span>
            </div>
            <h1 className="editorial-banner-title">{title}</h1>
            {subtitle && <p className="editorial-banner-sub">{subtitle}</p>}
          </div>
          {actions && <div className="editorial-actions">{actions}</div>}
        </div>
      </header>
    );
  }

  return (
    <header className="editorial-clean-header">
      <div>
        <div className="editorial-kicker-row">
          <span className="editorial-index mono">{indexCode}</span>
          <span className="editorial-dot" aria-hidden="true" />
          <span className="editorial-eyebrow">{eyebrow}</span>
        </div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="editorial-actions">{actions}</div>}
    </header>
  );
};
