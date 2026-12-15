import React from 'react';
import { useT } from '../i18n/I18nProvider';

const footerMessages = {
  vi: {
    brand: 'MLAND VÙNG KÝ ỨC',
    tagline: 'Xưởng Kim Hoàn Thủ Công & Trải Nghiệm Chế Tác Trang Sức',
    branch1: 'Địa chỉ cơ sở 1: 2F, 83 Mã Mây, Hà Nội',
    phoneLabel: 'SĐT:',
    instagramLabel: 'Instagram:',
    facebookLabel: 'Facebook:',
    copyright: '© 2026 MLAND Operations Hub. Atelier Light.',
  },
  en: {
    brand: 'MLAND MEMORY ATELIER',
    tagline: 'Handcrafted Jewelry Studio & Ring-Making Workshop',
    branch1: 'Branch 1: 2F, 83 Ma May, Hanoi',
    phoneLabel: 'Phone:',
    instagramLabel: 'Instagram:',
    facebookLabel: 'Facebook:',
    copyright: '© 2026 MLAND Operations Hub. Atelier Light.',
  },
};

export default function SiteFooter() {
  const t = useT(footerMessages);

  return (
    <footer className="hd-footer" role="contentinfo">
      <div className="hd-section-inner-12">
        <div className="hd-footer-inner">
          <div>
            <h3 className="hd-footer-brand">{t('brand')}</h3>
            <p className="hd-footer-line">{t('tagline')}</p>
          </div>
          <div>
            <p className="hd-footer-line">{t('branch1')}</p>
            <p className="hd-footer-line">
              {t('phoneLabel')}{' '}
              <a href="tel:0362904178" className="hd-footer-link">
                0362904178
              </a>
            </p>
          </div>
          <div>
            <p className="hd-footer-line">
              {t('instagramLabel')}{' '}
              <a
                href="https://www.instagram.com/mland_ws/"
                target="_blank"
                rel="noopener noreferrer"
                className="hd-footer-link"
              >
                https://www.instagram.com/mland_ws/
              </a>
            </p>
            <p className="hd-footer-line">
              {t('facebookLabel')}{' '}
              <a
                href="https://www.facebook.com/vungkyuc.09"
                target="_blank"
                rel="noopener noreferrer"
                className="hd-footer-link"
              >
                https://www.facebook.com/vungkyuc.09
              </a>
            </p>
          </div>
        </div>
        <div className="hd-footer-bottom">{t('copyright')}</div>
      </div>
    </footer>
  );
}
