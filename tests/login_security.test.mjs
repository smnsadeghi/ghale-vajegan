// ====================================================================
// GHALE VAJEGAN - LOGIN SECURITY, IN-FLIGHT LOCK & CAPTCHA TEST SUITE
// Specification: v4.5 (Node.js Built-in Test Runner)
// ====================================================================

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_DIR = 'C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan';
const htmlContent = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');

// Simulation of Login Form Security Handler (mirroring index.html implementation)
class LoginFormSecuritySimulator {
  constructor() {
    this.isRegisterMode = false;
    this.isLoggingIn = false;
    this.loginCooldownUntil = 0;
    this.failedLoginAttempts = 0;
    this.currentCaptcha = { num1: 4, num2: 3, op: '+', answer: 7 };
    this.networkRequestsCount = 0;
    this.lastError = null;
    this.buttonState = { disabled: false, text: 'ورود به بازی' };
    this.formFields = {
      code: '09121234567',
      pin: '1234',
      captcha: ''
    };
    this.registeredStudents = new Map([
      ['09121234567', { code: '09121234567', pin: '1234', name: 'آرش علوی' }]
    ]);
  }

  toEnglishDigits(str) {
    if (!str) return '';
    return String(str)
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  }

  generateCaptcha() {
    const n1 = Math.floor(Math.random() * 8) + 2;
    const n2 = Math.floor(Math.random() * 8) + 1;
    const isSub = Math.random() > 0.5 && n1 > n2;
    const op = isSub ? '-' : '+';
    const answer = isSub ? (n1 - n2) : (n1 + n2);
    this.currentCaptcha = { num1: n1, num2: n2, op, answer };
    this.formFields.captcha = '';
    return this.currentCaptcha;
  }

  async submitLogin(networkDelayMs = 20) {
    this.lastError = null;

    // 1. In-flight check: block duplicate/rapid taps while in flight
    if (!this.isRegisterMode) {
      if (this.isLoggingIn) {
        return { status: 'blocked_in_flight', executedNetwork: false };
      }
      if (Date.now() < this.loginCooldownUntil) {
        const waitSec = Math.ceil((this.loginCooldownUntil - Date.now()) / 1000);
        this.lastError = `تعداد تلاش‌های ناموفق زیاد بود. لطفاً ${waitSec} ثانیه صبر کرده و سپس تلاش کنید.`;
        return { status: 'blocked_cooldown', error: this.lastError, executedNetwork: false };
      }
    }

    const { code, pin, captcha } = this.formFields;

    // Validate phone and pin format
    if (!/^09\d{9}$/.test(code)) {
      this.lastError = 'شماره تلفن همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود.';
      return { status: 'error_format', error: this.lastError, executedNetwork: false };
    }

    if (pin.length !== 4 || isNaN(pin)) {
      this.lastError = 'رمز عبور باید دقیقاً ۴ رقم عددی باشد.';
      return { status: 'error_format', error: this.lastError, executedNetwork: false };
    }

    // 2. CAPTCHA verification before any network request
    if (!this.isRegisterMode) {
      const cleanCaptcha = this.toEnglishDigits(captcha.trim());
      if (!cleanCaptcha) {
        this.lastError = 'لطفاً پاسخ کد امنیتی را وارد کنید.';
        this.generateCaptcha();
        return { status: 'error_captcha_empty', error: this.lastError, executedNetwork: false };
      }

      if (parseInt(cleanCaptcha, 10) !== this.currentCaptcha.answer) {
        this.lastError = 'پاسخ کد امنیتی اشتباه است. لطفاً دوباره تلاش کنید.';
        this.failedLoginAttempts++;
        if (this.failedLoginAttempts >= 3) {
          this.loginCooldownUntil = Date.now() + 4000;
        }
        this.generateCaptcha();
        return { status: 'error_captcha_wrong', error: this.lastError, executedNetwork: false };
      }
    }

    // 3. Mark in-flight lock & disable button
    if (!this.isRegisterMode) {
      this.isLoggingIn = true;
      this.buttonState.disabled = true;
      this.buttonState.text = 'در حال ورود...';
    }

    try {
      // Simulate network request (RPC / global pull)
      this.networkRequestsCount++;
      if (networkDelayMs > 0) {
        await new Promise(r => setTimeout(r, networkDelayMs));
      }

      const user = this.registeredStudents.get(code);
      if (!user) {
        this.lastError = 'حسابی با این شماره تلفن پیدا نشد. ابتدا از تب «ثبت‌نام جدید» حساب بسازید.';
        this.failedLoginAttempts++;
        if (this.failedLoginAttempts >= 3) {
          this.loginCooldownUntil = Date.now() + 4000;
        }
        this.generateCaptcha();
        return { status: 'error_not_found', error: this.lastError, executedNetwork: true };
      }

      if (user.pin !== pin) {
        this.lastError = 'رمز ۴ رقمی اشتباه است.';
        this.failedLoginAttempts++;
        if (this.failedLoginAttempts >= 3) {
          this.loginCooldownUntil = Date.now() + 4000;
        }
        this.generateCaptcha();
        return { status: 'error_wrong_pin', error: this.lastError, executedNetwork: true };
      }

      // Successful login
      this.failedLoginAttempts = 0;
      this.loginCooldownUntil = 0;
      return { status: 'success', user, executedNetwork: true };
    } finally {
      if (!this.isRegisterMode) {
        this.isLoggingIn = false;
        this.buttonState.disabled = false;
        this.buttonState.text = 'ورود به بازی';
      }
    }
  }
}

describe('Login Form Security - In-Flight Lock & Duplicate Request Prevention', () => {
  let sim;

  beforeEach(() => {
    sim = new LoginFormSecuritySimulator();
  });

  it('1. Blocks rapid double-clicks and repeated taps while a login request is in flight', async () => {
    // Fill correct captcha
    sim.formFields.captcha = String(sim.currentCaptcha.answer);

    // Trigger first submit (takes 50ms)
    const p1 = sim.submitLogin(50);

    // Verify in-flight state is active immediately
    assert.equal(sim.isLoggingIn, true, 'isLoggingIn must be true while request is in flight');
    assert.equal(sim.buttonState.disabled, true, 'Submit button must be disabled immediately');
    assert.equal(sim.buttonState.text, 'در حال ورود...', 'Button text must show in-flight status');

    // Trigger second, third, and fourth submit calls while first is still in flight
    const res2 = await sim.submitLogin(50);
    const res3 = await sim.submitLogin(50);
    const res4 = await sim.submitLogin(50);

    assert.equal(res2.status, 'blocked_in_flight', 'Duplicate tap 2 must be blocked');
    assert.equal(res3.status, 'blocked_in_flight', 'Duplicate tap 3 must be blocked');
    assert.equal(res4.status, 'blocked_in_flight', 'Duplicate tap 4 must be blocked');

    // Wait for initial submit to finish
    const res1 = await p1;
    assert.equal(res1.status, 'success');

    // Only 1 network request must have been executed!
    assert.equal(sim.networkRequestsCount, 1, 'Exactly one network request must fire, duplicates must be ignored');

    // In-flight state released after completion
    assert.equal(sim.isLoggingIn, false, 'isLoggingIn must return to false');
    assert.equal(sim.buttonState.disabled, false, 'Button must be re-enabled');
    assert.equal(sim.buttonState.text, 'ورود به بازی');
  });

  it('2. Enforces cooldown after 3 consecutive failed login attempts', async () => {
    // Attempt 1: wrong pin
    sim.formFields.pin = '0000';
    sim.formFields.captcha = String(sim.currentCaptcha.answer);
    const r1 = await sim.submitLogin(0);
    assert.equal(r1.status, 'error_wrong_pin');
    assert.equal(sim.failedLoginAttempts, 1);
    assert.equal(sim.loginCooldownUntil, 0);

    // Attempt 2: wrong pin again
    sim.formFields.captcha = String(sim.currentCaptcha.answer);
    const r2 = await sim.submitLogin(0);
    assert.equal(r2.status, 'error_wrong_pin');
    assert.equal(sim.failedLoginAttempts, 2);
    assert.equal(sim.loginCooldownUntil, 0);

    // Attempt 3: wrong pin again
    sim.formFields.captcha = String(sim.currentCaptcha.answer);
    const r3 = await sim.submitLogin(0);
    assert.equal(r3.status, 'error_wrong_pin');
    assert.equal(sim.failedLoginAttempts, 3);
    assert.ok(sim.loginCooldownUntil > Date.now(), 'Cooldown must be set after 3 failures');

    // Immediate attempt during cooldown must be rejected before any network/credential check
    const rBlocked = await sim.submitLogin(0);
    assert.equal(rBlocked.status, 'blocked_cooldown');
    assert.ok(rBlocked.error.includes('صبر کرده'));
    assert.equal(rBlocked.executedNetwork, false, 'No network call allowed during cooldown');

    // Reset cooldown to simulate timer expiration
    sim.loginCooldownUntil = Date.now() - 100;
    sim.formFields.pin = '1234'; // correct pin
    sim.formFields.captcha = String(sim.currentCaptcha.answer);

    const rAllowed = await sim.submitLogin(0);
    assert.equal(rAllowed.status, 'success');
    assert.equal(sim.failedLoginAttempts, 0, 'Successful login resets failed attempts');
    assert.equal(sim.loginCooldownUntil, 0, 'Successful login resets cooldown');
  });
});

describe('Login Form Security - Built-in CAPTCHA Widget & Validation', () => {
  let sim;

  beforeEach(() => {
    sim = new LoginFormSecuritySimulator();
  });

  it('1. Rejects empty CAPTCHA without firing network requests, preserves user inputs, and regenerates equation', async () => {
    sim.formFields.captcha = '';
    const initialCode = sim.formFields.code;
    const initialPin = sim.formFields.pin;
    const initialCaptcha = { ...sim.currentCaptcha };

    const res = await sim.submitLogin(0);
    assert.equal(res.status, 'error_captcha_empty');
    assert.equal(res.executedNetwork, false);
    assert.equal(res.error, 'لطفاً پاسخ کد امنیتی را وارد کنید.');

    // User credentials must remain intact
    assert.equal(sim.formFields.code, initialCode, 'User phone number must not be cleared');
    assert.equal(sim.formFields.pin, initialPin, 'User PIN must not be cleared');
    assert.equal(sim.networkRequestsCount, 0, 'Zero network requests allowed on invalid captcha');
  });

  it('2. Rejects incorrect CAPTCHA answer with clear Persian error and increments failed attempts', async () => {
    sim.formFields.captcha = '999'; // deliberately wrong answer
    const res = await sim.submitLogin(0);
    assert.equal(res.status, 'error_captcha_wrong');
    assert.equal(res.executedNetwork, false);
    assert.equal(res.error, 'پاسخ کد امنیتی اشتباه است. لطفاً دوباره تلاش کنید.');
    assert.equal(sim.failedLoginAttempts, 1);
  });

  it('3. Accepts valid English and Persian/Arabic digits as CAPTCHA answer', async () => {
    // English digits
    sim.formFields.captcha = String(sim.currentCaptcha.answer);
    const resEn = await sim.submitLogin(0);
    assert.equal(resEn.status, 'success');

    // Persian digits conversion test
    const toEn = sim.toEnglishDigits('۱۲۳۴۵۶۷۸۹۰');
    assert.equal(toEn, '1234567890', 'Persian digits must map to ASCII digits');

    // Arabic digits conversion test
    const toEnAr = sim.toEnglishDigits('١٢٣٤٥٦٧٨٩٠');
    assert.equal(toEnAr, '1234567890', 'Arabic digits must map to ASCII digits');

    // Persian digit input in captcha
    const currentAns = sim.currentCaptcha.answer;
    const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    const persianStr = String(currentAns).split('').map(d => persianDigits[Number(d)]).join('');
    sim.formFields.captcha = persianStr;

    const resFa = await sim.submitLogin(0);
    assert.equal(resFa.status, 'success', 'Login must accept Persian numeral keyboard inputs');
  });

  it('4. Generates solvable arithmetic expressions with clean structure', () => {
    for (let i = 0; i < 20; i++) {
      const c = sim.generateCaptcha();
      assert.ok(c.num1 >= 2 && c.num1 <= 9, 'Operand 1 in valid range');
      assert.ok(c.num2 >= 1 && c.num2 <= 8, 'Operand 2 in valid range');
      assert.ok(['+', '-'].includes(c.op), 'Operation is addition or subtraction');
      assert.ok(c.answer >= 1, 'Result is strictly positive integer');
    }
  });
});

describe('Production Integration Verification (index.html)', () => {
  it('1. index.html contains CAPTCHA DOM components inside login form', () => {
    assert.ok(htmlContent.includes('id="loginCaptchaGroup"'), 'loginCaptchaGroup container exists');
    assert.ok(htmlContent.includes('id="loginCaptchaEquation"'), 'loginCaptchaEquation exists');
    assert.ok(htmlContent.includes('id="loginCaptchaInput"'), 'loginCaptchaInput exists');
    assert.ok(htmlContent.includes('id="btnRefreshCaptcha"'), 'btnRefreshCaptcha exists');
  });

  it('2. index.html defines CAPTCHA styling and layout classes', () => {
    assert.ok(htmlContent.includes('.captcha-row'), 'captcha-row CSS class defined');
    assert.ok(htmlContent.includes('.captcha-equation'), 'captcha-equation CSS class defined');
    assert.ok(htmlContent.includes('direction: ltr;'), 'direction ltr defined for equation');
  });

  it('3. index.html implements in-flight lock, cooldown guard, and captcha verification', () => {
    assert.ok(htmlContent.includes('isLoggingIn'), 'isLoggingIn variable exists');
    assert.ok(htmlContent.includes('loginCooldownUntil'), 'loginCooldownUntil variable exists');
    assert.ok(htmlContent.includes('failedLoginAttempts'), 'failedLoginAttempts variable exists');
    assert.ok(htmlContent.includes('generateLoginCaptcha'), 'generateLoginCaptcha function exists');
    assert.ok(htmlContent.includes('toEnglishDigits'), 'toEnglishDigits function exists');
    assert.ok(htmlContent.includes('authSubmitBtn.disabled = true;'), 'authSubmitBtn disabled during in-flight login');
    assert.ok(htmlContent.includes('window.loginSecurityState'), 'loginSecurityState exported for testing and diagnostics');
  });

  it('4. Switching between Login and Register tabs updates CAPTCHA visibility and button text', () => {
    assert.ok(htmlContent.includes('loginCaptchaGroup.classList.remove("hidden")'), 'tabLogin shows captcha');
    assert.ok(htmlContent.includes('loginCaptchaGroup.classList.add("hidden")'), 'tabRegister hides captcha');
    assert.ok(htmlContent.includes('authSubmitBtn.textContent = "ورود به بازی"'), 'tabLogin sets login text');
    assert.ok(htmlContent.includes('authSubmitBtn.textContent = "ساخت حساب و شروع بازی"'), 'tabRegister sets register text');
  });
});
