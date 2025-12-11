import { sanitizeData } from '../src/utils/sanitizer';

describe('Sanitizer Utility', () => {
  
  test('should mask sensitive fields like password', () => {
    const input = {
      username: 'admin',
      password: 'super_secret_password',
      token: 'abc-123'
    };

    const output = sanitizeData(input);

    expect(output.username).toBe('admin');
    expect(output.password).toBe('*****'); 
    expect(output.token).toBe('*****');
  });

  test('should handle nested objects', () => {
    const input = {
      user: {
        name: 'John',
        credit_card: '4444-5555-6666-7777'
      }
    };

    const output = sanitizeData(input);
    expect(output.user.credit_card).toBe('*****');
  });

  test('should NOT destroy Date objects', () => {
    const now = new Date();
    const input = {
      timestamp: now,
      data: 'test'
    };

    const output = sanitizeData(input);
    
    expect(output.timestamp).toBeInstanceOf(Date); 
    expect(output.timestamp).toEqual(now);
  });
});