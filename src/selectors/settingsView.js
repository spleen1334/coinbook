import { formatNumber } from '../utils/money.js';
import { buildPillToggle } from './viewOptions.js';

export function buildSettingsOptions(app, t) {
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
