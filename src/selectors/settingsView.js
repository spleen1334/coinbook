import { formatNumber } from '../utils/money.js';
import { buildPillToggle } from './viewOptions.js';

function buildNumberFormatOptions(app, t) {
  const numberFormat = app.state.numberFormat;
  const thousandsToggle = buildPillToggle(
    [
      { id: true, label: t.on },
      { id: false, label: t.off }
    ],
    numberFormat.thousands,
    (id) => () => app.setNumberFormat({ thousands: id })
  );
  const thousandsCharOptions = buildPillToggle(
    [
      { id: ',', label: ',' },
      { id: '.', label: '.' }
    ],
    numberFormat.thousandsChar,
    (id) => () => app.setNumberFormat({ thousandsChar: id })
  );
  const decimalsOptions = buildPillToggle(
    [
      { id: 0, label: '0' },
      { id: 2, label: '2' }
    ],
    numberFormat.decimals,
    (id) => () => app.setNumberFormat({ decimals: id })
  );
  const decimalCharOptions = buildPillToggle(
    [
      { id: '.', label: '.' },
      { id: ',', label: ',' }
    ],
    numberFormat.decimalChar,
    (id) => () => app.setNumberFormat({ decimalChar: id })
  );
  const numberFormatPreview = formatNumber(1234.5, numberFormat);
  return {
    numberFormat,
    thousandsToggle,
    thousandsCharOptions,
    decimalsOptions,
    decimalCharOptions,
    numberFormatPreview
  };
}

export function buildSettingsOptions(app, t) {
  const lang = app.state.language;
  const cur = app.state.currency;
  const languageOptions = buildPillToggle(
    [
      { id: 'en', label: 'EN' },
      { id: 'sr', label: 'СР' },
      { id: 'ru', label: 'РУ' }
    ],
    lang,
    (id) => () => app.setLanguage(id)
  );

  const currencyOptions = buildPillToggle(
    [
      { id: 'RSD', label: 'RSD' },
      { id: 'EUR', label: '€ EUR' },
      { id: 'USD', label: '$ USD' },
      { id: 'RUB', label: '₽ RUB' },
      { id: 'CNY', label: '¥ CNY' }
    ],
    cur,
    (id) => () => app.setCurrency(id)
  );

  const rateOptions = ['USD', 'EUR', 'RUB', 'CNY'].map((code) => ({
    code,
    value: Object.prototype.hasOwnProperty.call(app.state.rateInputs || {}, code)
      ? app.state.rateInputs[code]
      : (1 / app.state.rates[code]).toFixed(2),
    onChange: (e) => app.setRate(code, e),
    onBlur: () => app.finishRateEditing(code)
  }));

  return { ...buildNumberFormatOptions(app, t), languageOptions, currencyOptions, rateOptions };
}
