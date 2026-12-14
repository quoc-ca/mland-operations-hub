import React from 'react';
import { BANKS, bankLabel } from './bankList';

export default function BankSelect({ value, onChange, placeholder, ...props }) {
  return (
    <select {...props} value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{placeholder}</option>
      {BANKS.map(bank => <option key={bank.code} value={bank.code}>{bankLabel(bank.code)}</option>)}
    </select>
  );
}
