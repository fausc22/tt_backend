import {
  clientLoginSchema,
  clientRegisterSchema,
  clientResetPasswordSchema,
} from '../../src/validations/public/clientAuth';

describe('customer auth contracts', () => {
  const base = { nombre: 'Cliente', email: 'cliente@test.local', telefono: '1123456789' };

  it('acepta contraseñas de 8..72 y rechaza fuera del rango', () => {
    expect(clientRegisterSchema.safeParse({ ...base, password: 'Abcdefg1' }).success).toBe(true);
    expect(clientRegisterSchema.safeParse({ ...base, password: 'Abc1234' }).success).toBe(false);
    expect(clientRegisterSchema.safeParse({ ...base, password: `A1${'x'.repeat(71)}` }).success).toBe(false);
    expect(clientLoginSchema.safeParse({ email: base.email, password: 'x'.repeat(73) }).success).toBe(false);
    expect(clientResetPasswordSchema.safeParse({
      token: 'x'.repeat(32), password: 'x'.repeat(73),
    }).success).toBe(false);
  });
});
