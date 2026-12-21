import React from 'react';
import { DEFAULT_PHONE_COUNTRY, PHONE_COUNTRIES } from './contactValidation';
import { useT } from '../shared/i18n/I18nProvider';
import { messages } from './messages';

/**
 * A phone number as a country code plus the national number (see contactValidation.js).
 * One row: country code (default +84 Vietnam) then the phone input; wraps to two lines only when too narrow.
 */
export const FIELD_STYLE = {
  height: '46px',
  padding: '0 12px',
  border: '1px solid #d1d5db',
  background: '#fff',
  borderRadius: '10px',
  boxSizing: 'border-box',
  fontSize: '14px',
  fontWeight: 400,
  width: '100%',
  minWidth: 0,
};

export function PhoneInput({ id, country, value, onCountryChange, onValueChange, onBlur, disabled, required, placeholder, countryLabel }) {
  const t = useT(messages);
  return (
    <span className="wkc-phone-stack" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', width: '100%', minWidth: 0 }}>
      <select
        aria-label={countryLabel || t('phone.country')}
        value={country || DEFAULT_PHONE_COUNTRY}
        onChange={event => onCountryChange(event.target.value)}
        disabled={disabled}
        style={{ ...FIELD_STYLE, flex: '0 1 150px', width: 'auto' }}
      >
        {PHONE_COUNTRIES.map(item => (
          <option key={item.iso} value={item.iso}>+{item.dial} {t(`country.${item.iso}`)}</option>
        ))}
      </select>
      <input
        id={id}
        type="tel"
        value={value}
        placeholder={placeholder}
        onChange={event => onValueChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        required={required}
        style={{ ...FIELD_STYLE, flex: '1 1 120px', width: 'auto' }}
      />
    </span>
  );
}
