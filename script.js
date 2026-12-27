(() => {
  'use strict';

  const CODE = '55555';
  const DURATION_SECONDS = 7 * 60;
  const inputs = Array.from(document.querySelectorAll('.otp-input'));
  const form = document.getElementById('otp-form');
  const fieldset = document.getElementById('otp-fieldset');
  const verifyButton = document.getElementById('verify-button');
  const timer = document.getElementById('timer');
  const retryCount = document.getElementById('retry-count');
  const resendButton = document.getElementById('resend-button');
  const resendMessage = document.getElementById('resend-message');
  const verificationView = document.getElementById('verification-view');
  const successView = document.getElementById('success-view');
  const siteShell = document.querySelector('.site-shell');
  const celebrationLayer = document.getElementById('celebration-layer');
  const toast = document.getElementById('toast');
  const clock = document.getElementById('live-clock');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let expiresAt = Date.now() + DURATION_SECONDS * 1000;
  let retries = 0;
  let expired = false;
  let verifying = false;
  let toastTimeout;
  let audioContext;
  let nextToneAt = 0;
  let timerInterval;

  function updateClock() {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(now);
    document.getElementById('year').textContent = String(now.getFullYear());
  }

  function renderTimer() {
    const secondsLeft = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
    if (secondsLeft === 0) {
      expired = true;
      timer.textContent = 'Code Expired';
      timer.setAttribute('aria-label', 'Code Expired');
      fieldset.disabled = true;
      verifyButton.disabled = true;
      return;
    }

    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    timer.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    timer.setAttribute('aria-label', `${minutes} minutes and ${seconds} seconds remaining`);
  }

  function showToast(message, isError) {
    window.clearTimeout(toastTimeout);
    toast.textContent = message;
    toast.classList.toggle('is-error', Boolean(isError));
    toast.classList.add('is-visible');
    toastTimeout = window.setTimeout(() => toast.classList.remove('is-visible'), 3200);
  }

  function clearInputs() {
    inputs.forEach((input) => {
      input.value = '';
      input.classList.remove('is-filled');
    });
  }

  function setAudioEnabled(enabled) {
    const button = document.getElementById('sound-toggle');
    const state = document.getElementById('sound-state');
    button.setAttribute('aria-pressed', String(enabled));
    state.textContent = enabled ? 'ON' : 'OFF';
    if (!enabled && audioContext) {
      audioContext.close();
      audioContext = undefined;
      nextToneAt = 0;
    }
    if (enabled && !audioContext) {
      const AudioContextType = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextType) {
        button.setAttribute('aria-pressed', 'false');
        state.textContent = 'OFF';
        showToast('Sound is not available in this browser.', true);
        return;
      }
      audioContext = new AudioContextType();
      nextToneAt = 0;
      audioContext.resume().catch(() => {
        setAudioEnabled(false);
        showToast('Sound could not be enabled in this browser.', true);
      });
    }
  }

  function playTone(frequency, duration) {
    if (document.getElementById('sound-toggle').getAttribute('aria-pressed') !== 'true') return;

    if (!audioContext) {
      const AudioContextType = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextType) return;
      audioContext = new AudioContextType();
    }

    if (audioContext.state !== 'running') {
      audioContext.resume().then(() => {
        playTone(frequency, duration);
      }).catch(() => {
        showToast('Sound could not be enabled in this browser.', true);
      });
      return;
    }

    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    const startAt = Math.max(audioContext.currentTime, nextToneAt);
    nextToneAt = startAt + duration + 0.015;
    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(0.035, startAt + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration);
  }

  function setToggle(button, isActive, className) {
    button.setAttribute('aria-pressed', String(isActive));
    const existing = document.querySelector(`.${className}`);
    if (isActive && !existing) {
      const effect = document.createElement('div');
      effect.className = className;
      effect.setAttribute('aria-hidden', 'true');
      if (className === 'orbit-map') {
        effect.innerHTML = '<span class="orbit-node"></span><span class="orbit-node"></span>';
      }
      document.body.append(effect);
    } else if (!isActive && existing) {
      existing.remove();
    }
  }

  inputs.forEach((input, index) => {
    input.addEventListener('input', () => {
      const digits = input.value.replace(/\D/g, '');
      if (digits.length > 1) {
        const enteredDigits = digits.slice(0, inputs.length - index);
        Array.from(enteredDigits).forEach((digit, offset) => {
          inputs[index + offset].value = digit;
          inputs[index + offset].classList.add('is-filled');
          playTone(520 + (index + offset) * 65, 0.055);
        });
        const nextIndex = index + enteredDigits.length;
        if (nextIndex < inputs.length) inputs[nextIndex].focus();
        return;
      }

      const digit = digits.slice(-1);
      input.value = digit;
      input.classList.toggle('is-filled', Boolean(digit));
      if (digit) playTone(520 + index * 65, 0.055);
      if (digit && index < inputs.length - 1) inputs[index + 1].focus();
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Backspace' && !input.value && index > 0) {
        inputs[index - 1].focus();
      } else if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault();
        inputs[index - 1].focus();
      } else if (event.key === 'ArrowRight' && index < inputs.length - 1) {
        event.preventDefault();
        inputs[index + 1].focus();
      }
    });

    input.addEventListener('paste', (event) => {
      const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, inputs.length);
      if (!digits) return;
      event.preventDefault();
      clearInputs();
      Array.from(digits).forEach((digit, digitIndex) => {
        inputs[digitIndex].value = digit;
        inputs[digitIndex].classList.add('is-filled');
        playTone(520 + digitIndex * 65, 0.055);
      });
      inputs[Math.min(digits.length, inputs.length - 1)].focus();
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (expired || verifying) return;
    const code = inputs.map((input) => input.value).join('');
    if (code.length !== inputs.length) {
      showToast('Enter all 5 digits to continue.', true);
      inputs.find((input) => !input.value).focus();
      return;
    }

    verifying = true;
    resendButton.disabled = true;
    verifyButton.disabled = true;
    verifyButton.classList.add('is-loading');
    verifyButton.setAttribute('aria-busy', 'true');
    playTone(680, 0.11);

    window.setTimeout(() => {
      verifying = false;
      resendButton.disabled = false;
      verifyButton.classList.remove('is-loading');
      verifyButton.removeAttribute('aria-busy');
      if (Date.now() >= expiresAt) {
        renderTimer();
        showToast('Code expired. Resend a code to try again.', true);
        return;
      }
      if (code === CODE) {
        playTone(880, 0.2);
        window.clearInterval(timerInterval);
        verificationView.hidden = true;
        successView.hidden = false;
        siteShell.classList.add('is-celebrating');
        setToggle(document.getElementById('matrix-toggle'), false, 'dot-matrix');
        setToggle(document.getElementById('orbit-toggle'), false, 'orbit-map');
        setAudioEnabled(false);
        buildCelebration();
        document.getElementById('again-button').focus();
        return;
      }

      retries += 1;
      retryCount.textContent = String(retries);
      showToast('That code doesn’t match. Please try again.', true);
      clearInputs();
      inputs[0].focus();
      verifyButton.disabled = expired;
    }, 420);
  });

  resendButton.addEventListener('click', () => {
    expiresAt = Date.now() + DURATION_SECONDS * 1000;
    expired = false;
    fieldset.disabled = false;
    verifyButton.disabled = false;
    clearInputs();
    renderTimer();
    resendMessage.textContent = 'A fresh demo code is ready.';
    window.setTimeout(() => { resendMessage.textContent = ''; }, 3000);
    inputs[0].focus();
  });

  document.getElementById('matrix-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget;
    setToggle(button, button.getAttribute('aria-pressed') !== 'true', 'dot-matrix');
  });

  document.getElementById('orbit-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget;
    setToggle(button, button.getAttribute('aria-pressed') !== 'true', 'orbit-map');
  });

  document.getElementById('sound-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget;
    setAudioEnabled(button.getAttribute('aria-pressed') !== 'true');
  });

  document.getElementById('again-button').addEventListener('click', () => {
    celebrationLayer.replaceChildren();
    successView.hidden = true;
    verificationView.hidden = false;
    siteShell.classList.remove('is-celebrating');
    retries = 0;
    retryCount.textContent = '0';
    expiresAt = Date.now() + DURATION_SECONDS * 1000;
    expired = false;
    fieldset.disabled = false;
    verifyButton.disabled = false;
    clearInputs();
    renderTimer();
    window.clearInterval(timerInterval);
    timerInterval = window.setInterval(renderTimer, 250);
    resendMessage.textContent = '';
    inputs[0].focus();
  });

  function makeFallingItem(className, options) {
    const item = document.createElement('span');
    item.className = `falling-item ${className}`;
    item.style.setProperty('--left', `${Math.random() * 100}%`);
    item.style.setProperty('--size', `${options.minSize + Math.random() * options.sizeRange}px`);
    item.style.setProperty('--duration', `${options.minDuration + Math.random() * options.durationRange}s`);
    item.style.setProperty('--delay', `${-Math.random() * options.delayRange}s`);
    item.style.setProperty('--drift', `${Math.round(Math.random() * 150 - 75)}px`);
    item.style.setProperty('--rotation', `${Math.round(Math.random() * 360)}deg`);
    if (options.top !== undefined) item.style.setProperty('--top', `${options.top}%`);
    if (options.color) item.style.setProperty('--tone', options.color);
    if (options.text) item.textContent = options.text;
    celebrationLayer.append(item);
  }

  function buildCelebration() {
    const colors = ['#ffd700', '#f47fa0', '#b48cff', '#ff685f', '#ffb34e', '#e7e1d0', '#8dd69f'];
    const celebratoryEmojis = ['🎉', '🥳', '🪅', '🎊', '🎈', '🎁', '🎇', '✨'];
    if (reducedMotion.matches) return;

    for (let i = 0; i < 13; i += 1) {
      makeFallingItem('petal', { minSize: 10, sizeRange: 10, minDuration: 7, durationRange: 8, delayRange: 12 });
    }
    for (let i = 0; i < 24; i += 1) {
      makeFallingItem(`confetti${i % 3 === 0 ? ' circle' : ''}`, {
        minSize: 4, sizeRange: 6, minDuration: 5, durationRange: 7, delayRange: 11,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    for (let i = 0; i < 12; i += 1) {
      makeFallingItem('wrapper', {
        minSize: 5, sizeRange: 7, minDuration: 6, durationRange: 8, delayRange: 12,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    for (let i = 0; i < 16; i += 1) {
      makeFallingItem('sparkle', {
        minSize: 2, sizeRange: 3, minDuration: 1, durationRange: 2.7, delayRange: 3,
        top: 8 + Math.random() * 75
      });
    }
    for (let i = 0; i < 8; i += 1) {
      makeFallingItem('float-emoji', {
        minSize: 17, sizeRange: 12, minDuration: 3, durationRange: 4, delayRange: 4,
        top: 8 + Math.random() * 75, text: celebratoryEmojis[i]
      });
    }
  }

  updateClock();
  renderTimer();
  setToggle(document.getElementById('matrix-toggle'), true, 'dot-matrix');
  window.setInterval(updateClock, 1000);
  timerInterval = window.setInterval(renderTimer, 250);
})();
