(() => {
  const timerPanel = document.querySelector('.timer-panel');
  const displayStage = document.querySelector('.display-stage');
  const digitalView = document.getElementById('digital-view');
  const hourglass = document.getElementById('hourglass');
  const hourglassSvg = hourglass.querySelector('.hourglass-art');
  const fallingGrains = hourglass.querySelector('.falling-grains');
  const sandTop = hourglass.querySelector('#sand-top-shape');
  const sandTopGlint = hourglass.querySelector('#sand-top-glint');
  const sandBottom = hourglass.querySelector('#sand-bottom-shape');
  const sandBottomGlint = hourglass.querySelector('#sand-bottom-glint');
  const upperSandClip = hourglass.querySelector('#upper-sand-clip-path');
  const lowerSandClip = hourglass.querySelector('#lower-sand-clip-path');
  const sandFallLine = hourglass.querySelector('.sand-fall-line');
  const grainAnimations = [];
  const svgNamespace = 'http://www.w3.org/2000/svg';

  const form = document.getElementById('timer-form');
  const formError = document.getElementById('form-error');
  const setupPanel = document.getElementById('setup-panel');
  const setupTitle = document.getElementById('setup-title');
  const intro = document.getElementById('timer-intro');
  const viewSwitch = document.getElementById('view-switch');
  const completion = document.getElementById('completion-message');
  const newCountdown = document.getElementById('new-countdown');
  const quoteText = document.getElementById('quote-text');
  const startButton = document.getElementById('start-button');
  const pauseButton = document.getElementById('pause-button');
  const resetButton = document.getElementById('reset-button');
  const digitalUnits = {
    days: document.getElementById('days'),
    hours: document.getElementById('hours'),
    minutes: document.getElementById('minutes'),
    seconds: document.getElementById('seconds')
  };
  const hourglassUnits = {
    days: document.getElementById('hourglass-days'),
    hours: document.getElementById('hourglass-hours'),
    minutes: document.getElementById('hourglass-minutes'),
    seconds: document.getElementById('hourglass-seconds')
  };
  const fields = {
    days: document.getElementById('input-days'),
    hours: document.getElementById('input-hours'),
    minutes: document.getElementById('input-minutes'),
    seconds: document.getElementById('input-seconds')
  };
  const unitSeconds = { days: 86400, hours: 3600, minutes: 60, seconds: 1 };
  const timerModeButtons = [...document.querySelectorAll('[data-timer-mode]')];
  const viewButtons = [...document.querySelectorAll('.view-option')];
  const views = {
    digital: digitalView,
    hourglass: document.getElementById('hourglass-view')
  };

  let timerMode = 'countdown';
  let totalDuration = 25 * 60;
  let remaining = totalDuration;
  let elapsed = 0;
  let runStartedAt = 0;
  let intervalId = null;
  let running = false;
  let grainAnimationsStarted = false;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastGrainEnd = null;

  function addGrainTexture(group, xStart, xEnd, yStart, yEnd, step) {
    let seed = 29;
    for (let y = yStart; y <= yEnd; y += step) {
      for (let x = xStart; x <= xEnd; x += step) {
        seed = (seed * 16807) % 2147483647;
        const jitterX = ((seed % 1000) / 1000 - 0.5) * step * 0.75;
        seed = (seed * 16807) % 2147483647;
        const jitterY = ((seed % 1000) / 1000 - 0.5) * step * 0.75;
        const grain = document.createElementNS(svgNamespace, 'circle');
        grain.setAttribute('cx', String(x + jitterX));
        grain.setAttribute('cy', String(y + jitterY));
        grain.setAttribute('r', String(0.65 + (seed % 100) / 100 * 0.75));
        group.appendChild(grain);
      }
    }
  }

  function buildHourglassGrains() {
    addGrainTexture(hourglass.querySelector('#upper-grain-texture'), 76, 224, 50, 193, 7);
    addGrainTexture(hourglass.querySelector('#lower-grain-texture'), 76, 224, 224, 359, 7);

    for (let index = 0; index < 28; index += 1) {
      const circle = document.createElementNS(svgNamespace, 'circle');
      const x = 148 + (index % 5);
      const radius = 0.9 + (index % 4) * 0.22;
      const animation = document.createElementNS(svgNamespace, 'animate');
      const xAnimation = document.createElementNS(svgNamespace, 'animate');
      circle.setAttribute('cx', String(x));
      circle.setAttribute('r', String(radius));
      circle.setAttribute('opacity', String(0.72 + (index % 3) * 0.14));
      animation.setAttribute('attributeName', 'cy');
      animation.setAttribute('keyTimes', '0;0.84;1');
      animation.setAttribute('dur', `${0.48 + (index % 6) * 0.09}s`);
      animation.setAttribute('repeatCount', 'indefinite');
      animation.setAttribute('begin', 'indefinite');
      xAnimation.setAttribute('attributeName', 'cx');
      xAnimation.setAttribute('keyTimes', '0;0.84;1');
      xAnimation.setAttribute('dur', `${0.48 + (index % 6) * 0.09}s`);
      xAnimation.setAttribute('repeatCount', 'indefinite');
      xAnimation.setAttribute('begin', 'indefinite');
      circle.appendChild(animation);
      circle.appendChild(xAnimation);
      fallingGrains.appendChild(circle);
      grainAnimations.push({ y: animation, x: xAnimation, originX: x });
    }
  }

  function setView(name) {
    displayStage.classList.toggle('hourglass-mode', name === 'hourglass');
    viewButtons.forEach(button => {
      const active = button.dataset.view === name;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    Object.entries(views).forEach(([key, view]) => {
      const active = key === name;
      view.classList.toggle('is-visible', active);
      view.setAttribute('aria-hidden', String(!active));
    });
  }

  function updateSand(progress) {
    const drained = 1 - Math.max(0, Math.min(1, progress));
    const surfaceY = 52 + drained * 137;
    const surfaceX = 72 + drained * 77;
    const rightSurfaceX = 300 - surfaceX;
    const upperPath = `M ${surfaceX} ${surfaceY} Q 150 ${surfaceY + 8} ${rightSurfaceX} ${surfaceY} C 211 151 177 181 157 199 Q 150 205 143 199 C 123 181 89 151 ${surfaceX} ${surfaceY} Z`;
    const pileRise = drained * 165;
    const pileY = 365 - pileRise;
    const lowerControlY = 365 - drained * 83;
    const innerLeftX = 150 - drained * 7;
    const innerRightX = 150 + drained * 7;
    const shoulderLeftX = 104 + drained * 7;
    const shoulderRightX = 196 - drained * 7;
    const lowerPath = `M 68 365 C ${68 + drained * 6} ${lowerControlY} ${shoulderLeftX} ${pileY + drained * 35} ${innerLeftX} ${pileY} Q 150 ${pileY - drained * 7} ${innerRightX} ${pileY} C ${shoulderRightX} ${pileY + drained * 35} ${232 - drained * 6} ${lowerControlY} 232 365 Z`;

    sandTop.setAttribute('d', upperPath);
    sandTopGlint.setAttribute('d', `M ${surfaceX} ${surfaceY} Q 150 ${surfaceY + 15} ${rightSurfaceX} ${surfaceY}`);
    upperSandClip.setAttribute('d', upperPath);
    sandBottom.setAttribute('d', lowerPath);
    sandBottomGlint.setAttribute('d', `M ${150 - drained * 23} ${pileY + pileRise * 0.08} Q 150 ${pileY - drained * 7} ${150 + drained * 23} ${pileY + pileRise * 0.08}`);
    lowerSandClip.setAttribute('d', lowerPath);
    const centerLandingY = Math.min(362, Math.max(202, pileY + 3));
    sandFallLine.setAttribute('d', `M 150 199 L 150 ${centerLandingY}`);
    sandBottom.style.opacity = String(Math.min(1, drained * 5));
    sandBottomGlint.style.opacity = String(Math.min(0.9, drained * 5) * (1 - drained));

    const dropEnd = Math.round(centerLandingY);
    if (dropEnd !== lastGrainEnd) {
      const spread = 4 + drained * 62;
      grainAnimations.forEach((animations, index) => {
        const fromY = 197 + (index / Math.max(1, grainAnimations.length - 1)) * Math.max(0, dropEnd - 204);
        const lane = (index % 9) - 4;
        const landingX = 150 + lane * spread / 4;
        const offset = Math.min(81, Math.abs(landingX - 150));
        const landingY = Math.min(362, 365 - pileRise * Math.sqrt(1 - (offset / 82) ** 2) + 1);
        const duration = animations.y.getAttribute('dur');
        [animations.y, animations.x].forEach(animation => {
          animation.setAttribute('keyTimes', '0;0.84;1');
          animation.setAttribute('values', animation === animations.y
            ? `${fromY};${Math.max(fromY, landingY - 5)};${landingY}`
            : `${animations.originX};${animations.originX};${landingX}`);
        });
        animations.y.setAttribute('dur', duration);
        animations.x.setAttribute('dur', duration);
      });
      lastGrainEnd = dropEnd;
    }
  }

  function render() {
    const current = timerMode === 'countdown' ? Math.max(0, Math.ceil(remaining)) : Math.floor(elapsed);
    const values = {
      days: Math.floor(current / 86400),
      hours: Math.floor((current % 86400) / 3600),
      minutes: Math.floor((current % 3600) / 60),
      seconds: current % 60
    };

    Object.entries(values).forEach(([unit, value]) => {
      const text = String(value).padStart(2, '0');
      hourglassUnits[unit].textContent = unit === 'days' ? `${text}d` : text;
      hourglassUnits.days.hidden = values.days === 0;
      if (digitalUnits[unit].textContent !== text) {
        digitalUnits[unit].textContent = text;
        const card = digitalUnits[unit].closest('.time-card');
        card.classList.remove('tick');
        requestAnimationFrame(() => card.classList.add('tick'));
        window.setTimeout(() => card.classList.remove('tick'), 200);
      }
    });

    const progress = totalDuration > 0 ? remaining / totalDuration : 0;
    updateSand(progress);
    hourglassUnits.hours.closest('.hourglass-readout').setAttribute(
      'aria-label', timerMode === 'countdown' ? 'Time remaining' : 'Time elapsed'
    );
    hourglass.querySelector('.readout-label').textContent = timerMode === 'countdown' ? 'TIME REMAINING' : 'TIME ELAPSED';
    digitalView.setAttribute('aria-label', timerMode === 'countdown' ? 'Countdown time' : 'Elapsed time');
    hourglass.style.setProperty('--flow', running && timerMode === 'countdown' ? '1' : '0');
  }

  function stopInterval() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
  }

  function updateButtons() {
    startButton.disabled = running || (timerMode === 'countdown' && remaining <= 0);
    pauseButton.disabled = !running;
    timerPanel.classList.toggle('is-running', running && timerMode === 'countdown');
    timerPanel.classList.toggle('is-paused', !running || timerMode !== 'countdown');
    const hourglassRunning = running && timerMode === 'countdown';
    hourglass.classList.toggle('is-flowing', hourglassRunning);
    fallingGrains.style.opacity = hourglassRunning ? '1' : '0';
    sandFallLine.style.opacity = hourglassRunning ? '0.8' : '0';
    if (hourglassRunning) hourglassSvg.unpauseAnimations();
    else hourglassSvg.pauseAnimations();
  }

  function finishCountdown() {
    stopInterval();
    remaining = 0;
    running = false;
    render();
    updateButtons();
    hourglass.classList.add('is-flipped');
    completion.hidden = false;
  }

  function tick() {
    if (timerMode === 'countdown') {
      remaining = Math.max(0, (runStartedAt - Date.now()) / 1000);
      render();
      if (remaining <= 0) finishCountdown();
      return;
    }
    elapsed = Math.max(0, (Date.now() - runStartedAt) / 1000);
    render();
  }

  function start() {
    if (running || (timerMode === 'countdown' && remaining <= 0)) return;
    completion.hidden = true;
    running = true;
    if (timerMode === 'countdown') hourglass.classList.remove('is-flipped');
    runStartedAt = timerMode === 'countdown'
      ? Date.now() + remaining * 1000
      : Date.now() - elapsed * 1000;
    if (timerMode === 'countdown') {
      hourglassSvg.unpauseAnimations();
      if (!grainAnimationsStarted && !prefersReducedMotion) {
        grainAnimations.forEach(animations => {
          try {
            animations.y.beginElement();
            animations.x.beginElement();
          } catch (_) { /* Static sand still represents timer progress. */ }
        });
        grainAnimationsStarted = true;
      }
    }
    stopInterval();
    intervalId = window.setInterval(tick, 100);
    updateButtons();
    render();
  }

  function pause() {
    if (!running) return;
    if (timerMode === 'countdown') remaining = Math.max(0, (runStartedAt - Date.now()) / 1000);
    else elapsed = Math.max(0, (Date.now() - runStartedAt) / 1000);
    running = false;
    stopInterval();
    hourglassSvg.pauseAnimations();
    render();
    updateButtons();
    if (timerMode === 'countdown' && remaining > 0) hourglass.classList.add('is-flipped');
    if (timerMode === 'countdown' && remaining <= 0) finishCountdown();
  }

  function reset() {
    stopInterval();
    running = false;
    if (timerMode === 'countdown') remaining = totalDuration;
    else elapsed = 0;
    completion.hidden = true;
    hourglass.classList.remove('is-flipped');
    hourglassSvg.pauseAnimations();
    hourglassSvg.setCurrentTime(0);
    grainAnimationsStarted = false;
    render();
    updateButtons();
  }

  function selectTimerMode(nextMode) {
    if (nextMode === timerMode) return;
    if (running) pause();
    timerMode = nextMode;
    completion.hidden = true;
    timerModeButtons.forEach(button => {
      const active = button.dataset.timerMode === timerMode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const isStopwatch = timerMode === 'stopwatch';
    setupPanel.hidden = isStopwatch;
    viewSwitch.hidden = isStopwatch;
    intro.textContent = isStopwatch
      ? 'Start when you’re ready. We’ll keep count.'
      : 'Set a little time aside. We’ll keep it for you.';
    quoteText.textContent = isStopwatch
      ? 'One moment at a time adds up.'
      : 'Every second is a fresh beginning.';
    if (isStopwatch) setView('digital');
    render();
    updateButtons();
  }

  function setCountdown(event) {
    event.preventDefault();
    const values = {};
    let invalid = false;
    Object.entries(fields).forEach(([unit, input]) => {
      const value = input.value.trim() === '' ? NaN : Number(input.value);
      const valid = Number.isSafeInteger(value) && value >= 0;
      input.setAttribute('aria-invalid', String(!valid));
      values[unit] = value;
      invalid ||= !valid;
    });

    const duration = Object.entries(values).reduce((sum, [unit, value]) => sum + value * unitSeconds[unit], 0);
    if (!Number.isSafeInteger(duration)) invalid = true;
    if (invalid || duration <= 0) {
      formError.textContent = invalid
        ? 'Enter non-negative whole numbers within the timer’s precise range.'
        : 'Choose a duration of at least one second.';
      formError.hidden = false;
      return;
    }

    formError.hidden = true;
    Object.values(fields).forEach(input => input.setAttribute('aria-invalid', 'false'));
    stopInterval();
    running = false;
    totalDuration = duration;
    remaining = duration;
    completion.hidden = true;
    hourglass.classList.remove('is-flipped');
    hourglassSvg.pauseAnimations();
    hourglassSvg.setCurrentTime(0);
    grainAnimationsStarted = false;
    render();
    updateButtons();
  }

  startButton.addEventListener('click', start);
  pauseButton.addEventListener('click', pause);
  resetButton.addEventListener('click', reset);
  newCountdown.addEventListener('click', () => {
    completion.hidden = true;
    fields.minutes.focus();
    setupTitle.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  timerModeButtons.forEach(button => button.addEventListener('click', () => selectTimerMode(button.dataset.timerMode)));
  viewButtons.forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
  form.addEventListener('submit', setCountdown);
  Object.values(fields).forEach(input => input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    formError.hidden = true;
  }));

  buildHourglassGrains();
  render();
  updateButtons();
})();
