import React from 'react';
import { useLanguage } from '../../../shared/i18n/I18nProvider';
import { useManagerRingModels } from '../application/useManagerRingModels';
import { ManagerTierMappingPanel } from './ManagerTierMappingPanel';
import '../ring-design.css';

export default function ManagerTierMappingPage() {
  const { language } = useLanguage();
  const lang = language === 'en' ? 'en' : 'vi';
  const mgr = useManagerRingModels({ skipModels: true });

  return (
    <div className="mgr-models-page" data-testid="manager-tier-mapping-page">
      <div className="mgr-models-col mgr-models-header">
        <h1 className="mgr-models-title">
          Difficulty-Tier Workshop Mapping
        </h1>
        <p className="mgr-models-subtitle">
          {lang === 'en'
            ? 'Configure 1-to-1 published workshop package recommendations per difficulty tier.'
            : 'Cấu hình ánh xạ 1-1 gói workshop đã xuất bản cho từng mức độ khó thiết kế.'}
        </p>
      </div>

      <div className="mgr-models-col">
        <ManagerTierMappingPanel
          tierMappings={mgr.tierMappings}
          publishedPackages={mgr.publishedPackages}
          loading={mgr.tierLoading}
          saving={mgr.tierSaving}
          error={mgr.tierError}
          notice={mgr.tierNotice}
          onSave={mgr.saveTierMappings}
          lang={lang}
        />
      </div>
    </div>
  );
}
