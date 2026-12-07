import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../shared/auth/AuthProvider';
import { useHttp } from '../../shared/api/useHttp';
import { useFormat, useT } from '../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { ErrorNotice, Field, Loading, SuccessNotice, useCommand, useResource } from '../../shared/ui/components';
import OperationsAuthWorkspace from '../../shared/ui/OperationsAuthWorkspace';
import { createBookingSettingsApi } from '../api/bookingSettingsApi';
import '../../shared/ui/workspace.css';
import '../workshop-operations.css';

// 003.2 FR-075: the ranges the server enforces.
const GROUPS = [
  {
    name: 'time',
    fields: [
      { name: 'lateBookingLimitMinutes', min: 0, max: 120, unit: 'minutes' },
      { name: 'furthestBookingDays', min: 1, max: 90, unit: 'days' },
    ],
  },
  { name: 'deposit', fields: [{ name: 'depositPerTicketVnd', min: 5000, max: 10000000 }] },
];
const FIELDS = GROUPS.flatMap(group => group.fields);

// Field gives its id and aria props to this component, which passes them to the input.
function UnitInput({ unit, 'aria-describedby': describedBy, ...input }) {
  const unitId = `${input.id}-unit`;
  return (
    <div className="bks-input">
      <input {...input} aria-describedby={[unitId, describedBy].filter(Boolean).join(' ')} />
      <span id={unitId}>{unit}</span>
    </div>
  );
}

const toForm = settings => Object.fromEntries(FIELDS.map(({ name }) => [name, String(settings[name])]));

const isValid = ({ min, max }, text) => /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max;

export default function BookingSettingsPage() {
  const t = useT(messages);
  const { number } = useFormat();
  const { status } = useAuth();
  const http = useHttp();
  const api = useMemo(() => createBookingSettingsApi(http), [http]);
  const signedIn = status === 'signed-in';
  const resource = useResource(() => (signedIn ? api.read() : Promise.resolve(null)), [signedIn]);
  const command = useCommand();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [conflict, setConflict] = useState(false);
  const settings = resource.data;

  // The first read fills the form; a later read (after a conflict) keeps what the Manager typed.
  useEffect(() => {
    if (settings) setForm(current => current || toForm(settings));
  }, [settings]);

  const change = (name, value) => {
    setForm(current => ({ ...current, [name]: value }));
    setErrors(({ [name]: _gone, ...rest }) => rest);
    setSaved(false);
  };

  const onSaved = result => {
    resource.setData(result);
    setForm(toForm(result));
    setSaved(true);
  };

  const finish = async outcome => {
    if (outcome && !outcome.ok && outcome.error.code === 'BOOKING_SETTINGS_VERSION_CONFLICT') {
      command.reset();
      setConflict(true);
      await resource.reload();
    }
  };

  const submit = async event => {
    event.preventDefault();
    const invalid = Object.fromEntries(FIELDS.filter(field => !isValid(field, form[field.name]))
      .map(field => [field.name, t('bks.range', { min: number(field.min), max: number(field.max) })]));
    setErrors(invalid);
    setSaved(false);
    setConflict(false);
    if (Object.keys(invalid).length) return;
    const body = Object.fromEntries(FIELDS.map(({ name }) => [name, Number(form[name])]));
    await finish(await command.run(key => api.update({ ...body, version: settings.version }, key), onSaved));
  };

  if (status === 'loading') return <Loading />;
  if (!signedIn) {
    return <OperationsAuthWorkspace topline={t('topline.operations')} message={t('bks.signIn')} />;
  }

  return (
    <div className="wsp-workspace">
      <main className="wsp-main">
        <div className="wsp-topline">{t('topline.operations')} <span>● {t('authorized')}</span></div>
        <header className="wsp-page-heading"><div><p>{t('bks.intro')}</p></div></header>
        <section className="wsp-panel">
          <div className="wsp-panel-head"><div><h2>{t('bks.title')}</h2></div></div>
          {resource.error && <ErrorNotice error={resource.error} onRetry={resource.reload} />}
          {resource.loading && !form && <Loading />}
          {form && settings && (
            <form onSubmit={submit} noValidate>
              {GROUPS.map(group => (
                <fieldset key={group.name} className="bks-group">
                  <legend>{t(`bks.group.${group.name}`)}</legend>
                  {group.fields.map(({ name, min, max, unit }) => (
                    <Field
                      key={name}
                      label={t(`bks.${name}`)}
                      hint={t('bks.current', { value: number(settings[name]), min: number(min), max: number(max) })}
                      error={errors[name]}
                    >
                      <UnitInput
                        unit={unit ? t(`bks.unit.${unit}`) : '₫'}
                        type="number" inputMode="numeric" min={min} max={max} step="1"
                        value={form[name]} onChange={event => change(name, event.target.value)}
                      />
                    </Field>
                  ))}
                </fieldset>
              ))}
              {conflict && <div className="notice error" role="alert"><p>{t('bks.conflict')}</p></div>}
              <ErrorNotice error={command.error} messages={messages} onRetry={async () => finish(await command.retry())} />
              <SuccessNotice>{saved ? t('bks.saved') : null}</SuccessNotice>
              <div className="ops-actions">
                <button type="submit" className="button primary" disabled={command.pending || resource.loading}>
                  {command.pending ? t('bks.saving') : t('bks.save')}
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
