import { describe, expect, it } from 'vitest';
import { formatPhone, waLink } from '@/utils/constants';

describe('waLink', () => {
  it('encodes the Spanish message like the design link', () => {
    expect(
      waLink(
        'Hola, vengo de la página de Mi Kairo y quiero saber más sobre Mi Kairo y la lista de espera.',
        '573108283088',
      ),
    ).toBe(
      'https://wa.me/573108283088?text=Hola%2C%20vengo%20de%20la%20p%C3%A1gina%20de%20Mi%20Kairo%20y%20quiero%20saber%20m%C3%A1s%20sobre%20Mi%20Kairo%20y%20la%20lista%20de%20espera.',
    );
  });

  it('encodes apostrophes in the English message', () => {
    expect(waLink("I'm here", '573108283088')).toBe('https://wa.me/573108283088?text=I%27m%20here');
  });
});

describe('formatPhone', () => {
  it('formats a Colombian mobile number', () => {
    expect(formatPhone('573108283088')).toBe('+57 310 828 3088');
  });

  it('falls back to the raw digits for other formats', () => {
    expect(formatPhone('15551234')).toBe('+15551234');
  });
});
