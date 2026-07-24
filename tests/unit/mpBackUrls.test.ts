import { buildReservationBackUrls } from '../../src/services/mercadoPagoTenantService';
import { verifyReservationSig } from '../../src/services/reservationTokenService';

describe('Mercado Pago reservation back URLs', () => {
  it.each(['success', 'pending', 'failure'] as const)(
    'incluye token y firma URL-encoded en %s',
    (kind) => {
      const token = 'token/gestion+con espacios';
      const urls = buildReservationBackUrls('https://demo.tuturno.click', token, 42);
      const url = new URL(urls[kind]);

      expect(url.searchParams.get('token')).toBe(token);
      expect(url.searchParams.get('sig')).toBeTruthy();
      expect(verifyReservationSig(token, url.searchParams.get('sig')!)).toBe(true);
      expect(urls[kind]).not.toContain('undefined');
    }
  );

  it('incluye turnoId sólo en failure', () => {
    const urls = buildReservationBackUrls('https://demo.tuturno.click', 'token-seguro', 42);
    expect(new URL(urls.failure).searchParams.get('turnoId')).toBe('42');
    expect(new URL(urls.success).searchParams.has('turnoId')).toBe(false);
    expect(new URL(urls.pending).searchParams.has('turnoId')).toBe(false);
  });
});
